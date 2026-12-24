import { describe, expect, it } from 'vitest'
import type { EventTodo, TaskTodo } from '../../core/schema'
import {
  MAX_ATTACHMENTS,
  buildCreateInput,
  buildDatePatch,
  buildUpdatePatch,
  draftFingerprint,
  draftFromTodo,
  draftRecurrenceError,
  dueDisplay,
  emptyTodoDraft,
  isOverdue,
  matchesQuery,
  newTaskInput,
  panelDateForTodo,
  priorityBadge,
  recurrenceLabel,
  toPanelTodo,
  validateAttachmentSelection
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
    const cancelled = toPanelTodo(task({ status: 'cancelled' }))
    expect(cancelled.detail).toContain('已取消')
    expect(cancelled.cancelled).toBe(true)
    expect(cancelled.done).toBe(false)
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

describe('v0.5 待办面板模型', () => {
  it('优先级按真实数据语义命名，逾期只针对未完成且有截止时间的任务', () => {
    expect(priorityBadge(0)).toBe('')
    expect(priorityBadge(1)).toBe('低优先级')
    expect(priorityBadge(2)).toBe('中优先级')
    expect(priorityBadge(3)).toBe('高优先级')
    const now = at(12, 24, 12)
    const timed = task({ dueAt: at(12, 24, 11), dueAllDay: false })
    expect(isOverdue(timed, now)).toBe(true)
    expect(dueDisplay(timed, now)).toEqual({ text: '已逾期 12月24日 11:00', overdue: true })
    const allDay = task({ dueAt: at(12, 24, 23, 59) + 59_999, dueAllDay: true })
    expect(isOverdue(allDay, now)).toBe(false)
    expect(dueDisplay(allDay, now)?.text).toBe('截止 12月24日')
    expect(isOverdue(task({ ...timed, status: 'done' }), now)).toBe(false)
    expect(isOverdue(task({ ...timed, status: 'cancelled' }), now)).toBe(false)
    expect(isOverdue(event({ dueAt: at(12, 24, 11) } as Partial<EventTodo>), now)).toBe(false)
  })

  it('重复规则摘要与校验', () => {
    expect(recurrenceLabel(undefined)).toBe('')
    expect(recurrenceLabel({ frequency: 'daily', interval: 1, weekdays: [] })).toBe('每天')
    expect(recurrenceLabel({ frequency: 'daily', interval: 3, weekdays: [] })).toBe('每3天')
    expect(recurrenceLabel({ frequency: 'weekly', interval: 1, weekdays: [3, 1] })).toBe('每周一、三')
    expect(recurrenceLabel({ frequency: 'weekly', interval: 2, weekdays: [7] })).toBe('每2周日')
    expect(recurrenceLabel({ frequency: 'monthly', interval: 1, weekdays: [] })).toBe('每月')
    const base = emptyTodoDraft('2026-12-24')
    base.recurrence = { frequency: 'weekly', interval: 1, weekdays: [] }
    expect(draftRecurrenceError(base)).toBe('每周至少选择一天。')
    base.recurrence = { frequency: 'daily', interval: 0, weekdays: [] }
    expect(draftRecurrenceError(base)).toContain('1–365')
    base.recurrence = { frequency: 'daily', interval: 1, weekdays: [] }
    base.date = ''
    expect(draftRecurrenceError(base)).toBe('先设置安排日期或截止日期。')
    expect(draftRecurrenceError({ ...base, recurrence: { frequency: '', interval: 1, weekdays: [] } })).toBeNull()
  })

  it('新建草稿生成完整 CreateTaskInput，并按全天/时刻与提醒转换', () => {
    const draft = emptyTodoDraft('2026-12-24')
    draft.title = '  准备发布  '
    draft.notes = '  检查清单  '
    draft.priority = 3
    draft.dueDate = '2026-12-25'
    draft.dueTime = ''
    draft.remindAt = '2026-12-25T09:30'
    draft.recurrence = { frequency: 'weekly', interval: 2, weekdays: [5, 1, 1] }
    draft.parentId = 'p1'
    draft.noteId = 'n1'
    const input = buildCreateInput(draft)
    expect(input).toMatchObject({
      kind: 'task',
      title: '准备发布',
      description: '检查清单',
      priority: 3,
      scheduledFor: at(12, 24),
      scheduledAllDay: true,
      dueAt: at(12, 25, 23, 59) + 59_999,
      dueAllDay: true,
      remindAt: at(12, 25, 9, 30),
      recurrence: { frequency: 'weekly', interval: 2, weekdays: [1, 5] },
      parentId: 'p1',
      noteId: 'n1'
    })
    draft.dueTime = '18:45'
    expect(buildCreateInput(draft)).toMatchObject({
      dueAt: at(12, 25, 18, 45),
      dueAllDay: false
    })
    draft.date = ''
    draft.dueDate = ''
    draft.remindAt = ''
    draft.recurrence = { frequency: '', interval: 1, weekdays: [] }
    draft.parentId = ''
    draft.noteId = ''
    expect(buildCreateInput(draft)).toEqual({
      kind: 'task',
      title: '准备发布',
      description: '检查清单',
      priority: 3
    })
  })

  it('编辑补丁只提交差异，保留已有时间语义并正确清空字段', () => {
    const raw = task({
      title: '原标题',
      description: '原备注',
      priority: 2,
      scheduledFor: at(12, 24, 8, 30),
      scheduledAllDay: false,
      dueAt: at(12, 25, 18),
      dueAllDay: false,
      remindAt: at(12, 24, 8, 0),
      parentId: 'parent-1',
      noteId: 'note-1',
      recurrence: { frequency: 'weekly', interval: 1, weekdays: [3, 1] },
      attachments: [
        { id: 'a1', file: 'images/a1.png', addedAt: 1 },
        { id: 'a2', file: 'images/a2.png', addedAt: 2 }
      ]
    })
    const unchanged = draftFromTodo(raw)
    expect(buildUpdatePatch(unchanged)).toEqual({})

    // 改计划日保留 08:30；改截止为非全天 19:15；清空提醒/父任务；修改备注/优先级。
    const draft = draftFromTodo(raw)
    draft.title = '原标题'
    draft.notes = '新备注'
    draft.priority = 3
    draft.date = '2026-12-26'
    draft.dueDate = '2026-12-27'
    draft.dueTime = '19:15'
    draft.remindAt = ''
    draft.parentId = ''
    draft.recurrence = { frequency: 'monthly', interval: 2, weekdays: [] }
    draft.noteId = 'note-2'
    const patch = buildUpdatePatch(draft)
    expect(patch).toEqual({
      description: '新备注',
      priority: 3,
      scheduledFor: at(12, 26, 8, 30),
      scheduledAllDay: false,
      dueAt: at(12, 27, 19, 15),
      dueAllDay: false,
      remindAt: null,
      parentId: null,
      noteId: 'note-2',
      recurrence: { frequency: 'monthly', interval: 2 }
    })

    // 删除一个附件需提交保留列表；只要新增待上传附件，也需提交现有保留列表。
    draft.existingAttachments = draft.existingAttachments.slice(0, 1)
    expect(buildUpdatePatch(draft).attachments?.map((item) => item.id)).toEqual(['a1'])
    const withPending = draftFromTodo(raw)
    expect(buildUpdatePatch(withPending, 1).attachments?.map((item) => item.id)).toEqual(['a1', 'a2'])
    withPending.existingAttachments = []
    expect(buildUpdatePatch(withPending, 1).attachments).toEqual([])

    // 清空计划日与截止日。
    const cleared = draftFromTodo(raw)
    cleared.date = ''
    cleared.dueDate = ''
    cleared.dueTime = ''
    cleared.recurrence = { frequency: '', interval: 1, weekdays: [] }
    const clearedPatch = buildUpdatePatch(cleared)
    expect(clearedPatch.scheduledFor).toBeNull()
    expect(clearedPatch.dueAt).toBeNull()
    expect(clearedPatch.recurrence).toBeNull()
  })

  it('事件编辑只提交日期平移与共用字段', () => {
    const raw = event({ remindAt: at(12, 23, 8, 30), noteId: 'n1' })
    const draft = draftFromTodo(raw)
    expect(buildUpdatePatch(draft)).toEqual({})
    draft.date = '2026-12-25'
    draft.priority = 2
    draft.remindAt = '2026-12-25T08:00'
    draft.noteId = ''
    const patch = buildUpdatePatch(draft)
    expect(patch).toEqual({
      priority: 2,
      remindAt: at(12, 25, 8),
      noteId: null,
      startAt: at(12, 25, 9),
      endAt: at(12, 25, 10)
    })
  })

  it('草稿指纹包含字段与附件变化，忽略预览地址与原始对象', () => {
    const draft = emptyTodoDraft('2026-12-24')
    const before = draftFingerprint(draft)
    expect(draftFingerprint({ ...draft, title: '改动' })).not.toBe(before)
    const withPending = {
      ...draft,
      pendingAttachments: [
        { key: 'k1', name: 'a.png', bytes: new Uint8Array([1]), previewUrl: 'blob:a' }
      ]
    }
    expect(draftFingerprint(withPending)).not.toBe(before)
    expect(
      draftFingerprint({
        ...withPending,
        pendingAttachments: [{ ...withPending.pendingAttachments[0]!, previewUrl: 'blob:b' }]
      })
    ).toBe(draftFingerprint(withPending))
  })

  it('附件选择校验与后端限制一致', () => {
    expect(validateAttachmentSelection([], MAX_ATTACHMENTS)).toBeNull()
    expect(validateAttachmentSelection([{ name: 'a.png', size: 10 }], 1)).toBeNull()
    expect(validateAttachmentSelection([{ name: 'a.png', size: 10 }, { name: 'b.png', size: 10 }], 1)).toContain('最多 10 张')
    expect(validateAttachmentSelection([{ name: 'a.txt', size: 10 }], 5)).toContain('PNG')
    expect(validateAttachmentSelection([{ name: 'a.png', size: 0 }], 5)).toContain('图片为空')
    expect(validateAttachmentSelection([{ name: 'a.png', size: 20 * 1024 * 1024 + 1 }], 5)).toContain('20 MB')
  })
})
