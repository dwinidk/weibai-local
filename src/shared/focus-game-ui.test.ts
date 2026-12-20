import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FocusGame } from './focus-game-ui'

describe('工位节拍小游戏卡片版组件', () => {
  it('renders the card-version sidebar: dark practice card, light rank panel and designer prepare copy', () => {
    const html = renderToStaticMarkup(React.createElement(FocusGame))
    expect(html).toContain('class="fg-root"')
    expect(html).toContain('data-fg-mode="idle"')
    expect(html).toContain('fg-shell')
    expect(html).toContain('fg-card')
    expect(html).toContain('fg-ranks')
    expect(html).toContain('EP.06')
    expect(html).toContain('工位练习')
    expect(html).toContain('悄悄<em>缩肛</em>')
    expect(html).toContain('两分钟，跟着节奏收紧与放松。')
    expect(html).toContain('FIG. 01')
    expect(html).toContain('02:00')
    expect(html).toContain('120 BPM')
    expect(html).toContain('开始练习')
    expect(html).toContain('aria-label="开始工位节拍小游戏"')
    expect(html).toContain('静音运行 · 随时可收起')
    expect(html).not.toContain('工位1分钟')
    expect(html).not.toContain('90%')
    expect(html).not.toContain('实时超越')
    expect(html).not.toContain('已超越')
    expect(html).not.toContain('老板突击隐藏彩蛋')
    expect(html).not.toContain('开始 2 分钟')
  })

  it('keeps the light rank panel visible from prepare through every round with the five existing stages', () => {
    const html = renderToStaticMarkup(React.createElement(FocusGame))
    for (const name of ['摸鱼青铜', '工位白银', '隐形黄金', '核心钻石', '盆底王者']) {
      expect(html).toContain(name)
    }
    for (const time of ['00:00', '00:24', '00:48', '01:12', '01:36']) {
      expect(html).toContain(time)
    }
    expect(html.match(/class="fg-rankrow /g)).toHaveLength(5)
    expect(html).toContain('RANK TRACK')
    expect(html).toContain('<b>01</b> / 05')
    expect(html).toContain('下一段 · 00:24 后')
    expect(html).toContain('aria-current="step"')
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-valuenow="0"')
  })

  it('ships isolated card styles, two-direction core indicator and reduced-motion fallback', () => {
    const html = renderToStaticMarkup(React.createElement(FocusGame, { onExit: () => undefined }))
    expect(html).toContain('<style>')
    expect(html).toContain('.fg-card')
    expect(html).toContain('.fg-ranks')
    expect(html).toContain('.fg-actionbar')
    expect(html).toContain('prefers-reduced-motion: reduce')
    expect(html).toContain('fg-core-pulse')
    expect(html).toContain('fg-core-arrow--down')
    expect(html).toContain('fg-rail__static')
    expect(html).not.toContain('fg-close')
    expect(html).not.toContain('fg-pill')
  })
})
