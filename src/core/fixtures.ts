import dayjs from 'dayjs'
import { endOfLocalDay, startOfLocalDay } from '../shared/time'
import type { Todo, TodoSource } from './schema'

interface FixtureSpec {
  id: string
  kind: 'event' | 'task'
  title: string
  status: 'pending' | 'done' | 'cancelled'
  source: TodoSource
  description?: string
  startAt?: number
  endAt?: number
  scheduledFor?: number
  dueAt?: number
  priority?: 0 | 1 | 2 | 3
}

export function buildFixtureTodos(now: number = Date.now()): Todo[] {
  const startOfToday = startOfLocalDay(now)
  const endOfToday = endOfLocalDay(now)
  const today = dayjs(now).startOf('day')
  const at = (offsetDays: number, hour: number, minute = 0): number =>
    today.add(offsetDays, 'day').add(hour, 'hour').add(minute, 'minute').valueOf()

  const ongoingStart = Math.max(startOfToday, now - 20 * 60_000)
  const ongoingEnd = Math.min(endOfToday, now + 40 * 60_000)
  const monthStart = dayjs(now).startOf('month')
  const monthDay = (dayOfMonth: number, hour: number): number =>
    monthStart.add(dayOfMonth - 1, 'day').add(hour, 'hour').valueOf()

  const specs: FixtureSpec[] = [
    {
      id: 'fx-01',
      kind: 'task',
      title: '交周报',
      status: 'pending',
      source: 'manual',
      dueAt: at(0, 18)
    },
    {
      id: 'fx-02',
      kind: 'task',
      title: '回复客户邮件',
      status: 'pending',
      source: 'mcp',
      description: '确认下周三的现场支持安排',
      dueAt: at(-1, 10),
      priority: 2
    },
    {
      id: 'fx-03',
      kind: 'event',
      title: '项目周会',
      status: 'pending',
      source: 'manual',
      description: '同步本周进度与风险',
      startAt: ongoingStart,
      endAt: ongoingEnd
    },
    {
      id: 'fx-04',
      kind: 'event',
      title: '晨间评审',
      status: 'done',
      source: 'manual',
      startAt: at(0, 9, 30),
      endAt: at(0, 10, 30)
    },
    {
      id: 'fx-05',
      kind: 'task',
      title: '买牛奶',
      status: 'done',
      source: 'manual',
      dueAt: at(0, 20)
    },
    {
      id: 'fx-06',
      kind: 'task',
      title: '预约体检',
      status: 'cancelled',
      source: 'manual',
      dueAt: at(0, 16)
    },
    {
      id: 'fx-07',
      kind: 'task',
      title: '整理季度数据',
      status: 'pending',
      source: 'mcp',
      description: '把 Q4 的用量和故障数据按区域汇总',
      dueAt: at(1, 15),
      priority: 3
    },
    {
      id: 'fx-08',
      kind: 'event',
      title: '客户拜访',
      status: 'pending',
      source: 'manual',
      startAt: at(-1, 14),
      endAt: at(-1, 15, 30)
    },
    {
      id: 'fx-09',
      kind: 'task',
      title: '月度复盘',
      status: 'pending',
      source: 'manual',
      scheduledFor: monthDay(3, 11)
    },
    {
      id: 'fx-10',
      kind: 'task',
      title: '归档合同',
      status: 'done',
      source: 'mcp',
      dueAt: monthDay(20, 10)
    },
    {
      id: 'fx-11',
      kind: 'task',
      title: '把上周的会议纪要整理成文档发给产品和研发',
      status: 'pending',
      source: 'manual',
      dueAt: at(0, 21)
    },
    {
      id: 'fx-12',
      kind: 'task',
      title: '整理照片',
      status: 'pending',
      source: 'mcp'
    }
  ]

  const createdAtBase = now - specs.length * 3_600_000
  return specs.map((spec, index) => {
    const created = createdAtBase + index * 600_000
    const base = {
      id: spec.id,
      title: spec.title,
      description: spec.description ?? '',
      status: spec.status,
      priority: spec.priority ?? 0,
      attachments: [],
      source: spec.source,
      createdAt: created,
      updatedAt: created,
      version: 1,
      ...(spec.status === 'done' ? { completedAt: created + 600_000 } : {})
    }
    if (spec.kind === 'event') {
      return {
        ...base,
        kind: 'event' as const,
        startAt: spec.startAt ?? at(0, 9),
        endAt: spec.endAt ?? at(0, 10)
      }
    }
    return {
      ...base,
      kind: 'task' as const,
      ...(spec.dueAt !== undefined ? { dueAt: spec.dueAt } : {}),
      ...(spec.scheduledFor !== undefined ? { scheduledFor: spec.scheduledFor } : {})
    }
  })
}
