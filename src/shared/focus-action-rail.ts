import {
  FOCUS_BEAT_MS,
  FOCUS_CHART,
  FOCUS_GAME_DURATION_MS,
  FOCUS_RAIL_LEAD_MS,
  FOCUS_RESULT_VISUAL_MS,
  FOCUS_TAP_VISUAL_MS,
  type FocusCue
} from './focus-game'

export const ACTION_RAIL_LEAD_MS = FOCUS_RAIL_LEAD_MS
export const ACTION_RAIL_AFTER_MS = FOCUS_RESULT_VISUAL_MS
export const ACTION_ACCENT_WINDOW_MS = 180

/* ── 动作轨的纯数据模型（本地卡片版与 DSH 宽版共用） ─────
   轨道只表达「到线做什么」：↑ 收紧 / ↓ 放松。原有 97 拍判定仍由 focus-game 驱动；
   这里只把每个收紧拍和明确的放松段映射为两种动作条，风味标签绝不进轨道。 */
export type FocusActionKind = 'contract' | 'relax'

export interface FocusActionBar {
  readonly id: string
  readonly kind: FocusActionKind
  readonly start: number
  readonly label: '↑ 收紧' | '↓ 放松'
}

export interface FocusActionMoment {
  readonly kind: FocusActionKind
  readonly label: '保持收紧' | '保持放松'
  readonly sinceMs: number
}

export interface FocusActionBarView extends FocusActionBar {
  readonly progress: number
  readonly deltaMs: number
  readonly imminent: boolean
  readonly passed: boolean
  readonly opacity: number
}

function actionBarLabel(kind: FocusActionKind): '↑ 收紧' | '↓ 放松' {
  return kind === 'contract' ? '↑ 收紧' : '↓ 放松'
}

function actionMomentLabel(kind: FocusActionKind): '保持收紧' | '保持放松' {
  return kind === 'contract' ? '保持收紧' : '保持放松'
}

/**
 * 从真实谱面推导轨道动作条：
 * - 每个原有收紧拍（tap 或 hold）在 at 时刻生成一条「↑ 收紧」；
 * - 长按/保持拍结束后若有空隙，在 endAt 生成「↓ 放松」；
 * - 快收连拍之间不插入 180ms 的放松条，避免动作条重叠；一组快收真正结束、
 *   距离下一拍至少 1.5 拍时，才在脉冲结束时生成「↓ 放松」。
 */
export function buildFocusActionBars(
  chart: readonly FocusCue[] = FOCUS_CHART,
  durationMs: number = FOCUS_GAME_DURATION_MS
): readonly FocusActionBar[] {
  const bars: FocusActionBar[] = []
  let serial = 0
  const push = (kind: FocusActionKind, start: number): void => {
    if (start < 0 || start > durationMs) return
    const previous = bars[bars.length - 1]
    if (previous && Math.abs(previous.start - start) < 0.5) {
      if (kind === 'contract' && previous.kind !== 'contract') {
        bars[bars.length - 1] = { ...previous, kind, label: actionBarLabel(kind) }
      }
      return
    }
    serial += 1
    bars.push({ id: kind + '-' + serial, kind, start, label: actionBarLabel(kind) })
  }

  for (let index = 0; index < chart.length; index += 1) {
    const cue = chart[index]!
    push('contract', cue.at)
    const next = chart[index + 1]
    if (cue.kind === 'hold') {
      if (cue.endAt < durationMs && (!next || next.at > cue.endAt + 0.5)) push('relax', cue.endAt)
      continue
    }
    const pulseEnd = cue.at + FOCUS_TAP_VISUAL_MS
    const nextStart = next ? next.at : durationMs
    if (pulseEnd < durationMs && nextStart - pulseEnd >= FOCUS_BEAT_MS * 1.5) push('relax', pulseEnd)
  }
  return bars
}

export const FOCUS_ACTION_BARS: readonly FocusActionBar[] = buildFocusActionBars()

/** 任一已用时刻唯一对应的动作状态，用于「保持收紧 / 保持放松」与小人方向。 */
export function getFocusActionMoment(
  elapsedMs: number,
  bars: readonly FocusActionBar[] = FOCUS_ACTION_BARS,
  durationMs: number = FOCUS_GAME_DURATION_MS
): FocusActionMoment {
  const elapsed = Math.max(0, Math.min(durationMs, elapsedMs))
  let kind: FocusActionKind = bars[0]?.kind ?? 'contract'
  let sinceMs = bars[0]?.start ?? 0
  for (const bar of bars) {
    if (bar.start <= elapsed + 0.001) {
      kind = bar.kind
      sinceMs = bar.start
    } else {
      break
    }
  }
  return { kind, label: actionMomentLabel(kind), sinceMs }
}

/** 当前应画在轨道上的动作条；只保留一个「即将过线」强调条。 */
export function getVisibleFocusActionBars(
  elapsedMs: number,
  bars: readonly FocusActionBar[] = FOCUS_ACTION_BARS,
  leadMs: number = ACTION_RAIL_LEAD_MS,
  afterMs: number = ACTION_RAIL_AFTER_MS
): readonly FocusActionBarView[] {
  const visible: Array<{ bar: FocusActionBar; deltaMs: number }> = []
  for (const bar of bars) {
    const deltaMs = bar.start - elapsedMs
    if (deltaMs <= leadMs && deltaMs >= -afterMs) visible.push({ bar, deltaMs })
  }
  const accentIndex = visible.findIndex((entry) => entry.deltaMs >= -ACTION_ACCENT_WINDOW_MS)
  return visible.map(({ bar, deltaMs }, index) => ({
    ...bar,
    deltaMs,
    progress: 1 - deltaMs / leadMs,
    imminent: index === accentIndex,
    passed: deltaMs < 0,
    opacity: deltaMs >= 0 ? 1 : Math.max(0, 1 + deltaMs / afterMs)
  }))
}

/** 预告用：严格晚于当前时刻的下一条动作，不把正在过线 / 刚过线的条当成下一提示。 */
export function getNextFocusActionBar(
  elapsedMs: number,
  bars: readonly FocusActionBar[] = FOCUS_ACTION_BARS
): FocusActionBar | null {
  for (const bar of bars) {
    if (bar.start > elapsedMs + 0.5) return bar
  }
  return null
}
