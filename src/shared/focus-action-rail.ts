import {
  FOCUS_BEAT_MS,
  FOCUS_DEFAULT_DIFFICULTY,
  FOCUS_GAME_DURATION_MS,
  getFocusChartBundle,
  FOCUS_NOTE_CHART,
  FOCUS_RAIL_LEAD_MS,
  FOCUS_RESULT_VISUAL_MS,
  FOCUS_TAP_VISUAL_MS,
  getFocusActionMeta,
  type FocusActionKind,
  type FocusCue,
  type FocusCueKind,
  type FocusDifficulty,
  type FocusDirection
} from './focus-game'

export const ACTION_RAIL_LEAD_MS = FOCUS_RAIL_LEAD_MS
export const ACTION_RAIL_AFTER_MS = FOCUS_RESULT_VISUAL_MS
export const ACTION_ACCENT_WINDOW_MS = 180

/* ── 水平太鼓式传送带几何（本地 / DSH 共用，未来配乐时按时间等距映射） ──
   判定鼓面固定在轨道左侧 target%，未来音符在右侧按「距命中还有多少毫秒」线性排开。
   长条只从头部向右延伸未来时长，并在尾部预留 TAIL_GUARD_MS 的视觉安全距，
   这样下一枚方块（即使紧贴长条结束时刻）永远不会压进当前长条里。 */
export const FOCUS_LANE_TARGET_PCT = 13
export const FOCUS_LANE_TRAVEL_PCT = 80
export const FOCUS_LANE_TAIL_GUARD_MS = 110

export interface FocusLaneNoteLayout {
  /** 方块中心 / 长条头部的横向位置（轨道宽度百分比）。 */
  readonly xPct: number
  /** 长条向右延伸的宽度（轨道宽度百分比）；点按与已过线为 0。 */
  readonly barWidthPct: number
  /** 当前还剩多少毫秒的按住时间（点到时 / 过线后为 0）。 */
  readonly remainingMs: number
  /** 按住进行中隐藏头部，让长条看起来从判定鼓面里抽出来。 */
  readonly headHidden: boolean
}

/**
 * 时间 → 横向像素的纯函数。upcoming 时越远的音符越靠右；命中时到达 target；
 * 按住中头部钉在 target，长条按剩余时间向右收缩；过线后只留判定点余晖。
 */
export function getFocusLaneNoteLayout(
  view: Pick<FocusActionBarView, 'kind' | 'start' | 'endAt' | 'progress' | 'active' | 'passed'>,
  elapsedMs: number,
  leadMs: number = ACTION_RAIL_LEAD_MS
): FocusLaneNoteLayout {
  const closeness = clamp01(view.progress)
  const xPct = FOCUS_LANE_TARGET_PCT + FOCUS_LANE_TRAVEL_PCT * (1 - closeness)
  if (view.kind !== 'hold') {
    return { xPct, barWidthPct: 0, remainingMs: 0, headHidden: false }
  }
  const total = Math.max(0, view.endAt - view.start)
  let remaining = total
  if (view.passed) remaining = 0
  else if (view.active) remaining = Math.max(0, view.endAt - Math.max(elapsedMs, view.start))
  const usable = Math.max(0, remaining - FOCUS_LANE_TAIL_GUARD_MS)
  const barWidthPct = leadMs > 0 ? (usable / leadMs) * FOCUS_LANE_TRAVEL_PCT : 0
  return { xPct, barWidthPct, remainingMs: remaining, headHidden: view.active && !view.passed }
}

export interface FocusLaneBeatLine {
  readonly beat: number
  readonly xPct: number
  readonly measure: boolean
  readonly opacity: number
}

/** 随时钟向左流动的节拍线：每拍一条，4 拍（2 秒）一条小节线，给 120 BPM 一个可见的脉动。 */
export function getFocusLaneBeatLines(
  elapsedMs: number,
  leadMs: number = ACTION_RAIL_LEAD_MS,
  beatMs: number = FOCUS_BEAT_MS
): readonly FocusLaneBeatLine[] {
  const elapsed = Math.max(0, elapsedMs)
  if (leadMs <= 0 || beatMs <= 0) return []
  const lines: FocusLaneBeatLine[] = []
  const firstBeat = Math.max(0, Math.ceil(elapsed / beatMs - 1e-6))
  for (let beat = firstBeat; beat * beatMs - elapsed <= leadMs + 1e-6; beat += 1) {
    const delta = beat * beatMs - elapsed
    if (delta < -1e-6) continue
    const distance = clamp01(delta / leadMs)
    const measure = beat % 4 === 0
    lines.push({
      beat,
      xPct: FOCUS_LANE_TARGET_PCT + FOCUS_LANE_TRAVEL_PCT * distance,
      measure,
      opacity: 0.5 + 0.4 * distance
    })
  }
  return lines
}

/* ── 音游式动作轨模型（本地卡片版与 DSH 宽版共用） ─────────────
   轨道直接由 FOCUS_NOTE_CHART 派生：97 个提拍（短提/长提/连拍/阶梯提/强提）
   + 派生的张拍（短张/长张/阶梯张），一共八种动作。这里只做时间→视图映射，
   判定仍由 focus-game.ts 的同一份状态机驱动。 */
export interface FocusActionBar {
  readonly id: string
  readonly action: FocusActionKind
  readonly direction: FocusDirection
  readonly kind: FocusCueKind
  readonly start: number
  readonly endAt: number
  readonly label: string
  readonly shortLabel: string
  readonly glyph: string
  readonly flavor: string
  readonly countsAsLift: boolean
}

export interface FocusActionMoment {
  readonly action: FocusActionKind | null
  readonly direction: FocusDirection | null
  readonly label: string
  readonly shortLabel: string
  readonly glyph: string | null
  readonly sinceMs: number
  readonly holding: boolean
  readonly holdProgress: number | null
  readonly endAt: number | null
}

export interface FocusActionBarView extends FocusActionBar {
  readonly progress: number
  readonly deltaMs: number
  readonly imminent: boolean
  readonly passed: boolean
  readonly opacity: number
  readonly active: boolean
  readonly holdProgress: number | null
}

export function buildFocusActionBars(
  chart: readonly FocusCue[] = FOCUS_NOTE_CHART,
  durationMs: number = FOCUS_GAME_DURATION_MS
): readonly FocusActionBar[] {
  return chart
    .filter((cue) => cue.at >= 0 && cue.at <= durationMs)
    .map((cue) => {
      const meta = getFocusActionMeta(cue.action)
      return {
        id: cue.id,
        action: cue.action,
        direction: cue.direction,
        kind: cue.kind,
        start: cue.at,
        endAt: Math.min(durationMs, cue.endAt),
        label: meta.railLabel,
        shortLabel: meta.label,
        glyph: meta.glyph,
        flavor: cue.labels[0] ?? meta.label,
        countsAsLift: meta.countsAsLift
      }
    })
}

const ACTION_BARS_BY_DIFFICULTY = new Map<FocusDifficulty, readonly FocusActionBar[]>()

/** 某个难度对应的动作条列表（缓存）；默认导出仍是难度 2 · Claude Code。 */
export function getFocusActionBarsForDifficulty(difficulty: FocusDifficulty): readonly FocusActionBar[] {
  const cached = ACTION_BARS_BY_DIFFICULTY.get(difficulty)
  if (cached) return cached
  const bars = buildFocusActionBars(getFocusChartBundle(difficulty).notes)
  ACTION_BARS_BY_DIFFICULTY.set(difficulty, bars)
  return bars
}

export const FOCUS_ACTION_BARS: readonly FocusActionBar[] = getFocusActionBarsForDifficulty(FOCUS_DEFAULT_DIFFICULTY)

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** 任一已用时刻对应的当前动作；动作尾音保留 350ms，避免 250ms 连拍间隙里读数闪烁。 */
export function getFocusActionMoment(
  elapsedMs: number,
  bars: readonly FocusActionBar[] = FOCUS_ACTION_BARS,
  durationMs: number = FOCUS_GAME_DURATION_MS
): FocusActionMoment {
  const elapsed = Math.max(0, Math.min(durationMs, elapsedMs))
  let last: FocusActionBar | null = null
  for (const bar of bars) {
    if (bar.start <= elapsed + 0.001) last = bar
    else break
  }
  if (!last || elapsed > last.endAt + 350) {
    return { action: null, direction: null, label: '放松', shortLabel: '放松', glyph: null, sinceMs: elapsed, holding: false, holdProgress: null, endAt: null }
  }
  const holding = last.kind === 'hold' && elapsed <= last.endAt
  const holdProgress = holding ? clamp01((elapsed - last.start) / Math.max(1, last.endAt - last.start)) : null
  return {
    action: last.action,
    direction: last.direction,
    label: last.shortLabel,
    shortLabel: last.shortLabel,
    glyph: last.glyph,
    sinceMs: last.start,
    holding,
    holdProgress,
    endAt: last.endAt
  }
}

/** 当前应画在轨道上的动作条：下落中的音符 + 钉在判定线上的长按条 + 刚过线的余晖。 */
export function getVisibleFocusActionBars(
  elapsedMs: number,
  bars: readonly FocusActionBar[] = FOCUS_ACTION_BARS,
  leadMs: number = ACTION_RAIL_LEAD_MS,
  afterMs: number = ACTION_RAIL_AFTER_MS
): readonly FocusActionBarView[] {
  const elapsed = Math.max(0, elapsedMs)
  const visible: Array<Omit<FocusActionBarView, 'imminent'>> = []
  for (const bar of bars) {
    if (bar.kind === 'hold') {
      if (elapsed >= bar.start && elapsed < bar.endAt) {
        const holdProgress = clamp01((elapsed - bar.start) / Math.max(1, bar.endAt - bar.start))
        visible.push({ ...bar, progress: 1, deltaMs: 0, passed: false, opacity: 1, active: true, holdProgress })
        continue
      }
      if (elapsed >= bar.endAt && elapsed <= bar.endAt + afterMs) {
        const tailAge = elapsed - bar.endAt
        visible.push({ ...bar, progress: 1, deltaMs: 0, passed: true, opacity: Math.max(0, 1 - tailAge / afterMs), active: false, holdProgress: 1 })
        continue
      }
      const delta = bar.start - elapsed
      if (delta <= leadMs && delta >= 0) {
        visible.push({ ...bar, progress: clamp01(1 - delta / leadMs), deltaMs: delta, passed: false, opacity: 1, active: false, holdProgress: null })
      }
      continue
    }
    const delta = bar.start - elapsed
    if (delta > leadMs || delta < -afterMs) continue
    visible.push({
      ...bar,
      progress: clamp01(1 - delta / leadMs),
      deltaMs: delta,
      passed: delta < 0,
      opacity: delta >= 0 ? 1 : Math.max(0, 1 + delta / afterMs),
      active: delta <= 0 && delta >= -FOCUS_TAP_VISUAL_MS,
      holdProgress: null
    })
  }
  const accentIndex = visible.findIndex((entry) => !entry.passed && entry.deltaMs >= -ACTION_ACCENT_WINDOW_MS)
  return visible.map((entry, index) => ({ ...entry, imminent: index === accentIndex }))
}

/** 预告用：严格晚于当前时刻的下一条动作。 */
export function getNextFocusActionBar(
  elapsedMs: number,
  bars: readonly FocusActionBar[] = FOCUS_ACTION_BARS
): FocusActionBar | null {
  for (const bar of bars) {
    if (bar.start > elapsedMs + 0.5) return bar
  }
  return null
}

/** 减少动态效果时的静态说明：当前动作 + 下一次动作。 */
export function getFocusActionMomentLabel(moment: FocusActionMoment): string {
  return moment.action ? moment.glyph + ' ' + moment.label : moment.label
}
