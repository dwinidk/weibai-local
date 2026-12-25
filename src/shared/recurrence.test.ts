import { describe, expect, it } from 'vitest'
import { nextRecurrenceTime } from './recurrence'
import type { TaskTodo } from '../core/schema'
import { collectDueReminders } from './reminders'

const at = (month: number, day: number, hour = 9, minute = 0): number =>
  new Date(2026, month - 1, day, hour, minute, 0, 0).valueOf()

function todo(id: string, remindAt?: number, status: TaskTodo['status'] = 'pending'): TaskTodo {
  return {
    id,
    kind: 'task',
    title: 't',
    description: '',
    status,
    priority: 0,
    attachments: [],
    source: 'manual',
    createdAt: 1,
    updatedAt: 1,
    version: 1,
    ...(remindAt !== undefined ? { remindAt } : {})
  }
}

describe('nextRecurrenceTime', () => {
  it('按天、按周、按月推进并保留本地时刻', () => {
    const anchor = at(12, 7, 9, 30)
    expect(new Date(nextRecurrenceTime(anchor, { frequency: 'daily', interval: 2 })).getDate()).toBe(9)
    expect(new Date(nextRecurrenceTime(anchor, { frequency: 'weekly', interval: 1 })).getDate()).toBe(14)
    expect(new Date(nextRecurrenceTime(anchor, { frequency: 'weekly', interval: 2 })).getDate()).toBe(21)
    const monthly = new Date(nextRecurrenceTime(at(1, 31, 9), { frequency: 'monthly', interval: 1 }))
    expect(monthly.getMonth()).toBe(1)
    expect(monthly.getDate()).toBe(28)
    expect(new Date(nextRecurrenceTime(anchor, { frequency: 'daily', interval: 1 })).getHours()).toBe(9)
    expect(new Date(nextRecurrenceTime(anchor, { frequency: 'daily', interval: 1 })).getMinutes()).toBe(30)
  })

  it('weekly 指定星期时取下一个允许的星期', () => {
    // 2026-12-07 是周一，允许周三(3)和周五(5)
    const next = new Date(nextRecurrenceTime(at(12, 7, 9), {
      frequency: 'weekly',
      interval: 1,
      weekdays: [3, 5]
    }))
    expect(next.getDay()).toBe(3)
    expect(next.getDate()).toBe(9)
  })

  it('weekly 指定星期时遵守 interval：活跃周内取后续星期，跨周跳过休息周', () => {
    // 2026-12-07 周一；每两周的周三 / 周五：本周三、本周五，然后直接到两周后的周三。
    const start = nextRecurrenceTime(at(12, 7, 9), {
      frequency: 'weekly',
      interval: 2,
      weekdays: [5, 3]
    })
    expect(new Date(start).getDate()).toBe(9)
    const sameWeek = nextRecurrenceTime(start, { frequency: 'weekly', interval: 2, weekdays: [5, 3] })
    expect(new Date(sameWeek).getDate()).toBe(11)
    const skipRestWeek = nextRecurrenceTime(sameWeek, { frequency: 'weekly', interval: 2, weekdays: [5, 3] })
    expect(new Date(skipRestWeek).getDate()).toBe(23)
  })

  it('weekly 单星期也按 interval 整周跳跃', () => {
    // 2026-12-07 周一；单周日重复间隔 2 周 -> 12-21 周一，而不是 12-14。
    const next = new Date(nextRecurrenceTime(at(12, 7, 9), {
      frequency: 'weekly',
      interval: 2,
      weekdays: [1]
    }))
    expect(next.getDate()).toBe(21)
    expect(next.getDay()).toBe(1)
  })
})

describe('collectDueReminders', () => {
  it('只返回到点、未完成、未触发且不早于 notBefore 的提醒', () => {
    const now = at(12, 10, 12)
    const todos = [
      todo('due', now - 1000),
      todo('future', now + 1000),
      todo('done', now - 1000, 'done'),
      todo('old', now - 60 * 60_000),
      todo('no-reminder')
    ]
    const due = collectDueReminders(todos, now, {}, now - 60_000)
    expect(due.map((item) => item.todo.id)).toEqual(['due'])
    const fired = { [due[0]!.key]: true as const }
    expect(collectDueReminders(todos, now, fired, now - 60_000)).toEqual([])
  })
})
