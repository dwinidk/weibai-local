export type TodoTimeScope = 'all' | 'day'

export type TodoTimeStatus = 'pending' | 'done' | 'cancelled'

export interface TodoTimeLike {
  kind: 'event' | 'task'
  status: TodoTimeStatus
  scheduledFor?: number
  dueAt?: number
  startAt?: number
  endAt?: number
}

export interface TodoDayCounts {
  total: number
  pending: number
  done: number
  cancelled: number
}

export interface CalendarMonth {
  year: number
  monthIndex: number
}

export interface DayHeading {
  monthDay: string
  weekday: string
  year: string
  sub: string
  full: string
}

const DAY_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
export const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'] as const
const WEEKDAY_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const
const MINI_CALENDAR_CELLS = 42

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function validTimestamp(value: number | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function anchorTime(todo: TodoTimeLike): number | null {
  if (todo.kind === 'event') return validTimestamp(todo.startAt) ?? validTimestamp(todo.dueAt)
  return (
    validTimestamp(todo.scheduledFor) ??
    validTimestamp(todo.dueAt) ??
    validTimestamp(todo.startAt)
  )
}

/** Local-calendar YYYY-MM-DD; intentionally avoids toISOString via UTC. */
export function formatDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function parseDayKey(day: string): Date | null {
  const match = DAY_KEY_PATTERN.exec(day)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const dateOfMonth = Number(match[3])
  if (year < 1970 || year > 9999 || month < 1 || month > 12 || dateOfMonth < 1) return null
  // Noon keeps the local date stable around DST transitions.
  const date = new Date(year, month - 1, dateOfMonth, 12, 0, 0, 0)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== dateOfMonth
  ) {
    return null
  }
  return date
}

export function todayKey(now: number = Date.now()): string {
  return formatDayKey(new Date(now))
}

export function todoDayKey(todo: TodoTimeLike): string {
  const time = anchorTime(todo)
  return time === null ? '' : formatDayKey(new Date(time))
}

export function shiftDayKey(day: string, delta: number): string {
  const date = parseDayKey(day)
  if (!date) return day
  date.setDate(date.getDate() + delta)
  return formatDayKey(date)
}

/** Monday-first natural week, matching the local Weibai WeekStrip. */
export function weekDayKeys(day: string): string[] {
  const date = parseDayKey(day)
  if (!date) return []
  const mondayOffset = (date.getDay() + 6) % 7
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - mondayOffset, 12, 0, 0, 0)
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index, 12, 0, 0, 0)
    return formatDayKey(next)
  })
}

export function monthOfDay(day: string): CalendarMonth {
  const date = parseDayKey(day) ?? new Date()
  return { year: date.getFullYear(), monthIndex: date.getMonth() }
}

export function shiftMonth(year: number, monthIndex: number, delta: number): CalendarMonth {
  const date = new Date(year, monthIndex + delta, 1, 12, 0, 0, 0)
  return { year: date.getFullYear(), monthIndex: date.getMonth() }
}

export function formatMonthTitle(month: CalendarMonth): string {
  return `${month.year}年${month.monthIndex + 1}月`
}

/** Fixed 6x7 Monday-first grid; null cells are outside the month. */
export function monthGridKeys(year: number, monthIndex: number): Array<string | null> {
  const first = new Date(year, monthIndex, 1, 12, 0, 0, 0)
  const leading = (first.getDay() + 6) % 7
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate()
  return Array.from({ length: MINI_CALENDAR_CELLS }, (_, index) => {
    const dayOfMonth = index - leading + 1
    if (dayOfMonth < 1 || dayOfMonth > daysInMonth) return null
    return formatDayKey(new Date(year, monthIndex, dayOfMonth, 12, 0, 0, 0))
  })
}

export function weekdayLabel(day: string): string {
  const date = parseDayKey(day)
  return date ? WEEKDAY_FULL[date.getDay()] ?? '' : ''
}

export function formatDayHeading(day: string): DayHeading {
  const date = parseDayKey(day) ?? new Date()
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`
  const weekday = WEEKDAY_FULL[date.getDay()] ?? ''
  const year = String(date.getFullYear())
  return {
    monthDay,
    weekday,
    year,
    sub: `${weekday} · ${year}`,
    full: `${year}年${monthDay} ${weekday}`
  }
}

export function formatTodayLabel(day: string): string {
  const date = parseDayKey(day) ?? new Date()
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`
  return `${date.getFullYear()}年${monthDay} ${WEEKDAY_FULL[date.getDay()] ?? ''}`
}

export function relativeDayLabel(day: string, today: string): string {
  const date = parseDayKey(day)
  const base = parseDayKey(today)
  if (!date || !base) return ''
  const diff = Math.round((date.getTime() - base.getTime()) / 86_400_000)
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === -1) return '昨天'
  if (diff === 2) return '后天'
  return ''
}

/** Last millisecond of the local calendar day, matching the API's default due time. */
export function endOfDayTimestamp(day: string): number {
  const date = parseDayKey(day)
  if (!date) return Date.now()
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0).getTime() - 1
}

/** Quick-add keeps the current view: a day view writes its due date, the all view keeps server default. */
export function todoCreatePayload(
  title: string,
  scope: TodoTimeScope,
  selectedDay: string
): { title: string; scheduledFor?: number; scheduledAllDay?: boolean } {
  const payload: { title: string; scheduledFor?: number; scheduledAllDay?: boolean } = { title }
  // 按日视图新增 = 计划在这一天做，而不是设置硬截止。
  if (scope === 'day') {
    payload.scheduledFor = dayStartTimestamp(selectedDay)
    payload.scheduledAllDay = true
  }
  return payload
}

export function dayStartTimestamp(day: string): number {
  const date = parseDayKey(day)
  if (!date) return Date.now()
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0).getTime()
}

export function filterTodosByDay<T extends TodoTimeLike>(todos: readonly T[], day: string): T[] {
  if (!parseDayKey(day)) return []
  return todos.filter((todo) => todoDayKey(todo) === day)
}

export function countTodosByDay<T extends TodoTimeLike>(
  todos: readonly T[]
): Map<string, TodoDayCounts> {
  const counts = new Map<string, TodoDayCounts>()
  for (const todo of todos) {
    const key = todoDayKey(todo)
    if (!key) continue
    const current = counts.get(key) ?? { total: 0, pending: 0, done: 0, cancelled: 0 }
    current.total += 1
    if (todo.status === 'pending') current.pending += 1
    else if (todo.status === 'done') current.done += 1
    else if (todo.status === 'cancelled') current.cancelled += 1
    counts.set(key, current)
  }
  return counts
}
