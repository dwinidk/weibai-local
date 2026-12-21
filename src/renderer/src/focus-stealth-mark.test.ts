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
  it('输出三颗纯装饰的合成层圆点，默认渲染成 32px', () => {
    const html = renderToStaticMarkup(React.createElement(FocusStealthMark, { signal }))
    expect(html).toContain('class="strip__stealth"')
    expect(html).toContain('width:32px;height:32px')
    expect(html).toContain('data-phase="lift"')
    expect(html).toContain('data-boss="none"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain('<svg')
    expect((html.match(/class="strip__stealth-dot"/g) ?? []).length).toBe(3)
    // 禁止退回逐帧改 SVG 几何属性的实现：必须用 transform / opacity 更新。
    expect(html).toContain('translate3d(')
    expect(html).not.toContain('<ellipse')
  })

  it('支持宿主追加类名，服务端首帧也不依赖 window 或 matchMedia', () => {
    const html = renderToStaticMarkup(
      React.createElement(FocusStealthMark, { signal: { ...signal, boss: true }, size: 40, className: 'is-boss' })
    )
    expect(html).toContain('class="strip__stealth is-boss"')
    expect(html).toContain('data-boss="near"')
    expect(html).toContain('width:40px;height:40px')
  })
})
