import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  FOCUS_ACTION_META,
  FOCUS_CHART,
  FOCUS_LEVELS,
  FOCUS_NOTE_CHART,
  FOCUS_OPEN_CHART,
  FOCUS_TOTAL_OPENS,
  getFocusChartBundle
} from '../../src/shared/focus-game'
import {
  FocusWorkbench,
  buildFocusActionBars,
  getFocusActionBarsForDifficulty,
  getFocusActionMoment,
  getFocusRankTrackState,
  getVisibleFocusActionBars
} from './focus-workbench'
import { WEIBAI_CSS } from './styles'

describe('FocusWorkbench (DSH exercise page)', () => {
  it('renders the idle workbench with a four-note preview of the Taiko-like action set', () => {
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
    expect(html).toContain('跟着节拍短提、长提，少量舒展；右上角切换难度与音乐。')
    expect(html).toContain('音乐在右侧可切换 / 静音 · 随时可收起')
    expect(html).toContain('data-wb-focus-difficulty="2"')
    expect(html).toContain('难度 2')
    expect(html).toContain('focus-difficulty-mark--2')
    expect(html).toContain('data-wb-focus-music="ode"')
    // 难度按钮与共享小人的臀部 Logo 使用同一份品牌路径。
    expect((html.match(/data-brand="claude-code"/g) ?? []).length).toBe(2)
    expect(html).toContain('欢乐颂')
    expect(html).toContain('02:00')
    expect(html).toContain('120')
    expect(html).toContain('开始练习')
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
    expect(html).toContain('wb-tg-note is-preview is-quick-lift')
    expect(html).toContain('wb-tg-note is-preview is-quick-open')
    expect(html).toContain('wb-tg-note is-preview is-hold-lift is-lift is-hold')
    expect(html).toContain('wb-tg-note is-preview is-peak-lift')
    for (const label of ['短提', '短张', '长提', '强提']) expect(html).toContain(label)
    expect(html).toContain('wb-tg-note is-preview is-quick-lift')
    expect(html).toContain('wb-tg-hitzone')
    expect(html).toContain('wb-tg-lane__legend')
    expect(html).toContain('focus-mark--lift')
    expect(html).toContain('focus-mark--open')
    expect(html).toContain('focus-mark__chrys')
    expect(html).toContain('focus-mark__sun')
    expect(html).toContain('focus-mark__rays--in')
    expect(html).toContain('focus-mark__rays--out')
    expect(html).toContain('按住到长条走完')
    expect(html).toContain('wb-tg-pad--lift')
    expect(html).toContain('wb-tg-pad--open')
    expect(html).toContain('>F</kbd>')
    expect(html).toContain('>J</kbd>')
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

  it('ships six skin palettes, semantic lift/open/peak tokens and action note styles', () => {
    expect(WEIBAI_CSS).toContain('.wb-tg-card')
    expect(WEIBAI_CSS).toContain('--wb-tg-accent: #d9f576')
    expect(WEIBAI_CSS).toContain("data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='paper'][data-wb-theme='light'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='paper'][data-wb-theme='dark'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='mist'][data-wb-theme='light'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain("data-wb-skin='mist'][data-wb-theme='dark'] .wb-focus-view")
    expect(WEIBAI_CSS).toContain('--wb-tg-accent: #c9d69b')
    expect(WEIBAI_CSS).toContain('--wb-tg-accent: #a8d9dc')
    expect(WEIBAI_CSS).toContain('--wb-tg-lift: #ff9c7e')
    expect(WEIBAI_CSS).toContain('--wb-tg-open: #7adad6')
    expect(WEIBAI_CSS).toContain('--wb-tg-peak: #ffd166')
    expect(WEIBAI_CSS).toContain('grid-template-columns: 37% 63%')
    expect(WEIBAI_CSS).toContain('grid-template-columns: .85fr 1.15fr')
    expect(WEIBAI_CSS).toContain('@container wbtg (max-width: 559px)')
    expect(WEIBAI_CSS).toContain('.wb-tg-lane__field.is-lane')
    expect(WEIBAI_CSS).toContain('.wb-tg-beatline')
    expect(WEIBAI_CSS).toContain('.wb-tg-hitzone')
    expect(WEIBAI_CSS).toContain('.wb-tg-lane__legend')
    expect(WEIBAI_CSS).toContain('@keyframes wb-tg-token-hit')
    expect(WEIBAI_CSS).toContain('.focus-figure__logo')
    expect(WEIBAI_CSS).toContain('--ff-lift: var(--wb-tg-lift)')
    expect(WEIBAI_CSS).toContain('--ff-open: var(--wb-tg-open)')
    expect(WEIBAI_CSS).toContain('.wb-tg-targetflash')
    expect(WEIBAI_CSS).toContain('@keyframes focus-rays-in')
    expect(WEIBAI_CSS).toContain('@keyframes wb-tg-target-flash')
    expect(WEIBAI_CSS).toContain('.wb-tg-note.is-quick-lift')
    expect(WEIBAI_CSS).toContain('.wb-tg-note.is-quick-open')
    expect(WEIBAI_CSS).toContain('.wb-tg-note.is-stairs-up')
    expect(WEIBAI_CSS).toContain('.wb-tg-note.is-stairs-down')
    expect(WEIBAI_CSS).toContain('.wb-tg-note.is-peak-lift')
    expect(WEIBAI_CSS).toContain('.wb-tg-pad--lift')
    expect(WEIBAI_CSS).toContain('.wb-tg-pad--open')
    expect(WEIBAI_CSS).toContain('.focus-figure__feedback.is-peak-lift')
    expect(WEIBAI_CSS).toContain('.wb-tg-runstage')
    expect(WEIBAI_CSS).toContain('.wb-tg-collapse')
    expect(WEIBAI_CSS).toContain('.wb-tg-worktitle')
    expect(WEIBAI_CSS).toContain('.wb-tg-difficulty')
    expect(WEIBAI_CSS).toContain('.wb-tg-difficulty.is-level-1')
    expect(WEIBAI_CSS).toContain('.wb-tg-difficulty.is-level-3')
    expect(WEIBAI_CSS).toContain('.wb-tg-musicbtn')
    expect(WEIBAI_CSS).toContain('.wb-tg-lane__tools')
    expect(WEIBAI_CSS).toContain('.focus-difficulty-mark')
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

  it('builds action bars for all eight actions on difficulty 3 while default difficulty trims Katsu', () => {
    const bars = buildFocusActionBars()
    expect(bars).toHaveLength(FOCUS_NOTE_CHART.length)
    expect(bars.filter((bar) => bar.direction === 'lift')).toHaveLength(FOCUS_CHART.length)
    expect(bars.filter((bar) => bar.direction === 'open')).toHaveLength(FOCUS_OPEN_CHART.length)
    expect(FOCUS_TOTAL_OPENS).toBe(21)
    expect(FOCUS_TOTAL_OPENS).toBeLessThan(93)
    expect(new Set(bars.map((bar) => bar.action)).size).toBe(5)
    const fullBars = getFocusActionBarsForDifficulty(3)
    const fullBundle = getFocusChartBundle(3)
    expect(fullBars).toHaveLength(fullBundle.totalNotes)
    expect(fullBundle.totalOpens).toBe(39)
    expect(new Set(fullBars.map((bar) => bar.action)).size).toBe(8)
    for (const meta of Object.values(FOCUS_ACTION_META)) {
      expect(fullBars.some((bar) => bar.action === meta.action && bar.label === meta.railLabel)).toBe(true)
    }
    for (const forbidden of ['准备晋级', '快收', '提住', '收50%', '拉满', '老板走了', '王者保持', '冲王者']) {
      expect(fullBars.some((bar) => bar.label.includes(forbidden))).toBe(false)
    }
    expect(bars[0]).toMatchObject({ action: 'hold-lift', direction: 'lift', kind: 'hold', start: 0, endAt: 1_150, label: '↑ 长提' })
    const firstOpen = bars.find((bar) => bar.direction === 'open')!
    expect(firstOpen).toMatchObject({ action: 'hold-open', start: 1_150, endAt: 1_750, label: '↓ 长张' })
    expect(fullBars.find((bar) => bar.action === 'quick-open')).toMatchObject({ kind: 'tap', label: '↓ 短张' })
    expect(fullBars.find((bar) => bar.action === 'stairs-up')?.label).toBe('↑ 阶梯提')
    expect(fullBars.find((bar) => bar.action === 'stairs-down')?.label).toBe('↓ 阶梯张')
    expect(fullBars.find((bar) => bar.action === 'peak-lift')?.label).toBe('★ 强提')
  })

  it('turns action bars into concrete current-action labels and hold progress', () => {
    expect(getFocusActionMoment(0)).toMatchObject({ action: 'hold-lift', direction: 'lift', label: '长提', holding: true })
    expect(getFocusActionMoment(1_149)).toMatchObject({ action: 'hold-lift', label: '长提', holding: true })
    expect(getFocusActionMoment(1_150)).toMatchObject({ action: 'hold-open', direction: 'open', label: '长张', holding: true })
    expect(getFocusActionMoment(1_500).holdProgress).toBeGreaterThan(0.5)
    expect(getFocusActionMoment(1_800)).toMatchObject({ action: 'hold-open', holding: false })
    expect(getFocusActionMoment(2_000)).toMatchObject({ action: 'hold-lift', label: '长提', holding: true })
    // LV2 连拍：默认难度只保留提拍，不再每个 250ms 补张。
    expect(getFocusActionMoment(24_000)).toMatchObject({ action: 'flutter', label: '连拍' })
    expect(getFocusActionMoment(24_250)).not.toMatchObject({ action: 'quick-open' })
    expect(getFocusActionMoment(24_500)).toMatchObject({ action: 'flutter', label: '连拍' })
    // 难度 3 才在两段提之间补一拍短张；随后接阶梯提。
    const fullBars = getFocusActionBarsForDifficulty(3)
    expect(getFocusActionMoment(48_250, fullBars)).toMatchObject({ action: 'quick-open', label: '短张' })
    expect(getFocusActionMoment(48_500, fullBars)).toMatchObject({ action: 'stairs-up', label: '阶梯提' })
    // 长休息才回到中性「放松」；最后一轮动作结束后保持放松直到计时结束。
    expect(getFocusActionMoment(119_000)).toMatchObject({ action: null, label: '放松' })
  })

  it('marks exactly one next/active bar as accent and pins active holds on the hit line', () => {
    const atStart = getVisibleFocusActionBars(0)
    expect(atStart.filter((bar) => bar.imminent)).toHaveLength(1)
    expect(atStart[0]).toMatchObject({ action: 'hold-lift', direction: 'lift', kind: 'hold', start: 0, deltaMs: 0, active: true, progress: 1, holdProgress: 0, imminent: true })
    expect(atStart.some((bar) => bar.action === 'hold-open' && bar.start === 1_150 && !bar.active)).toBe(true)

    const midHold = getVisibleFocusActionBars(575)
    const active = midHold.find((bar) => bar.start === 0)!
    expect(active).toMatchObject({ active: true, deltaMs: 0, progress: 1, passed: false })
    expect(active.holdProgress).toBeCloseTo(0.5, 2)
    expect(midHold.filter((bar) => bar.imminent)).toHaveLength(1)

    const atHandover = getVisibleFocusActionBars(1_150)
    const passedLift = atHandover.find((bar) => bar.start === 0)!
    expect(passedLift).toMatchObject({ passed: true, active: false })
    expect(passedLift.imminent).toBe(false)
    const openHold = atHandover.find((bar) => bar.action === 'hold-open')!
    expect(openHold).toMatchObject({ active: true, deltaMs: 0, progress: 1, passed: false, imminent: true })
    expect(atHandover.filter((bar) => bar.imminent)).toHaveLength(1)

    const faded = getVisibleFocusActionBars(1_520)
    expect(faded.some((bar) => bar.start === 0)).toBe(false)
    expect(faded.find((bar) => bar.action === 'hold-open')?.active).toBe(true)
    expect(faded.filter((bar) => bar.imminent)).toHaveLength(1)

    const longOpen = getVisibleFocusActionBars(25_250)
    expect(longOpen.some((bar) => bar.action === 'hold-open' && bar.active && bar.deltaMs === 0)).toBe(true)
    expect(longOpen.filter((bar) => bar.imminent)).toHaveLength(1)
    // 难度 3 的短张在对应轨道上同样钉在判定鼓面。
    const fullLane = getVisibleFocusActionBars(48_250, getFocusActionBarsForDifficulty(3), 1_100)
    expect(fullLane.some((bar) => bar.action === 'quick-open' && bar.active && bar.deltaMs === 0)).toBe(true)
    expect(fullLane.filter((bar) => bar.imminent)).toHaveLength(1)
  })
})
