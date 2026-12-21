import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FocusDifficultyIcon, getFocusDifficultyBrand } from './focus-action-icon'
import { FOCUS_ACTION_META, type FocusActionKind, type FocusDifficulty, type FocusDirection } from './focus-game'
import { FocusFigure } from './focus-figure'
import { FOCUS_FIGURE_CSS } from './focus-figure-styles'
import { FOCUS_FIGURE_RIG, getFocusFigureJoints, getFocusFigurePose } from './focus-figure-motion'

function feedbackFor(action: FocusActionKind, direction: FocusDirection, seq = 1) {
  return { seq, kind: 'perfect' as const, text: '到位', at: 0, action, direction, ageMs: 12 }
}

const ACTION_KINDS = Object.keys(FOCUS_ACTION_META) as FocusActionKind[]
const BRANDS: ReadonlyArray<[FocusDifficulty, string]> = [
  [1, 'grok'],
  [2, 'claude-code'],
  [3, 'chatgpt']
]

describe('共享小人 FocusFigure', () => {
  it('臀部 Logo 始终跟随难度品牌，lift / open 只切换方向而不改变品牌', () => {
    for (const [level, brand] of BRANDS) {
      const mark = getFocusDifficultyBrand(level)
      const lift = renderToStaticMarkup(React.createElement(FocusFigure, {
        phase: 'running',
        difficulty: level,
        action: 'hold-lift',
        direction: 'lift',
        holding: true,
        holdProgress: 0.5
      }))
      const open = renderToStaticMarkup(React.createElement(FocusFigure, {
        phase: 'running',
        difficulty: level,
        action: 'hold-open',
        direction: 'open',
        holding: true,
        holdProgress: 0.5
      }))
      const icon = renderToStaticMarkup(React.createElement(FocusDifficultyIcon, { level }))

      expect(mark.brand).toBe(brand)
      for (const html of [lift, open]) {
        expect(html).toContain('data-brand="' + brand + '"')
        expect(html).toContain('data-difficulty="' + level + '"')
        expect(html).toContain('focus-figure__logo')
        // 难度按钮与臀部 Logo 复用完全相同的纯 SVG path，不重绘、不嵌套 foreignObject。
        expect(html).toContain('d="' + mark.path + '"')
        expect(html).not.toContain('foreignObject')
        expect(icon).toContain('d="' + mark.path + '"')
      }
      if (level === 2) {
        // Claude Code 用整枚星芒轮廓，经 transform 归一到 24×24；按钮与臀部 Logo 完全一致。
        expect(lift).toContain('transform="translate(0 -96) scale(.24)"')
        expect(open).toContain('transform="translate(0 -96) scale(.24)"')
        expect(icon).toContain('transform="translate(0 -96) scale(.24)"')
      }
      expect(lift).toContain('is-lift')
      expect(open).toContain('is-open')
    }
  })

  it('保留八种动作标记，命中只作用在 hit / feedback 层，不碰位置层', () => {
    expect(ACTION_KINDS).toHaveLength(8)
    for (const action of ACTION_KINDS) {
      const meta = FOCUS_ACTION_META[action]
      const html = renderToStaticMarkup(React.createElement(FocusFigure, {
        phase: 'running',
        difficulty: 2,
        action,
        direction: meta.direction,
        holding: true,
        holdProgress: 0.5,
        feedback: feedbackFor(action, meta.direction)
      }))
      expect(html).toContain('is-action-' + action)
      expect(html).toContain('has-fx is-fx-' + action + ' is-fx-perfect')
      expect(html).toContain('data-brand="claude-code"')
      expect(FOCUS_FIGURE_CSS).toContain(action)
    }
    expect(FOCUS_FIGURE_CSS).toContain('.focus-figure.has-fx.is-fx-quick-lift .focus-figure__hit')
    expect(FOCUS_FIGURE_CSS).toContain('.focus-figure__core-position { transform: translateY(var(--ff-hip-shift, 0px)); }')
    expect(FOCUS_FIGURE_CSS).not.toMatch(/has-fx[^\n]*focus-figure__core-position[^\n]*\{[^}]*animation:/)
  })

  it('人体关节保持连续，脚踝固定在 y=90；暂停保留当前动作进度', () => {
    let samples = 0
    for (const action of ACTION_KINDS) {
      const meta = FOCUS_ACTION_META[action]
      for (const phase of ['running', 'paused'] as const) {
        for (const holding of [false, true]) {
          for (const progress of [0, 0.25, 0.51, 0.8, 1]) {
            const pose = getFocusFigurePose({
              phase,
              action,
              direction: meta.direction,
              holding,
              holdProgress: holding ? progress : null
            })
            const joints = getFocusFigureJoints(pose)
            expect(joints.torsoBottomY).toBeCloseTo(joints.hipY, 8)
            expect(joints.kneeY).toBeCloseTo(joints.shinTopY, 8)
            expect(joints.ankleY).toBe(FOCUS_FIGURE_RIG.ankleY)
            expect(Number.isFinite(pose.hipShift)).toBe(true)
            samples += 1
          }
        }
      }
    }
    expect(samples).toBe(160)

    const running = getFocusFigurePose({ phase: 'running', action: 'hold-lift', direction: 'lift', holding: true, holdProgress: 0.5 })
    const paused = getFocusFigurePose({ phase: 'paused', action: 'hold-lift', direction: 'lift', holding: true, holdProgress: 0.5 })
    expect(paused).toEqual(running)
    expect(getFocusFigurePose({ phase: 'idle', action: 'hold-lift', direction: 'lift', holding: true, holdProgress: 1 }).hipShift).toBe(0)
    expect(getFocusFigurePose({ phase: 'finished', action: 'peak-lift', direction: 'lift', holding: true, holdProgress: 1 }).hipShift).toBe(0)
  })

  it('共享样式不写死颜色，颜色只走方向变量，且包含分层与减少动效规则', () => {
    expect(FOCUS_FIGURE_CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(FOCUS_FIGURE_CSS).toContain('color: var(--ff-lift)')
    expect(FOCUS_FIGURE_CSS).toContain('color: var(--ff-open)')
    for (const layer of [
      'focus-figure__skeleton',
      'focus-figure__torso-part',
      'focus-figure__pelvis-part',
      'focus-figure__shin-part',
      'focus-figure__core-position',
      'focus-figure__aura',
      'focus-figure__logo',
      'focus-figure__feedback'
    ]) {
      expect(FOCUS_FIGURE_CSS).toContain(layer)
    }
    expect(FOCUS_FIGURE_CSS).toContain('@media (prefers-reduced-motion: reduce)')
    expect(FOCUS_FIGURE_CSS).toContain('transition: transform var(--ff-motion-duration) linear')
  })

  it('完整渲染时各层齐全，老板态与反馈态只加在各自层级', () => {
    const html = renderToStaticMarkup(React.createElement(FocusFigure, {
      phase: 'running',
      difficulty: 3,
      action: 'peak-lift',
      direction: 'lift',
      holding: true,
      holdProgress: 0.7,
      feedback: { seq: 9, kind: 'hold', text: '保持', at: 0, action: 'peak-lift', direction: 'lift', ageMs: 20 },
      boss: true
    }))
    expect(html).toContain('class="focus-figure is-running is-action-peak-lift is-lift is-holding is-boss has-fx is-fx-peak-lift is-fx-hold"')
    expect(html).toContain('focus-figure__skeleton')
    expect(html).toContain('focus-figure__torso-part')
    expect(html).toContain('focus-figure__pelvis-part')
    expect(html).toContain('focus-figure__shin-part')
    expect(html).toContain('focus-figure__core-position')
    expect(html).toContain('focus-figure__aura')
    expect(html).toContain('focus-figure__logo')
    expect(html).toContain('focus-figure__feedback is-peak-lift is-fx-hold')
    expect(html).toContain('data-brand="chatgpt"')
  })
})
