import { describe, expect, it } from 'vitest'
import {
  anchorTime,
  dayStartTimestamp,
  countTodosByDay,
  endOfDayTimestamp,
  filterTodosByDay,
  formatDayHeading,
  formatDayKey,
  formatMonthTitle,
  formatTodayLabel,
  monthGridKeys,
  monthOfDay,
  parseDayKey,
  relativeDayLabel,
  shiftDayKey,
  shiftMonth,
  todoCreatePayload,
  todoDayKey,
  todayKey,
  weekDayKeys,
  weekdayLabel,
  type TodoTimeLike
} from './todo-time'

function at(year: number, month: number, day: number, hour = 9, minute = 30): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime()
}

const baseTodo = {
  kind: 'task' as const,
  status: 'pending' as const
}

describe('todo-time helpers', () => {
  it('anchors tasks on dueAt and events on startAt', () => {
    expect(anchorTime({ ...baseTodo, dueAt: 100 })).toBe(100)
    expect(anchorTime({ ...baseTodo, scheduledFor: 50, dueAt: 100 })).toBe(50)
    expect(anchorTime({ ...baseTodo, kind: 'event', startAt: 200, endAt: 300 })).toBe(200)
    expect(anchorTime({ ...baseTodo, kind: 'event', startAt: 200, dueAt: 100 })).toBe(200)
    expect(anchorTime(baseTodo)).toBeNull()
    expect(todoDayKey({ ...baseTodo, dueAt: at(2026, 12, 15) })).toBe('2026-12-15')
    expect(todoDayKey(baseTodo)).toBe('')
  })

  it('formats and validates local day keys', () => {
    const date = new Date(2026, 11, 19, 23, 59, 0, 0)
    expect(formatDayKey(date)).toBe('2026-12-19')
    expect(parseDayKey('2026-12-19')?.getDate()).toBe(19)
    expect(parseDayKey('2026-02-30')).toBeNull()
    expect(parseDayKey('2026-13-01')).toBeNull()
    expect(parseDayKey('not-a-day')).toBeNull()
    expect(todayKey(at(2026, 1, 2, 23, 59))).toBe('2026-01-02')
  })

  it('shifts days across month, year and leap boundaries', () => {
    expect(shiftDayKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDayKey('2026-01-01', -1)).toBe('2025-12-31')
    expect(shiftDayKey('2028-02-28', 1)).toBe('2028-02-29')
    expect(shiftDayKey('2028-02-29', 1)).toBe('2028-03-01')
    expect(shiftDayKey('bad', 1)).toBe('bad')
  })

  it('builds Monday-first natural weeks', () => {
    expect(weekDayKeys('2026-12-19')).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20'
    ])
    expect(weekDayKeys('2026-12-20')[0]).toBe('2026-12-14')
    expect(weekDayKeys('2026-12-14')[6]).toBe('2026-12-20')
    expect(weekDayKeys('bad')).toEqual([])
  })

  it('builds a fixed 6x7 month grid and navigates months', () => {
    const cells = monthGridKeys(2026, 11)
    expect(cells).toHaveLength(42)
    expect(cells[0]).toBeNull()
    expect(cells[1]).toBe('2026-12-01')
    expect(cells[31]).toBe('2026-12-31')
    expect(cells.slice(32).every((cell) => cell === null)).toBe(true)
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 })
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex: 11 })
    expect(formatMonthTitle({ year: 2026, monthIndex: 11 })).toBe('2026年12月')
    expect(monthOfDay('2026-12-19')).toEqual({ year: 2026, monthIndex: 11 })
  })

  it('formats day headings and relative labels', () => {
    expect(formatDayHeading('2026-12-19')).toEqual({
      monthDay: '12月19日',
      weekday: '周六',
      year: '2026',
      sub: '周六 · 2026',
      full: '2026年12月19日 周六'
    })
    expect(formatTodayLabel('2026-12-19')).toBe('2026年12月19日 周六')
    expect(weekdayLabel('2026-12-15')).toBe('周二')
    expect(relativeDayLabel('2026-12-19', '2026-12-19')).toBe('今天')
    expect(relativeDayLabel('2026-12-20', '2026-12-19')).toBe('明天')
    expect(relativeDayLabel('2026-12-18', '2026-12-19')).toBe('昨天')
    expect(relativeDayLabel('2026-12-21', '2026-12-19')).toBe('后天')
    expect(relativeDayLabel('2026-12-25', '2026-12-19')).toBe('')
  })

  it('filters todos by their local anchor day and counts statuses', () => {
    const todos: TodoTimeLike[] = [
      { ...baseTodo, dueAt: at(2026, 12, 15, 9, 30) },
      { ...baseTodo, status: 'done', dueAt: at(2026, 12, 15, 18, 0) },
      { ...baseTodo, status: 'cancelled', dueAt: at(2026, 12, 15, 20, 0) },
      { ...baseTodo, dueAt: at(2026, 12, 16, 9, 0) },
      { ...baseTodo, kind: 'event', startAt: at(2026, 12, 15, 23, 0), endAt: at(2026, 12, 16, 1, 0) }
    ]
    const day = filterTodosByDay(todos, '2026-12-15')
    expect(day).toHaveLength(4)
    const counts = countTodosByDay(todos)
    expect(counts.get('2026-12-15')).toEqual({ total: 4, pending: 2, done: 1, cancelled: 1 })
    expect(counts.get('2026-12-16')).toEqual({ total: 1, pending: 1, done: 0, cancelled: 0 })
    expect(countTodosByDay([baseTodo]).size).toBe(0)
  })

  it('resolves the end of a local day for quick-add due dates', () => {
    const end = endOfDayTimestamp('2026-12-15')
    expect(end).toBe(new Date(2026, 11, 16, 0, 0, 0, 0).getTime() - 1)
    expect(formatDayKey(new Date(end))).toBe('2026-12-15')
    expect(todoCreatePayload('写周报', 'all', '2026-12-15')).toEqual({ title: '写周报' })
    expect(todoCreatePayload('写周报', 'day', '2026-12-15')).toEqual({
      title: '写周报',
      scheduledFor: dayStartTimestamp('2026-12-15'),
      scheduledAllDay: true
    })
  })
})
