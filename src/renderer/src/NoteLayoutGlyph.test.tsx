// @vitest-environment happy-dom
import React, { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { NoteLayoutGlyph } from './NoteLayoutGlyph'
import { NoteLayoutToggle } from './NoteLayoutToggle'
import { cycleLayout, type NoteLayout } from './note-layout'

function renderGlyph(layout: NoteLayout): string {
  return renderToStaticMarkup(React.createElement(NoteLayoutGlyph, { layout }))
}

describe('NoteLayoutGlyph 微缩笔记窗口', () => {
  it('三态共用 25×25、viewBox 0 0 26 26、无填充细描边与圆头圆角', () => {
    for (const layout of ['browse', 'inspect', 'focus'] as const) {
      const html = renderGlyph(layout)
      expect(html).toContain('width="25" height="25" viewBox="0 0 26 26"')
      expect(html).toContain('fill="none"')
      expect(html).toContain('stroke="currentColor"')
      expect(html).toContain('stroke-width="1.45"')
      expect(html).toContain('stroke-linecap="round"')
      expect(html).toContain('stroke-linejoin="round"')
      expect(html.match(/<rect /g)).toHaveLength(1)
      expect(html).toContain('x="2" y="5" width="22" height="16" rx="2.8"')
      expect(html).toContain('aria-hidden="true"')
    }
  })

  it('浏览三栏：最左半透明竖条、中间三条短线、右侧三条长线', () => {
    const html = renderGlyph('browse')
    expect(html).toContain('M8 5v16m6-16v16')
    expect(html).toContain('M4.25 8h1.5v10h-1.5z')
    expect(html).toContain('fill-opacity=".45"')
    expect(html).toContain('M10.25 9.5h1.5m-1.5 3h1.5m-1.5 3h1.5')
    expect(html).toContain('M16.75 10h4.5m-4.5 3h3.25m-3.25 3h4.5')
    expect(html).toContain('stroke-opacity=".72"')
    expect(html).not.toContain('M6.5 5v16m5-16v16m6.5-16v16')
    expect(html).not.toContain('M16.5 5v16')
  })

  it('知识面板四栏：右侧实心色块加三条主题强调短线，不靠按钮底色识别', () => {
    const html = renderGlyph('inspect')
    expect(html).toContain('M6.5 5v16m5-16v16m6.5-16v16')
    expect(html).toContain('M18.7 5.7h2.5a2.1 2.1 0 0 1 2.1 2.1v10.4a2.1 2.1 0 0 1-2.1 2.1h-2.5z')
    expect(html).toContain('fill="currentColor"')
    expect(html).toContain('M20.3 10h1.4m-1.4 3h1.4m-1.4 3h1.4')
    expect(html).toContain('class="nm-layout-glyph__accent"')
    expect(html).not.toContain('M8 5v16m6-16v16')
    expect(html).not.toContain('M16.5 5v16')
  })

  it('专注阅读两栏：x=16.5 单分隔线，左宽正文长线，右窄大纲短线', () => {
    const html = renderGlyph('focus')
    expect(html).toContain('M16.5 5v16')
    expect(html).toContain('M5.5 10h7.5m-7.5 3h7.5m-7.5 3h5')
    expect(html).toContain('M19.5 10h1.75m-1.75 3h1.75m-1.75 3h1.75')
    expect(html).toContain('stroke-opacity=".65"')
    expect(html).not.toContain('M6.5 5v16m5-16v16m6.5-16v16')
    expect(html).not.toContain('M8 5v16m6-16v16')
  })
})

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

function ToggleHarness() {
  const [layout, setLayout] = useState<NoteLayout>('browse')
  return React.createElement(NoteLayoutToggle, { layout, onCycle: () => setLayout((value) => cycleLayout(value)) })
}

describe('NoteLayoutToggle 单一三态按钮', () => {
  it('原生 button 无 aria-pressed，无障碍名称与两行提示都同时给出当前态和下一步', () => {
    const html = renderToStaticMarkup(React.createElement(NoteLayoutToggle, { layout: 'inspect', onCycle: () => undefined }))
    expect(html).toContain('<button type="button"')
    expect(html).not.toContain('aria-pressed')
    expect(html).toContain('aria-label="布局：知识面板（四栏）。下一步：进入专注阅读"')
    expect(html).toContain('class="nm-layout-tooltip__state">知识面板（四栏）</span>')
    expect(html).toContain('class="nm-layout-tooltip__next">下一步：进入专注阅读</span>')
    expect(html).toContain('data-note-layout="inspect"')
    expect(html).toContain('aria-hidden="true"')
  })

  it('点击循环三态，按钮 DOM 与焦点留在原处，标签随状态更新', async () => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => {
      root?.render(React.createElement(ToggleHarness))
    })
    const button = host.querySelector('button')!
    expect(button.dataset.noteLayout).toBe('browse')
    expect(button.getAttribute('aria-label')).toBe('布局：浏览（三栏）。下一步：展开知识面板')
    button.focus()
    expect(document.activeElement).toBe(button)
    for (const expected of ['inspect', 'focus', 'browse']) {
      await act(async () => {
        button.click()
      })
      expect(host.querySelector('button')).toBe(button)
      expect(button.dataset.noteLayout).toBe(expected)
      expect(document.activeElement).toBe(button)
      expect(button.hasAttribute('aria-pressed')).toBe(false)
    }
  })
})
