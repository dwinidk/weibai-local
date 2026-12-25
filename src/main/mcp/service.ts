import { timingSafeEqual } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, rm } from 'node:fs/promises'
import http from 'node:http'
import { join } from 'node:path'
import { McpServer, type RegisteredTool } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import type {
  McpActivity,
  McpErrorCode,
  McpServiceError,
  McpState,
  McpStatus,
  McpTransport
} from '../../shared/types'
import { atomicWriteJson } from '../../core/atomic'
import type { NoteVault } from '../../core/note-vault'
import type { TodoStore } from '../../core/store'
import { ActivityLog } from './activities'
import { buildMcpConfig, type McpConfigFiles } from './config'
import type { KeyStore } from './key-store'
import { registerNoteTools } from './note-tools'
import { registerTodoTools } from './tools'
import {
  LOCAL_MCP_DOMAINS,
  LOCAL_MCP_GUIDES,
  LOCAL_MCP_HOT_TOOLS,
  LOCAL_MCP_RESOURCES,
  LOCAL_MCP_SYNTHETIC_TOOLS,
  PLATFORM_INFO_TOOL_NAME,
  annotateRegisteredTool,
  buildInstructions,
  describeRegisteredTool,
  isLazyToolsEnabled,
  platformInfoDescriptor,
  registerCallTool,
  registerPlatformInfoTool,
  registerSearchTools,
  type ToolDescriptor
} from './toolface'

const HOST = '127.0.0.1'
const ENDPOINT_PATH = '/mcp'
export const DEFAULT_MCP_PORT = 47825
const LEGACY_MCP_PORT = 3197
const PORT_ATTEMPTS = 20
const ACTIVITY_LIMIT = 50
const VISIBLE_ACTIVITIES = 5
const MAX_BODY_BYTES = 10 * 1024 * 1024

export type McpServiceEvent =
  | { type: 'service-ready'; port: number }
  | { type: 'called'; calledAt: number; activity: McpActivity }
  | { type: 'error'; error: McpServiceError }
  | { type: 'key-reset' }

export interface McpServiceOptions {
  dataDir: string
  appVersion: string
  store: TodoStore
  vault?: NoteVault
  keyStore: KeyStore
  bridgePath: string
  emit: (event: McpServiceEvent) => void
  preferredPort?: number
  portAttempts?: number
  /** 兼容旧版已复制配置的额外监听端口；默认仅在未指定 preferredPort 时启用。 */
  legacyPort?: number | null
  /** 工具面分层（渐进披露）；缺省读取 MCP_LAZY_TOOLS，默认开。 */
  lazyTools?: boolean
}

export class McpConfigError extends Error {
  constructor(
    readonly code: McpErrorCode,
    message: string
  ) {
    super(message)
    this.name = 'McpConfigError'
  }
}

interface PersistedState {
  version: 1
  hasEverConnected: boolean
  lastSyncAt: number | null
}

export class McpService {
  private status: McpStatus = 'error'
  private port: number | null = null
  private lastSyncAt: number | null = null
  private hasEverConnected = false
  private error: McpServiceError | null = null
  private readonly activities = new ActivityLog(ACTIVITY_LIMIT)
  private readonly statePath: string
  private readonly connectionPath: string
  private readonly startedAt = new Date().toISOString()
  private httpServer: http.Server | null = null
  private legacyHttpServer: http.Server | null = null
  private readonly legacyPort: number | null
  private readonly lazyTools: boolean
  private persistChain: Promise<void> = Promise.resolve()
  private disposed = false
  private starting: Promise<McpState> | null = null

  private constructor(private readonly options: McpServiceOptions) {
    this.statePath = join(options.dataDir, 'mcp-state.json')
    this.connectionPath = join(options.dataDir, 'mcp-connection.json')
    this.legacyPort =
      options.legacyPort !== undefined
        ? options.legacyPort
        : options.preferredPort === undefined
          ? LEGACY_MCP_PORT
          : null
    this.lazyTools = options.lazyTools ?? isLazyToolsEnabled()
  }

  static async create(options: McpServiceOptions): Promise<McpService> {
    const service = new McpService(options)
    await service.loadState()
    return service
  }

  state(): McpState {
    return {
      status: this.status,
      port: this.port,
      lastSyncAt: this.lastSyncAt,
      hasEverConnected: this.hasEverConnected,
      error: this.error,
      activities: this.activities.recent(VISIBLE_ACTIVITIES)
    }
  }

  async start(): Promise<McpState> {
    if (this.starting) return this.starting
    if (this.httpServer !== null || this.disposed) return this.state()
    const starting = this.startInternal()
    this.starting = starting
    try {
      return await starting
    } finally {
      if (this.starting === starting) this.starting = null
    }
  }

  private async startInternal(): Promise<McpState> {
    // 启动前清掉上一次进程可能遗留的连接描述，避免启动失败时仍留下过期端口。
    await removeFile(this.connectionPath)
    try {
      await this.startHttp()
      if (this.disposed) {
        await this.stopHttp()
        await removeFile(this.connectionPath)
        return this.state()
      }
      this.status = 'ready'
      this.error = null
      this.options.emit({ type: 'service-ready', port: this.port ?? 0 })
    } catch (err) {
      await this.stopHttp().catch(() => undefined)
      this.status = 'error'
      this.port = null
      this.error = mapStartError(err)
      console.error(`[mcp] 服务启动失败: ${this.error.message}`)
      this.options.emit({ type: 'error', error: this.error })
    }
    return this.state()
  }

  async retry(): Promise<McpState> {
    if (this.starting) return this.starting
    if (this.status !== 'error' || this.disposed) return this.state()
    await this.stopHttp()
    return this.start()
  }

  beginWaiting(): McpState {
    if (this.status === 'connected' || this.status === 'error') return this.state()
    this.status = 'waiting'
    this.error = null
    return this.state()
  }

  async resetKey(): Promise<McpState> {
    await this.options.keyStore.rotate()
    this.hasEverConnected = false
    this.lastSyncAt = null
    if (this.httpServer !== null) {
      this.status = 'ready'
      this.error = null
    }
    await this.persistState()
    this.options.emit({ type: 'key-reset' })
    return this.state()
  }

  getConfig(transport: McpTransport): McpConfigFiles {
    if (this.port === null) {
      throw new McpConfigError('PROCESS_START_FAILED', '本地服务未运行，请先重试启动')
    }
    if (transport === 'stdio' && !existsSync(this.options.bridgePath)) {
      throw new McpConfigError('BRIDGE_MISSING', 'stdio 桥文件缺失，请重新安装应用')
    }
    return buildMcpConfig({
      transport,
      port: this.port,
      key: this.options.keyStore.current(),
      bridgePath: this.options.bridgePath
    })
  }

  async dispose(): Promise<void> {
    this.disposed = true
    await this.stopHttp()
    await removeFile(this.connectionPath)
  }

  private createHttpServer(): http.Server {
    return http.createServer((req, res) => {
      void this.handleRequest(req, res).catch((err: unknown) => {
        console.error(`[mcp] 请求处理异常: ${errorLabel(err)}`)
        if (!res.headersSent) {
          writeRpcError(res, 500, 'internal error', -32603)
        } else if (!res.writableEnded) {
          res.end()
        }
      })
    })
  }

  private async startHttp(): Promise<void> {
    const server = this.createHttpServer()
    this.httpServer = server
    const preferred = this.options.preferredPort ?? DEFAULT_MCP_PORT
    const attempts = this.options.portAttempts ?? PORT_ATTEMPTS
    const port = await listenOnFreePort(server, preferred, attempts)
    this.port = port
    server.on('error', (err) => {
      console.error(`[mcp] HTTP 服务错误: ${errorLabel(err)}`)
    })
    await this.startLegacyListener(port)
    await atomicWriteJson(this.connectionPath, {
      url: `http://${HOST}:${port}${ENDPOINT_PATH}`,
      host: HOST,
      port,
      path: ENDPOINT_PATH,
      transport: 'streamable-http',
      pid: process.pid,
      startedAt: this.startedAt
    })
  }

  private async startLegacyListener(primaryPort: number): Promise<void> {
    const port = this.legacyPort
    if (port === null || port === primaryPort) return
    const server = this.createHttpServer()
    try {
      await listenOnFreePort(server, port, 0)
      this.legacyHttpServer = server
      server.on('error', (err) => {
        console.error(`[mcp] 兼容端口服务错误: ${errorLabel(err)}`)
      })
    } catch {
      // 旧端口被其他程序占用时忽略，不影响规范端口正常启动。
    }
  }

  private async stopHttp(): Promise<void> {
    const servers = [this.httpServer, this.legacyHttpServer].filter(
      (server): server is http.Server => server !== null
    )
    this.httpServer = null
    this.legacyHttpServer = null
    this.port = null
    await Promise.all(
      servers.map(async (server) => {
        try {
          server.closeAllConnections()
        } catch {
          // 端口尚未监听成功时没有连接可关闭。
        }
        if (!server.listening) return
        await new Promise<void>((resolve) => server.close(() => resolve()))
      })
    )
  }

  private async handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): Promise<void> {
    const url = new URL(req.url ?? '/', `http://${HOST}`)
    if (url.pathname !== ENDPOINT_PATH) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found')
      return
    }

    if (!isLoopbackAddress(req.socket.remoteAddress)) {
      console.warn('[mcp] 拒绝非本机请求')
      writeRpcError(res, 403, 'forbidden')
      return
    }

    if (!isAuthorized(url.searchParams.get('key'), this.currentKey())) {
      console.warn('[mcp] 拒绝未授权请求')
      writeRpcError(res, 401, 'unauthorized')
      return
    }

    if (req.method === 'GET' || req.method === 'DELETE') {
      writeRpcError(res, 405, 'method not allowed')
      return
    }
    if (req.method !== 'POST') {
      writeRpcError(res, 405, 'method not allowed')
      return
    }

    let body: unknown
    try {
      body = JSON.parse(await readBody(req))
    } catch {
      writeRpcError(res, 400, 'parse error', -32700)
      return
    }

    const methods = collectMethods(body)
    if (methods.includes('initialize')) {
      this.markConnected()
    } else if (methods.includes('tools/call')) {
      this.markConnected()
    }

    try {
      const server = this.createMcpServer()
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })
      transport.onerror = (err) => {
        console.error(`[mcp] 传输层错误: ${errorLabel(err)}`)
      }
      await server.connect(transport)
      res.on('close', () => {
        void transport.close().catch(() => undefined)
        void server.close().catch(() => undefined)
      })
      await transport.handleRequest(req, res, body)
    } catch (err) {
      console.error(`[mcp] 处理请求失败: ${errorLabel(err)}`)
      if (!res.headersSent) {
        writeRpcError(res, 500, 'internal error', -32603)
      }
    }
  }

  private createMcpServer(): McpServer {
    const hasVault = Boolean(this.options.vault)
    const anticipatedNames = [
      ...LOCAL_MCP_DOMAINS['todo 待办'],
      ...(hasVault ? LOCAL_MCP_DOMAINS['notes 笔记'] : []),
      PLATFORM_INFO_TOOL_NAME
    ]
    const anticipated: ToolDescriptor[] = anticipatedNames.map((name) => ({ name }))
    const server = new McpServer(
      { name: 'weibai', version: this.options.appVersion },
      {
        capabilities: { tools: {} },
        instructions: buildInstructions(this.lazyTools, anticipated)
      }
    )

    // 现有注册函数直接把工具挂到 server.registerTool；这里用一个捕获代理同时收集
    // 全部真实工具（含稍后被隐藏的非常驻工具），后续 search_tools / call_tool 共用。
    const registered = new Map<string, RegisteredTool>()
    const capture = new Proxy(server, {
      get(target, property, receiver) {
        if (property === 'registerTool') {
          const register = target.registerTool.bind(target) as unknown as (
            name: string,
            config: unknown,
            callback: unknown
          ) => RegisteredTool
          return (name: string, config: unknown, callback: unknown): RegisteredTool => {
            const tool = register(name, config, callback)
            registered.set(name, tool)
            return tool
          }
        }
        const value = Reflect.get(target, property, receiver) as unknown
        return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value
      }
    }) as McpServer

    registerTodoTools(capture, this.options.store, {
      now: () => Date.now(),
      onActivity: (activity) => this.recordActivity(activity)
    })
    if (this.options.vault) {
      registerNoteTools(capture, this.options.vault, {
        now: () => Date.now(),
        onActivity: (activity) => this.recordActivity(activity)
      })
    }

    for (const [name, tool] of registered) annotateRegisteredTool(name, tool)
    const businessCatalog = [...registered.entries()].map(([name, tool]) =>
      describeRegisteredTool(name, tool)
    )
    const hotExisting = LOCAL_MCP_HOT_TOOLS.filter(
      (name) => name !== PLATFORM_INFO_TOOL_NAME && registered.has(name)
    )
    const visibleNames = new Set<string>([
      ...hotExisting,
      PLATFORM_INFO_TOOL_NAME,
      ...(this.lazyTools ? LOCAL_MCP_SYNTHETIC_TOOLS : [])
    ])
    const catalog: ToolDescriptor[] = [...businessCatalog, platformInfoDescriptor]

    registerPlatformInfoTool(capture, {
      appVersion: this.options.appVersion,
      lazyMode: this.lazyTools,
      catalog,
      visibleNames: [...visibleNames]
    })

    if (this.lazyTools) {
      for (const [name, tool] of registered) {
        if (!LOCAL_MCP_HOT_TOOLS.includes(name)) tool.disable()
      }
      registerSearchTools(server, { catalog, visibleNames })
      registerCallTool(server, registered, catalog)
    }

    for (const resource of LOCAL_MCP_RESOURCES) {
      const key = resource.uri.split('/').pop() ?? ''
      server.registerResource(
        resource.name,
        resource.uri,
        {
          title: resource.title,
          description: resource.description,
          mimeType: 'text/markdown'
        },
        (uri) => ({
          contents: [
            {
              uri: uri.href,
              mimeType: 'text/markdown',
              text: LOCAL_MCP_GUIDES[key]?.content ?? ''
            }
          ]
        })
      )
    }

    return server
  }

  private markConnected(): void {
    const now = Date.now()
    const transitioned = this.status !== 'connected'
    this.status = 'connected'
    this.error = null
    this.lastSyncAt = now
    if (!this.hasEverConnected) this.hasEverConnected = true
    if (transitioned) {
      const activity: McpActivity = { at: now, action: 'connect', title: 'MCP 客户端' }
      this.activities.push(activity)
      this.options.emit({ type: 'called', calledAt: now, activity })
      void this.persistState()
    }
  }

  private recordActivity(activity: McpActivity): void {
    this.activities.push(activity)
    this.status = 'connected'
    this.error = null
    this.lastSyncAt = activity.at
    if (!this.hasEverConnected) this.hasEverConnected = true
    this.options.emit({ type: 'called', calledAt: activity.at, activity })
  }

  private currentKey(): string {
    try {
      return this.options.keyStore.current()
    } catch {
      return ''
    }
  }

  private async loadState(): Promise<void> {
    let parsed: unknown
    try {
      parsed = JSON.parse(await readFile(this.statePath, 'utf8'))
    } catch {
      return
    }
    if (typeof parsed !== 'object' || parsed === null) return
    const record = parsed as Record<string, unknown>
    this.hasEverConnected = record.hasEverConnected === true
    this.lastSyncAt =
      typeof record.lastSyncAt === 'number' && Number.isFinite(record.lastSyncAt)
        ? record.lastSyncAt
        : null
  }

  private persistState(): Promise<void> {
    const payload: PersistedState = {
      version: 1,
      hasEverConnected: this.hasEverConnected,
      lastSyncAt: this.lastSyncAt
    }
    this.persistChain = this.persistChain
      .then(() => atomicWriteJson(this.statePath, payload))
      .catch((err: unknown) => {
        console.error('[mcp] 保存连接状态失败', err)
      })
    return this.persistChain
  }
}

export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false
  if (address === '::1') return true
  const normalized = address.startsWith('::ffff:') ? address.slice('::ffff:'.length) : address
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(normalized)
}

export function isAuthorized(provided: string | null, current: string): boolean {
  if (!provided || current.length === 0) return false
  const providedBuffer = Buffer.from(provided, 'utf8')
  const currentBuffer = Buffer.from(current, 'utf8')
  if (providedBuffer.length !== currentBuffer.length) return false
  return timingSafeEqual(providedBuffer, currentBuffer)
}

function collectMethods(body: unknown): string[] {
  const entries = Array.isArray(body) ? body : [body]
  const methods: string[] = []
  for (const entry of entries) {
    if (typeof entry === 'object' && entry !== null) {
      const method = (entry as Record<string, unknown>).method
      if (typeof method === 'string') methods.push(method)
    }
  }
  return methods
}

function listenOnFreePort(server: http.Server, startPort: number, attempts: number): Promise<number> {
  return new Promise((resolve, reject) => {
    let port = startPort
    let remaining = attempts
    let settled = false

    const tryListen = (): void => {
      const cleanup = (): void => {
        server.off('error', onError)
        server.off('listening', onListening)
      }
      const onError = (err: NodeJS.ErrnoException): void => {
        cleanup()
        if (settled) return
        if (err.code === 'EADDRINUSE' && remaining > 0) {
          remaining -= 1
          // 0 表示让系统分配任意可用端口；重试时不能改成从 1 开始监听。
          port = startPort === 0 ? 0 : port + 1
          tryListen()
          return
        }
        settled = true
        reject(err)
      }
      const onListening = (): void => {
        cleanup()
        if (settled) return
        settled = true
        const address = server.address()
        resolve(typeof address === 'object' && address !== null ? address.port : port)
      }
      server.once('error', onError)
      server.once('listening', onListening)
      server.listen(port, HOST)
    }

    tryListen()
  })
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let total = 0
    req.on('data', (chunk: Buffer) => {
      total += chunk.length
      if (total > MAX_BODY_BYTES) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function writeRpcError(
  res: http.ServerResponse,
  status: number,
  message: string,
  code = -32000
): void {
  res
    .writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
    .end(JSON.stringify({ jsonrpc: '2.0', error: { code, message }, id: null }))
}

function mapStartError(err: unknown): McpServiceError {
  const code = (err as NodeJS.ErrnoException | undefined)?.code
  if (code === 'EADDRINUSE') {
    return { code: 'NO_AVAILABLE_PORT', message: '没有可用端口，请重试' }
  }
  if (code === 'EACCES' || code === 'EPERM') {
    return { code: 'PROCESS_START_FAILED', message: '本地服务启动失败，请检查系统权限' }
  }
  return { code: 'PROCESS_START_FAILED', message: '本地服务启动失败，请重试' }
}

function errorLabel(err: unknown): string {
  return err instanceof Error ? err.name : 'unknown'
}

async function removeFile(file: string): Promise<void> {
  await rm(file, { force: true }).catch(() => undefined)
}