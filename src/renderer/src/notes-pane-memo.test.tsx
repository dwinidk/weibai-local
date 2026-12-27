import React from 'react'
import { describe, expect, it } from 'vitest'
import NoteExplorer from './NoteExplorer'
import NoteInspector from './NoteInspector'
import { NoteOutline } from './NoteOutline'

const REACT_MEMO = Symbol.for('react.memo')
const isMemo = (component: unknown): boolean =>
  typeof component === 'object' &&
  component !== null &&
  (component as { $$typeof?: symbol }).$$typeof === REACT_MEMO

describe('笔记重面板 memo 化', () => {
  it('目录树、知识面板与大纲导出均为 React.memo 组件', () => {
    expect(isMemo(NoteExplorer)).toBe(true)
    expect(isMemo(NoteInspector)).toBe(true)
    expect(isMemo(NoteOutline)).toBe(true)
    // React 只用于 JSX runtime 类型检查，避免未使用导入告警。
    expect(React.version).toBeTruthy()
  })
})
