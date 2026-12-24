import { describe, expect, it } from 'vitest'
import {
  activityText,
  formatActivityTime,
  mcpStatusText,
  relativeSyncLabel
} from './mcp-presentation'

const NOW = new Date(2026, 11, 11, 9, 30, 0).getTime()
const YESTERDAY = new Date(2026, 11, 10, 18, 42, 0).getTime()

describe('relativeSyncLabel', () => {
  it('labels missing and recent syncs', () => {
    expect(relativeSyncLabel(null, NOW)).toBe('尚未同步')
    expect(relativeSyncLabel(NOW - 8_000, NOW)).toBe('刚刚')
    expect(relativeSyncLabel(NOW - 5 * 60_000, NOW)).toBe('5 分钟前')
    expect(relativeSyncLabel(NOW - 2 * 3_600_000, NOW)).toBe('2 小时前')
  })

  it('falls back to a dated label across days', () => {
    expect(relativeSyncLabel(YESTERDAY, NOW)).toBe('昨天 18:42')
  })
})

describe('formatActivityTime', () => {
  it('uses clock, yesterday and date forms', () => {
    expect(formatActivityTime(NOW - 60_000, NOW)).toBe('09:29')
    expect(formatActivityTime(YESTERDAY, NOW)).toBe('昨天 18:42')
    const older = new Date(2026, 11, 8, 7, 5, 0).getTime()
    expect(formatActivityTime(older, NOW)).toBe('12/8 07:05')
  })
})

describe('mcpStatusText', () => {
  it('describes every service state', () => {
    expect(mcpStatusText('ready', null, NOW)).toBe('MCP 已就绪 · 等待 AI 调用')
    expect(mcpStatusText('waiting', null, NOW)).toBe('MCP 等待连接…')
    expect(mcpStatusText('error', null, NOW)).toBe('MCP 服务故障')
    expect(mcpStatusText('connected', null, NOW)).toBe('MCP 已连接 · 尚未同步')
    expect(mcpStatusText('connected', NOW - 3 * 60_000, NOW)).toBe(
      'MCP 已连接 · 3 分钟前同步'
    )
  })
})

describe('activityText', () => {
  it('turns tool activity into readable copy', () => {
    expect(activityText({ at: NOW, action: 'connect', title: '' })).toBe(
      'AI 客户端已连接'
    )
    expect(activityText({ at: NOW, action: 'list', title: '' })).toBe('AI 读取待办列表')
    expect(activityText({ at: NOW, action: 'create', title: '晨间清单' })).toBe(
      'AI 新增「晨间清单」'
    )
    expect(activityText({ at: NOW, action: 'reopen', title: '复盘' })).toBe(
      'AI 重新打开「复盘」'
    )
    expect(activityText({ at: NOW, action: 'restore', title: '复盘' })).toBe(
      'AI 恢复「复盘」'
    )
  })
})