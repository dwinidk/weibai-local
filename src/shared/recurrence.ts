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
    const allowed = [...new Set(recurrence.weekdays)]
      .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7)
      .sort((a, b) => a - b)
    if (allowed.length > 0) {
      const anchorWeekday = isoWeekday(new Date(anchor))
      // 同一活跃周内先取后续允许星期；跨到下一个周期时按 interval 整周跳跃。
      const laterThisWeek = allowed.find((day) => day > anchorWeekday)
      if (laterThisWeek !== undefined) {
        return addDays(anchor, laterThisWeek - anchorWeekday)
      }
      const daysToNextMonday = 8 - anchorWeekday
      const daysToFirstAllowed = allowed[0]! - 1
      return addDays(anchor, daysToNextMonday + (interval - 1) * 7 + daysToFirstAllowed)
    }
  }
  return addDays(anchor, interval * 7)
}
