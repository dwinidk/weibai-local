import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { NoteMeta, NoteRecord, NoteTrashItem } from '../../shared/notes'
import type { Todo } from '../../shared/todo'
import type { SyncUiState } from '../../shared/sync'
import { SyncApiClient } from '../../core/sync-api'
import { startOfLocalDay } from '../../core/sync-policy'
import { SyncCredentialStore, type SecretCipher } from './credential-store'
import { SyncService, type SyncServiceOptions } from './service'
import { SyncStateStore } from './state-store'

const BASE_URL = 'https://cloud.example'
const TOKEN = 'wbs_test_token_1234567890abcdef'
const POLL_TOKEN = 'wbp_never_expose_to_renderer_or_clipboard_123'
const CLOCK = new Date(2026, 5, 15, 10, 0, 0).getTime()
const TODAY = startOfLocalDay(CLOCK)
const HOUR = 3_600_000

type JsonRecord = Record<string, unknown>
interface CloudCall {
  method: string
  path: string
  body: JsonRecord
  auth: string | null
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function memoryCipher(): SecretCipher {
  return {
    isAvailable: () => true,
    encrypt: (plain) => Buffer.from(`enc:${plain}`, 'utf8'),
    decrypt: (payload) => {
      const value = payload.toString('utf8')
      if (!value.startsWith('enc:')) throw new Error('bad ciphertext')
      return value.slice(4)
    }
  }
}

class FakeCloud {
  readonly calls: CloudCall[] = []
  pollResponse: 'pending' | 'approved' = 'pending'
  readonly notes = new Map<string, JsonRecord>()
  readonly todos = new Map<string, JsonRecord>()
  override:
    | ((
        path: string,
        body: JsonRecord,
        init?: RequestInit
      ) => Promise<Response | undefined> | Response | undefined)
    | null = null

  constructor(readonly clock: { value: number }) {}

  upsertCalls(): CloudCall[] {
    return this.calls.filter((call) => call.path.endsWith('/upsert'))
  }

  runCalls(): CloudCall[] {
    return this.calls.filter((call) => call.path === '/api/sync/runs')
  }

  async fetch(input: string, init?: RequestInit): Promise<Response> {
    const url = new URL(input)
    const path = url.pathname
    const method = init?.method ?? 'GET'
    let body: JsonRecord = {}
    if (typeof init?.body === 'string' && init.body.length > 0) {
      const parsed: unknown = JSON.parse(init.body)
      if (typeof parsed === 'object' && parsed !== null) body = parsed as JsonRecord
    }
    const auth = new Headers(init?.headers).get('Authorization')
    this.calls.push({ method, path, body, auth })
    if (this.override) {
      const custom = await this.override(path, body, init)
      if (custom) return custom
    }
    if (path === '/api/sync/pair/start') {
      return json({
        request_id: 'req_test_1',
        poll_token: POLL_TOKEN,
        user_code: 'ABCD-EFGH',
        verification_uri: 'https://cloud.example/sync/connect?code=ABCD-EFGH',
        expires_at: Math.floor(this.clock.value / 1000) + 300,
        expires_in: 300
      })
    }
    if (path === '/api/sync/pair/poll') {
      if (this.pollResponse === 'pending') return json({ status: 'pending' })
      return json({
        status: 'approved',
        token: TOKEN,
        token_type: 'Bearer',
        device: {
          id: 'sd_device_1',
          name: '未白本地版 · Windows · ABCD',
          platform: 'Windows',
          status: 'active',
          scopes: ['sync:write']
        },
        account: { id: 'user_1', label: 'a***@example.com' },
        scopes: ['sync:write']
      })
    }
    if (path === '/api/sync/pair/cancel') return json({ ok: true, status: 'cancelled' })
    if (path === '/api/sync/me') {
      return json({
        ok: true,
        device: { id: 'sd_device_1', name: '未白本地版 · Windows · ABCD', platform: 'Windows', status: 'active', scopes: ['sync:write'] },
        account: { id: 'user_1', label: 'a***@example.com' },
        scopes: ['sync:write']
      })
    }
    if (path === '/api/sync/disconnect') return json({ ok: true, disconnected: true })
    if (path === '/api/sync/runs') {
      return json({
        ok: true,
        run_id: 'run_test_1',
        last_sync_at: Math.floor(this.clock.value / 1000),
        counts: body.counts,
        status: body.status
      })
    }
    if (path === '/api/sync/notes/upsert') {
      const id = String(body.local_id)
      const existing = this.notes.get(id)
      const folder = body.folder === '未分类' ? '' : String(body.folder ?? '')
      const topics = Array.isArray(body.topics) ? body.topics.map(String) : []
      const canonical = { folder, topics, topic_mapping: {} }
      this.notes.set(id, { ...body, folder, topics })
      return json({
        ok: true,
        action: existing ? 'updated' : 'created',
        entity: 'note',
        local_id: id,
        remote_id: `syn_${id}`,
        remote_hash: `hash_${id}`,
        remote_updated_at: this.clock.value,
        remote_changed: false,
        conflict: null,
        canonical
      })
    }
    if (path === '/api/sync/todos/upsert') {
      const id = String(body.local_id)
      const existing = this.todos.get(id)
      this.todos.set(id, { ...body })
      return json({
        ok: true,
        action: existing ? 'updated' : 'created',
        entity: body.kind,
        local_id: id,
        remote_id: `sy_${id}`,
        remote_hash: `hash_${id}`,
        remote_updated_at: this.clock.value,
        remote_changed: false,
        conflict: null
      })
    }
    return json({ error: { code: 'not_found', message: '未知接口' } }, 404)
  }
}

interface Harness {
  dir: string
  clock: { value: number }
  cloud: FakeCloud
  todos: Todo[]
  notes: NoteRecord[]
  trash: NoteTrashItem[]
  todoListeners: Set<() => void>
  noteListeners: Set<() => void>
  opened: string[]
  copied: string[]
  emitted: SyncUiState[]
  stateStore: SyncStateStore
  credentials: SyncCredentialStore
  service: SyncService
  notifyTodos: () => void
  notifyNotes: () => void
  restart: () => Promise<SyncService>
}

const cleanups: Array<() => Promise<void>> = []

afterEach(async () => {
  while (cleanups.length > 0) {
    const cleanup = cleanups.pop()
    if (cleanup) await cleanup()
  }
})

async function createHarness(): Promise<Harness> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-sync-test-'))
  const clock = { value: CLOCK }
  const cloud = new FakeCloud(clock)
  const h = {
    dir,
    clock,
    cloud,
    todos: [],
    notes: [],
    trash: [],
    todoListeners: new Set<() => void>(),
    noteListeners: new Set<() => void>(),
    opened: [],
    copied: [],
    emitted: []
  } as unknown as Harness
  h.notifyTodos = () => {
    for (const listener of h.todoListeners) listener()
  }
  h.notifyNotes = () => {
    for (const listener of h.noteListeners) listener()
  }
  h.restart = async () => {
    h.service?.dispose()
    await buildService(h)
    return h.service
  }
  await buildService(h)
  cleanups.push(async () => {
    h.service?.dispose()
    await rm(dir, { recursive: true, force: true })
  })
  return h
}

async function buildService(h: Harness): Promise<void> {
  const stateStore = await SyncStateStore.create(h.dir)
  const credentials = new SyncCredentialStore(join(h.dir, 'sync-credential.bin'), memoryCipher())
  h.stateStore = stateStore
  h.credentials = credentials
  const api = new SyncApiClient(BASE_URL, (input, init) => h.cloud.fetch(input, init))
  const todos = {
    list: () => [...h.todos],
    subscribe: (listener: () => void) => {
      h.todoListeners.add(listener)
      return () => h.todoListeners.delete(listener)
    }
  } as unknown as SyncServiceOptions['todos']
  const notes = {
    listMeta: () =>
      h.notes.map(({ content: _content, properties: _properties, ...meta }) => meta),
    get: (id: string) => h.notes.find((note) => note.id === id) ?? null,
    readTrash: async () => [...h.trash],
    subscribe: (listener: () => void) => {
      h.noteListeners.add(listener)
      return () => h.noteListeners.delete(listener)
    }
  } as unknown as SyncServiceOptions['notes']
  h.service = new SyncService({
    stateStore,
    credentials,
    api,
    todos,
    notes,
    openExternal: async (url) => {
      h.opened.push(url)
    },
    copyText: (text) => {
      h.copied.push(text)
    },
    clientVersion: '0.8.2-test',
    platformLabel: 'Windows',
    now: () => h.clock.value,
    pollIntervalMs: 5,
    timeZone: 'Asia/Shanghai',
    onState: (state) => {
      h.emitted.push(state)
    }
  })
  await h.service.init()
}

async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 2000): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  throw new Error('等待条件超时')
}

async function connect(h: Harness): Promise<SyncUiState> {
  h.cloud.pollResponse = 'approved'
  await h.service.beginPairing()
  await waitFor(async () => (await h.service.state()).connection === 'connected')
  return h.service.state()
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function makeTask(overrides: Partial<Extract<Todo, { kind: 'task' }>> = {}): Todo {
  return {
    id: 'task_1',
    kind: 'task',
    title: '交报告',
    description: '本周完成',
    status: 'pending',
    priority: 2,
    attachments: [],
    source: 'manual',
    createdAt: CLOCK - HOUR,
    updatedAt: CLOCK - HOUR,
    version: 1,
    dueAt: TODAY + 3 * HOUR,
    ...overrides
  }
}

function makeEvent(overrides: Partial<Extract<Todo, { kind: 'event' }>> = {}): Todo {
  return {
    id: 'event_1',
    kind: 'event',
    title: '评审会',
    description: '评审方案',
    status: 'pending',
    priority: 1,
    attachments: [],
    source: 'manual',
    createdAt: CLOCK - HOUR,
    updatedAt: CLOCK - HOUR,
    version: 1,
    startAt: TODAY + 4 * HOUR,
    endAt: TODAY + 5 * HOUR,
    ...overrides
  }
}

function makeNote(overrides: Partial<NoteRecord> = {}): NoteRecord {
  const tags = overrides.tags ?? ['设计', '健康']
  const title = overrides.title ?? '方案笔记'
  const folder = overrides.folder ?? ''
  const id = overrides.id ?? 'note_1'
  const meta: NoteMeta = {
    id,
    title,
    folder,
    file: folder ? `${folder}/${title}.md` : `${title}.md`,
    excerpt: '摘要',
    createdAt: CLOCK - HOUR,
    updatedAt: CLOCK - HOUR,
    hasImage: false,
    thumbnailUrl: null,
    tags,
    aliases: []
  }
  return {
    ...meta,
    ...overrides,
    content: overrides.content ?? '# 方案笔记\n\n本地主数据正文',
    properties: overrides.properties ?? { tags, custom: '只在本地' }
  }
}

describe('本地同步引擎：配对、回执、冲突与任务生命线', () => {
  it('真实配对轮询拿一次性 Token：只加密落盘；状态与剪贴板不泄露 Token，重启仍保持连接', async () => {
    const h = await createHarness()
    const started = await h.service.beginPairing()
    expect(started.connection).toBe('pairing')
    expect(h.opened).toEqual(['https://cloud.example/sync/connect?code=ABCD-EFGH'])
    expect(h.copied).toEqual([])
    expect(h.service.copyPairingLink()).toEqual({ ok: true })
    expect(h.copied).toEqual(['https://cloud.example/sync/connect?code=ABCD-EFGH'])
    expect(h.copied[0]).not.toContain(POLL_TOKEN)
    expect(JSON.stringify(started)).not.toContain(POLL_TOKEN)
    expect(JSON.stringify(started)).not.toContain(TOKEN)

    await new Promise((resolve) => setTimeout(resolve, 20))
    expect((await h.service.state()).connection).toBe('pairing')
    h.cloud.pollResponse = 'approved'
    await waitFor(async () => (await h.service.state()).connection === 'connected')
    const state = await h.service.state()
    expect(state).toMatchObject({ connection: 'connected', accountLabel: 'a***@example.com', firstPreview: true })
    expect(JSON.stringify(state)).not.toContain(TOKEN)
    expect(h.credentials.current()).toBe(TOKEN)
    const encryptedFile = await import('node:fs/promises').then((fs) => fs.readFile(join(h.dir, 'sync-credential.bin'), 'utf8'))
    expect(encryptedFile).not.toContain(TOKEN)
    const stateFile = await import('node:fs/promises').then((fs) => fs.readFile(join(h.dir, 'sync-state.json'), 'utf8'))
    expect(stateFile).not.toContain(TOKEN)
    expect(stateFile).not.toContain(POLL_TOKEN)

    await h.restart()
    const restored = await h.service.state()
    expect(restored.connection).toBe('connected')
    expect(restored.accountLabel).toBe('a***@example.com')
    expect(restored.firstPreview).toBe(true)
    expect(h.credentials.current()).toBe(TOKEN)
  })

  it('取消配对丢弃授权并通知云端取消；本地不进入已连接', async () => {
    const h = await createHarness()
    const pairing = await h.service.beginPairing()
    expect(pairing.connection).toBe('pairing')
    const cancelled = await h.service.cancelPairing()
    expect(cancelled.connection).toBe('unbound')
    expect(cancelled.pairing).toBeNull()
    expect(cancelled.result?.text).toContain('已取消连接')
    expect(h.cloud.calls.some((call) => call.path === '/api/sync/pair/cancel')).toBe(true)
    expect(h.credentials.current()).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 25))
    expect((await h.service.state()).connection).toBe('unbound')
  })

  it('首次同步只上传范围内条目，按字段矩阵发请求；不同步项只留在本地', async () => {
    const h = await createHarness()
    h.todos.push(
      makeTask({ id: 'task_due', scheduledFor: TODAY - HOUR, dueAt: TODAY + 2 * HOUR }),
      makeTask({ id: 'task_sched_only', scheduledFor: TODAY + 6 * HOUR, dueAt: undefined }),
      makeEvent(),
      makeTask({ id: 'task_done', status: 'done' }),
      makeTask({ id: 'task_past', dueAt: TODAY - HOUR, scheduledFor: undefined }),
      makeTask({ id: 'task_nodate', dueAt: undefined, scheduledFor: undefined }),
      makeTask({ id: 'task_trash', deletedAt: CLOCK })
    )
    h.notes.push(
      makeNote({ id: 'note_ok', folder: '产品', tags: ['设计', '产品设计'], content: '# 方案\n\n正文' }),
      makeNote({ id: 'note_image', hasImage: true, aliases: ['别名'] })
    )
    h.trash.push({ id: 'note_trash', title: '旧笔记', folder: '', deletedAt: CLOCK, file: '旧笔记.md' })
    const connected = await connect(h)
    expect(connected.firstPreview).toBe(true)
    expect(connected.pendingTodos).toBe(3)
    expect(connected.pendingNotes).toBe(1)

    const started = await h.service.startSync()
    expect(started.job?.total).toBe(4)
    await h.service.whenIdle()
    const state = await h.service.state()
    expect(state.result?.text).toBe('同步完成：上传 4 项（新增 4、更新 0）。')
    expect(state.result?.warning).toBe(false)
    expect(state.rows.find((row) => row.id === 'todo:task_due')).toMatchObject({ status: '已同步' })
    expect(state.rows.find((row) => row.id === 'todo:task_sched_only')).toMatchObject({ status: '已同步' })
    expect(state.rows.find((row) => row.id === 'note:note_ok')?.receipt?.uploaded).toMatchObject({ context: '产品', topics: ['设计', '产品设计'] })
    expect(state.rows.find((row) => row.id === 'note:note_image')).toMatchObject({ status: '不同步', reason: '含本地图片，暂不支持' })
    expect(state.rows.find((row) => row.id === 'todo:task_done')).toMatchObject({ status: '不同步', reason: '已完成或已取消' })
    expect(state.rows.find((row) => row.id === 'todo:task_past')).toMatchObject({ status: '不同步', reason: '日期早于今天' })
    expect(state.rows.find((row) => row.id === 'todo:task_nodate')).toMatchObject({ status: '不同步', reason: '无日期，不在同步范围' })
    expect(state.rows.find((row) => row.id === 'todo:task_trash')).toMatchObject({ status: '不同步', reason: '在回收站' })
    expect(state.rows.find((row) => row.id === 'note:note_trash')).toMatchObject({ status: '不同步', reason: '在回收站' })

    const upserts = h.cloud.upsertCalls()
    expect(upserts).toHaveLength(4)
    expect(upserts.every((call) => call.auth === `Bearer ${TOKEN}`)).toBe(true)
    expect(upserts.every((call) => call.body.force === false)).toBe(true)
    const dueTask = upserts.find((call) => call.body.local_id === 'task_due')?.body
    expect(dueTask).toMatchObject({ kind: 'task', due_at: TODAY + 2 * HOUR, status: 'pending' })
    expect(dueTask).not.toHaveProperty('scheduled_for')
    const scheduledOnly = upserts.find((call) => call.body.local_id === 'task_sched_only')?.body
    expect(scheduledOnly?.due_at).toBe(TODAY + 6 * HOUR)
    const eventCall = upserts.find((call) => call.body.local_id === 'event_1')?.body
    expect(eventCall).toMatchObject({ kind: 'event', start_at: TODAY + 4 * HOUR, end_at: TODAY + 5 * HOUR, timezone: 'Asia/Shanghai' })
    const noteCall = upserts.find((call) => call.body.local_id === 'note_ok')?.body
    expect(noteCall).toMatchObject({ title: '方案笔记', folder: '产品', topics: ['设计', '产品设计'], force: false })
    expect(noteCall).not.toHaveProperty('properties')
    expect(h.cloud.runCalls()).toHaveLength(1)
    expect(h.cloud.runCalls()[0]?.body).toMatchObject({
      status: 'completed',
      client_version: '0.8.2-test',
      counts: { created: 4, updated: 0, unchanged: 0, conflict: 0, remote_missing: 0, failed: 0, skipped: 6 }
    })
    expect(h.cloud.calls.some((call) => call.method === 'DELETE')).toBe(false)
  })

  it('上传期间再次编辑：只给本次实际上传的快照记回执，完成后仍回到待同步，下一次才上传新版本', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_edit', content: '# 方案笔记\n\n第一版正文' }))
    await connect(h)

    const gate = deferred()
    const startedUpload = deferred()
    let first = true
    h.cloud.override = async (path) => {
      if (path === '/api/sync/notes/upsert' && first) {
        first = false
        startedUpload.resolve()
        await gate.promise
      }
      return undefined
    }

    const startPromise = h.service.startSync()
    await startedUpload.promise
    const active = await startPromise
    expect(active.job?.currentId).toBe('note:note_edit')
    h.notes[0] = makeNote({ id: 'note_edit', content: '# 方案笔记\n\n上传过程中改成的第二版' })
    h.notifyNotes()
    gate.resolve()
    await h.service.whenIdle()

    let state = await h.service.state()
    const row = state.rows.find((item) => item.id === 'note:note_edit')
    expect(row?.status).toBe('待同步')
    expect(row?.reason).toContain('本地有修改 · 上次同步')
    expect(row?.receipt?.uploaded?.bodyExcerpt).toContain('第一版正文')
    expect(row?.receipt?.uploaded?.bodyExcerpt).not.toContain('第二版')
    expect(h.cloud.notes.get('note_edit')?.content).toContain('第一版正文')

    const second = await h.service.startSync()
    expect(second.job?.total).toBe(1)
    await h.service.whenIdle()
    state = await h.service.state()
    expect(state.rows.find((item) => item.id === 'note:note_edit')?.status).toBe('已同步')
    expect(h.cloud.notes.get('note_edit')?.content).toContain('第二版')
    const noteCalls = h.cloud.calls.filter((call) => call.path === '/api/sync/notes/upsert')
    expect(noteCalls).toHaveLength(2)
  })

  it('冲突不自动覆盖：记录云端预览；重试失败项不碰冲突；停止/恢复保留冲突；仅明确覆盖才发送 force=true', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_conflict', folder: '产品', content: '第一版' }))
    await connect(h)
    await h.service.startSync()
    await h.service.whenIdle()
    const firstReceipt = (await h.service.state()).rows[0]?.receipt
    expect(firstReceipt?.uploadedRevision).toBeTruthy()

    h.notes[0] = makeNote({ id: 'note_conflict', folder: '产品', title: '本地改过的标题', content: '本地第二版' })
    h.notifyNotes()
    let conflictResponses = 0
    h.cloud.override = (path, body) => {
      if (path === '/api/sync/notes/upsert' && body.force !== true) {
        conflictResponses += 1
        return json({
          ok: true,
          action: 'conflict',
          entity: 'note',
          local_id: 'note_conflict',
          remote_id: 'syn_note_conflict',
          remote_hash: 'remote_hash',
          remote_updated_at: CLOCK + 5000,
          remote_changed: true,
          conflict: { code: 'remote_changed', message: '本地和云端在上次同步后都发生了变化', remote_hash: 'remote_hash', remote_updated_at: CLOCK + 5000 },
          canonical: { folder: '产品', topics: ['设计'], topic_mapping: {} },
          remote_preview: { kind: 'note', title: '云端修订标题', body_excerpt: '云端独立修改的正文', body_truncated: false, folder: '产品', topics: ['设计', '健康'], status: 'active', updated_at: CLOCK + 5000 }
        })
      }
      return undefined
    }
    await h.service.startSync()
    await h.service.whenIdle()
    let state = await h.service.state()
    let row = state.rows[0]
    expect(row?.status).toBe('需处理')
    expect(row?.receipt?.issue).toBe('conflict')
    expect(row?.receipt?.uploadedRevision).toBe(firstReceipt?.uploadedRevision)
    expect(row?.receipt?.remotePreview).toMatchObject({ title: '云端修订标题', bodyExcerpt: '云端独立修改的正文', context: '产品' })
    expect(h.cloud.notes.get('note_conflict')?.title).toBe('方案笔记')

    const callsBeforeRetry = h.cloud.calls.length
    await h.service.retryFailed()
    await h.service.whenIdle()
    expect(h.cloud.calls.length).toBe(callsBeforeRetry)
    expect((await h.service.state()).rows[0]?.receipt?.issue).toBe('conflict')

    await h.service.pauseItem('note:note_conflict', true)
    state = await h.service.state()
    expect(state.rows[0]).toMatchObject({ status: '不同步', reason: '已停止同步，保留云端版本' })
    await h.service.pauseItem('note:note_conflict', false)
    state = await h.service.state()
    expect(state.rows[0]?.status).toBe('需处理')
    expect(state.rows[0]?.receipt?.issue).toBe('conflict')

    await h.service.forceOverwrite('note:note_conflict')
    await h.service.whenIdle()
    state = await h.service.state()
    row = state.rows[0]
    expect(row?.status).toBe('已同步')
    expect(row?.receipt?.issue).toBeUndefined()
    const forceCall = h.cloud.calls.filter((call) => call.path === '/api/sync/notes/upsert').at(-1)
    expect(forceCall?.body.force).toBe(true)
    expect(forceCall?.body.content).toBe('本地第二版')
    expect(conflictResponses).toBe(1)
  })

  it('云端记录缺失：不静默重建；可停止/恢复资格，重新上传为显式 force=true', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_missing', content: '第一版' }))
    await connect(h)
    await h.service.startSync()
    await h.service.whenIdle()
    h.notes[0] = makeNote({ id: 'note_missing', content: '本地修改但云端已删' })
    h.notifyNotes()
    h.cloud.override = (path, body) => {
      if (path === '/api/sync/notes/upsert' && body.force !== true) {
        h.cloud.notes.delete('note_missing')
        return json({
          ok: true,
          action: 'remote_missing',
          entity: 'note',
          local_id: 'note_missing',
          remote_id: 'syn_note_missing',
          remote_hash: '',
          remote_updated_at: 0,
          remote_changed: false,
          conflict: { code: 'remote_missing', message: '云端记录已不存在', remote_hash: '', remote_updated_at: 0 }
        })
      }
      return undefined
    }
    await h.service.startSync()
    await h.service.whenIdle()
    let state = await h.service.state()
    let row = state.rows[0]
    expect(row?.status).toBe('需处理')
    expect(row?.receipt?.issue).toBe('missing')
    expect(row?.receipt?.issueMessage).toContain('本地内容仍在')

    await h.service.pauseItem('note:note_missing', true)
    expect((await h.service.state()).rows[0]?.status).toBe('不同步')
    await h.service.pauseItem('note:note_missing', false)
    state = await h.service.state()
    expect(state.rows[0]?.status).toBe('需处理')
    expect(state.rows[0]?.receipt?.issue).toBe('missing')

    await h.service.reuploadMissing('note:note_missing')
    await h.service.whenIdle()
    state = await h.service.state()
    row = state.rows[0]
    expect(row?.status).toBe('已同步')
    expect(row?.receipt?.issue).toBeUndefined()
    const lastUpsert = h.cloud.calls.filter((call) => call.path === '/api/sync/notes/upsert').at(-1)
    expect(lastUpsert?.body.force).toBe(true)
    expect(h.cloud.notes.has('note_missing')).toBe(true)
  })

  it('取消同步只结束当前条目，不再开始下一条；已上传保留，未处理保持待同步', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_a', title: 'A', content: 'A' }), makeNote({ id: 'note_b', title: 'B', content: 'B' }))
    await connect(h)
    const gate = deferred()
    const startedUpload = deferred()
    let first = true
    h.cloud.override = async (path) => {
      if (path === '/api/sync/notes/upsert' && first) {
        first = false
        startedUpload.resolve()
        await gate.promise
      }
      return undefined
    }
    const startPromise = h.service.startSync()
    await startedUpload.promise
    await startPromise
    const stopping = await h.service.stopSync()
    expect(stopping.job?.stopping).toBe(true)
    gate.resolve()
    await h.service.whenIdle()
    const state = await h.service.state()
    expect(state.job).toBeNull()
    expect(state.result).toMatchObject({ warning: true, text: '已取消同步：已上传 1 项，队列中还有 1 项未处理。' })
    expect(h.cloud.calls.filter((call) => call.path === '/api/sync/notes/upsert')).toHaveLength(1)
    expect(state.rows.find((row) => row.id === 'note:note_a')?.status).toBe('已同步')
    expect(state.rows.find((row) => row.id === 'note:note_b')?.status).toBe('待同步')
    expect(h.cloud.runCalls().at(-1)?.body.status).toBe('cancelled')
  })

  it('网络整体断开立即停止队列：不制造一串失败、不回执当前项，已完成项保留', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_net_a', title: 'A', content: 'A' }), makeNote({ id: 'note_net_b', title: 'B', content: 'B' }))
    await connect(h)
    let first = true
    h.cloud.override = async (path) => {
      if (path === '/api/sync/notes/upsert' && first) {
        first = false
        throw new TypeError('fetch failed')
      }
      return undefined
    }
    await h.service.startSync()
    await h.service.whenIdle()
    const state = await h.service.state()
    expect(state.connection).toBe('connected')
    expect(state.result?.warning).toBe(true)
    expect(state.result?.text).toContain('网络已断开')
    expect(state.result?.text).toContain('已上传 0 项')
    expect(h.cloud.calls.filter((call) => call.path === '/api/sync/notes/upsert')).toHaveLength(1)
    for (const row of state.rows) {
      expect(row.status).toBe('待同步')
      expect(row.receipt?.issue).toBeUndefined()
    }
    expect(h.credentials.current()).toBe(TOKEN)
  })

  it('Task 取消得到明确不支持结果：不重试、不改写成 done，本地仍保留取消状态', async () => {
    const h = await createHarness()
    h.todos.push(makeTask({ id: 'task_cancel', status: 'pending' }))
    await connect(h)
    await h.service.startSync()
    await h.service.whenIdle()
    h.todos[0] = makeTask({ id: 'task_cancel', status: 'cancelled' })
    h.notifyTodos()
    h.cloud.override = (path, body) => {
      if (path === '/api/sync/todos/upsert' && body.status === 'cancelled') {
        return json({ error: { code: 'task_cancelled_unsupported', message: '云端待办暂不支持已取消状态，仅保留在本地' } }, 400)
      }
      return undefined
    }
    await h.service.startSync()
    await h.service.whenIdle()
    let state = await h.service.state()
    const row = state.rows[0]
    expect(row?.status).toBe('需处理')
    expect(row?.receipt).toMatchObject({ issue: 'failed', retryable: false })
    expect(row?.reason).toContain('云端暂不支持已取消的待办')
    expect(state.result).toMatchObject({ warning: true, text: '本次已上传 0 项，1 项需要处理。' })
    expect(h.cloud.todos.get('task_cancel')?.status).toBe('pending')

    const callsBefore = h.cloud.calls.length
    await h.service.retryFailed()
    await h.service.whenIdle()
    expect(h.cloud.calls.length).toBe(callsBefore)
    expect(h.todos[0]?.status).toBe('cancelled')
  })

  it('同步中授权失效：立即停止并进入连接已失效；保留本地和已上传回执，凭据被清除', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_auth_a', title: 'A', content: 'A' }), makeNote({ id: 'note_auth_b', title: 'B', content: 'B' }))
    await connect(h)
    h.cloud.override = (path) => {
      if (path === '/api/sync/notes/upsert') {
        return json({ error: { code: 'sync_unauthorized', message: '同步连接无效' } }, 401)
      }
      return undefined
    }
    await h.service.startSync()
    await h.service.whenIdle()
    const state = await h.service.state()
    expect(state.connection).toBe('expired')
    expect(state.result).toMatchObject({ warning: true })
    expect(state.result?.text).toContain('云端连接已失效')
    expect(state.result?.text).toContain('队列中还有 2 项未处理')
    expect(state.rows.every((row) => row.status === '待同步')).toBe(true)
    expect(h.cloud.calls.filter((call) => call.path === '/api/sync/notes/upsert')).toHaveLength(1)
    expect(h.credentials.current()).toBeNull()
    expect((await h.service.state()).summary).toBe('连接已失效')
  })

  it('本地删除不向云端发删除请求：云端副本仍在，本地只是不再有这一条', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_keep_cloud', title: '保留云端' }))
    h.todos.push(makeTask({ id: 'task_keep_cloud' }))
    await connect(h)
    await h.service.startSync()
    await h.service.whenIdle()
    expect(h.cloud.notes.has('note_keep_cloud')).toBe(true)
    expect(h.cloud.todos.has('task_keep_cloud')).toBe(true)

    h.notes.splice(0, 1)
    h.todos.splice(0, 1)
    h.notifyNotes()
    h.notifyTodos()
    const state = await h.service.state()
    expect(state.rows).toEqual([])
    expect(state.pendingNotes + state.pendingTodos).toBe(0)
    const callCount = h.cloud.calls.length
    const idle = await h.service.startSync()
    expect(idle.result?.text).toBe('没有需要同步的变化。')
    expect(h.cloud.calls.length).toBe(callCount)
    expect(h.cloud.calls.some((call) => call.method === 'DELETE' || /delete|trash|purge/i.test(call.path))).toBe(false)
    expect(h.cloud.notes.has('note_keep_cloud')).toBe(true)
    expect(h.cloud.todos.has('task_keep_cloud')).toBe(true)
  })

  it('关闭窗口/退出后由回执恢复：不重复上传已完成项；上次运行未收尾时提示仍有待同步', async () => {
    const h = await createHarness()
    h.notes.push(makeNote({ id: 'note_persist', content: '第一版' }))
    await connect(h)
    await h.service.startSync()
    await h.service.whenIdle()
    expect(h.cloud.upsertCalls()).toHaveLength(1)

    await h.restart()
    let state = await h.service.state()
    expect(state.connection).toBe('connected')
    expect(state.firstPreview).toBe(false)
    expect(state.rows[0]?.status).toBe('已同步')
    await h.service.startSync()
    await h.service.whenIdle()
    expect(h.cloud.upsertCalls()).toHaveLength(1)
    state = await h.service.state()
    expect(state.result?.text).toBe('没有需要同步的变化。')

    h.notes[0] = makeNote({ id: 'note_persist', content: '重启前未传完的新版本' })
    h.notifyNotes()
    h.stateStore.get().running = true
    await h.stateStore.save()
    await h.restart()
    state = await h.service.state()
    expect(state.connection).toBe('connected')
    expect(state.interrupted).toBe(true)
    expect(state.rows[0]?.status).toBe('待同步')
    expect(state.result).toBeNull()
  })
})