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

function longItems(count: number): OutlineItemView[] {
  return Array.from({ length: count }, (_, index) =>
    index === 0
      ? { id: 'outline-0', level: 1 as const, text: '总标题' }
      : {
          id: `outline-${index}`,
          level: 2 as const,
          text: index === 1 ? '核心结论 A' : index === 2 ? '真实实验 B' : index === 3 ? '下一步建议 C' : `附录章节 ${index}`
        }
  )
}

async function mount(element: React.ReactElement): Promise<HTMLDivElement> {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => {
    root?.render(element)
  })
  return host
}

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('NoteOutline 按节数自动切换长文紧凑树', () => {
  it('15 节仍为舒展阅读版，不出现搜索/折叠工具', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteOutline, {
        items: longItems(15),
        activeId: 'outline-0',
        onSelect: () => undefined
      })
    )
    expect(html).toContain('data-outline-mode="comfortable"')
    expect(html).not.toContain('nm-outline__tools')
    expect(html).not.toContain('is-compact')
  })

  it('16 节自动切到紧凑树，带筛选、跟随、折叠全部工具与树形折叠按钮', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteOutline, {
        items: longItems(16),
        activeId: 'outline-1',
        onSelect: () => undefined
      })
    )
    expect(html).toContain('data-outline-mode="compact"')
    expect(html).toContain('is-compact')
    expect(html).toContain('16 节')
    expect(html).toContain('nm-outline__tools')
    expect(html).toContain('aria-label="筛选大纲标题"')
    expect(html).toContain('aria-label="关闭跟随当前章节"')
    expect(html).toContain('aria-label="折叠全部"')
    expect(html).toContain('nm-outline__toggle')
    expect(html).toContain('aria-expanded="true"')
    expect(html.match(/class="nm-outline__item /g)).toHaveLength(16)
  })

  it('单个分支与全部折叠/展开会隐藏和恢复后代，当前项仍按大纲 id 高亮', async () => {
    const onSelect = vi.fn()
    const hostEl = await mount(
      React.createElement(NoteOutline, {
        items: longItems(16),
        activeId: 'outline-1',
        onSelect,
        scopeKey: 'note-long'
      })
    )
    const rows = () => hostEl.querySelectorAll('.nm-outline__item')
    const toggle = () => hostEl.querySelector<HTMLButtonElement>('.nm-outline__toggle')!
    expect(rows()).toHaveLength(16)
    expect(hostEl.querySelector('.nm-outline__item.is-active')?.textContent).toBe('核心结论 A')

    await act(async () => toggle().click())
    expect(rows()).toHaveLength(1)
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(hostEl.querySelector('.nm-outline__row')?.getAttribute('data-collapsed')).toBe('true')

    await act(async () => toggle().click())
    expect(rows()).toHaveLength(16)

    await act(async () => {
      hostEl.querySelector<HTMLButtonElement>('.nm-outline__tool[aria-label="折叠全部"]')!.click()
    })
    expect(rows()).toHaveLength(1)
    expect(hostEl.querySelector('.nm-outline__tool[aria-label="展开全部"]')).not.toBeNull()

    await act(async () => {
      hostEl.querySelector<HTMLButtonElement>('.nm-outline__tool[aria-label="展开全部"]')!.click()
    })
    expect(rows()).toHaveLength(16)

    await act(async () => rows()[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(onSelect).toHaveBeenCalledWith(longItems(16)[1])
  })

  it('搜索筛选只保留命中章节与祖先路径，并高亮命中词；清空后恢复全部', async () => {
    const hostEl = await mount(
      React.createElement(NoteOutline, {
        items: longItems(16),
        activeId: 'outline-1',
        onSelect: () => undefined,
        scopeKey: 'note-search'
      })
    )
    const input = hostEl.querySelector<HTMLInputElement>('input[type="search"]')!
    await act(async () => setInputValue(input, '下一步'))
    const visibleTexts = [...hostEl.querySelectorAll('.nm-outline__item')].map((el) => el.textContent)
    expect(visibleTexts).toEqual(['总标题', '下一步建议 C'])
    expect(hostEl.querySelector('.nm-outline__count')?.textContent).toBe('1 / 16 节')
    expect(hostEl.querySelector('.nm-outline__match')?.textContent).toBe('下一步')
    // 搜索时强制展开路径，不再渲染折叠箭头，折叠全部也暂时禁用，避免筛选态与折叠态互相打架。
    expect(hostEl.querySelector('.nm-outline__toggle')).toBeNull()
    expect(
      hostEl.querySelector<HTMLButtonElement>('.nm-outline__tool[aria-label="折叠全部"]')?.disabled
    ).toBe(true)

    await act(async () => setInputValue(input, '不存在的标题'))
    expect(hostEl.querySelectorAll('.nm-outline__item')).toHaveLength(0)
    expect(hostEl.querySelector('.nm-outline__filter-empty')?.textContent).toBe('没有匹配的标题')
    expect(hostEl.querySelector('.nm-outline__count')?.textContent).toBe('0 / 16 节')

    await act(async () => {
      hostEl.querySelector<HTMLButtonElement>('.nm-outline__search-clear')!.click()
    })
    expect(hostEl.querySelectorAll('.nm-outline__item')).toHaveLength(16)
    expect(hostEl.querySelector('.nm-outline__count')?.textContent).toBe('16 节')
    expect(
      hostEl.querySelector<HTMLButtonElement>('.nm-outline__tool[aria-label="折叠全部"]')?.disabled
    ).toBe(false)
  })

  it('跟随当前章节默认开启，可关闭；切换 scopeKey 会重置筛选与折叠状态', async () => {
    const hostEl = await mount(
      React.createElement(NoteOutline, {
        items: longItems(16),
        activeId: 'outline-1',
        onSelect: () => undefined,
        scopeKey: 'note-a'
      })
    )
    const follow = () => hostEl.querySelector<HTMLButtonElement>('.nm-outline__tool[aria-pressed]')!
    expect(follow().getAttribute('aria-pressed')).toBe('true')
    expect(follow().classList.contains('is-on')).toBe(true)
    await act(async () => follow().click())
    expect(follow().getAttribute('aria-pressed')).toBe('false')
    expect(follow().classList.contains('is-on')).toBe(false)

    const input = hostEl.querySelector<HTMLInputElement>('input[type="search"]')!
    await act(async () => setInputValue(input, '下一步'))
    expect(hostEl.querySelectorAll('.nm-outline__item')).toHaveLength(2)

    await act(async () => {
      root?.render(
        React.createElement(NoteOutline, {
          items: longItems(16),
          activeId: 'outline-1',
          onSelect: () => undefined,
          scopeKey: 'note-b'
        })
      )
    })
    expect(hostEl.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('')
    expect(hostEl.querySelectorAll('.nm-outline__item')).toHaveLength(16)
  })
})
