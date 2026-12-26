import { describe, expect, it } from 'vitest'
import type { NoteMeta, NoteRecord, NoteTrashItem } from '../shared/notes'
import type { Todo } from '../shared/todo'
import type { SyncReceiptView } from '../shared/sync'
import {
  buildNoteDraft,
  buildTodoDraft,
  classifyTodo,
  collectSyncRows,
  countSyncRows,
  noteRevision,
  normalizeTopicIdentity,
  startOfLocalDay,
  taskDueMs,
  todoRevision
} from './sync-policy'

const NOW = new Date(2026, 5, 15, 10, 30, 0).getTime()
const TODAY = startOfLocalDay(NOW)
const HOUR = 3_600_000

function task(overrides: Partial<Extract<Todo, { kind: 'task' }>> = {}): Todo {
  return {
    id: 'todo_task',
    kind: 'task',
    title: '交报告',
    description: '本周内完成',
    status: 'pending',
    priority: 2,
    attachments: [],
    source: 'manual',
    createdAt: NOW - HOUR,
    updatedAt: NOW - HOUR,
    version: 1,
    dueAt: TODAY + 2 * HOUR,
    ...overrides
  }
}

function event(overrides: Partial<Extract<Todo, { kind: 'event' }>> = {}): Todo {
  return {
    id: 'todo_event',
    kind: 'event',
    title: '开会',
    description: '同步进展',
    status: 'pending',
    priority: 1,
    attachments: [],
    source: 'manual',
    createdAt: NOW - HOUR,
    updatedAt: NOW - HOUR,
    version: 1,
    startAt: TODAY + HOUR,
    endAt: TODAY + 2 * HOUR,
    ...overrides
  }
}

function noteMeta(overrides: Partial<NoteMeta> = {}): NoteMeta {
  return {
    id: 'note_1',
    title: '一篇笔记',
    folder: '产品',
    file: '产品/一篇笔记.md',
    excerpt: '摘要',
    createdAt: NOW - HOUR,
    updatedAt: NOW - HOUR,
    hasImage: false,
    thumbnailUrl: null,
    tags: ['设计'],
    aliases: [],
    ...overrides
  }
}

function note(overrides: Partial<NoteRecord> = {}): NoteRecord {
  return {
    ...noteMeta(),
    content: '# 一篇笔记\n\n正文',
    properties: { tags: ['设计'], mood: 'calm' },
    ...overrides
  }
}

describe('云端同步本地筛选与字段矩阵', () => {
  it('Task 以计划日或截止日的较晚者决定是否纳入；已同步后过期保留云端版本', () => {
    expect(classifyTodo(task({ scheduledFor: TODAY - HOUR, dueAt: TODAY + HOUR }), { todayStart: TODAY, linked: false }).sync).toBe(true)
    expect(classifyTodo(task({ scheduledFor: TODAY + HOUR, dueAt: TODAY - HOUR }), { todayStart: TODAY, linked: false }).sync).toBe(true)
    const past = classifyTodo(task({ scheduledFor: TODAY - 2 * HOUR, dueAt: TODAY - HOUR }), { todayStart: TODAY, linked: false })
    expect(past).toEqual({ sync: false, reason: '日期早于今天' })
    const linkedPast = classifyTodo(task({ scheduledFor: TODAY - 2 * HOUR, dueAt: TODAY - HOUR }), { todayStart: TODAY, linked: true })
    expect(linkedPast.reason).toBe('日期已早于今天，保留云端版本')
    expect(classifyTodo(task({ dueAt: undefined, scheduledFor: undefined }), { todayStart: TODAY, linked: false }).reason).toBe('无日期，不在同步范围')
  })

  it('新待办只有 pending 且在日期范围内；已同步后完成/取消走回写路径', () => {
    expect(classifyTodo(task({ status: 'done' }), { todayStart: TODAY, linked: false })).toEqual({ sync: false, reason: '已完成或已取消' })
    expect(classifyTodo(event({ status: 'cancelled' }), { todayStart: TODAY, linked: false }).sync).toBe(false)
    expect(classifyTodo(task({ status: 'done', dueAt: TODAY - HOUR }), { todayStart: TODAY, linked: true }).sync).toBe(true)
    expect(classifyTodo(event({ status: 'done', startAt: TODAY - HOUR }), { todayStart: TODAY, linked: true }).sync).toBe(true)
    expect(classifyTodo(event({ status: 'cancelled', startAt: TODAY - HOUR }), { todayStart: TODAY, linked: true })).toEqual({ sync: true })
    expect(classifyTodo(task({ status: 'cancelled' }), { todayStart: TODAY, linked: true })).toEqual({ sync: true, unsupportedTaskCancel: true })
    expect(classifyTodo(task({ deletedAt: NOW }), { todayStart: TODAY, linked: true }).reason).toBe('在回收站')
  })

  it('Task 的 dueAt 优先，只有 scheduledFor 时作为云端 due；scheduledFor 与 dueAt 并存时仅本地', () => {
    const both = buildTodoDraft(task({ scheduledFor: TODAY + 5 * HOUR, dueAt: TODAY + 2 * HOUR }), { timeZone: 'Asia/Shanghai' })
    expect(both.payload).toMatchObject({ kind: 'task', due_at: TODAY + 2 * HOUR, status: 'pending', force: false })
    const onlyScheduled = buildTodoDraft(task({ scheduledFor: TODAY + 5 * HOUR, dueAt: undefined }), { timeZone: 'Asia/Shanghai' })
    expect(onlyScheduled.payload.due_at).toBe(TODAY + 5 * HOUR)
    expect(taskDueMs(task({ scheduledFor: TODAY + 5 * HOUR, dueAt: TODAY + 2 * HOUR }) as Extract<Todo, { kind: 'task' }>)).toBe(TODAY + 2 * HOUR)

    const before = todoRevision(task({ scheduledFor: TODAY + 5 * HOUR, dueAt: TODAY + 2 * HOUR }))
    const changedLocalOnly = todoRevision(task({ scheduledFor: TODAY + 9 * HOUR, dueAt: TODAY + 2 * HOUR, priority: 0, remindAt: NOW, recurrence: { frequency: 'daily', interval: 1 } }))
    expect(changedLocalOnly).toBe(before)
    expect(todoRevision(task({ dueAt: TODAY + 3 * HOUR }))).not.toBe(before)
    expect(todoRevision(task({ status: 'done' }))).not.toBe(before)
  })

  it('Event 只同步基础字段，取消状态可上传；本地优先级/提醒不改变 revision', () => {
    const draft = buildTodoDraft(event(), { timeZone: 'Asia/Shanghai' })
    expect(draft.payload).toMatchObject({
      kind: 'event',
      local_id: 'todo_event',
      title: '开会',
      description: '同步进展',
      status: 'pending',
      start_at: TODAY + HOUR,
      end_at: TODAY + 2 * HOUR,
      timezone: 'Asia/Shanghai',
      force: false
    })
    const base = todoRevision(event())
    expect(todoRevision(event({ priority: 3, remindAt: NOW, attachments: [{ id: 'a', file: 'x', addedAt: NOW }] }))).toBe(base)
    expect(todoRevision(event({ status: 'cancelled' }))).not.toBe(base)
  })

  it('笔记只以标题、正文、目录和规范化话题计算 revision；自定义属性、别名、标签顺序不触发待同步', () => {
    const base = noteRevision(note())
    expect(noteRevision(note({ properties: { mood: 'changed', custom: 1 }, aliases: ['别名'] }))).toBe(base)
    expect(noteRevision(note({ tags: ['健康', '设计'] }))).toBe(noteRevision(note({ tags: ['设计', '健康'] })))
    expect(noteRevision(note({ title: '改标题' }))).not.toBe(base)
    expect(noteRevision(note({ content: '正文改了' }))).not.toBe(base)
    expect(noteRevision(note({ folder: '其他' }))).not.toBe(base)
    expect(normalizeTopicIdentity('  Design  System ')).toBe('design-system')
  })

  it('笔记 Payload 保留原始标签交给云端归并；本地图片笔记在行推导中被排除', () => {
    const draft = buildNoteDraft(note({ folder: '', tags: ['设计', '产品设计'], content: '正文内容' }))
    expect(draft.context).toBe('未分类')
    expect(draft.payload).toMatchObject({ local_id: 'note_1', title: '一篇笔记', content: '正文内容', folder: '', topics: ['设计', '产品设计'], force: false })

    const { rows } = collectSyncRows({
      todos: [],
      activeNotes: [note({ hasImage: true })],
      trashNotes: [],
      receipts: {},
      todayStart: TODAY
    })
    expect(rows[0]).toMatchObject({ status: '不同步', reason: '含本地图片，暂不支持' })
    expect(countSyncRows(rows)).toEqual({ pendingTodos: 0, pendingNotes: 0, attention: 0 })
  })

  it('回执状态矩阵：尚未同步 / 已同步 / 本地有修改 / 需处理 / 已停止 / 云端修改仍显示已同步', () => {
    const current = note()
    const revision = noteRevision(current)
    const baseReceipt: SyncReceiptView = { uploadedRevision: revision, uploadedAt: NOW - HOUR }

    const pending = collectSyncRows({ todos: [], activeNotes: [note({ content: '新内容' })], trashNotes: [], receipts: { 'note:note_1': baseReceipt }, todayStart: TODAY }).rows[0]!
    expect(pending.status).toBe('待同步')
    expect(pending.reason).toContain('本地有修改 · 上次同步')

    const fresh = collectSyncRows({ todos: [], activeNotes: [current], trashNotes: [], receipts: {}, todayStart: TODAY }).rows[0]!
    expect(fresh.status).toBe('待同步')
    expect(fresh.reason).toBe('尚未同步')

    const synced = collectSyncRows({ todos: [], activeNotes: [current], trashNotes: [], receipts: { 'note:note_1': { ...baseReceipt, remoteChanged: true } }, todayStart: TODAY }).rows[0]!
    expect(synced.status).toBe('已同步')
    expect(synced.receipt?.remoteChanged).toBe(true)

    const conflict = collectSyncRows({ todos: [], activeNotes: [current], trashNotes: [], receipts: { 'note:note_1': { ...baseReceipt, issue: 'conflict', issueMessage: '两端都改过' } }, todayStart: TODAY }).rows[0]!
    expect(conflict.status).toBe('需处理')
    expect(conflict.reason).toBe('两端都改过')

    const stopped = collectSyncRows({ todos: [], activeNotes: [current], trashNotes: [], receipts: { 'note:note_1': { ...baseReceipt, stopped: true } }, todayStart: TODAY }).rows[0]!
    expect(stopped.status).toBe('不同步')
    expect(stopped.reason).toBe('已停止同步，保留云端版本')
  })

  it('回收站中的待办和笔记只进入不同步分组，不产生上传草稿', () => {
    const trashedTodo = task({ deletedAt: NOW })
    const trashNote: NoteTrashItem = { id: 'note_trash', title: '旧笔记', folder: '', deletedAt: NOW, file: 'x.md' }
    const collected = collectSyncRows({
      todos: [trashedTodo],
      activeNotes: [],
      trashNotes: [trashNote],
      receipts: {},
      todayStart: TODAY
    })
    expect(collected.rows.map((row) => [row.id, row.status, row.reason])).toEqual([
      ['todo:todo_task', '不同步', '在回收站'],
      ['note:note_trash', '不同步', '在回收站']
    ])
    expect(collected.drafts.size).toBe(0)
  })

  it('同步中标记只落在当前条目；计数区分待办和笔记', () => {
    const collected = collectSyncRows({
      todos: [task(), event({ id: 'todo_event' })],
      activeNotes: [note(), note({ ...noteMeta({ id: 'note_2', title: '第二篇' }) })],
      trashNotes: [],
      receipts: {},
      todayStart: TODAY,
      currentId: 'note:note_1'
    })
    expect(collected.rows.find((row) => row.id === 'note:note_1')?.status).toBe('同步中')
    expect(collected.rows.find((row) => row.id === 'todo:todo_event')?.status).toBe('待同步')
    expect(countSyncRows(collected.rows)).toEqual({ pendingTodos: 2, pendingNotes: 1, attention: 0 })
  })
})