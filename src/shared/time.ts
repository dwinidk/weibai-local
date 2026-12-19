import dayjs from 'dayjs'

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function dayKey(ts: number): string {
  return dayjs(ts).format('YYYY-MM-DD')
}

export function isSameLocalDay(a: number, b: number): boolean {
  return dayjs(a).isSame(dayjs(b), 'day')
}

export function startOfLocalDay(ts: number): number {
  return dayjs(ts).startOf('day').valueOf()
}

export function endOfLocalDay(ts: number): number {
  return dayjs(ts).endOf('day').valueOf()
}

export function dayRange(day: string): { from: number; to: number } {
  const match = DAY_PATTERN.exec(day)
  if (!match) {
    throw new Error(`日期格式应为 YYYY-MM-DD: ${day}`)
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const dayOfMonth = Number(match[3])
  if (year < 1970 || year > 9999 || month < 1 || month > 12 || dayOfMonth < 1) {
    throw new Error(`日期不合法: ${day}`)
  }
  const fromDate = new Date(year, month - 1, dayOfMonth)
  // JS Date 会把 13 月或 2 月 30 日自动进位，必须反向核对年月日。
  if (
    fromDate.getFullYear() !== year ||
    fromDate.getMonth() !== month - 1 ||
    fromDate.getDate() !== dayOfMonth
  ) {
    throw new Error(`日期不合法: ${day}`)
  }
  const from = fromDate.getTime()
  const to = new Date(year, month - 1, dayOfMonth + 1).getTime()
  return { from, to }
}

export function monthRange(year: number, month: number): { from: number; to: number } {
  if (!Number.isInteger(year) || year < 1970 || year > 9999) {
    throw new Error(`年份不合法: ${year}`)
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`月份不合法: ${month}`)
  }
  return {
    from: new Date(year, month - 1, 1).getTime(),
    to: new Date(year, month, 1).getTime()
  }
}