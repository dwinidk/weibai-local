// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { NoteOutline, type OutlineItemView } from './NoteOutline'

const items: OutlineItemView[] = [
  { id: 'outline-0', level: 1, text: '核心修复' },
  { id: 'outline-1', level: 2, text: '很长很长的章节标题：验证两行显示而不是截断后半句' },
  { id: 'outline-2', level: 2, text: '关键证据' }
]

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

let root: ReturnType<typeof createRoot> | null = null
let host: HTMLDivElement | null = null
afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
})

describe('NoteOutline 共用大纲视图', () => {
  it('输出「本文大纲」标题、层级类、当前章节 aria-current 与完整标题文本', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteOutline, { items, activeId: 'outline-1', onSelect: () => undefined })
    )
    expect(html).toContain('本文大纲')
    expect(html).toContain('3 节')
    expect(html).toContain('nm-outline__item is-h1')
    expect(html).toContain('nm-outline__item is-h2 is-active')
    expect(html).toContain('aria-current="location"')
    expect(html).toContain('很长很长的章节标题：验证两行显示而不是截断后半句')
    expect(html.match(/<button /g)).toHaveLength(3)
  })

  it('空大纲给出明确提示，不渲染额外笔记标题卡片', () => {
    const html = renderToStaticMarkup(React.createElement(NoteOutline, { items: [], activeId: '', onSelect: () => undefined }))
    expect(html).toContain('本文大纲')
    expect(html).toContain('还没有大纲')
    expect(html).not.toContain('<button ')
  })

  it('整行按钮可点击并回传被选章节', async () => {
    const onSelect = vi.fn()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => {
      root?.render(React.createElement(NoteOutline, { items, activeId: 'outline-0', onSelect }))
    })
    const buttons = host.querySelectorAll('button')
    expect(buttons).toHaveLength(3)
    await act(async () => {
      ;(buttons[1] as HTMLButtonElement).click()
    })
    expect(onSelect).toHaveBeenCalledWith(items[1])
  })
})
