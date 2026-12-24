import type { TodoRecurrence } from './todo'

function isoWeekday(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay()
}

function addDays(timestamp: number, days: number): number {
  const date = new Date(timestamp)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

function addMonthsClamped(timestamp: number, months: number): number {
  const date = new Date(timestamp)
  const originalDay = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(originalDay, daysInMonth))
  return date.getTime()
}

/** 计算下一次发生时间；保留本地时刻，不处理节假日等例外。 */
export function nextRecurrenceTime(anchor: number, recurrence: TodoRecurrence): number {
  const interval = Math.max(1, Math.trunc(recurrence.interval || 1))
  if (recurrence.frequency === 'daily') {
    return addDays(anchor, interval)
  }
  if (recurrence.frequency === 'monthly') {
    return addMonthsClamped(anchor, interval)
  }
  if (recurrence.weekdays && recurrence.weekdays.length > 0) {
    const allowed = new Set(recurrence.weekdays)
    for (let offset = 1; offset <= 7; offset += 1) {
      const candidate = addDays(anchor, offset)
      if (allowed.has(isoWeekday(new Date(candidate)))) return candidate
    }
  }
  return addDays(anchor, interval * 7)
}
