import { useCallback, useEffect, useRef, useState } from 'react'
import type { Todo } from '../../shared/todo'

export type SimpleTodoView = 'inbox' | 'trash'

export interface ViewTodos {
  todos: Todo[]
  loaded: boolean
  error: string | null
  refresh: () => Promise<boolean>
}

export function useViewTodos(view: SimpleTodoView, active: boolean): ViewTodos {
  const [todos, setTodos] = useState<Todo[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestRef = useRef(0)
  const activeRef = useRef(active)
  activeRef.current = active

  const load = useCallback(async (): Promise<boolean> => {
    const request = ++requestRef.current
    try {
      const result = await window.api.queryTodos({ view, limit: 200 })
      if (request !== requestRef.current) return false
      setTodos(result.todos)
      setLoaded(true)
      setError(null)
      return true
    } catch (err) {
      if (request !== requestRef.current) return false
      setError(err instanceof Error ? err.message : '数据读取失败')
      return false
    }
  }, [view])

  useEffect(() => {
    if (active) void load()
  }, [active, load])

  useEffect(() => {
    return window.api.onTodosChanged(() => {
      if (activeRef.current) void load()
    })
  }, [load])

  return { todos, loaded, error, refresh: load }
}
