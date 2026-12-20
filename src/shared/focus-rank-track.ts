import {
  FOCUS_GAME_DURATION_MS,
  FOCUS_LEVELS,
  formatFocusCountdown,
  type FocusLevel,
  type FocusView
} from './focus-game'

export type FocusRankMode = 'idle' | 'running' | 'paused' | 'finished'

export interface FocusRankStageView {
  readonly level: FocusLevel
  readonly current: boolean
  readonly reached: boolean
  readonly stateLabel: string
  readonly itemClass: string
}

export interface FocusRankTrackView {
  readonly elapsedMs: number
  readonly currentNumber: number
  readonly currentLevel: FocusLevel
  readonly fill: number
  readonly nextText: string
  readonly stages: readonly FocusRankStageView[]
}

/** 纯派生：把会话快照映射为五段位轨，不读定时器，本地卡片版与 DSH 宽版共用。 */
export function getFocusRankTrackState(
  mode: FocusRankMode,
  frame: Pick<FocusView, 'elapsedMs' | 'level'> | null
): FocusRankTrackView {
  const hasRun = frame !== null && mode !== 'idle'
  const elapsedMs = mode === 'finished'
    ? FOCUS_GAME_DURATION_MS
    : hasRun && frame
      ? Math.max(0, Math.min(FOCUS_GAME_DURATION_MS, frame.elapsedMs))
      : 0
  const currentNumber = hasRun && frame ? frame.level.number : 1
  const stageCount = FOCUS_LEVELS.length
  const currentIndex = Math.max(0, Math.min(stageCount - 1, currentNumber - 1))
  const currentLevel = FOCUS_LEVELS[currentIndex]!
  const nextLevel = FOCUS_LEVELS[currentIndex + 1]
  const fill = Math.max(0, Math.min(100, (elapsedMs / FOCUS_GAME_DURATION_MS) * 100))
  let nextText: string
  if (mode === 'finished') nextText = '本轮完成'
  else if (nextLevel) nextText = '下一段 · ' + formatFocusCountdown(Math.max(0, nextLevel.startsAt - elapsedMs)) + ' 后'
  else nextText = '已达最高段位'
  const stages: FocusRankStageView[] = FOCUS_LEVELS.map((level) => {
    const current = level.number === currentNumber
    const reached = mode === 'finished' || elapsedMs >= level.startsAt
    const stateLabel = current ? '当前段位' : reached ? '已通过' : '未到达'
    return {
      level,
      current,
      reached,
      stateLabel,
      itemClass: 'wb-tg-rank__item ' + (current ? 'is-current' : reached ? 'is-reached' : 'is-unreached')
    }
  })
  return { elapsedMs, currentNumber, currentLevel, fill, nextText, stages }
}
