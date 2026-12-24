import type { McpActivity, McpStatus } from './types'

const MINUTE = 60_000
const HOUR = 3_600_000

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function startOfDay(at: number): number {
  const date = new Date(at)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

export function formatClock(at: number): string {
  const date = new Date(at)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatActivityTime(at: number, now: number): string {
  const day = startOfDay(at)
  const today = startOfDay(now)
  if (day === today) return formatClock(at)
  const yesterdayDate = new Date(today)
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  if (day === yesterdayDate.getTime()) return `昨天 ${formatClock(at)}`
  const date = new Date(at)
  return `${date.getMonth() + 1}/${date.getDate()} ${formatClock(at)}`
}

export function relativeSyncLabel(at: number | null, now: number): string {
  if (at === null) return '尚未同步'
  const diff = Math.max(0, now - at)
  if (diff < MINUTE) return '刚刚'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} 分钟前`
  if (diff < 24 * HOUR && startOfDay(at) === startOfDay(now)) {
    return `${Math.floor(diff / HOUR)} 小时前`
  }
  return formatActivityTime(at, now)
}

export function mcpStatusText(
  status: McpStatus,
  lastSyncAt: number | null,
  now: number
): string {
  if (status === 'waiting') return 'MCP 等待连接…'
  if (status === 'error') return 'MCP 服务故障'
  if (status === 'connected') {
    const relative = relativeSyncLabel(lastSyncAt, now)
    return relative === '尚未同步'
      ? 'MCP 已连接 · 尚未同步'
      : `MCP 已连接 · ${relative}同步`
  }
  return 'MCP 已就绪 · 等待 AI 调用'
}

export function activityText(activity: McpActivity): string {
  const subject = activity.title ? `「${activity.title}」` : ''
  if (activity.action === 'connect') return 'AI 客户端已连接'
  if (activity.action === 'list') {
    return activity.title ? `AI 读取${subject}` : 'AI 读取待办列表'
  }
  const verbs: Record<Exclude<McpActivity['action'], 'connect' | 'list'>, string> = {
    create: '新增',
    update: '更新',
    done: '完成',
    reopen: '重新打开',
    cancel: '取消',
    delete: '删除',
    restore: '恢复'
  }
  return `AI ${verbs[activity.action]}${subject}`
}