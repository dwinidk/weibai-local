import { describe, expect, it } from 'vitest'
import { formatProgress } from './format'

describe('formatProgress', () => {
  it('按 "完成数/总数 · 百分比" 输出', () => {
    expect(formatProgress(3, 5)).toBe('3/5 完成 · 60%')
  })

  it('百分比四舍五入', () => {
    expect(formatProgress(2, 3)).toBe('2/3 完成 · 67%')
    expect(formatProgress(1, 8)).toBe('1/8 完成 · 13%')
  })

  it('总数为 0 时不除零', () => {
    expect(formatProgress(0, 0)).toBe('0/0 完成 · 0%')
  })

  it('全部完成时为 100%', () => {
    expect(formatProgress(4, 4)).toBe('4/4 完成 · 100%')
  })
})