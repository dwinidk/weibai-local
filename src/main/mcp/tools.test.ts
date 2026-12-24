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
    expect(textOf(result)).toContain('任务是计划/截止时间模型')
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

describe('AI 待办契约 MCP', () => {
  it('不传条件时返回全部未完成，而不是只返回今天；keyword 可跨日期搜索', async () => {
    const undated = await handlers.createTodo({ kind: 'task', title: '收集箱 alpha' })
    expect(undated.isError).not.toBe(true)
    const future = await handlers.createTodo({
      kind: 'task',
      title: '未来的 beta',
      scheduledFor: '2026-12-20'
    })
    expect(future.isError).not.toBe(true)
    await handlers.createTodo({
      kind: 'task',
      title: '今天的 gamma',
      dueAt: '2026-12-10T18:00:00+08:00'
    })

    const listed = jsonOf<{
      view: string
      total: number
      count: number
      timezone: string
      now: string
      todos: Array<{ title: string; scheduledFor?: string; displayState: string }>
    }>(await handlers.listTodos({}))
    expect(listed.view).toBe('open')
    expect(listed.total).toBe(3)
    expect(listed.count).toBe(3)
    expect(listed.now).toContain('2026-12-10T12:00:00')
    expect(listed.timezone.length).toBeGreaterThan(0)
    expect(listed.todos.map((todo) => todo.title).sort()).toEqual(['今天的 gamma', '未来的 beta', '收集箱 alpha'].sort())
    expect(listed.todos.find((todo) => todo.title === '未来的 beta')?.scheduledFor).toBe('2026-12-20')

    const searched = jsonOf<{ total: number; todos: Array<{ title: string }> }>(
      await handlers.listTodos({ keyword: 'alpha' })
    )
    expect(searched.total).toBe(1)
    expect(searched.todos[0]?.title).toBe('收集箱 alpha')
  })

  it('支持各语义视图、概览、按 id 读取与回收站恢复', async () => {
    const overdue = await handlers.createTodo({ kind: 'task', title: '逾期', dueAt: '2026-12-09T18:00:00+08:00' })
    const overdueId = jsonOf<{ todo: { id: string } }>(overdue).todo.id
    await handlers.createTodo({ kind: 'task', title: '今天', scheduledFor: '2026-12-10' })
    await handlers.createTodo({ kind: 'task', title: '以后', scheduledFor: '2026-12-11' })
    await handlers.createTodo({ kind: 'task', title: '收集箱' })

    const overview = jsonOf<Record<string, number>>(await handlers.getOverview())
    expect(overview.open).toBe(4)
    expect(overview.inbox).toBe(1)
    expect(overview.overdue).toBeGreaterThanOrEqual(1)
    expect(overview.trash).toBe(0)

    const overdueList = jsonOf<{ todos: Array<{ id: string; displayState: string; isOverdue: boolean }> }>(
      await handlers.listTodos({ view: 'overdue' })
    )
    expect(overdueList.todos.some((todo) => todo.id === overdueId && todo.displayState === 'overdue' && todo.isOverdue)).toBe(true)

    const got = jsonOf<{ todo: { id: string; title: string } }>(await handlers.getTodo({ id: overdueId }))
    expect(got.todo.title).toBe('逾期')

    await handlers.deleteTodo({ id: overdueId })
    const missing = await handlers.getTodo({ id: overdueId })
    expect(missing.isError).toBe(true)
    expect(textOf(missing)).toContain('回收站')
    const inTrash = jsonOf<{ total: number }>(await handlers.listTodos({ view: 'trash' }))
    expect(inTrash.total).toBe(1)
    const restored = jsonOf<{ restored: boolean; todo: { id: string; deletedAt?: string } }>(
      await handlers.restoreTodo({ id: overdueId })
    )
    expect(restored.restored).toBe(true)
    expect(restored.todo.deletedAt).toBeUndefined()
  })

  it('支持幂等键、null 清空、版本冲突返回最新快照', async () => {
    const first = await handlers.createTodo({
      kind: 'task',
      title: '幂等任务',
      scheduledFor: '2026-12-12',
      dueAt: '2026-12-13',
      priority: 3,
      idempotencyKey: 'create-001'
    })
    const created = jsonOf<{ todo: { id: string; version: number; priority: number; scheduledFor?: string; dueAt?: string } }>(first).todo
    const retry = jsonOf<{ todo: { id: string } }>(
      await handlers.createTodo({ kind: 'task', title: '幂等任务', idempotencyKey: 'create-001' })
    )
    expect(retry.todo.id).toBe(created.id)
    expect(created.priority).toBe(3)
    expect(created.scheduledFor).toBe('2026-12-12')
    expect(created.dueAt).toBe('2026-12-13')

    const updated = jsonOf<{ todo: { version: number; dueAt?: string; scheduledFor?: string } }>(
      await handlers.updateTodo({
        id: created.id,
        expectedVersion: created.version,
        dueAt: null,
        scheduledFor: null
      })
    )
    expect(updated.todo.version).toBe(created.version + 1)
    expect(updated.todo.dueAt).toBeUndefined()
    expect(updated.todo.scheduledFor).toBeUndefined()

    const conflict = await handlers.updateTodo({
      id: created.id,
      expectedVersion: created.version,
      title: '旧版本覆盖'
    })
    expect(conflict.isError).toBe(true)
    const conflictPayload = jsonOf<{ code: string; latest: { title: string; version: number } }>(conflict)
    expect(conflictPayload.code).toBe('conflict')
    expect(conflictPayload.latest.title).toBe('幂等任务')
    expect(conflictPayload.latest.version).toBe(updated.todo.version)
  })

  it('支持优先级、一层子任务、关联笔记、提醒与简单重复', async () => {
    const parentResult = await handlers.createTodo({
      kind: 'task',
      title: '准备发布',
      priority: 2,
      noteId: 'note-abc',
      remindAt: '2026-12-10T11:30:00+08:00'
    })
    const parent = jsonOf<{ todo: { id: string; priority: number; noteId?: string; remindAt?: string; version: number } }>(parentResult).todo
    expect(parent.priority).toBe(2)
    expect(parent.noteId).toBe('note-abc')
    expect(parent.remindAt).toContain('2026-12-10T11:30:00')

    const childResult = await handlers.createTodo({
      kind: 'task',
      title: '检查清单',
      parentId: parent.id
    })
    const child = jsonOf<{ todo: { id: string; parentId?: string; title: string } }>(childResult).todo
    expect(child.parentId).toBe(parent.id)

    const grandChild = await handlers.createTodo({
      kind: 'task',
      title: '不允许的二级子任务',
      parentId: child.id
    })
    expect(grandChild.isError).toBe(true)

    const recurringResult = await handlers.createTodo({
      kind: 'task',
      title: '每日站会',
      scheduledFor: '2026-12-10',
      recurrence: { frequency: 'daily', interval: 1 }
    })
    const recurring = jsonOf<{ todo: { id: string; recurrence?: unknown } }>(recurringResult).todo
    expect(recurring.recurrence).toEqual({ frequency: 'daily', interval: 1 })
    await handlers.setStatus({ id: recurring.id, status: 'done' })
    const open = jsonOf<{ todos: Array<{ title: string; status: string; id: string }> }>(
      await handlers.listTodos({ view: 'open' })
    )
    expect(open.todos.some((todo) => todo.title === '每日站会' && todo.id !== recurring.id)).toBe(true)
  })
})

describe('默认视图与全天语义', () => {
  it('显式 status=done 或 cancelled 不会被默认 open 视图过滤', async () => {
    const made = jsonOf<{ todo: { id: string } }>(
      await handlers.createTodo({ kind: 'task', title: '要完成的任务' })
    )
    await handlers.setStatus({ id: made.todo.id, status: 'done' })
    const done = jsonOf<{ total: number; todos: Array<{ title: string; completedAt?: string }> }>(
      await handlers.listTodos({ status: 'done' })
    )
    expect(done.total).toBe(1)
    expect(done.todos[0]?.title).toBe('要完成的任务')
    expect(done.todos[0]?.completedAt).toBeTruthy()
  })

  it('仅日期的截止日到当天结束前不算逾期', async () => {
    const created = jsonOf<{ todo: { id: string; dueAt?: string; isOverdue: boolean } }>(
      await handlers.createTodo({ kind: 'task', title: '当天截止', dueAt: '2026-12-10' })
    )
    expect(created.todo.dueAt).toBe('2026-12-10')
    expect(created.todo.isOverdue).toBe(false)
    const fetched = jsonOf<{ todo: { dueAt?: string; isOverdue: boolean; displayState: string } }>(
      await handlers.getTodo({ id: created.todo.id })
    )
    expect(fetched.todo.dueAt).toBe('2026-12-10')
    expect(fetched.todo.isOverdue).toBe(false)
    expect(fetched.todo.displayState).toBe('pending')
  })
})

describe('批量接口与高级筛选排序', () => {
  it('batch_create_todos 原子创建、幂等复用，且失败整批回滚', async () => {
    const created = jsonOf<{
      createdCount: number
      deduplicatedCount: number
      items: Array<{ index: number; created: boolean; todo: { id: string; title: string; status: string } }>
    }>(
      await handlers.batchCreateTodos({
        todos: [
          {
            kind: 'task',
            title: '批量任务 A',
            priority: 3,
            noteId: 'note-batch',
            remindAt: '2026-12-10T11:30:00+08:00',
            dueAt: '2026-12-10',
            idempotencyKey: 'batch-mcp-a'
          },
          {
            kind: 'task',
            title: '批量任务 B',
            dueAt: '2026-12-11',
            recurrence: { frequency: 'daily', interval: 1 }
          },
          {
            kind: 'task',
            title: '批量任务 A 重复',
            dueAt: '2026-12-10',
            idempotencyKey: 'batch-mcp-a'
          }
        ]
      })
    )
    expect(created.createdCount).toBe(2)
    expect(created.deduplicatedCount).toBe(1)
    expect(created.items).toHaveLength(3)
    expect(created.items[2]?.todo.id).toBe(created.items[0]?.todo.id)
    expect(store.list()).toHaveLength(2)

    const bad = await handlers.batchCreateTodos({
      todos: [
        { kind: 'task', title: '不应落盘的合法项' },
        { kind: 'task', title: '坏父任务', parentId: 'missing-parent' }
      ]
    })
    expect(bad.isError).toBe(true)
    expect(store.list()).toHaveLength(2)

    const filtered = jsonOf<{ total: number; todos: Array<{ title: string }> }>(
      await handlers.listTodos({
        noteId: 'note-batch',
        hasReminder: true,
        sort: 'priority',
        order: 'desc'
      })
    )
    expect(filtered.total).toBe(1)
    expect(filtered.todos[0]?.title).toBe('批量任务 A')
    const multiPriority = jsonOf<{ total: number; todos: Array<{ title: string }> }>(
      await handlers.listTodos({ priorities: [2, 3] })
    )
    expect(multiPriority.total).toBe(1)
    expect(multiPriority.todos[0]?.title).toBe('批量任务 A')
    const recurring = jsonOf<{ total: number; todos: Array<{ title: string }> }>(
      await handlers.listTodos({ recurring: true })
    )
    expect(recurring.total).toBe(1)
    expect(recurring.todos[0]?.title).toBe('批量任务 B')
    const sorted = jsonOf<{ todos: Array<{ title: string }> }>(
      await handlers.listTodos({ status: 'pending', sort: 'due', order: 'asc' })
    )
    expect(sorted.todos.map((todo) => todo.title)).toEqual(['批量任务 A', '批量任务 B'])
  })

  it('batch_update_todos 支持批量完成与逐项部分成功，batch_delete_todos 批量移入回收站', async () => {
    const created = jsonOf<{ items: Array<{ todo: { id: string } }> }>(
      await handlers.batchCreateTodos({
        todos: [
          { kind: 'task', title: '待完成 1', priority: 1 },
          { kind: 'task', title: '待完成 2', priority: 2 }
        ]
      })
    )
    const firstId = created.items[0]!.todo.id
    const secondId = created.items[1]!.todo.id
    const updated = jsonOf<{
      total: number
      succeeded: number
      failed: number
      results: Array<{ id: string; ok: boolean; code?: string; todo?: { status: string; priority: number } }>
    }>(
      await handlers.batchUpdateTodos({
        updates: [
          { id: firstId, status: 'done' },
          { id: secondId, priority: 3, scheduledFor: '2026-12-12' },
          { id: 'missing-id', title: '不会成功' }
        ]
      })
    )
    expect(updated.total).toBe(3)
    expect(updated.succeeded).toBe(2)
    expect(updated.failed).toBe(1)
    expect(updated.results[0]?.todo?.status).toBe('done')
    expect(updated.results[1]?.todo?.priority).toBe(3)
    expect(updated.results[2]).toMatchObject({ ok: false, code: 'not_found' })

    const deleted = jsonOf<{ succeeded: number; failed: number }>(
      await handlers.batchDeleteTodos({ ids: [firstId, secondId, 'missing-id'] })
    )
    expect(deleted.succeeded).toBe(2)
    expect(deleted.failed).toBe(1)
    const trash = jsonOf<{ total: number }>(await handlers.listTodos({ view: 'trash' }))
    expect(trash.total).toBe(2)
  })
})

describe('列表响应详略', () => {
  it('默认 full；detail=brief 省略描述与附件数组但保留版本、日期与优先级', async () => {
    await handlers.createTodo({
      kind: 'task',
      title: '省上下文的待办',
      description: '这是一段很长很长、列表概览时不需要的备注',
      priority: 3,
      dueAt: '2026-12-12',
      scheduledFor: '2026-12-11'
    })
    const brief = jsonOf<{ detail: string; todos: Array<Record<string, unknown>> }>(
      await handlers.listTodos({ detail: 'brief' })
    )
    expect(brief.detail).toBe('brief')
    expect(brief.todos).toHaveLength(1)
    expect(brief.todos[0]).toMatchObject({
      title: '省上下文的待办',
      priority: 3,
      version: 1,
      scheduledFor: '2026-12-11',
      dueAt: '2026-12-12',
      attachmentCount: 0
    })
    expect(brief.todos[0]).not.toHaveProperty('description')
    expect(brief.todos[0]).not.toHaveProperty('attachments')
    expect(brief.todos[0]).not.toHaveProperty('createdAt')
    expect(JSON.stringify(brief).length).toBeLessThan(500)

    const full = jsonOf<{ detail: string; todos: Array<Record<string, unknown>> }>(
      await handlers.listTodos({})
    )
    expect(full.detail).toBe('full')
    expect(full.todos[0]).toHaveProperty('description', '这是一段很长很长、列表概览时不需要的备注')
    expect(full.todos[0]).toHaveProperty('attachments')
    expect(full.todos[0]).toHaveProperty('createdAt')
  })
})
