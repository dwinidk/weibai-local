import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { TodoStore } from '../../core/store'
import { formatLocalIso } from './time-args'
import { createToolHandlers, type TodoToolHandlers } from './tools'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)
const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime()

let root: string
let store: TodoStore
let handlers: TodoToolHandlers
let activityCount: number
let pngPath: string

function localIso(month: number, day: number, hour: number, minute: number): string {
  return formatLocalIso(new Date(2026, month - 1, day, hour, minute, 0, 0).getTime())
}

function textOf(result: CallToolResult): string {
  return result.content.find((item) => item.type === 'text')?.text ?? ''
}

function jsonOf<T>(result: CallToolResult): T {
  return JSON.parse(textOf(result)) as T
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'weibai-tools-'))
  store = new TodoStore(join(root, 'data'))
  await store.init()
  activityCount = 0
  handlers = createToolHandlers(store, {
    now: () => NOW,
    onActivity: () => {
      activityCount += 1
    }
  })
  pngPath = join(root, 'sample.png')
  await writeFile(pngPath, PNG)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('待办 MCP 工具', () => {
  it('创建校验失败时回滚已经复制的附件', async () => {
    const result = await handlers.createTodo({
      kind: 'event',
      title: '跨天会议',
      startAt: localIso(12, 10, 23, 30),
      endAt: localIso(12, 11, 0, 30),
      attachments: [pngPath]
    })

    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain('事件不能跨天')
    expect(await readdir(store.imagesDir)).toEqual([])
    expect(store.list()).toEqual([])
    expect(activityCount).toBe(0)
  })

  it('更新校验失败时不会留下替换用的孤儿附件', async () => {
    const created = await handlers.createTodo({
      kind: 'task',
      title: '原始任务',
      dueAt: localIso(12, 10, 18, 0)
    })
    const id = jsonOf<{ todo: { id: string } }>(created).todo.id

    const result = await handlers.updateTodo({
      id,
      title: '不应写入',
      startAt: localIso(12, 10, 9, 0),
      attachments: [pngPath]
    })

    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain('任务是截止时间模型')
    expect(await readdir(store.imagesDir)).toEqual([])
    expect(store.get(id)?.title).toBe('原始任务')
  })

  it('成功提交后保留附件，并可整体替换为空', async () => {
    const created = await handlers.createTodo({
      kind: 'task',
      title: '带附件任务',
      dueAt: localIso(12, 10, 18, 0),
      attachments: [pngPath]
    })
    expect(created.isError).not.toBe(true)
    const todo = jsonOf<{ todo: { id: string; attachments: { file: string }[] } }>(created).todo
    expect(todo.attachments).toHaveLength(1)
    const relative = todo.attachments[0]!.file
    expect(await readdir(store.imagesDir)).toEqual([basename(relative)])
    expect(await readFile(join(store.dataDir, relative))).toEqual(PNG)

    const cleared = await handlers.updateTodo({ id: todo.id, attachments: [] })
    expect(cleared.isError).not.toBe(true)
    expect(store.get(todo.id)?.attachments).toEqual([])
    expect(await readdir(store.imagesDir)).toEqual([])
  })
})
