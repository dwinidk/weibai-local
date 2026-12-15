import { describe, expect, it } from 'vitest'
import { formatLocalIso, parseDayArg, parseZonedIso } from './time-args'

describe('time-args', () => {
  it('解析带 Z 与带偏移的 ISO 8601 为同一时刻', () => {
    expect(parseZonedIso('2026-12-11T06:00:00Z', 'startAt')).toBe(
      parseZonedIso('2026-12-11T14:00:00+08:00', 'startAt')
    )
  })

  it('允许省略秒', () => {
    expect(parseZonedIso('2026-12-11T14:00+08:00', 'dueAt')).toBe(
      Date.parse('2026-12-11T14:00:00+08:00')
    )
  })

  it('拒绝缺少时区或仅日期的输入', () => {
    expect(() => parseZonedIso('2026-12-11T14:00:00', 'startAt')).toThrow(/带时区/)
    expect(() => parseZonedIso('2026-12-11', 'startAt')).toThrow(/带时区/)
    expect(() => parseZonedIso('不是时间', 'startAt')).toThrow(/带时区/)
  })

  it('输出本地时区 ISO', () => {
    const output = formatLocalIso(Date.parse('2026-12-11T06:00:00Z'))
    expect(output).toMatch(/^2026-12-11T\d{2}:00:00[+-]\d{2}:\d{2}$/)
  })

  it('日期参数支持 YYYY-MM-DD 与带时区 ISO', () => {
    expect(parseDayArg('2026-12-11', 'date')).toBe('2026-12-11')
    expect(parseDayArg('2026-12-11T02:00:00+08:00', 'date')).toBe('2026-12-11')
    expect(() => parseDayArg('2026-02-30', 'date')).toThrow()
  })
})