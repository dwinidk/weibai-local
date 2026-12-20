import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FocusStealthMark } from './FocusStealthMark'
import type { FocusStealthSignal } from '../../shared/focus-stealth'

const signal: FocusStealthSignal = {
  active: true,
  phase: 'lift',
  target: 1,
  boss: false,
  pressed: false
}

describe('收起磁贴的三点标记', () => {
  it('输出三颗纯装饰的 SVG 椭圆，沿用 48 视口并默认渲染成 32px', () => {
    const html = renderToStaticMarkup(React.createElement(FocusStealthMark, { signal }))
    expect(html).toContain('class="strip__stealth"')
    expect(html).toContain('viewBox="0 0 48 48"')
    expect(html).toContain('width="32"')
    expect(html).toContain('data-phase="lift"')
    expect(html).toContain('data-boss="none"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('focusable="false"')
    expect((html.match(/<ellipse/g) ?? []).length).toBe(3)
    expect((html.match(/class="strip__stealth-dot"/g) ?? []).length).toBe(3)
  })

  it('支持宿主追加类名，服务端首帧也不依赖 window 或 matchMedia', () => {
    const html = renderToStaticMarkup(
      React.createElement(FocusStealthMark, { signal: { ...signal, boss: true }, size: 40, className: 'is-boss' })
    )
    expect(html).toContain('class="strip__stealth is-boss"')
    expect(html).toContain('data-boss="near"')
    expect(html).toContain('width="40"')
    expect(html).toContain('height="40"')
  })
})
