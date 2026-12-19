import { createServer, type Server } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createWeibaiApiHandler } from './http'
import { WeibaiRuntime } from './runtime'

const roots: string[] = []
const servers: Server[] = []
const runtimes: WeibaiRuntime[] = []

async function startApi(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'weibai-api-'))
  roots.push(root)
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

    const createdTodo = await requestJson(`${base}/weibai-api/todos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '来自侧栏的待办' })
    })
    expect(createdTodo.status).toBe(201)
    expect(createdTodo.data.todo.title).toBe('来自侧栏的待办')
    expect(createdTodo.data.todo.dueAt).toBeTypeOf('number')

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
})
