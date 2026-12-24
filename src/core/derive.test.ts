import { describe, expect, it } from 'vitest'
import {
  applyTodoChanges,
  calcProgress,
  getDisplayState,
  groupDayTodos,
  monthLoad,
  sortByAnchor
} from '../shared/derive'
import { dayKey, dayRange, monthRange, startOfLocalDay } from '../shared/time'
import type { EventTodo, TaskTodo } from './schema'

const ts = (year: number, month: number, day: number, hour = 0, minute = 0): number =>
  new Date(year, month - 1, day, hour, minute).valueOf()

function task(
  id: string,
  dueAt: number,
  status: TaskTodo['status'] = 'pending',
  createdAt = 0
): TaskTodo {
  return {
    id,
    kind: 'task',
    title: 't',
    description: '',
    status,
    priority: 0,
    attachments: [],
    source: 'manual',
    createdAt,
    updatedAt: createdAt,
    version: 1,
    dueAt
  }
}

function event(
  id: string,
  startAt: number,
  endAt: number,
  status: EventTodo['status'] = 'pending',
  createdAt = 0
): EventTodo {
  return {
    id,
    kind: 'event',
    title: 't',
    description: '',
    status,
    priority: 0,
    attachments: [],
    source: 'manual',
    createdAt,
    updatedAt: createdAt,
    version: 1,
    startAt,
    endAt
  }
}

describe('getDisplayState', () => {
  const start = ts(2026, 5, 20, 10)
  const end = ts(2026, 5, 20, 11)

  it('已取消优先级最高', () => {
    expect(getDisplayState(event('e', start, end, 'cancelled'), start + 60000)).toBe('cancelled')
  })

  it('已完成优先于进行中与过期', () => {
    expect(getDisplayState(event('e', start, end, 'done'), start + 60000)).toBe('done')
    expect(getDisplayState(task('t', start, 'done'), end + 60000)).toBe('done')
  })

  it('事件在 [startAt, endAt) 内为进行中', () => {
    const todo = event('e', start, end)
    expect(getDisplayState(todo, start)).toBe('ongoing')
    expect(getDisplayState(todo, end - 1)).toBe('ongoing')
    expect(getDisplayState(todo, end)).toBe('pending')
    expect(getDisplayState(todo, start - 1)).toBe('pending')
  })

  it('任务当前时间晚于截止时间为已过期', () => {
    const todo = task('t', start)
    expect(getDisplayState(todo, start)).toBe('pending')
    expect(getDisplayState(todo, start + 1)).toBe('overdue')
  })

  it('只有计划日没有截止日时不会自动过期', () => {
    const todo: TaskTodo = { ...task('t', start), dueAt: undefined, scheduledFor: start - 86_400_000 }
    expect(getDisplayState(todo, start)).toBe('pending')
  })
})

describe('calcProgress', () => {
  it('分子分母都不计已取消', () => {
    const todos = [
      task('a', ts(2026, 5, 20, 9), 'done'),
      task('b', ts(2026, 5, 20, 10), 'pending'),
      task('c', ts(2026, 5, 20, 11), 'cancelled')
    ]
    expect(calcProgress(todos)).toEqual({ done: 1, total: 2, percent: 50 })
  })

  it('全部取消时总数为 0', () => {
    const todos = [task('c', ts(2026, 5, 20, 11), 'cancelled')]
    expect(calcProgress(todos)).toEqual({ done: 0, total: 0, percent: 0 })
  })
})

describe('sortByAnchor', () => {
  it('按事件开始/任务截止时间排序，相同时按创建时间', () => {
    const a = event('a', ts(2026, 5, 20, 8), ts(2026, 5, 20, 9), 'pending', 300)
    const b = task('b', ts(2026, 5, 20, 9), 'pending', 200)
    const c = task('c', ts(2026, 5, 20, 9), 'pending', 100)
    expect(sortByAnchor([b, a, c]).map((todo) => todo.id)).toEqual(['a', 'c', 'b'])
  })

  it('无日期任务排在后面，同时间按优先级', () => {
    const undated = { ...task('undated', ts(2026, 5, 20, 9)), dueAt: undefined } as TaskTodo
    const low = { ...task('low', ts(2026, 5, 20, 9)), priority: 1 as const }
    const high = { ...task('high', ts(2026, 5, 20, 9)), priority: 3 as const }
    expect(sortByAnchor([undated, low, high]).map((todo) => todo.id)).toEqual(['high', 'low', 'undated'])
  })
})

describe('monthLoad', () => {
  it('按本地日期聚合非取消项，并按月开始/结束排除', () => {
    const todos = [
      task('a', ts(2026, 5, 1, 9), 'pending'),
      task('b', ts(2026, 5, 1, 15), 'done'),
      task('c', ts(2026, 5, 2, 10), 'cancelled'),
      event('d', ts(2026, 5, 20, 14), ts(2026, 5, 20, 15)),
      task('e', ts(2026, 6, 1, 9), 'pending')
    ]
    const loads = monthLoad(todos, 2026, 5)
    expect(loads['2026-05-01']).toEqual({
      total: 2,
      done: 1,
      cancelled: 0,
      remaining: 1,
      isClosedLoop: false
    })
    expect(loads['2026-05-02']).toEqual({
      total: 0,
      done: 0,
      cancelled: 1,
      remaining: 0,
      isClosedLoop: false
    })
    expect(loads['2026-05-20']).toEqual({
      total: 1,
      done: 0,
      cancelled: 0,
      remaining: 1,
      isClosedLoop: false
    })
    expect(loads['2026-06-01']).toBeUndefined()
  })

  it('非取消项全部完成才闭环；只有取消项不算闭环', () => {
    const todos = [
      task('a', ts(2026, 5, 3, 9), 'done'),
      task('b', ts(2026, 5, 3, 10), 'done'),
      task('c', ts(2026, 5, 4, 9), 'done'),
      task('d', ts(2026, 5, 4, 10), 'pending'),
      task('e', ts(2026, 5, 5, 9), 'cancelled'),
      task('f', ts(2026, 5, 5, 10), 'done')
    ]
    const loads = monthLoad(todos, 2026, 5)
    expect(loads['2026-05-03']?.isClosedLoop).toBe(true)
    expect(loads['2026-05-04']?.isClosedLoop).toBe(false)
    expect(loads['2026-05-05']?.isClosedLoop).toBe(true)
    expect(loads['2026-05-05']?.cancelled).toBe(1)
    expect(loads['2026-05-06']).toBeUndefined()
  })
})

describe('groupDayTodos', () => {
  it('按已过期、进行中、待办、已结束分组并各自排序', () => {
    const now = ts(2026, 5, 20, 12)
    const todos = [
      task('overdue', ts(2026, 5, 20, 9)),
      event('ongoing', ts(2026, 5, 20, 11, 30), ts(2026, 5, 20, 12, 30)),
      task('upcoming', ts(2026, 5, 20, 18)),
      task('done', ts(2026, 5, 20, 8), 'done'),
      task('cancelled', ts(2026, 5, 20, 10), 'cancelled')
    ]
    const groups = groupDayTodos(todos, now)
    expect(groups.overdue.map((todo) => todo.id)).toEqual(['overdue'])
    expect(groups.ongoing.map((todo) => todo.id)).toEqual(['ongoing'])
    expect(groups.upcoming.map((todo) => todo.id)).toEqual(['upcoming'])
    expect(groups.archived.map((todo) => todo.id)).toEqual(['done', 'cancelled'])
  })
})

describe('applyTodoChanges', () => {
  const range = { from: ts(2026, 5, 20), to: ts(2026, 5, 21) }

  it('新增、更新、删除都按当天范围归并', () => {
    const base = [task('keep', ts(2026, 5, 20, 9)), task('remove', ts(2026, 5, 20, 10))]
    const next = applyTodoChanges(
      base,
      [
        { type: 'created', todo: task('new', ts(2026, 5, 20, 8)), changedAt: 1 },
        { type: 'updated', todo: task('keep', ts(2026, 5, 20, 7)), changedAt: 2 },
        { type: 'deleted', todoId: 'remove', changedAt: 3 }
      ],
      range
    )
    expect(next.map((todo) => todo.id)).toEqual(['keep', 'new'])
    expect(next[0]?.kind).toBe('task')
  })

  it('移出当天的待办会从列表移除', () => {
    const base = [task('moved', ts(2026, 5, 20, 9))]
    const next = applyTodoChanges(
      base,
      [{ type: 'updated', todo: task('moved', ts(2026, 5, 22, 9)), changedAt: 1 }],
      range
    )
    expect(next).toEqual([])
  })
})

describe('time 工具', () => {
  it('dayKey 与 startOfLocalDay 使用本地时区', () => {
    expect(dayKey(ts(2026, 5, 20, 23, 59))).toBe('2026-05-20')
    expect(startOfLocalDay(ts(2026, 5, 20, 15))).toBe(ts(2026, 5, 20))
  })

  it('dayRange 返回本地零点边界', () => {
    expect(dayRange('2026-05-20')).toEqual({
      from: ts(2026, 5, 20),
      to: ts(2026, 5, 21)
    })
  })

  it('monthRange 返回整月边界', () => {
    expect(monthRange(2026, 5)).toEqual({
      from: ts(2026, 5, 1),
      to: ts(2026, 6, 1)
    })
  })

  it('拒绝非法日期', () => {
    expect(() => dayRange('2026-5-1')).toThrow()
    expect(() => dayRange('2026-02-31')).toThrow()
    expect(() => monthRange(2026, 13)).toThrow()
  })
})