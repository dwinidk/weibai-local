import { useCallback, useEffect, useRef, useState } from 'react'
import { applyTodoChanges, type TimeRange } from '../../shared/derive'
import type { Todo } from '../../shared/todo'

interface DayTodosState {
  todos: Todo[]
  revision: number
  range: TimeRange | null
  forDay: string | null
  loaded: boolean
  error: string | null
}

const EMPTY_STATE: DayTodosState = {
  todos: [],
  revision: 0,
  range: null,
  forDay: null,
  loaded: false,
  error: null
}

export interface DayTodos {
  todos: Todo[]
  loaded: boolean
  error: string | null
  refresh: () => Promise<boolean>
}

export function useDayTodos(day: string, active: boolean): DayTodos {
  const [state, setState] = useState<DayTodosState>(EMPTY_STATE)
  const stateRef = useRef(state)
  stateRef.current = state
  const dayRef = useRef(day)
  dayRef.current = day
  const activeRef = useRef(active)
  const requestRef = useRef(0)
  const latestRevisionRef = useRef(0)

  const load = useCallback(async (targetDay: string): Promise<boolean> => {
    const request = ++requestRef.current
    try {
      const payload = await window.api.getDay(targetDay)
      if (request !== requestRef.current || dayRef.current !== targetDay) return true
      const staleAfterRead = payload.revision < latestRevisionRef.current
      latestRevisionRef.current = Math.max(latestRevisionRef.current, payload.revision)
      const next: DayTodosState = {
        todos: payload.todos,
        revision: payload.revision,
        range: { from: payload.from, to: payload.to },
        forDay: payload.dayKey,
        loaded: true,
        error: null
      }
      stateRef.current = next
      setState(next)
      if (staleAfterRead) {
        return load(targetDay)
      }
      return true
    } catch (err) {
      if (request !== requestRef.current) return false
      // 已有数据时后台刷新失败不打断界面，保留当前列表。
      if (stateRef.current.loaded && stateRef.current.forDay === targetDay) return false
      const next: DayTodosState = {
        ...stateRef.current,
        error: err instanceof Error ? err.message : '数据读取失败'
      }
      stateRef.current = next
      setState(next)
      return false
    }
  }, [])

  useEffect(() => {
    if (stateRef.current.forDay !== day) {
      const next: DayTodosState = { ...stateRef.current, loaded: false }
      stateRef.current = next
      setState(next)
    }
    void load(day)
  }, [day, load])

  useEffect(() => {
    const wasActive = activeRef.current
    activeRef.current = active
    if (active && !wasActive) {
      // 每次展开都静默重新取数，避免依赖手动刷新。
      void load(dayRef.current)
    }
  }, [active, load])

  useEffect(() => {
    return window.api.onTodosChanged((event) => {
      latestRevisionRef.current = Math.max(latestRevisionRef.current, event.revision)
      const current = stateRef.current
      if (!current.loaded || !current.range || current.forDay !== dayRef.current) {
        return
      }
      if (!activeRef.current) {
        return
      }
      if (event.revision !== current.revision + 1) {
        void load(dayRef.current)
        return
      }
      const next: DayTodosState = {
        ...current,
        todos: applyTodoChanges(current.todos, event.changes, current.range),
        revision: event.revision
      }
      stateRef.current = next
      setState(next)
    })
  }, [load])

  return {
    todos: state.todos,
    loaded: state.loaded,
    error: state.error,
    refresh: () => load(dayRef.current)
  }
}