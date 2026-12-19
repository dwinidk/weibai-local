import { useCallback, useEffect, useRef, useState } from 'react'
import { applyTodoChanges, type TimeRange } from '../../shared/derive'
import type { Todo } from '../../shared/todo'

interface MonthTodosState {
  todos: Todo[]
  revision: number
  range: TimeRange | null
  forMonth: string | null
  loaded: boolean
  error: string | null
}

const EMPTY_STATE: MonthTodosState = {
  todos: [],
  revision: 0,
  range: null,
  forMonth: null,
  loaded: false,
  error: null
}

export interface MonthTodos {
  todos: Todo[]
  loaded: boolean
  error: string | null
  refresh: () => Promise<boolean>
}

export function useMonthTodos(month: string, active: boolean): MonthTodos {
  const [state, setState] = useState<MonthTodosState>(EMPTY_STATE)
  const stateRef = useRef(state)
  stateRef.current = state
  const monthRef = useRef(month)
  monthRef.current = month
  const activeRef = useRef(false)
  const requestRef = useRef(0)
  const latestRevisionRef = useRef(0)

  const load = useCallback(async (targetMonth: string): Promise<boolean> => {
    const request = ++requestRef.current
    const [yearText, monthText] = targetMonth.split('-')
    const year = Number(yearText)
    const monthNumber = Number(monthText)
    try {
      const payload = await window.api.getMonth(year, monthNumber)
      if (request !== requestRef.current || monthRef.current !== targetMonth) return true
      const staleAfterRead = payload.revision < latestRevisionRef.current
      latestRevisionRef.current = Math.max(latestRevisionRef.current, payload.revision)
      const next: MonthTodosState = {
        todos: payload.todos,
        revision: payload.revision,
        range: { from: payload.from, to: payload.to },
        forMonth: targetMonth,
        loaded: true,
        error: null
      }
      stateRef.current = next
      setState(next)
      if (staleAfterRead) return load(targetMonth)
      return true
    } catch (err) {
      if (request !== requestRef.current) return false
      // 已有数据时后台刷新失败不打断界面，保留当前月视图。
      if (stateRef.current.loaded && stateRef.current.forMonth === targetMonth) return false
      const next: MonthTodosState = {
        ...stateRef.current,
        error: err instanceof Error ? err.message : '数据读取失败'
      }
      stateRef.current = next
      setState(next)
      return false
    }
  }, [])

  useEffect(() => {
    if (stateRef.current.forMonth !== month) {
      const next: MonthTodosState = { ...stateRef.current, loaded: false }
      stateRef.current = next
      setState(next)
    }
    if (activeRef.current) void load(month)
  }, [month, load])

  useEffect(() => {
    const wasActive = activeRef.current
    activeRef.current = active
    if (active && !wasActive) {
      // 每次展开（或切回月视图）都静默重新取数。
      void load(monthRef.current)
    }
  }, [active, load])

  useEffect(() => {
    return window.api.onTodosChanged((event) => {
      latestRevisionRef.current = Math.max(latestRevisionRef.current, event.revision)
      const current = stateRef.current
      if (!activeRef.current || !current.loaded || !current.range) return
      if (current.forMonth !== monthRef.current) return
      if (event.revision !== current.revision + 1) {
        void load(monthRef.current)
        return
      }
      const next: MonthTodosState = {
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
    refresh: () => load(monthRef.current)
  }
}