import type { Todo, TodoChange } from './todo'
import { dayKey, monthRange } from './time'

export type DisplayState = 'cancelled' | 'done' | 'ongoing' | 'overdue' | 'pending'

export const displayStateLabels: Record<DisplayState, string> = {
  cancelled: '已取消',
  done: '已完成',
  ongoing: '进行中',
  overdue: '已过期',
  pending: '待办'
}

/** 日视图定位：任务优先看计划日，其次看截止日；无日期任务返回 null。 */
export function anchorTime(todo: Todo): number | null {
  if (todo.kind === 'event') return todo.startAt
  return todo.scheduledFor ?? todo.dueAt ?? null
}

export function getDisplayState(todo: Todo, now: number): DisplayState {
  if (todo.status === 'cancelled') return 'cancelled'
  if (todo.status === 'done') return 'done'
  if (todo.kind === 'event') {
    return now >= todo.startAt && now < todo.endAt ? 'ongoing' : 'pending'
  }
  if (todo.dueAt !== undefined && now > todo.dueAt) return 'overdue'
  return 'pending'
}

export interface Progress {
  done: number
  total: number
  percent: number
}

export function calcProgress(todos: readonly Todo[]): Progress {
  let done = 0
  let total = 0
  for (const todo of todos) {
    if (todo.status === 'cancelled') continue
    total += 1
    if (todo.status === 'done') done += 1
  }
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)
  return { done, total, percent }
}

/** 有时间锚点的按时间升序；无日期任务排后，再按优先级、创建时间、id。 */
export function sortByAnchor(todos: readonly Todo[]): Todo[] {
  return [...todos].sort((a, b) => {
    const aAnchor = anchorTime(a)
    const bAnchor = anchorTime(b)
    if (aAnchor !== null || bAnchor !== null) {
      if (aAnchor === null) return 1
      if (bAnchor === null) return -1
      if (aAnchor !== bAnchor) return aAnchor - bAnchor
    }
    if (a.priority !== b.priority) return b.priority - a.priority
    const created = a.createdAt - b.createdAt
    if (created !== 0) return created
    return a.id.localeCompare(b.id)
  })
}

export interface DayGroups {
  overdue: Todo[]
  ongoing: Todo[]
  upcoming: Todo[]
  archived: Todo[]
}

export function groupDayTodos(todos: readonly Todo[], now: number): DayGroups {
  const groups: DayGroups = { overdue: [], ongoing: [], upcoming: [], archived: [] }
  for (const todo of todos) {
    const state = getDisplayState(todo, now)
    if (state === 'cancelled' || state === 'done') groups.archived.push(todo)
    else if (state === 'overdue') groups.overdue.push(todo)
    else if (state === 'ongoing') groups.ongoing.push(todo)
    else groups.upcoming.push(todo)
  }
  return {
    overdue: sortByAnchor(groups.overdue),
    ongoing: sortByAnchor(groups.ongoing),
    upcoming: sortByAnchor(groups.upcoming),
    archived: sortByAnchor(groups.archived)
  }
}

export interface TimeRange {
  from: number
  to: number
}

export function applyTodoChanges(
  todos: readonly Todo[],
  changes: readonly TodoChange[],
  range: TimeRange
): Todo[] {
  const byId = new Map(todos.map((todo) => [todo.id, todo]))
  for (const change of changes) {
    if (change.type === 'deleted') {
      byId.delete(change.todoId)
      continue
    }
    const anchor = anchorTime(change.todo)
    if (anchor === null || anchor < range.from || anchor >= range.to) {
      byId.delete(change.todo.id)
    } else {
      byId.set(change.todo.id, change.todo)
    }
  }
  return sortByAnchor([...byId.values()])
}

export interface MonthDayLoad {
  total: number
  done: number
  cancelled: number
  remaining: number
  isClosedLoop: boolean
}

export function monthLoad(
  todos: readonly Todo[],
  year: number,
  month: number
): Record<string, MonthDayLoad> {
  const { from, to } = monthRange(year, month)
  const loads: Record<string, MonthDayLoad> = {}
  for (const todo of todos) {
    const anchor = anchorTime(todo)
    if (anchor === null || anchor < from || anchor >= to) continue
    const key = dayKey(anchor)
    const cell =
      loads[key] ??
      ({ total: 0, done: 0, cancelled: 0, remaining: 0, isClosedLoop: false } as MonthDayLoad)
    if (todo.status === 'cancelled') {
      cell.cancelled += 1
    } else {
      cell.total += 1
      if (todo.status === 'done') cell.done += 1
    }
    loads[key] = cell
  }
  for (const cell of Object.values(loads)) {
    cell.remaining = cell.total - cell.done
    cell.isClosedLoop = cell.total > 0 && cell.remaining === 0
  }
  return loads
}
