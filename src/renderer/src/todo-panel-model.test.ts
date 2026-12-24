import { describe, expect, it } from 'vitest'
import type { EventTodo, TaskTodo } from '../../core/schema'
import {
  buildDatePatch,
  matchesQuery,
  newTaskInput,
  panelDateForTodo,
  toPanelTodo
} from './todo-panel-model'

const at = (month: number, day: number, hour = 0, minute = 0): number =>
  new Date(2026, month - 1, day, hour, minute, 0, 0).valueOf()

function task(extra: Partial<TaskTodo> = {}): TaskTodo {
  return {
    id: 't1',
    kind: 'task',
    title: '写报告',
    description: '先整理数据',
    status: 'pending',
    priority: 0,
    attachments: [],
    source: 'manual',
    createdAt: 1,
    updatedAt: 1,
    version: 1,
    ...extra
  }
}

function event(extra: Partial<EventTodo> = {}): EventTodo {
  return {
    id: 'e1',
    kind: 'event',
    title: '评审',
    description: '会议室 A',
    status: 'pending',
    priority: 0,
    attachments: [],
    source: 'manual',
    createdAt: 1,
    updatedAt: 1,
    version: 1,
    startAt: at(12, 23, 9),
    endAt: at(12, 23, 10),
    ...extra
  }
}

describe('todo panel model', () => {
  it('优先显示计划日，其次截止日；无日期进入收集箱', () => {
    expect(panelDateForTodo(task({ scheduledFor: at(12, 23, 8), dueAt: at(12, 24, 18) }))).toBe('2026-12-23')
    expect(panelDateForTodo(task({ dueAt: at(12, 24, 18) }))).toBe('2026-12-24')
    expect(panelDateForTodo(task())).toBe('')
    expect(panelDateForTodo(event())).toBe('2026-12-23')
  })

  it('映射备注、完成、回收站和事件时间段', () => {
    const pending = toPanelTodo(task())
    expect(pending).toMatchObject({
      title: '写报告',
      notes: '先整理数据',
      detail: '先整理数据',
      date: '',
      done: false,
      trashed: false
    })
    expect(toPanelTodo(task({ status: 'done' })).done).toBe(true)
    expect(toPanelTodo(task({ status: 'cancelled' })).detail).toContain('已取消')
    expect(toPanelTodo(task({ deletedAt: 123 })).trashed).toBe(true)
    expect(toPanelTodo(event()).detail).toBe('09:00–10:00 · 会议室 A')
  })

  it('新建任务：有日期写计划日全天，无日期保持空', () => {
    expect(newTaskInput('买牛奶', '', '')).toEqual({
      kind: 'task',
      title: '买牛奶',
      description: ''
    })
    expect(newTaskInput('买牛奶', '低脂', '2026-12-24')).toEqual({
      kind: 'task',
      title: '买牛奶',
      description: '低脂',
      scheduledFor: at(12, 24),
      scheduledAllDay: true
    })
  })

  it('编辑安排日期时保留隐藏字段和原有时间语义', () => {
    expect(buildDatePatch(task({ scheduledFor: at(12, 23, 8), dueAt: at(12, 25, 18) }), '2026-12-23')).toEqual({})
    expect(buildDatePatch(task({ scheduledFor: at(12, 21, 14, 30) }), '2026-12-23')).toEqual({
      scheduledFor: at(12, 23, 14, 30),
      scheduledAllDay: false
    })
    expect(buildDatePatch(task({ scheduledFor: at(12, 21), scheduledAllDay: true }), '2026-12-23')).toEqual({
      scheduledFor: at(12, 23),
      scheduledAllDay: true
    })
    expect(buildDatePatch(task({ dueAt: at(12, 21, 18) }), '2026-12-24')).toEqual({
      dueAt: at(12, 24, 18),
      dueAllDay: false
    })
    expect(buildDatePatch(task({ dueAt: at(12, 21) , dueAllDay: true }), '2026-12-24')).toEqual({
      dueAt: at(12, 24, 23, 59) + 59_999,
      dueAllDay: true
    })
    expect(buildDatePatch(task(), '2026-12-23')).toEqual({
      scheduledFor: at(12, 23),
      scheduledAllDay: true
    })
    expect(buildDatePatch(task({ scheduledFor: at(12, 23), dueAt: at(12, 25, 18) }), '')).toEqual({
      scheduledFor: null
    })
    expect(buildDatePatch(task({ dueAt: at(12, 23, 18) }), '')).toEqual({ dueAt: null })
  })

  it('事件改日期整体平移并保留时刻', () => {
    const patch = buildDatePatch(event(), '2026-12-25')
    expect(patch).toEqual({
      startAt: at(12, 25, 9),
      endAt: at(12, 25, 10)
    })
  })

  it('搜索结果匹配标题和备注且忽略大小写', () => {
    const t = toPanelTodo(task({ description: 'Link+ 数据' }))
    expect(matchesQuery(t, 'link+')).toBe(true)
    expect(matchesQuery(t, '报告')).toBe(true)
    expect(matchesQuery(t, '不存在')).toBe(false)
  })
})
