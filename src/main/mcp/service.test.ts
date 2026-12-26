import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { afterEach, describe, expect, it } from 'vitest'
import { NoteVault } from '../../core/note-vault'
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

function listeningPort(server: Server): number {
  const address = server.address()
  if (typeof address === 'object' && address !== null) return address.port
  throw new Error('测试监听端口未就绪')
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
  legacyPort?: number,
  extra: { lazyTools?: boolean; vault?: boolean } = {}
): Promise<{
  service: McpService
  store: TodoStore
  events: McpServiceEvent[]
  dataDir: string
  vault?: NoteVault
}> {
  const root = await mkdtemp(join(tmpdir(), 'weibai-service-'))
  const store = new TodoStore(join(root, 'data'))
  await store.init()
  const keyStore = new KeyStore(join(store.dataDir, 'mcp-key.bin'), fakeCipher())
  await keyStore.init(KEY)
  const events: McpServiceEvent[] = []
  let vault: NoteVault | undefined
  if (extra.vault) {
    vault = new NoteVault(store.dataDir)
    await vault.init()
  }
  const service = await McpService.create({
    dataDir: store.dataDir,
    appVersion: 'test',
    store,
    ...(vault ? { vault } : {}),
    keyStore,
    bridgePath: join(root, 'bin', 'mcp-stdio.mjs'),
    emit: (event) => events.push(event),
    preferredPort,
    portAttempts,
    ...(legacyPort !== undefined ? { legacyPort } : {}),
    ...(extra.lazyTools !== undefined ? { lazyTools: extra.lazyTools } : {})
  })
  cleanups.push(async () => {
    await service.dispose()
    // 必须先停掉笔记库的文件监听与后台队列，再删除临时目录；
    // 否则 Windows 上 watcher 仍可能写入，导致 rm 抛 ENOTEMPTY（CI 实测）。
    await vault?.dispose()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })
  return { service, store, events, dataDir: store.dataDir, ...(vault ? { vault } : {}) }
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
      const { service, events, dataDir } = await setup(0)
      const state = await service.start()
      expect(state.status).toBe('ready')
      expect(state.port).toBeGreaterThan(0)
      const port = state.port!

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
        'call_tool',
        'create_todo',
        'get_todo',
        'get_todo_overview',
        'list_todos',
        'platform_info',
        'search_tools',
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
    '工具面分层：常驻热集、search_tools / call_tool 与 platform_info',
    async () => {
      const { service } = await setup(0, 5, undefined, { vault: true })
      const started = await service.start()
      const port = started.port!
      const client = new Client({ name: 'toolface-test', version: '0.1.0' })
      cleanups.push(async () => {
        await client.close().catch(() => undefined)
      })
      await client.connect(
        new StreamableHTTPClientTransport(new URL('http://127.0.0.1:' + port + '/mcp?key=' + KEY))
      )

      const visible = (await client.listTools()).tools
      expect(visible.map((tool) => tool.name).sort()).toEqual([
        'call_tool',
        'create_note',
        'create_todo',
        'get_todo',
        'get_todo_overview',
        'list_notes',
        'list_todos',
        'platform_info',
        'read_note',
        'search_notes',
        'search_tools',
        'set_status',
        'update_note',
        'update_todo'
      ])
      expect(visible.every((tool) => tool.annotations?.openWorldHint === false)).toBe(true)

      const init = client.getInstructions()
      expect(init).toContain('未白不内置大模型')
      expect(init).toContain('search_tools')
      expect(init).toContain('get_todo_overview')

      const info = readJson(await client.callTool({ name: 'platform_info', arguments: {} }))
      expect(info).toMatchObject({ ok: true, embedded_llm: false, lazy_mode: true, total_tools: 26 })
      expect(info.always_visible).toContain('platform_info')
      expect(info.always_visible).toContain('search_tools')
      expect(info.domains['todo 待办']).toHaveLength(11)
      expect(info.domains['notes 笔记']).toHaveLength(14)
      expect(info.resources).toHaveLength(3)

      const resources = await client.listResources()
      expect(resources.resources.map((item) => item.uri).sort()).toEqual([
        'weibai://guide/notes',
        'weibai://guide/todos',
        'weibai://guide/toolface'
      ])
      const guide = await client.readResource({ uri: 'weibai://guide/todos' })
      const guideText = guide.contents[0] && 'text' in guide.contents[0] ? guide.contents[0].text : ''
      expect(guideText).toContain('scheduledFor')
      expect(guideText).toContain('expectedVersion')

      const brief = readJson(
        await client.callTool({
          name: 'search_tools',
          arguments: { query: '一次批量新建多条待办', detail: 'brief' }
        })
      )
      expect(brief.detail).toBe('brief')
      const briefNames = (brief.domains as Array<{ tools: Array<{ name: string }> }>).flatMap((group) =>
        group.tools.map((tool) => tool.name)
      )
      expect(briefNames).toContain('batch_create_todos')
      expect(brief.domains[0].tools[0]).not.toHaveProperty('inputSchema')

      const byName = readJson(
        await client.callTool({
          name: 'search_tools',
          arguments: { names: ['batch_create_todos', 'list_todos', 'no_such_tool'] }
        })
      )
      expect(byName.matched).toBe(1)
      expect(byName.unknown_names).toEqual(['no_such_tool'])
      expect(byName.already_visible.map((tool: { name: string }) => tool.name)).toContain('list_todos')
      const lazyTool = byName.domains[0].tools[0]
      expect(lazyTool.name).toBe('batch_create_todos')
      expect(lazyTool.inputSchema.properties.todos).toBeTruthy()
      expect(lazyTool.inputSchema.properties.todos.minItems).toBe(1)
      expect(lazyTool.inputSchema.properties.todos.maxItems).toBe(50)

      const called = await client.callTool({
        name: 'call_tool',
        arguments: {
          name: 'batch_create_todos',
          arguments: {
            todos: [
              { kind: 'task', title: '分层批量 A', idempotencyKey: 'lazy-a' },
              { kind: 'task', title: '分层批量 B', priority: 3 }
            ]
          }
        }
      })
      expect(called.isError).not.toBe(true)
      const batch = readJson(called)
      expect(batch.createdCount).toBe(2)
      expect(batch.items).toHaveLength(2)

      const invalid = await client.callTool({
        name: 'call_tool',
        arguments: { name: 'batch_create_todos', arguments: { todos: [] } }
      })
      expect(invalid.isError).toBe(true)
      const invalidPayload = readJson(invalid)
      expect(invalidPayload).toMatchObject({ ok: false, code: 'INVALID_ARGUMENTS', tool: 'batch_create_todos' })
      expect(invalidPayload.error).toContain('todos')

      const missing = await client.callTool({
        name: 'call_tool',
        arguments: { name: 'not_a_real_tool', arguments: {} }
      })
      expect(missing.isError).toBe(true)
      expect(readJson(missing)).toMatchObject({ ok: false, code: 'TOOL_NOT_FOUND' })

      const noteCall = await client.callTool({
        name: 'call_tool',
        arguments: { name: 'create_note_folder', arguments: { folder: '分层测试' } }
      })
      expect(noteCall.isError).not.toBe(true)
      expect(readJson(noteCall).folders).toBeTruthy()
    },
    30_000
  )

  it(
    '笔记知识工具：标签、属性、连接、图谱、结构化搜索与冲突保护',
    async () => {
      const { service } = await setup(0, 5, undefined, { vault: true })
      const started = await service.start()
      const port = started.port!
      const client = new Client({ name: 'knowledge-test', version: '0.1.0' })
      cleanups.push(async () => {
        await client.close().catch(() => undefined)
      })
      await client.connect(
        new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp?key=${KEY}`))
      )

      const a = readJson(
        await client.callTool({
          name: 'create_note',
          arguments: { title: '图谱甲', content: '正文链接 [[图谱乙]] #核心' }
        })
      ).note
      const b = readJson(
        await client.callTool({
          name: 'create_note',
          arguments: { title: '图谱乙', content: '乙的正文；没有反向链接。' }
        })
      ).note
      const c = readJson(
        await client.callTool({
          name: 'create_note',
          arguments: { title: '提及者', content: '正文提到图谱甲但还没链接。' }
        })
      ).note
      expect(a.tags).toContain('核心')
      expect(a.updatedAtMs).toBeTypeOf('number')

      const a2 = readJson(
        await client.callTool({
          name: 'update_note',
          arguments: {
            id: a.id,
            properties: { tags: ['核心', '项目'], aliases: ['G1'], status: 'active' },
            baseUpdatedAt: a.updatedAtMs
          }
        })
      ).note
      expect(a2.properties).toMatchObject({
        tags: ['核心', '项目'],
        aliases: ['G1'],
        status: 'active'
      })

      const stale = await client.callTool({
        name: 'update_note',
        arguments: { id: a.id, content: '不应覆盖', baseUpdatedAt: a.updatedAtMs }
      })
      expect(stale.isError).toBe(true)
      const conflict = readJson(stale)
      expect(conflict).toMatchObject({ ok: false, code: 'CONFLICT', message: expect.any(String) })
      expect(conflict.latest.content).toContain('图谱乙')

      const fresh = readJson(
        await client.callTool({
          name: 'update_note',
          arguments: {
            id: a.id,
            content: '最新正文 [[图谱乙]] #核心',
            baseUpdatedAt: a2.updatedAt
          }
        })
      )
      expect(fresh.ok).toBe(true)
      expect(fresh.note.content).toContain('最新正文')

      const read = readJson(await client.callTool({ name: 'read_note', arguments: { id: a.id } }))
      expect(read.properties).toMatchObject({ status: 'active', aliases: ['G1'] })
      expect(read.note.tags).toEqual(expect.arrayContaining(['核心', '项目']))

      const listByTag = readJson(
        await client.callTool({ name: 'list_notes', arguments: { tag: '项目' } })
      )
      expect(listByTag.notes.map((note: { id: string }) => note.id)).toEqual([a.id])

      const search = readJson(
        await client.callTool({
          name: 'search_notes',
          arguments: { query: 'tag:核心 最新正文 -不存在' }
        })
      )
      expect(search.hits[0].note.id).toBe(a.id)

      const tags = readJson(
        await client.callTool({
          name: 'call_tool',
          arguments: { name: 'list_note_tags', arguments: {} }
        })
      )
      expect(tags.tags).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ tag: '核心' }),
          expect.objectContaining({ tag: '项目' })
        ])
      )

      const connections = readJson(
        await client.callTool({
          name: 'call_tool',
          arguments: { name: 'get_note_connections', arguments: { id: a.id } }
        })
      )
      expect(connections.outgoing).toHaveLength(1)
      expect(connections.outgoing[0]).toMatchObject({ resolvedId: b.id, resolvedTitle: '图谱乙' })
      expect(connections.unlinkedMentions).toEqual(
        expect.arrayContaining([expect.objectContaining({ sourceId: c.id })])
      )

      const graph = readJson(
        await client.callTool({
          name: 'call_tool',
          arguments: {
            name: 'get_note_graph',
            arguments: { noteId: a.id, depth: 1, includeUnresolved: false }
          }
        })
      )
      expect(graph).toMatchObject({ mode: 'local', focusId: a.id, depth: 1 })
      expect(graph.nodes.map((node: { id: string }) => node.id)).toEqual(
        expect.arrayContaining([a.id, b.id])
      )
      expect(graph.nodes.some((node: { id: string }) => node.id === c.id)).toBe(false)
      expect(graph.edges).toEqual(
        expect.arrayContaining([expect.objectContaining({ source: a.id, target: b.id })])
      )
      expect(graph.unresolved).toEqual([])
    },
    30_000
  )

  it(
    '新笔记默认文件夹可自定义，MCP 省略 folder 时遵循而显式 folder 优先',
    async () => {
      const { service, vault } = await setup(0, 5, undefined, { vault: true })
      await vault!.setDefaultFolder('收件箱/收集')
      const started = await service.start()
      const port = started.port!
      const client = new Client({ name: 'default-folder-test', version: '0.1.0' })
      cleanups.push(async () => {
        await client.close().catch(() => undefined)
      })
      await client.connect(
        new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp?key=${KEY}`))
      )

      const books = readJson(
        await client.callTool({
          name: 'call_tool',
          arguments: { name: 'list_note_books', arguments: {} }
        })
      )
      expect(books.defaultFolder).toBe('收件箱/收集')

      const created = readJson(
        await client.callTool({
          name: 'create_note',
          arguments: { title: '默认位置', content: '正文' }
        })
      ).note
      expect(created.folder).toBe('收件箱/收集')

      const explicit = readJson(
        await client.callTool({
          name: 'create_note',
          arguments: { title: '指定位置', content: '正文', folder: '归档' }
        })
      ).note
      expect(explicit.folder).toBe('归档')

      const root = readJson(
        await client.callTool({
          name: 'create_note',
          arguments: { title: '根目录位置', content: '正文', folder: '' }
        })
      ).note
      expect(root.folder).toBe('')
      expect(root.file).toBe('根目录位置.md')
    },
    30_000
  )

  it(
    'MCP_LAZY_TOOLS=off 时退回完整扁平面与 resources',
    async () => {
      const { service } = await setup(0, 5, undefined, { vault: true, lazyTools: false })
      const started = await service.start()
      const port = started.port!
      const client = new Client({ name: 'flat-test', version: '0.1.0' })
      cleanups.push(async () => {
        await client.close().catch(() => undefined)
      })
      await client.connect(
        new StreamableHTTPClientTransport(new URL('http://127.0.0.1:' + port + '/mcp?key=' + KEY))
      )
      const names = (await client.listTools()).tools.map((tool) => tool.name).sort()
      expect(names).toHaveLength(26)
      expect(names).not.toContain('search_tools')
      expect(names).not.toContain('call_tool')
      expect(names).toContain('batch_create_todos')
      expect(names).toContain('platform_info')
      expect(client.getInstructions()).toContain('完整常驻模式')
      const info = readJson(await client.callTool({ name: 'platform_info', arguments: {} }))
      expect(info).toMatchObject({ lazy_mode: false, total_tools: 26, embedded_llm: false })
      expect(info).not.toHaveProperty('always_visible')
      expect((await client.listResources()).resources).toHaveLength(3)
    },
    30_000
  )

  it(
    '端口被占用时顺延启动',
    async () => {
      const blocker = await occupy(0)
      const port = listeningPort(blocker)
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
      const blocker = await occupy(0)
      const port = listeningPort(blocker)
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
    'preferredPort 为 0 时返回系统实际分配的端口并可用于连接',
    async () => {
      const { service, dataDir } = await setup(0)
      const state = await service.start()
      expect(state.status).toBe('ready')
      expect(state.port).toBeGreaterThan(0)
      const base = `http://127.0.0.1:${state.port}/mcp`
      expect((await fetch(base, { method: 'GET' })).status).toBe(401)
      const connection = JSON.parse(await readFile(join(dataDir, 'mcp-connection.json'), 'utf8')) as { url: string; port: number }
      expect(connection.port).toBe(state.port)
      expect(connection.url).toBe(base)
    },
    20_000
  )

  it(
    '并发调用 start 只创建一个监听服务并只发出一次就绪事件',
    async () => {
      const { service, events } = await setup(0)
      const [first, second] = await Promise.all([service.start(), service.start()])
      expect(first.status).toBe('ready')
      expect(second.status).toBe('ready')
      expect(first.port).toBeGreaterThan(0)
      expect(second.port).toBe(first.port)
      expect(events.filter((event) => event.type === 'service-ready')).toHaveLength(1)
      expect((await fetch(`http://127.0.0.1:${first.port}/mcp`, { method: 'GET' })).status).toBe(401)
    },
    20_000
  )

  it(
    '重置密钥后旧密钥立即失效并回到就绪',
    async () => {
      const { service, events } = await setup(0)
      const started = await service.start()
      const port = started.port!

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

function readJson(result: unknown): any {
  const content = (result as { content?: { type: string; text?: string }[] }).content
  const text = content?.find((item) => item.type === 'text')?.text ?? '{}'
  return JSON.parse(text)
}

function readPayload(result: unknown): { todo: { id: string } } {
  const content = (result as { content?: { type: string; text?: string }[] }).content
  const text = content?.find((item) => item.type === 'text')?.text ?? '{}'
  return JSON.parse(text) as { todo: { id: string } }
}