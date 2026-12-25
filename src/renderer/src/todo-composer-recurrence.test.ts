/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TodoComposer from './TodoComposer'
import type { TaskTodo } from '../../core/schema'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

afterEach(async () => {
  while (roots.length > 0) {
    const root = roots.pop()!
    await act(async () => { root.unmount() })
  }
  document.body.innerHTML = ''
})

describe('TodoComposer 重复规则保真', () => {
  it('编辑带指定星期的每周重复任务时保留隐藏的 weekdays', async () => {
    const editing: TaskTodo = {
      id: 'todo_weekly',
      kind: 'task',
      title: '每周三、五复盘',
      description: '',
      status: 'pending',
      priority: 0,
      attachments: [],
      source: 'manual',
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
      version: 3,
      scheduledFor: new Date(2026, 11, 7, 0, 0, 0, 0).getTime(),
      scheduledAllDay: true,
      recurrence: { frequency: 'weekly', interval: 2, weekdays: [3, 5] }
    }
    const calls: unknown[][] = []
    const api = {
      updateTodo: vi.fn(async (...args: unknown[]) => {
        calls.push(args)
        return { ...editing, ...(args[1] as Record<string, unknown>) }
      })
    }
    Object.defineProperty(window, 'api', { configurable: true, writable: true, value: api })
    if (typeof window.matchMedia !== 'function') {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: vi.fn(() => ({ matches: false, media: '', addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }))
      })
    }
    window.localStorage.clear()
    const onSaved = vi.fn()
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    roots.push(root)
    await act(async () => {
      root.render(React.createElement(TodoComposer, {
        initialDate: '2026-12-07',
        editingTodo: editing,
        onCancel: vi.fn(),
        onSaved
      }))
      await flush()
    })
    const form = container.querySelector<HTMLFormElement>('.composer')!
    expect(form).not.toBeNull()
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      await flush()
      await flush()
    })
    expect(calls).toHaveLength(1)
    const patch = calls[0]![1] as { recurrence?: unknown }
    expect(patch.recurrence).toEqual({ frequency: 'weekly', interval: 2, weekdays: [3, 5] })
    expect(onSaved).toHaveBeenCalledTimes(1)
  })
})
