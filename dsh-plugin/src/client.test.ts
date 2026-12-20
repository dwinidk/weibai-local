import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('./milkdown-editor', () => ({ default: () => null }))

import { WeibaiPanel, apply, inject } from './client'
import { WEIBAI_CSS } from './styles'

describe('WeibaiPanel local workspace shell', () => {
  it('uses a full-width Weibai topbar and todo workspace instead of a mostly empty rail', () => {
    const html = renderToStaticMarkup(React.createElement(WeibaiPanel))
    expect(html).toContain('class="wb-app"')
    expect(html).toContain('data-wb-theme=')
    expect(html).toContain('data-wb-skin="paper"')
    expect(html).toContain('wb-topbar')
    expect(html).toContain('wb-brand-frame')
    expect(html).toContain('wb-switch-tab')
    expect(html).toContain('wb-todos-view')
    expect(html).toContain('Personal Todos')
    expect(html).toContain('wb-todo-timebar')
    expect(html).toContain('wb-time-tabs')
    expect(html).toContain('aria-label="待办时间范围"')
    expect(html).toContain('wb-week-strip')
    expect(html).toContain('wb-date-nav')
    expect(html).toContain('按日')
    expect(html).toContain('未白')
    expect(html).not.toContain('class="wb-rail"')
    expect(html).not.toContain('class="wb-focus-btn')
    expect(html).toContain('aria-haspopup="menu"')
    expect(html.match(/role="menuitemradio"/g)).toHaveLength(3)
    expect(html).toContain('wb-skin-dot--paper')
    expect(html).toContain('wb-skin-dot--mist')
    expect(html).toContain('wb-skin-dot--fluorite')
  })

  it('renders the local notes three-column layout with a focus-writing toggle', () => {
    const html = renderToStaticMarkup(React.createElement(WeibaiPanel, { defaultTab: 'notes' }))
    expect(html).toContain('wb-notes-layout')
    expect(html).toContain('class="wb-folders"')
    expect(html).toContain('class="wb-index"')
    expect(html).toContain('class="wb-editor-pane"')
    expect(html).toContain('class="wb-outline"')
    expect(html).toContain('全部笔记')
    expect(html).toContain('选择一篇笔记')
    expect(html).toContain('wb-focus-btn')
    expect(html).toContain('aria-label="进入专注写作模式"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('id="wb-note-outline"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain('wb-notes-layout is-focus')
  })

  it('reflects the persisted focus-writing state on first render', () => {
    const html = renderToStaticMarkup(React.createElement(WeibaiPanel, { defaultTab: 'notes', defaultFocusMode: true }))
    expect(html).toContain('wb-notes-layout is-focus')
    expect(html).toContain('wb-focus-btn is-active')
    expect(html).toContain('aria-label="退出专注写作模式"')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-hidden="false"')
    expect(html).toContain('还没有目录')
  })

  it('registers the right tab, right panel, main panel and left sidebar entry', () => {
    let entered = false
    const registered: unknown[][] = []
    const slotOptions: Record<string, Record<string, unknown>> = {}
    let injected: { enterFullscreen?: () => void } = {}
    const ctx = {
      effect: (callback: () => void | (() => void)) => { callback() },
      sidebarRight: { enterFullscreen: () => { entered = true } },
      sidebarRightTabs: { register: (definition: Record<string, unknown>) => { registered.push(['tab', definition.kind, definition.priority]); return () => undefined } },
      slots: {
        inject: (_name: string, callback: () => () => void) => callback(),
        register: (options: Record<string, unknown>, _component: unknown) => {
          slotOptions[options.name as string] = options
          registered.push(['slot', options.name, options.key ?? options.id])
          if (typeof options.inject === 'function') {
            const injectFn = options.inject as () => { enterFullscreen?: () => void }
            injected = injectFn()
          }
          return () => undefined
        }
      }
    }
    apply(ctx)
    expect(inject).toEqual(['slots', 'sidebarRightTabs', 'sidebarRight'])
    expect(registered).toEqual([
      ['tab', 'weibai', 'extension'],
      ['slot', 'sidebar.right.pane.tab', 'weibai-dsh-plugin'],
      ['slot', 'main', 'weibai'],
      ['slot', 'sidebar.panellist', 'weibai']
    ])
    const sidebarEntry = slotOptions['sidebar.panellist']
    expect(sidebarEntry.order).toBe(30)
    expect((sidebarEntry.label as () => string)()).toBe('未白本地版')
    expect(slotOptions.main.key).toBe(sidebarEntry.id)
    expect(slotOptions.main.inject).toBeUndefined()
    injected.enterFullscreen?.()
    expect(entered).toBe(true)
  })

  it('offers a quiet third workspace module that hosts the redesigned desk rhythm workbench', () => {
    const html = renderToStaticMarkup(React.createElement(WeibaiPanel, { defaultTab: 'focus' as never }))
    expect(html).toContain('data-wb-tab="focus"')
    expect(html).toContain('aria-label="锻炼 · 工位练习 EP.06：打开节拍小游戏"')
    expect(html).toContain('wb-switch-tab--stealth is-active')
    expect(html).toContain('wb-brand-section">锻炼<')
    expect(html).toContain('wb-focus-view')
    expect(html).toContain('wb-tg-card')
    expect(html).toContain('悄悄<em>缩肛</em>')
    expect(html).toContain('节奏面板')
    expect(html).toContain('开始练习')
    expect(html).not.toContain('fg-root')
    expect(html).not.toContain('class="wb-notes-layout')
    expect(html).not.toContain('class="wb-todos-view')
  })

  it('keeps local Weibai notes tokens, skin radii and container-query responsiveness', () => {
    expect(WEIBAI_CSS).toContain('--wb-surface: #f4f1e7')
    expect(WEIBAI_CSS).toContain('--wb-surface: #1f2522')
    expect(WEIBAI_CSS).toContain('--wb-ink: #26342e')
    expect(WEIBAI_CSS).toContain('--wb-header-bg: #30332f')
    expect(WEIBAI_CSS).toContain('--wb-primary-bg: var(--wb-acid)')
    expect(WEIBAI_CSS).toContain('--wb-search-radius: 5px')
    expect(WEIBAI_CSS).toContain('--wb-search-radius: 10px')
    expect(WEIBAI_CSS).toContain('--wb-search-radius: 17px')
    expect(WEIBAI_CSS).toContain('--wb-focus: #587970')
    expect(WEIBAI_CSS).toContain('linear-gradient(155deg, rgb(246 251 252 / 92%)')
    expect(WEIBAI_CSS).toContain('@container wb (max-width: 619px)')
    expect(WEIBAI_CSS).toContain('.wb-outline-inner')
    expect(WEIBAI_CSS).toContain('.wb-todo-timebar')
    expect(WEIBAI_CSS).toContain('.wb-week-strip')
    expect(WEIBAI_CSS).toContain('.wb-mini-calendar')
    expect(WEIBAI_CSS).toContain('.wb-date-popover')
    expect(WEIBAI_CSS).toContain('@container wb (max-width: 880px)')
    expect(WEIBAI_CSS).not.toContain('.wb-rail {')
  })

  it('keeps the exercise tab selected state aligned with the other switch tabs across skins', () => {
    const start = WEIBAI_CSS.indexOf('.wb-switch-tab--stealth.is-active {')
    expect(start).toBeGreaterThan(-1)
    const block = WEIBAI_CSS.slice(start, WEIBAI_CSS.indexOf('.wb-switch-stealth-icon', start))
    expect(block).toContain('opacity: 1')
    expect(block).not.toContain('background: transparent')
    expect(block).not.toContain('box-shadow: none')
    expect(block).not.toContain('color: var(--wb-green)')
    expect(WEIBAI_CSS).not.toContain('.wb-switch-tab--stealth.is-active::after')
    expect(block.indexOf('.wb-switch-tab.is-active {')).toBe(-1)
  })
})
