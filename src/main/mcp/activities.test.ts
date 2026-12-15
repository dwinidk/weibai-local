import { describe, expect, it } from 'vitest'
import { ActivityLog } from './activities'

describe('ActivityLog', () => {
  it('保留最新 50 条', () => {
    const log = new ActivityLog(50)
    for (let index = 0; index < 60; index += 1) {
      log.push({ at: index, action: 'create', title: `t${index}` })
    }
    const all = log.all()
    expect(all).toHaveLength(50)
    expect(all[0]?.title).toBe('t59')
    expect(all[49]?.title).toBe('t10')
  })

  it('recent 返回最新在前', () => {
    const log = new ActivityLog()
    log.push({ at: 1, action: 'list', title: 'a' })
    log.push({ at: 2, action: 'create', title: 'b' })
    log.push({ at: 3, action: 'update', title: 'c' })
    expect(log.recent(2).map((item) => item.title)).toEqual(['c', 'b'])
  })
})