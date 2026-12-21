import type { CSSProperties, ReactElement } from 'react'
import { FocusBrandGlyph, getFocusDifficultyBrand } from './focus-action-icon'
import type { FocusActionKind, FocusDifficulty, FocusDirection, FocusView } from './focus-game'
import { getFocusFigurePose, type FocusFigurePhase } from './focus-figure-motion'

export interface FocusFigureProps {
  readonly phase: FocusFigurePhase
  /** 品牌身份跟随当前难度：1 Grok / 2 Claude Code / 3 ChatGPT。 */
  readonly difficulty: FocusDifficulty
  readonly action?: FocusActionKind | null
  readonly direction?: FocusDirection | null
  readonly holding?: boolean
  readonly holdProgress?: number | null
  readonly feedback?: FocusView['feedback'] | null
  readonly boss?: boolean
}

const TORSO_PATH = 'M96 31c-1.2 10-1.3 22 0 33'
const THIGH_PATH = 'M96 64c-7 3-16 5-25 5'
const SHIN_PATH = 'M71 69c-5 6-9 14-11 21'

/**
 * 本地卡片与 DSH 宽版共用的坐姿小人。
 * 分层：骨架（躯干/骨盆/小腿各自唯一 transform）→ 核心位置 → 能量环 → 品牌 Logo → 命中反馈。
 * 品牌只由 difficulty 决定；lift / open 只改变颜色和动作能量，不改变品牌身份。
 */
export function FocusFigure({
  phase,
  difficulty,
  action = null,
  direction = null,
  holding = false,
  holdProgress = null,
  feedback = null,
  boss = false
}: FocusFigureProps): ReactElement {
  const running = phase === 'running'
  const fx = running && feedback && (feedback.kind === 'perfect' || feedback.kind === 'good' || feedback.kind === 'hold' || feedback.kind === 'miss')
    ? feedback
    : null
  const brand = getFocusDifficultyBrand(difficulty)
  const pose = getFocusFigurePose({ phase, action, direction, holding, holdProgress })
  const style = {
    '--ff-hip-shift': pose.hipShift.toFixed(2) + 'px',
    '--ff-torso-scale': pose.torsoScale.toFixed(4),
    '--ff-shin-scale': pose.shinScale.toFixed(4)
  } as CSSProperties
  const className = [
    'focus-figure',
    'is-' + phase,
    action ? 'is-action-' + action : '',
    direction ? 'is-' + direction : '',
    holding ? 'is-holding' : '',
    boss ? 'is-boss' : '',
    fx ? 'has-fx is-fx-' + (fx.action ?? 'none') + ' is-fx-' + fx.kind : ''
  ].filter(Boolean).join(' ')

  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 170 104"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-action={action ?? 'neutral'}
      data-direction={direction ?? 'none'}
      data-difficulty={difficulty}
      data-brand={brand.brand}
    >
      <g className="focus-figure__furniture">
        <path d="M17 59h73" />
        <path d="M23 59v38M85 59v38" />
        <path d="M15 97h86" className="focus-figure__soft" />
        <path d="M125 37c3 0 4 2 4 6v43" />
        <path d="M112 88h29M119 88v9M135 88v9" />
      </g>
      <g className="focus-figure__keys" aria-hidden="true">
        <rect x="42" y="53.5" width="4" height="2" rx=".6" />
        <rect x="49" y="53.5" width="4" height="2" rx=".6" />
        <rect x="56" y="53.5" width="4" height="2" rx=".6" />
      </g>

      {/* 人体骨架层：固定基准路径，由 CSS 变量驱动三组互不争用的 transform。 */}
      <g className="focus-figure__skeleton">
        <circle cx="96" cy="21" r="9.5" />
        <g className="focus-figure__torso-part"><path d={TORSO_PATH} /></g>
        <path d="M96 42c-13 0-27 7-40 14" />
        <g className="focus-figure__pelvis-part"><path d={THIGH_PATH} /></g>
        <g className="focus-figure__shin-part"><path d={SHIN_PATH} /></g>
        <path d="M61 90h14" />
      </g>

      {/* 核心位置层只负责随骨盆升降；命中弹跳和反馈都在内部独立层。 */}
      <g className="focus-figure__core-position">
        <g className="focus-figure__aura">
          <circle className="focus-figure__halo" cx="96" cy="64" r="17" />
          <circle className="focus-figure__pulse" cx="96" cy="64" r="10.2" />
          <circle className="focus-figure__disc" cx="96" cy="64" r="10.2" />
          <circle className="focus-figure__ring" cx="96" cy="64" r="10.2" />
          <path className="focus-figure__crown" d="m90 47 3-4 3 4 3-4 3 4" />
        </g>
        <g key={'hit-' + (fx ? fx.seq : 'base')} className="focus-figure__hit">
          <g className="focus-figure__logo" transform="translate(84 52)">
            <FocusBrandGlyph level={difficulty} />
          </g>
        </g>
        <g key={'fx-' + (fx ? fx.seq : 0)} className={'focus-figure__feedback' + (fx ? ' is-' + (fx.action ?? 'none') + ' is-fx-' + fx.kind : '')}>
          <circle className="focus-figure__fx-ring focus-figure__fx-ring--inner" cx="96" cy="64" r="13" />
          <circle className="focus-figure__fx-ring focus-figure__fx-ring--outer" cx="96" cy="64" r="13" />
          <g className="focus-figure__fx-lift">
            <path d="M96 50v-7" />
            <path d="M83 54l-4-5M109 54l4-5" />
          </g>
          <g className="focus-figure__fx-open">
            <circle cx="96" cy="64" r="13" />
            <path d="M80 64H68M112 64h12" />
            <path d="M85 75l-6 4M107 75l6 4" />
          </g>
          <g className="focus-figure__fx-steps">
            <rect x="81" y="80" width="9" height="2.6" rx="1.3" />
            <rect x="91.5" y="80" width="9" height="2.6" rx="1.3" />
            <rect x="102" y="80" width="9" height="2.6" rx="1.3" />
          </g>
        </g>
      </g>
    </svg>
  )
}
