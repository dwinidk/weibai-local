import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FOCUS_CHART, FOCUS_LEVELS } from '../../src/shared/focus-game'
import {
  FocusWorkbench,
  buildFocusActionBars,
  getFocusActionMoment,
  getFocusRankTrackState,
  getVisibleFocusActionBars
} from './focus-workbench'
import { WEIBAI_CSS } from './styles'

describe('FocusWorkbench (DSH exercise page)', () => {
  it('renders the idle workbench with only the two action labels in the preview rail', () => {
    const html = renderToStaticMarkup(React.createElement(FocusWorkbench))
    expect(html).toContain('wb-tg-root')
    expect(html).toContain('data-wb-focus-mode="idle"')
    expect(html).toContain('wb-tg-intro')
    expect(html).toContain('wb-tg-panel')
    expect(html).toContain('wb-tg-rank')
    expect(html).toContain('EP.06')
    expect(html).toContain('工位练习')
    expect(html).toContain('悄悄<em>缩肛</em>')
    expect(html).toContain('TIGANG / DESK RESET')
    expect(html).toContain('坐着就能做的两分钟练习。')
    expect(html).toContain('02:00')
    expect(html).toContain('120')
    expect(html).toContain('开始练习')
    expect(html).toContain('静音运行 · 随时可收起')
    expect(html).toContain('节奏面板')
    expect(html).toContain('/ RHYTHM')
    expect(html).toContain('准备就绪')
    expect(html).toContain('FIG. 01')
    expect(html).toContain('跟拍轨道')
    expect(html).toContain('120 BPM')
    expect(html).toContain('判定线')
    expect(html).toContain('剩余时间')
    expect(html).toContain('当前动作')
    expect(html).toContain('等待开始')
    expect(html).toContain('↑ 收紧')
    expect(html).toContain('↓ 放松')
    expect(html).toContain('收起卡片')
    expect(html).not.toContain('收工位小游戏')
    expect(html).not.toContain('aria-label="收起工位小游戏"')
    expect(html).not.toContain('已超越')
    expect(html).not.toContain('实时超越百分比')
    expect(html).not.toContain('5 大段位实时晋级')
    expect(html).not.toContain('老板突击隐藏彩蛋')
    expect(html).not.toContain('role="progressbar"')
    expect(html).not.toContain('fg-root')
  })

  it('keeps the five existing rank stages and their 24-second boundaries in the bottom track', () => {
    const html = renderToStaticMarkup(React.createElement(FocusWorkbench))
    for (const name of ['摸鱼青铜', '工位白银', '隐形黄金', '核心钻石', '盆底王者']) {
      expect(html).toContain(name)
    }
    for (const time of ['00:00', '00:24', '00:48', '01:12', '01:36']) {
      expect(html).toContain(time)
    }
    expect(html.match(/class="wb-tg-rank__item /g)).toHaveLength(5)
    expect(html).toContain('aria-current="step"')
    expect(html).toContain('RANK TRACK')
    expect(html).toContain('<b>01</b> / 05')
    expect(html).toContain('下一段 · 00:24 后')
  })

  it('uses honest session copy and does not keep prototype rhythm-game labels', () => {
    const html = renderToStaticMarkup(React.createElement(FocusWorkbench))
    expect(html).not.toContain('预备 4 拍')
    expect(html).not.toContain('踩中判定')
    expect(html).not.toContain('n / 30')
    expect(html).not.toContain('准备晋级')
    expect(html).not.toContain('已超过打工人')
    expect(html).not.toContain('已超越打工人')
    expect(html).toContain('开始练习')
  })

  it('ships one accent per skin and the running-focus action rail styles', () => {
    expect(WEIBAI_CSS).toContain('.wb-tg-card')
    expect(WEIBAI_CSS).toContain('--wb-tg-accent: #d9f576')
    expect(WEIBAI_CSS).toContain("data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='paper'][data-wb-theme='light'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='paper'][data-wb-theme='dark'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='mist'][data-wb-theme='light'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='mist'][data-wb-theme='dark'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain('--wb-tg-accent: #c9d69b')
    expect(WEIBAI_CSS).toContain('--wb-tg-accent: #a8d9dc')
    expect(WEIBAI_CSS).toContain('grid-template-columns: 37% 63%')
    expect(WEIBAI_CSS).toContain('grid-template-columns: .85fr 1.15fr')
    expect(WEIBAI_CSS).toContain('@container wbtg (max-width: 559px)')
    expect(WEIBAI_CSS).toContain('.wb-tg-actionbar.is-imminent { background: var(--wb-tg-accent);')
    expect(WEIBAI_CSS).toContain('.wb-tg-actionbar.is-later { background: rgb(173 190 158 / 10%);')
    expect(WEIBAI_CSS).toContain('.wb-tg-runstage')
    expect(WEIBAI_CSS).toContain('.wb-tg-collapse')
    expect(WEIBAI_CSS).toContain('.wb-tg-worktitle')
  })

  it('maps existing 24s stage boundaries to the rank track, including frozen pause state', () => {
    const idle = getFocusRankTrackState('idle', null)
    expect(idle.currentNumber).toBe(1)
    expect(idle.fill).toBe(0)
    expect(idle.nextText).toBe('下一段 · 00:24 后')
    expect(idle.stages[0]?.itemClass).toContain('is-current')
    expect(idle.stages[1]?.itemClass).toContain('is-unreached')

    const beforeSecond = getFocusRankTrackState('running', { elapsedMs: 23_999, level: FOCUS_LEVELS[0]! })
    expect(beforeSecond.currentNumber).toBe(1)
    expect(beforeSecond.nextText).toBe('下一段 · 00:01 后')

    const atSecond = getFocusRankTrackState('running', { elapsedMs: 24_000, level: FOCUS_LEVELS[1]! })
    expect(atSecond.currentNumber).toBe(2)
    expect(atSecond.fill).toBeCloseTo(20)
    expect(atSecond.nextText).toBe('下一段 · 00:24 后')
    expect(atSecond.stages[0]?.itemClass).toContain('is-reached')
    expect(atSecond.stages[1]?.itemClass).toContain('is-current')

    const paused = getFocusRankTrackState('paused', { elapsedMs: 24_000, level: FOCUS_LEVELS[1]! })
    expect(paused.currentNumber).toBe(2)
    expect(paused.fill).toBeCloseTo(20)
    expect(paused.nextText).toBe('下一段 · 00:24 后')

    const highest = getFocusRankTrackState('running', { elapsedMs: 96_000, level: FOCUS_LEVELS[4]! })
    expect(highest.currentNumber).toBe(5)
    expect(highest.nextText).toBe('已达最高段位')
    expect(highest.fill).toBeCloseTo(80)

    const finished = getFocusRankTrackState('finished', { elapsedMs: 120_000, level: FOCUS_LEVELS[4]! })
    expect(finished.currentNumber).toBe(5)
    expect(finished.fill).toBe(100)
    expect(finished.nextText).toBe('本轮完成')
    expect(finished.stages.every((stage) => stage.reached)).toBe(true)
    expect(finished.stages[4]?.itemClass).toContain('is-current')
  })

  it('derives only ↑ 收紧 / ↓ 放松 action bars and never puts flavour cues on the rail', () => {
    const bars = buildFocusActionBars()
    expect(bars.length).toBeGreaterThan(FOCUS_CHART.length)
    expect(bars.every((bar) => bar.label === '↑ 收紧' || bar.label === '↓ 放松')).toBe(true)
    expect(new Set(bars.map((bar) => bar.label))).toEqual(new Set(['↑ 收紧', '↓ 放松']))
    for (const forbidden of ['准备晋级', '快收', '提住', '收50%', '拉满', '老板走了', '王者保持', '冲王者']) {
      expect(bars.some((bar) => bar.label.includes(forbidden))).toBe(false)
    }
    const contractStarts = bars.filter((bar) => bar.kind === 'contract').map((bar) => bar.start)
    expect(contractStarts).toEqual(FOCUS_CHART.map((cue) => cue.at))
    expect(bars[0]).toMatchObject({ kind: 'contract', start: 0, label: '↑ 收紧' })
    // LV1 第一拍 1.15s 保持结束 → 2s 下一拍之前有明确放松段。
    expect(bars.some((bar) => bar.kind === 'relax' && bar.start === 1_150)).toBe(true)
    // LV4 的 1.65s 长保持结束、2s 下一拍之前有 350ms 放松段。
    expect(bars.some((bar) => bar.kind === 'relax' && bar.start === 73_650)).toBe(true)
    // LV2 三连 0/500/1000ms 快收之间不插入 180ms 的放松条；三连结束后的 820ms 空隙才出现 ↓ 放松。
    expect(bars.some((bar) => bar.kind === 'relax' && bar.start > 24_000 && bar.start < 25_000)).toBe(false)
    expect(bars.some((bar) => bar.kind === 'relax' && bar.start === 25_180)).toBe(true)
  })

  it('turns action bars into stable 保持收紧 / 保持放松 text for the countdown row and figure', () => {
    expect(getFocusActionMoment(0)).toMatchObject({ kind: 'contract', label: '保持收紧' })
    expect(getFocusActionMoment(1_149).label).toBe('保持收紧')
    expect(getFocusActionMoment(1_150)).toMatchObject({ kind: 'relax', label: '保持放松' })
    expect(getFocusActionMoment(1_999).label).toBe('保持放松')
    expect(getFocusActionMoment(2_000).label).toBe('保持收紧')
    // LV2 快收连拍中途保持收紧，群组结束后切到保持放松。
    expect(getFocusActionMoment(24_000).label).toBe('保持收紧')
    expect(getFocusActionMoment(24_180).label).toBe('保持收紧')
    expect(getFocusActionMoment(25_180).label).toBe('保持放松')
    expect(getFocusActionMoment(26_000).label).toBe('保持收紧')
    // LV4 长保持之间 350ms 的短暂放松也可读。
    expect(getFocusActionMoment(73_800).label).toBe('保持放松')
    expect(getFocusActionMoment(74_000).label).toBe('保持收紧')
  })

  it('marks exactly the next approaching bar as the single accent action and drops passed bars', () => {
    const atStart = getVisibleFocusActionBars(0)
    expect(atStart.every((bar) => bar.label === '↑ 收紧' || bar.label === '↓ 放松')).toBe(true)
    expect(atStart.filter((bar) => bar.imminent)).toHaveLength(1)
    expect(atStart[0]).toMatchObject({ kind: 'contract', start: 0, deltaMs: 0, imminent: true, progress: 1 })

    const midGap = getVisibleFocusActionBars(500)
    expect(midGap.some((bar) => bar.start === 0)).toBe(false)
    expect(midGap.filter((bar) => bar.imminent)).toHaveLength(1)
    expect(midGap[0]).toMatchObject({ kind: 'relax', start: 1_150, imminent: true })
    expect(midGap[0]?.deltaMs).toBe(650)

    const crossing = getVisibleFocusActionBars(1_150)
    expect(crossing.filter((bar) => bar.imminent)).toHaveLength(1)
    expect(crossing.some((bar) => bar.kind === 'relax' && bar.deltaMs === 0 && bar.imminent)).toBe(true)
    expect(crossing.some((bar) => bar.kind === 'contract' && bar.start === 2_000 && !bar.imminent)).toBe(true)

    const faded = getVisibleFocusActionBars(1_511)
    expect(faded.every((bar) => bar.start !== 1_150)).toBe(true)
    expect(faded.filter((bar) => bar.imminent)).toHaveLength(1)
  })
})
