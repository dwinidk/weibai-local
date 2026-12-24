import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { afterEach, describe, expect, it } from 'vitest'
import { TodoStore } from '../../core/store'
import { generateKey, KeyStore, type KeyCipher } from './key-store'
import {
  DEFAULT_MCP_PORT,
  isAuthorized,
  isLoopbackAddress,
  McpService,
  type McpServiceEvent
} from './service'

const KEY = generateKey()

const cleanups: (() => Promise<void>)[] = []

function fakeCipher(): KeyCipher {
  return {
    isAvailable: () => true,
    encrypt: (plain) => Buffer.from(Buffer.from(plain, 'utf8')).reverse(),
    decrypt: (payload) => Buffer.from(Buffer.from(payload)).reverse().toString('utf8')
  }
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

async function occupy(port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => resolve(server))
  })
}

async function setup(
  preferredPort: number,
  portAttempts = 5,
  legacyPort?: number
): Promise<{
  service: McpService
  store: TodoStore
  events: McpServiceEvent[]
  dataDir: string
}> {
  const root = await mkdtemp(join(tmpdir(), 'weibai-service-'))
  const store = new TodoStore(join(root, 'data'))
  await store.init()
  const keyStore = new KeyStore(join(store.dataDir, 'mcp-key.bin'), fakeCipher())
  await keyStore.init(KEY)
  const events: McpServiceEvent[] = []
  const service = await McpService.create({
    dataDir: store.dataDir,
    appVersion: 'test',
    store,
    keyStore,
    bridgePath: join(root, 'bin', 'mcp-stdio.mjs'),
    emit: (event) => events.push(event),
    preferredPort,
    portAttempts,
    ...(legacyPort !== undefined ? { legacyPort } : {})
  })
  cleanups.push(async () => {
    await service.dispose()
    await rm(root, { recursive: true, force: true })
  })
  return { service, store, events, dataDir: store.dataDir }
}

async function canListen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })
}

async function waitPortFree(port: number): Promise<boolean> {
  const deadline = Date.now() + 3000
  while (Date.now() < deadline) {
    if (await canListen(port)) return true
    await new Promise((resolve) => setTimeout(resolve, 60))
  }
  return false
}

afterEach(async () => {
  while (cleanups.length > 0) {
    const cleanup = cleanups.pop()
    if (cleanup) await cleanup()
  }
})

describe('McpService', () => {
  it(
    '启动后要求密钥，首次调用切换到已连接并可增删改查',
    async () => {
      const port = await freePort()
      const { service, events, dataDir } = await setup(port)
      const state = await service.start()
      expect(state.status).toBe('ready')
      expect(state.port).toBe(port)

      const base = `http://127.0.0.1:${port}/mcp`
      expect((await fetch(base, { method: 'GET' })).status).toBe(401)
      expect((await fetch(`${base}?key=wrong`, { method: 'GET' })).status).toBe(401)

      const connection = JSON.parse(
        await readFile(join(dataDir, 'mcp-connection.json'), 'utf8')
      ) as { url: string; pid: number }
      expect(connection.url).toBe(base)
      expect(JSON.stringify(connection)).not.toContain(KEY)

      const client = new Client({ name: 'service-test', version: '0.1.0' })
      cleanups.push(async () => {
        await client.close().catch(() => undefined)
      })
      await client.connect(new StreamableHTTPClientTransport(new URL(`${base}?key=${KEY}`)))

      const { tools } = await client.listTools()
      expect(tools.map((tool) => tool.name).sort()).toEqual([
        'batch_create_todos',
        'batch_delete_todos',
        'batch_update_todos',
        'create_todo',
        'delete_todo',
        'get_todo',
        'get_todo_overview',
        'list_todos',
        'restore_todo',
        'set_status',
        'update_todo'
      ])

      const created = await client.callTool({
        name: 'create_todo',
        arguments: {
          kind: 'task',
          title: '服务测试任务',
          dueAt: '2026-12-11T18:00:00+08:00'
        }
      })
      const payload = readPayload(created)
      expect(payload.todo.id).toBeTypeOf('string')

      const after = service.state()
      expect(after.status).toBe('connected')
      expect(after.hasEverConnected).toBe(true)
      expect(after.lastSyncAt).toBeTypeOf('number')
      expect(after.activities[0]?.action).toBe('create')
      expect(events.some((event) => event.type === 'called')).toBe(true)

      await client.callTool({
        name: 'set_status',
        arguments: { id: payload.todo.id, status: 'done' }
      })
      expect(service.state().activities[0]?.action).toBe('done')

      const portBeforeDispose = service.state().port ?? 0
      await service.dispose()
      await expect(readFile(join(dataDir, 'mcp-connection.json'))).rejects.toThrow()
      expect(await waitPortFree(portBeforeDispose)).toBe(true)
    },
    30_000
  )

  it(
    '端口被占用时顺延启动',
    async () => {
      const port = await freePort()
      const blocker = await occupy(port)
      cleanups.push(
        () =>
          new Promise<void>((resolve) => {
            blocker.close(() => resolve())
          })
      )
      const { service } = await setup(port, 5)
      const state = await service.start()
      expect(state.status).toBe('ready')
      expect(state.port).toBeGreaterThan(port)
      expect(state.port).toBeLessThanOrEqual(port + 5)
    },
    20_000
  )

  it('默认端口符合规格，并可兼容监听旧版端口', async () => {
    expect(DEFAULT_MCP_PORT).toBe(47825)
    const primary = await freePort()
    const legacy = await freePort()
    const { service } = await setup(primary, 5, legacy)
    const state = await service.start()
    expect(state.status).toBe('ready')
    expect(state.port).toBe(primary)

    const legacyResponse = await fetch(`http://127.0.0.1:${legacy}/mcp?key=${KEY}`)
    expect(legacyResponse.status).toBe(405)

    await service.dispose()
    expect(await waitPortFree(primary)).toBe(true)
    expect(await waitPortFree(legacy)).toBe(true)
  }, 20_000)

  it(
    '端口全部不可用时进入错误状态',
    async () => {
      const port = await freePort()
      const blocker = await occupy(port)
      cleanups.push(
        () =>
          new Promise<void>((resolve) => {
            blocker.close(() => resolve())
          })
      )
      const { service } = await setup(port, 0)
      const state = await service.start()
      expect(state.status).toBe('error')
      expect(state.error?.code).toBe('NO_AVAILABLE_PORT')
    },
    20_000
  )

  it(
    '重置密钥后旧密钥立即失效并回到就绪',
    async () => {
      const port = await freePort()
      const { service, events } = await setup(port)
      await service.start()

      const client = new Client({ name: 'reset-test', version: '0.1.0' })
      cleanups.push(async () => {
        await client.close().catch(() => undefined)
      })
      await client.connect(
        new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp?key=${KEY}`))
      )
      expect(service.state().status).toBe('connected')

      const reset = await service.resetKey()
      expect(reset.status).toBe('ready')
      expect(reset.hasEverConnected).toBe(false)
      expect(reset.lastSyncAt).toBeNull()
      expect(events.some((event) => event.type === 'key-reset')).toBe(true)

      const oldKeyRequest = await fetch(`http://127.0.0.1:${port}/mcp?key=${KEY}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
      })
      expect(oldKeyRequest.status).toBe(401)
    },
    30_000
  )
})

describe('回环与密钥校验', () => {
  it('识别回环地址', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true)
    expect(isLoopbackAddress('127.8.9.10')).toBe(true)
    expect(isLoopbackAddress('::1')).toBe(true)
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true)
    expect(isLoopbackAddress('192.168.1.10')).toBe(false)
    expect(isLoopbackAddress('::ffff:192.168.1.10')).toBe(false)
    expect(isLoopbackAddress(undefined)).toBe(false)
  })

  it('常量时间比较密钥', () => {
    expect(isAuthorized(KEY, KEY)).toBe(true)
    expect(isAuthorized(`${KEY}x`, KEY)).toBe(false)
    expect(isAuthorized(null, KEY)).toBe(false)
    expect(isAuthorized('', KEY)).toBe(false)
  })
})

function readPayload(result: unknown): { todo: { id: string } } {
  const content = (result as { content?: { type: string; text?: string }[] }).content
  const text = content?.find((item) => item.type === 'text')?.text ?? '{}'
  return JSON.parse(text) as { todo: { id: string } }
}