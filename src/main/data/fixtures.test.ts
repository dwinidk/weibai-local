import { describe, expect, it } from 'vitest'
import { getDisplayState } from '../../shared/derive'
import { buildFixtureTodos } from './fixtures'
import { todoSchema } from './schema'

const noon = new Date(2026, 11, 10, 12, 0).valueOf()

describe('buildFixtureTodos', () => {
  const todos = buildFixtureTodos(noon)

  it('所有种子数据都能通过存储模型校验', () => {
    for (const todo of todos) {
      const parsed = todoSchema.safeParse(todo)
      expect(parsed.success, `${todo.id} 校验失败`).toBe(true)
    }
  })

  it('id 唯一，包含事件与任务', () => {
    expect(new Set(todos.map((todo) => todo.id)).size).toBe(todos.length)
    expect(todos.some((todo) => todo.kind === 'event')).toBe(true)
    expect(todos.some((todo) => todo.kind === 'task')).toBe(true)
  })

  it('覆盖待办、进行中、已完成、已取消、已过期五种显示状态', () => {
    const states = new Set(todos.map((todo) => getDisplayState(todo, noon)))
    expect(states).toEqual(new Set(['pending', 'ongoing', 'done', 'cancelled', 'overdue']))
  })
})