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

describe('NoteInspector 知识面板不再包含纯大纲页签', () => {
  it('只保留 链接 / 属性 / 历史 三个页签，大纲只在两栏专注阅读出现', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteInspector, {
        note,
        connections: null,
        connectionsLoading: false,
        tab: 'links',
        onTabChange: () => undefined,
        history: [],
        historyLoading: false,
        onOpenNote: () => undefined,
        onCreateLink: () => undefined,
        onRestoreHistory: () => undefined
      })
    )
    expect(html.match(/role="tab"/g)).toHaveLength(3)
    expect(html).toContain('>链接</button>')
    expect(html).toContain('>属性</button>')
    expect(html).toContain('>历史</button>')
    expect(html).not.toContain('>大纲</button>')
    expect(html).not.toContain('nm-insp__outline')
    expect(html).not.toContain('还没有大纲')
  })
})
