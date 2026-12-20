import { describe, expect, it } from 'vitest'
import {
  WORKSPACE_MODULE_LABELS,
  WORKSPACE_MODULE_ORDER,
  nextWorkspaceModule
} from './module-cycle'

describe('本地应用左上角模块切换', () => {
  it('点击 LOGO + 名称区域按 待办 → 笔记 → 锻炼 → 待办 循环', () => {
    expect(WORKSPACE_MODULE_ORDER).toEqual(['todos', 'notes', 'focus'])
    expect(nextWorkspaceModule('todos')).toBe('notes')
    expect(nextWorkspaceModule('notes')).toBe('focus')
    expect(nextWorkspaceModule('focus')).toBe('todos')
  })

  it('第三模块统一显示为「锻炼」', () => {
    expect(WORKSPACE_MODULE_LABELS).toEqual({ todos: '待办', notes: '笔记', focus: '锻炼' })
  })
})
