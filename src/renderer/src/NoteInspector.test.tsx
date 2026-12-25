import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { NoteRecord } from '../../shared/notes'
import NoteInspector from './NoteInspector'

const note: NoteRecord = {
  id: 'note-1',
  title: '知识工作区',
  folder: '产品',
  file: '产品/知识工作区.md',
  excerpt: '摘录',
  createdAt: 1,
  updatedAt: 2,
  hasImage: false,
  thumbnailUrl: null,
  tags: ['设计'],
  aliases: ['工作区'],
  content: '# 知识工作区',
  properties: { status: '进行中' }
}

const outline = [
  { id: 'outline-0', level: 1 as const, text: '核心修复' },
  { id: 'outline-1', level: 2 as const, text: '关键证据' }
]

describe('NoteInspector 知识面板视图', () => {
  it('保留链接 / 属性 / 大纲 / 历史四个页签，大纲视图复用共用组件与当前章节高亮', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteInspector, {
        note,
        connections: null,
        connectionsLoading: false,
        tab: 'outline',
        onTabChange: () => undefined,
        outline,
        activeHeading: 'outline-1',
        onOutlineSelect: () => undefined,
        history: [],
        historyLoading: false,
        onOpenNote: () => undefined,
        onCreateLink: () => undefined,
        onRestoreHistory: () => undefined
      })
    )
    expect(html.match(/role="tab"/g)).toHaveLength(4)
    expect(html).toContain('>链接</button>')
    expect(html).toContain('>属性</button>')
    expect(html).toContain('>大纲</button>')
    expect(html).toContain('>历史</button>')
    expect(html).toContain('nm-outline__content')
    expect(html).toContain('本文大纲')
    expect(html).toContain('核心修复')
    expect(html).toContain('关键证据')
    expect(html).toContain('is-h1')
    expect(html).toContain('is-h2 is-active')
    expect(html).toContain('aria-current="location"')
  })
})
