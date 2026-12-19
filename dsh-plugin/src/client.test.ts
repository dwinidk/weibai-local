import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('./milkdown-editor', () => ({ default: () => null }))

import { WeibaiPanel, apply, inject } from './client'
import { WEIBAI_CSS } from './styles'

describe('WeibaiPanel full-screen workspace', () => {
  it('renders the Weibai local/cloud hybrid shell with rail and todos workspace', () => {
    const html = renderToStaticMarkup(React.createElement(WeibaiPanel))
    expect(html).toContain('class="wb-app"')
    expect(html).toContain('data-wb-theme=')
    expect(html).toContain('data-wb-skin="paper"')
    expect(html).toContain('wb-skin-btn')
    expect(html).toContain('wb-brand-frame')
    expect(html).toContain('data-wb-skin="paper"')
    expect(html.match(/wb-skin-btn/g)?.length).toBeGreaterThanOrEqual(3)
    expect(html).toContain('class="wb-rail"')
    expect(html).toContain('class="wb-brand-mark"')
    expect(html).toContain('class="wb-todos-view"')
    expect(html).toContain('--wb-serif')
    expect(html).toContain('Personal Todos')
    expect(html).toContain('未白')
  })

  it('registers tab and panel and injects enterFullscreen', () => {
    let entered = false
    const registered: unknown[][] = []
    let injected: { enterFullscreen?: () => void } = {}
    const ctx = {
      effect: (callback: () => void | (() => void)) => { callback() },
      sidebarRight: { enterFullscreen: () => { entered = true } },
      sidebarRightTabs: { register: (definition: Record<string, unknown>) => { registered.push(['tab', definition.kind, definition.priority]); return () => undefined } },
      slots: {
        inject: (_name: string, callback: () => () => void) => callback(),
        register: (options: Record<string, unknown>, _component: unknown) => {
          registered.push(['slot', options.name, options.key])
          const injectFn = options.inject as () => { enterFullscreen?: () => void }
          injected = injectFn()
          return () => undefined
        }
      }
    }
    apply(ctx)
    expect(inject).toEqual(['slots', 'sidebarRightTabs', 'sidebarRight'])
    expect(registered).toEqual([
      ['tab', 'weibai', 'extension'],
      ['slot', 'sidebar.right.pane.tab', 'weibai-dsh-plugin']
    ])
    injected.enterFullscreen?.()
    expect(entered).toBe(true)
  })

  it('keeps local Weibai notes tokens and skin-specific radii', () => {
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
  })
})
