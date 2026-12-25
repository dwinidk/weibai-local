import { createServer, type Server } from 'node:http'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createWeibaiApiHandler } from './http'
import { WeibaiRuntime } from './runtime'

const roots: string[] = []
const servers: Server[] = []
const runtimes: WeibaiRuntime[] = []

async function startApi(prefs?: Record<string, unknown>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'weibai-api-'))
  roots.push(root)
  if (prefs) await writeFile(join(root, 'prefs.json'), JSON.stringify({ version: 1, ...prefs }), 'utf8')
  const runtime = new WeibaiRuntime({ dataDir: root })
  runtimes.push(runtime)
  const handler = createWeibaiApiHandler(runtime)
  const server = createServer((req, res) => {
    void handler(req, res)
  })
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('no port')
  return `http://127.0.0.1:${address.port}`
}

async function requestJson(url: string, init?: RequestInit): Promise<{ status: number; data: any }> {
  const response = await fetch(url, init)
  return { status: response.status, data: await response.json() }
}

afterEach(async () => {
  for (const server of servers.splice(0)) await new Promise<void>((resolve) => server.close(() => resolve()))
  for (const runtime of runtimes.splice(0)) await runtime.dispose()
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

describe('weibai api for DSH sidebar', () => {
  it('提供概览、待办增删改状态与笔记读写接口', async () => {
    const base = await startApi()
    const empty = await requestJson(`${base}/weibai-api/overview`)
    expect(empty.status).toBe(200)
    expect(empty.data.todos).toEqual([])
    expect(empty.data.notes).toEqual([])
    expect(empty.data.appearance).toEqual({ skin: 'paper', theme: 'system' })

    const createdTodo = await requestJson(`${base}/weibai-api/todos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '来自侧栏的待办' })
    })
    expect(createdTodo.status).toBe(201)
    expect(createdTodo.data.todo.title).toBe('来自侧栏的待办')
    expect(createdTodo.data.todo.dueAt).toBeUndefined()
    expect(createdTodo.data.todo.status).toBe('pending')

    const todoId = createdTodo.data.todo.id as string
    const done = await requestJson(`${base}/weibai-api/todos/${todoId}/status`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'done' })
    })
    expect(done.data.todo.status).toBe('done')

    const createdNote = await requestJson(`${base}/weibai-api/notes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '侧栏笔记', content: '初始正文' })
    })
    expect(createdNote.status).toBe(201)
    const noteId = createdNote.data.note.id as string

    const read = await requestJson(`${base}/weibai-api/notes/${noteId}`)
    expect(read.data.note.content).toBe('初始正文')
    const updated = await requestJson(`${base}/weibai-api/notes/${noteId}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '修改后的笔记', content: '新的正文' })
    })
    expect(updated.data.note.title).toBe('修改后的笔记')
    expect(updated.data.note.content).toBe('新的正文')

    const overview = await requestJson(`${base}/weibai-api/overview`)
    expect(overview.data.todos).toHaveLength(1)
    expect(overview.data.notes).toHaveLength(1)
    expect(overview.data.notes[0].title).toBe('修改后的笔记')

    const deletedTodo = await requestJson(`${base}/weibai-api/todos/${todoId}/delete`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}'
    })
    expect(deletedTodo.data.deleted).toBe(true)
    const missing = await requestJson(`${base}/weibai-api/notes/not-exists`)
    expect(missing.status).toBe(404)
  })

  it('支持在 DSH 侧栏上传图片并通过受控接口读取资源', async () => {
    const base = await startApi()
    const created = await requestJson(`${base}/weibai-api/notes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '带图笔记', content: '初始正文' })
    })
    const noteId = created.data.note.id as string
    const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2O9sAAAAASUVORK5CYII='
    const uploaded = await requestJson(`${base}/weibai-api/notes/${noteId}/image`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dataBase64: pngBase64, ext: 'png' })
    })
    expect(uploaded.status).toBe(201)
    expect(uploaded.data.url).toBe(`/weibai-api/notes/${noteId}/assets/${uploaded.data.file}`)
    expect(uploaded.data.relativeUrl).toMatch(/^\.\/.+\.assets\/.*\.png$/)

    const saved = await requestJson(`${base}/weibai-api/notes/${noteId}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: `# 带图\n\n![图片](${uploaded.data.relativeUrl})` })
    })
    expect(saved.data.note.content).toContain(uploaded.data.relativeUrl)

    const asset = await fetch(`${base}${uploaded.data.url}`)
    expect(asset.status).toBe(200)
    expect(asset.headers.get('content-type')).toBe('image/png')
    expect(asset.headers.get('x-content-type-options')).toBe('nosniff')
    const bytes = Buffer.from(await asset.arrayBuffer())
    expect(bytes.equals(Buffer.from(pngBase64, 'base64'))).toBe(true)

    const rejected = await requestJson(`${base}/weibai-api/notes/${noteId}/image`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dataBase64: pngBase64, ext: 'exe' })
    })
    expect(rejected.status).toBe(400)
    const traversal = await requestJson(`${base}/weibai-api/notes/${noteId}/assets/..%2F..%2Ftodos.json`)
    expect([400, 404]).toContain(traversal.status)
  })

  it('reads local Weibai skin and theme preferences', async () => {
    const base = await startApi({ skin: 'fluorite', theme: 'night' })
    const overview = await requestJson(base + '/weibai-api/overview')
    expect(overview.status).toBe(200)
    expect(overview.data.appearance).toEqual({ skin: 'fluorite', theme: 'night' })
    const mistBase = await startApi({ skin: 'mist', theme: 'day' })
    const mistOverview = await requestJson(mistBase + '/weibai-api/overview')
    expect(mistOverview.data.appearance).toEqual({ skin: 'mist', theme: 'day' })
  })
  it("forwards baseUpdatedAt and rejects stale note saves with 409", async () => {
    const base = await startApi()
    const created = await requestJson(`${base}/weibai-api/notes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "并发笔记", content: "初始正文" })
    })
    expect(created.status).toBe(201)
    const note = created.data.note as { id: string; updatedAt: number }

    const stale = await requestJson(`${base}/weibai-api/notes/${note.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "旧稿", content: "不应覆盖", baseUpdatedAt: note.updatedAt - 1 })
    })
    expect(stale.status).toBe(409)
    expect(stale.data.error).toContain("外部修改")
    const unchanged = await requestJson(`${base}/weibai-api/notes/${note.id}`)
    expect(unchanged.data.note.content).toBe("初始正文")
    expect(unchanged.data.note.title).toBe("并发笔记")

    const saved = await requestJson(`${base}/weibai-api/notes/${note.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "新稿", content: "v2", baseUpdatedAt: note.updatedAt })
    })
    expect(saved.status).toBe(200)
    expect(saved.data.note.content).toBe("v2")
    expect(saved.data.note.updatedAt).toBeGreaterThanOrEqual(note.updatedAt)

    const invalid = await requestJson(`${base}/weibai-api/notes/${note.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: "v3", baseUpdatedAt: "not-a-number" })
    })
    expect(invalid.status).toBe(400)
  })

  it('supports planned/deadline times, optimistic version checks and trash restore', async () => {
    const base = await startApi()
    const scheduledFor = new Date(2026, 11, 15, 0, 0, 0, 0).getTime()
    const dueAt = new Date(2026, 11, 16, 23, 59, 59, 999).getTime()
    const created = await requestJson(base + '/weibai-api/todos', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: '分开计划与截止',
        scheduledFor,
        scheduledAllDay: true,
        dueAt,
        dueAllDay: true,
        priority: 2,
        noteId: 'note-1',
        remindAt: dueAt - 60_000
      })
    })
    expect(created.status).toBe(201)
    expect(created.data.todo).toMatchObject({
      scheduledFor,
      scheduledAllDay: true,
      dueAt,
      dueAllDay: true,
      priority: 2,
      noteId: 'note-1',
      version: 1
    })
    const id = created.data.todo.id as string

    const done = await requestJson(base + '/weibai-api/todos/' + id + '/status', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'done', expectedVersion: 1 })
    })
    expect(done.status).toBe(200)
    expect(done.data.todo.status).toBe('done')
    expect(done.data.todo.completedAt).toBeTypeOf('number')
    expect(done.data.todo.version).toBe(2)

    const stale = await requestJson(base + '/weibai-api/todos/' + id + '/status', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'pending', expectedVersion: 1 })
    })
    expect(stale.status).toBe(409)

    const deleted = await requestJson(base + '/weibai-api/todos/' + id + '/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}'
    })
    expect(deleted.data.trashed).toBe(true)
    const overview = await requestJson(base + '/weibai-api/overview')
    expect(overview.data.todos).toHaveLength(0)
    const restored = await requestJson(base + '/weibai-api/todos/' + id + '/restore', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}'
    })
    expect(restored.status).toBe(200)
    expect(restored.data.restored).toBe(true)
    const after = await requestJson(base + '/weibai-api/overview')
    expect(after.data.todos).toHaveLength(1)
  })

  it('未知内部错误返回通用消息，不向客户端泄露绝对路径', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-api-error-'))
    roots.push(root)
    const runtime = new WeibaiRuntime({ dataDir: root })
    runtimes.push(runtime)
    runtime.getVault = async () => {
      throw new Error('EACCES: open C:\\Users\\private\\vault\\secret.md')
    }
    const handler = createWeibaiApiHandler(runtime)
    const server = createServer((req, res) => { void handler(req, res) })
    servers.push(server)
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('no port')
    const result = await requestJson(`http://127.0.0.1:${address.port}/weibai-api/notes/nt_missing`)
    expect(result.status).toBe(500)
    expect(result.data.error).toBe('内部错误')
  })
})
