import { describe, expect, it } from 'vitest'
import { dayRange, monthRange } from './time'

describe('本地日期范围', () => {
  it('返回本地自然日边界', () => {
    const { from, to } = dayRange('2026-12-10')
    expect(new Date(from)).toMatchObject({})
    expect(new Date(from).getFullYear()).toBe(2026)
    expect(new Date(from).getMonth()).toBe(11)
    expect(new Date(from).getDate()).toBe(10)
    expect(new Date(from).getHours()).toBe(0)
    expect(new Date(to - 1).getHours()).toBe(23)
    expect(to - from).toBe(24 * 60 * 60 * 1000)
  })

  it('拒绝会自动进位的非法月份和日期', () => {
    expect(() => dayRange('2026-13-01')).toThrow(/日期不合法/)
    expect(() => dayRange('2026-00-10')).toThrow(/日期不合法/)
    expect(() => dayRange('2026-02-30')).toThrow(/日期不合法/)
    expect(() => dayRange('2026-04-31')).toThrow(/日期不合法/)
    expect(() => dayRange('0099-01-01')).toThrow(/日期不合法/)
  })

  it('拒绝非 YYYY-MM-DD 形式', () => {
    expect(() => dayRange('2026-1-1')).toThrow(/日期格式/)
    expect(() => dayRange('2026-12-10T00:00:00')).toThrow(/日期格式/)
  })

  it('月份范围校验年月的合法性', () => {
    expect(new Date(monthRange(2026, 12).to).getMonth()).toBe(0)
    expect(() => monthRange(2026, 13)).toThrow(/月份不合法/)
    expect(() => monthRange(1969, 1)).toThrow(/年份不合法/)
  })
})
