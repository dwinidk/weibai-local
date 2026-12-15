import dayjs from 'dayjs'
import { dayRange } from '../../shared/time'

const ISO_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/

export function parseZonedIso(input: string, field: string): number {
  if (!ISO_WITH_ZONE.test(input)) {
    throw new Error(`${field} 需要带时区的 ISO 8601 时间，例如 2026-12-11T14:00:00+08:00`)
  }
  const value = Date.parse(input)
  if (Number.isNaN(value)) {
    throw new Error(`${field} 不是有效时间: ${input}`)
  }
  return value
}

export function formatLocalIso(value: number): string {
  return dayjs(value).format('YYYY-MM-DDTHH:mm:ssZ')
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