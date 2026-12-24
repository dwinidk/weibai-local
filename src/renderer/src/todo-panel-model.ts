import dayjs from 'dayjs'
import type { CreateTaskInput, Todo, UpdateTodoPatch } from '../../shared/todo'
import { dayKey } from '../../shared/time'

export interface PanelTodo {
  id: string
  title: string
  notes: string
  /** 行内展示的辅助文本：任务为备注，事件附带时间段。 */
  detail: string
  date: string
  done: boolean
  trashed: boolean
  raw: Todo
}

/** 面板只显示一个“安排日期”：优先计划日，其次截止日；事件取开始日。 */
export function panelDateForTodo(todo: Todo): string {
  if (todo.kind === 'event') return dayKey(todo.startAt)
  const anchor = todo.scheduledFor ?? todo.dueAt
  return anchor === undefined ? '' : dayKey(anchor)
}

export function toPanelTodo(todo: Todo): PanelTodo {
  let detail = todo.description
  if (todo.kind === 'event') {
    const time = dayjs(todo.startAt).format('HH:mm') + '–' + dayjs(todo.endAt).format('HH:mm')
    detail = todo.description ? time + ' · ' + todo.description : time
  }
  if (todo.status === 'cancelled') detail = detail ? detail + ' · 已取消' : '已取消'
  return {
    id: todo.id,
    title: todo.title,
    notes: todo.description,
    detail,
    date: panelDateForTodo(todo),
    done: todo.status !== 'pending',
    trashed: todo.deletedAt !== undefined,
    raw: todo
  }
}

export function newTaskInput(title: string, notes: string, date: string): CreateTaskInput {
  const base: CreateTaskInput = {
    kind: 'task',
    title,
    description: notes
  }
  if (!date) return base
  return {
    ...base,
    scheduledFor: dayjs(date).startOf('day').valueOf(),
    scheduledAllDay: true
  }
}

function atSameClock(dayStart: number, original: number): number {
  const source = dayjs(original)
  return dayjs(dayStart).hour(source.hour()).minute(source.minute()).second(0).millisecond(0).valueOf()
}

/**
 * 把面板上的“安排日期”转换为数据层补丁。
 * - 日期未变化：不动时间字段，保留隐藏的计划时刻/截止/提醒等。
 * - 任务已有计划日：改计划日并保留原时刻（若原来是全天则继续全天）。
 * - 任务只有截止日：改截止日，保留原时刻/全天标志。
 * - 无日期任务：新增全天计划日。
 * - 事件：整体平移起止时间，保持同一日的时刻不变。
 */
export function buildDatePatch(raw: Todo, nextDate: string): UpdateTodoPatch {
  const currentDate = panelDateForTodo(raw)
  if (nextDate === currentDate) return {}
  if (raw.kind === 'event') {
    if (!nextDate) return {}
    const deltaDays = Math.round(
      (new Date(nextDate + 'T12:00:00').getTime() - new Date(currentDate + 'T12:00:00').getTime()) /
        86_400_000
    )
    const shift = (timestamp: number): number => {
      const date = new Date(timestamp)
      date.setDate(date.getDate() + deltaDays)
      return date.getTime()
    }
    return { startAt: shift(raw.startAt), endAt: shift(raw.endAt) }
  }
  if (!nextDate) {
    if (raw.scheduledFor !== undefined && raw.dueAt === undefined) return { scheduledFor: null }
    if (raw.scheduledFor === undefined && raw.dueAt !== undefined) return { dueAt: null }
    if (raw.scheduledFor !== undefined && raw.dueAt !== undefined) return { scheduledFor: null }
    return {}
  }
  const dayStart = dayjs(nextDate).startOf('day').valueOf()
  if (raw.scheduledFor !== undefined) {
    const allDay = raw.scheduledAllDay === true
    return {
      scheduledFor: allDay ? dayStart : atSameClock(dayStart, raw.scheduledFor),
      scheduledAllDay: allDay
    }
  }
  if (raw.dueAt !== undefined) {
    const allDay = raw.dueAllDay === true
    return {
      dueAt: allDay ? dayjs(nextDate).endOf('day').valueOf() : atSameClock(dayStart, raw.dueAt),
      dueAllDay: allDay
    }
  }
  return { scheduledFor: dayStart, scheduledAllDay: true }
}

export function matchesQuery(task: PanelTodo, query: string): boolean {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return true
  return (task.title + ' ' + task.raw.description).toLocaleLowerCase().includes(normalized)
}
