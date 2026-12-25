import dayjs from 'dayjs'
import { dayKey, dayRange } from '../../shared/time'

const ISO_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/

export function parseZonedIso(input: string, field: string): number {
  if (!ISO_WITH_ZONE.test(input)) {
    throw new Error(field + ' 需要带时区的 ISO 8601 时间，例如 2026-12-11T14:00:00+08:00')
  }
  const value = Date.parse(input)
  if (Number.isNaN(value)) {
    throw new Error(field + ' 不是有效时间: ' + input)
  }
  return value
}

export interface ParsedFlexibleTime {
  value: number
  allDay: boolean
}

/** 任务时间允许 YYYY-MM-DD（全天）或带时区 ISO。计划日按日初存，截止日按当日最后一毫秒存。 */
export function parseTaskTimeArg(
  input: string,
  field: string,
  mode: 'scheduled' | 'due'
): ParsedFlexibleTime {
  const value = input.trim()
  if (DAY_ONLY.test(value)) {
    const { from, to } = dayRange(value)
    return { value: mode === 'due' ? to - 1 : from, allDay: true }
  }
  return { value: parseZonedIso(value, field), allDay: false }
}

export function formatTaskTime(value: number | undefined, allDay: boolean | undefined): string | undefined {
  if (value === undefined) return undefined
  return allDay ? dayKey(value) : formatLocalIso(value)
}

export function formatLocalIso(value: number): string {
  return dayjs(value).format('YYYY-MM-DDTHH:mm:ssZ')
}

/** 带毫秒的本地 ISO，用于需要严格并发版本比较的笔记时间戳。 */
export function formatLocalIsoMs(value: number): string {
  return dayjs(value).format('YYYY-MM-DDTHH:mm:ss.SSSZ')
}

export function parseDayArg(input: string, field: string): string {
  const value = input.trim()
  if (DAY_ONLY.test(value)) {
    dayRange(value)
    return value
  }
  const ts = parseZonedIso(value, field)
  return dayjs(ts).format('YYYY-MM-DD')
}
