/**
 * 未白「工位一分钟 · EP.06」节拍小游戏核心。
 *
 * 纯函数状态机：两分钟、120 BPM、五个段位、97 次节拍发力。
 * 本地桌面端与 DSH 插件共用同一份谱面和判定，避免两端玩法漂移。
 */

export const FOCUS_GAME_DURATION_MS = 120_000
export const FOCUS_GAME_BPM = 120
export const FOCUS_BEAT_MS = 60_000 / FOCUS_GAME_BPM
export const FOCUS_HIT_WINDOW_MS = 300
/** 点按类提示在画面中亮起的时长（对齐视频里约 0.15–0.2 秒的脉冲）。 */
export const FOCUS_TAP_VISUAL_MS = 180
/** 命中/漏拍胶囊在判定线上淡出的时长（略长于 CSS 动画，避免提前卸载跳变）。 */
export const FOCUS_RESULT_VISUAL_MS = 360
export const FOCUS_PERFECT_WINDOW_MS = 80
export const FOCUS_RELEASE_GRACE_MS = 100
export const FOCUS_RAIL_LEAD_MS = 1_350

export type FocusTone = 'green' | 'cyan' | 'violet' | 'rose' | 'gold'
export type FocusCueKind = 'tap' | 'hold'
export type FocusGrade = 'perfect' | 'good' | 'miss'

export interface FocusLevel {
  readonly id: 'lv1' | 'lv2' | 'lv3' | 'lv4' | 'lv5'
  readonly number: 1 | 2 | 3 | 4 | 5
  readonly name: string
  readonly tone: FocusTone
  readonly accent: string
  readonly accentRgb: string
  readonly startsAt: number
  readonly idleLabel: string
  readonly subtitle: string
}

export const FOCUS_LEVELS: readonly FocusLevel[] = [
  {
    id: 'lv1',
    number: 1,
    name: '摸鱼青铜',
    tone: 'green',
    accent: '#38e0a1',
    accentRgb: '56 224 161',
    startsAt: 0,
    idleLabel: '收紧',
    subtitle: '热身阶段 · 呼吸均匀，先找到向上提拉的感觉'
  },
  {
    id: 'lv2',
    number: 2,
    name: '工位白银',
    tone: 'cyan',
    accent: '#39c5ff',
    accentRgb: '57 197 255',
    startsAt: 24_000,
    idleLabel: '稳住',
    subtitle: '进入白银段位 · 跟着劲舞鼓点连续快收！'
  },
  {
    id: 'lv3',
    number: 3,
    name: '隐形黄金',
    tone: 'violet',
    accent: '#a78bfa',
    accentRgb: '167 139 250',
    startsAt: 48_000,
    idleLabel: '收50%',
    subtitle: '新花样：先收一半再拉满 · 50% 的人倒在这一段'
  },
  {
    id: 'lv4',
    number: 4,
    name: '核心钻石',
    tone: 'rose',
    accent: '#ff6b8a',
    accentRgb: '255 107 138',
    startsAt: 72_000,
    idleLabel: '淡定收紧',
    subtitle: '表面波澜不惊 · 桌下稳住别抖，马上冲击王者'
  },
  {
    id: 'lv5',
    number: 5,
    name: '盆底王者',
    tone: 'gold',
    accent: '#ffd166',
    accentRgb: '255 209 102',
    startsAt: 96_000,
    idleLabel: '王者保持',
    subtitle: '最后冲刺 · 撑完直接封神，超越 99% 打工人！'
  }
]

export interface FocusCue {
  readonly id: string
  /** 1-based，与 FOCUS_LEVELS.number 对应。 */
  readonly level: 1 | 2 | 3 | 4 | 5
  readonly kind: FocusCueKind
  /** 从整局开始的绝对毫秒数：点按命中点，或按住指令的起压时刻。 */
  readonly at: number
  /** 点按等于 at；续力／台阶指令为应保持到的时刻。 */
  readonly endAt: number
  readonly labels: readonly string[]
}

function buildFocusChart(): FocusCue[] {
  const cues: FocusCue[] = []
  let serial = 0
  const levelAt = (index: number): FocusLevel => FOCUS_LEVELS[index]!
  const add = (
    levelIndex: number,
    kind: FocusCueKind,
    localAt: number,
    durationMs: number,
    label: string
  ): void => {
    const level = levelAt(levelIndex)
    serial += 1
    const at = level.startsAt + localAt
    cues.push({
      id: `${level.id}-${String(serial).padStart(2, '0')}`,
      level: level.number,
      kind,
      at,
      endAt: at + durationMs,
      labels: [label]
    })
  }
  const tap = (levelIndex: number, localAt: number, label: string): void => add(levelIndex, 'tap', localAt, 0, label)
  const hold = (levelIndex: number, localAt: number, durationMs: number, label: string): void => {
    add(levelIndex, 'hold', localAt, durationMs, label)
  }

  // 以下节拍逐条对照附件《小游戏.mp4》重排：两分钟共 97 次发力。
  // 视频的绝对时间 = 本状态机 elapsedMs + 4000ms（片头 4 秒）。
  // LV.1 摸鱼青铜：每 2 秒一次 1.15 秒的收紧，最后一次准备晋级。
  for (let i = 0; i < 12; i += 1) {
    hold(0, i * 2_000, 1_150, i === 11 ? '准备晋级' : '收紧')
  }

  // LV.2 工位白银：3 拍快收一组的 120 BPM 短促连拍，穿插 1 秒提住，末尾冲黄金。
  for (const at of [0, 500, 1_000, 2_000, 2_500, 3_000, 4_000, 4_500, 5_000, 6_000, 6_500, 7_000]) {
    tap(1, at, '快收')
  }
  tap(1, 8_000, '快收')
  tap(1, 8_500, '快收')
  hold(1, 9_000, 1_000, '提住')
  tap(1, 10_000, '快收')
  tap(1, 10_500, '快收')
  hold(1, 11_000, 1_000, '提住')
  tap(1, 12_000, '快收')
  tap(1, 12_500, '快收')
  hold(1, 13_000, 1_000, '提住')
  tap(1, 14_000, '快收')
  tap(1, 14_500, '快收')
  hold(1, 15_000, 1_000, '提住')
  for (const at of [16_000, 16_500, 17_000, 17_500]) tap(1, at, '快收')
  hold(1, 18_000, 1_150, '提住')
  for (const at of [20_000, 20_500, 21_000, 21_500]) tap(1, at, '快收')
  hold(1, 22_000, 1_450, '冲黄金!')

  // LV.3 隐形黄金：收50% 是独立一拍，下一拍才是拉满!/顶峰停 的持续发力。
  for (const at of [0, 2_000, 4_000, 6_000]) {
    tap(2, at, '收50%')
    hold(2, at + 500, 1_150, '拉满!')
  }
  tap(2, 8_000, '收50%')
  hold(2, 8_500, 1_450, '顶峰停')
  tap(2, 10_500, '收50%')
  hold(2, 11_000, 1_350, '顶峰停')
  tap(2, 13_000, '收50%')
  hold(2, 13_500, 1_350, '顶峰停')
  tap(2, 15_500, '收50%')
  hold(2, 16_000, 1_450, '顶峰停')
  for (const at of [18_000, 18_500, 19_000, 19_500]) tap(2, at, '快收')
  hold(2, 20_000, 1_650, '稳住呼吸')
  hold(2, 22_000, 1_450, '冲钻石!')

  // LV.4 核心钻石：前 12 秒老板在旁边，6 段长保持后接三轮「四连快收 + 核心提拉」。
  hold(3, 0, 1_650, '淡定收紧')
  hold(3, 2_000, 1_650, '稳住别抖')
  hold(3, 4_000, 1_650, '淡定收紧')
  hold(3, 6_000, 1_650, '稳住别抖')
  hold(3, 8_000, 1_650, '淡定收紧')
  hold(3, 10_000, 1_650, '老板走了')
  for (const at of [12_000, 12_500, 13_000, 13_500]) tap(3, at, '快收')
  hold(3, 14_000, 1_450, '核心提拉')
  for (const at of [16_000, 16_500, 17_000, 17_500]) tap(3, at, '快收')
  hold(3, 18_000, 1_450, '核心提拉')
  for (const at of [20_000, 20_500, 21_000, 21_500]) tap(3, at, '快收')
  hold(3, 22_000, 1_650, '冲王者!')

  // LV.5 盆底王者：两段 2.15 秒王者保持 → 四拍快收 → 3.15 秒终极6拍 → 3.15 秒最后封神。
  hold(4, 0, 2_150, '王者保持')
  hold(4, 3_000, 2_150, '王者保持')
  for (const at of [6_000, 6_500, 7_000, 7_500]) tap(4, at, '快收!')
  hold(4, 8_000, 3_150, '终极6拍!')
  hold(4, 12_000, 3_150, '最后封神!')

  return cues
}

export const FOCUS_CHART: readonly FocusCue[] = buildFocusChart()
const FOCUS_CUE_BY_ID = new Map(FOCUS_CHART.map((cue) => [cue.id, cue]))

export interface FocusRankMark {
  readonly level: 1 | 2 | 3 | 4 | 5
  readonly atMs: number
  readonly percent: number
  readonly label: string
}

/** 左侧段位阶梯：与视频中的五条门槛一致。 */
export const FOCUS_RANK_MARKS: readonly FocusRankMark[] = [
  { level: 1, atMs: 24_000, percent: 45, label: '0:24 · 45% 摸鱼青铜' },
  { level: 2, atMs: 48_000, percent: 72, label: '0:48 · 72% 工位白银' },
  { level: 3, atMs: 72_000, percent: 86, label: '1:12 · 86% 隐形黄金' },
  { level: 4, atMs: 96_000, percent: 95, label: '1:36 · 95% 核心钻石' },
  { level: 5, atMs: 112_000, percent: 99, label: '1:52 · 99% 盆底王者' }
]

const FOCUS_PERCENT_POINTS: readonly { at: number; percent: number }[] = [
  { at: 0, percent: 10 },
  { at: 24_000, percent: 45 },
  { at: 48_000, percent: 72 },
  { at: 72_000, percent: 86 },
  { at: 96_000, percent: 95 },
  { at: 112_000, percent: 99 },
  { at: 120_000, percent: 99 }
]

export function getFocusLevel(elapsedMs: number): FocusLevel {
  const elapsed = Math.max(0, elapsedMs)
  for (let i = FOCUS_LEVELS.length - 1; i >= 0; i -= 1) {
    const level = FOCUS_LEVELS[i]!
    if (elapsed >= level.startsAt) return level
  }
  return FOCUS_LEVELS[0]!
}

export function getFocusPercent(elapsedMs: number): number {
  const elapsed = Math.max(0, elapsedMs)
  if (elapsed <= 0) return FOCUS_PERCENT_POINTS[0]!.percent
  for (let i = 0; i < FOCUS_PERCENT_POINTS.length - 1; i += 1) {
    const from = FOCUS_PERCENT_POINTS[i]!
    const to = FOCUS_PERCENT_POINTS[i + 1]!
    if (elapsed <= to.at) {
      const ratio = (elapsed - from.at) / (to.at - from.at)
      return Math.round(from.percent + (to.percent - from.percent) * ratio)
    }
  }
  return 99
}

export function formatFocusElapsed(elapsedMs: number): string {
  const seconds = Math.max(0, Math.floor(elapsedMs / 1000))
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

export function formatFocusCountdown(remainingMs: number): string {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export function getFocusCueLabel(cue: FocusCue, _elapsedMs: number): string {
  return cue.labels[0]!
}

export interface FocusCueResult {
  readonly grade: FocusGrade
  readonly resolvedAt: number
  readonly offsetMs?: number
}

export type FocusFeedbackKind = 'perfect' | 'good' | 'miss' | 'hold' | 'air'

export interface FocusFeedback {
  readonly seq: number
  readonly kind: FocusFeedbackKind
  readonly text: string
  readonly cueId?: string
  readonly at: number
}

export interface FocusRun {
  readonly phase: 'running' | 'finished'
  readonly startedAt: number
  readonly pressed: boolean
  readonly activeHoldId: string | null
  readonly activeHoldGrade: 'perfect' | 'good' | null
  readonly results: Readonly<Record<string, FocusCueResult>>
  readonly hits: number
  readonly perfect: number
  readonly good: number
  readonly misses: number
  readonly combo: number
  readonly bestCombo: number
  readonly feedback: FocusFeedback | null
  readonly feedbackSeq: number
}

export function startFocusRun(startedAt: number): FocusRun {
  return {
    phase: 'running',
    startedAt,
    pressed: false,
    activeHoldId: null,
    activeHoldGrade: null,
    results: {},
    hits: 0,
    perfect: 0,
    good: 0,
    misses: 0,
    combo: 0,
    bestCombo: 0,
    feedback: null,
    feedbackSeq: 0
  }
}

function nextFeedback(run: FocusRun, kind: FocusFeedbackKind, text: string, now: number, cue?: FocusCue): FocusRun {
  const seq = run.feedbackSeq + 1
  return {
    ...run,
    feedbackSeq: seq,
    feedback: { seq, kind, text, at: now, ...(cue ? { cueId: cue.id } : {}) }
  }
}

function resolveHit(
  run: FocusRun,
  cue: FocusCue,
  grade: 'perfect' | 'good',
  now: number,
  offsetMs: number
): FocusRun {
  const combo = run.combo + 1
  const scored: FocusRun = {
    ...run,
    results: { ...run.results, [cue.id]: { grade, resolvedAt: now, offsetMs } },
    hits: run.hits + 1,
    perfect: run.perfect + (grade === 'perfect' ? 1 : 0),
    good: run.good + (grade === 'good' ? 1 : 0),
    combo,
    bestCombo: Math.max(run.bestCombo, combo)
  }
  return nextFeedback(scored, grade, grade === 'perfect' ? '到位！' : '跟上节拍', now, cue)
}

function resolveMiss(run: FocusRun, cue: FocusCue, now: number, text = '漏拍了'): FocusRun {
  const missed: FocusRun = {
    ...run,
    results: { ...run.results, [cue.id]: { grade: 'miss', resolvedAt: now } },
    misses: run.misses + 1,
    combo: 0
  }
  return nextFeedback(missed, 'miss', text, now, cue)
}

export function tickFocusRun(run: FocusRun, now: number): FocusRun {
  if (run.phase !== 'running') return run
  const elapsed = now - run.startedAt
  if (elapsed < 0) return run
  let next = run

  if (next.activeHoldId !== null) {
    const cue = FOCUS_CUE_BY_ID.get(next.activeHoldId)
    if (cue && elapsed >= cue.endAt) {
      const grade = next.activeHoldGrade ?? 'good'
      next = resolveHit({ ...next, activeHoldId: null, activeHoldGrade: null }, cue, grade, now, 0)
    }
  }

  for (const cue of FOCUS_CHART) {
    if (next.results[cue.id]) continue
    if (next.activeHoldId === cue.id) continue
    if (cue.kind === 'tap') {
      if (elapsed > cue.at + FOCUS_HIT_WINDOW_MS) next = resolveMiss(next, cue, now)
      continue
    }
    // 续力指令在整段持续窗内都可以跟上；只有到结束仍未开始才算漏拍。
    if (elapsed >= cue.endAt) next = resolveMiss(next, cue, now)
  }

  if (elapsed >= FOCUS_GAME_DURATION_MS) {
    next = { ...next, phase: 'finished', pressed: false, activeHoldId: null, activeHoldGrade: null }
  }
  return next
}

function gradeForOffset(offsetMs: number): 'perfect' | 'good' {
  return Math.abs(offsetMs) <= FOCUS_PERFECT_WINDOW_MS ? 'perfect' : 'good'
}

export function pressFocusRun(run: FocusRun, now: number): FocusRun {
  const ticked = tickFocusRun(run, now)
  if (ticked.phase !== 'running' || ticked.pressed) return ticked
  const elapsed = now - ticked.startedAt
  const pending = FOCUS_CHART.filter((candidate) => !ticked.results[candidate.id] && ticked.activeHoldId !== candidate.id)
  // 正在持续窗（或提前 300ms 内）的续力优先；其余情况按谱面顺序匹配点按，晚一点反应也能算到当前拍。
  const holdCue = pending.find((candidate) =>
    candidate.kind === 'hold' && elapsed >= candidate.at - FOCUS_HIT_WINDOW_MS && elapsed < candidate.endAt
  )
  const cue = holdCue ?? pending.find((candidate) =>
    candidate.kind === 'tap' && elapsed >= candidate.at - FOCUS_HIT_WINDOW_MS && elapsed <= candidate.at + FOCUS_HIT_WINDOW_MS
  )
  if (!cue) {
    return { ...nextFeedback(ticked, 'air', '', now), pressed: true }
  }
  const offset = elapsed - cue.at
  const grade = gradeForOffset(offset)
  if (cue.kind === 'tap') {
    return resolveHit({ ...ticked, pressed: true }, cue, grade, now, offset)
  }
  const holding = { ...ticked, pressed: true, activeHoldId: cue.id, activeHoldGrade: grade }
  return nextFeedback(holding, 'hold', getFocusCueLabel(cue, elapsed), now, cue)
}

export function releaseFocusRun(run: FocusRun, now: number): FocusRun {
  const ticked = tickFocusRun(run, now)
  if (ticked.phase !== 'running') return ticked
  if (!ticked.pressed && ticked.activeHoldId === null) return ticked
  if (ticked.activeHoldId !== null) {
    const cue = FOCUS_CUE_BY_ID.get(ticked.activeHoldId)
    const cleared: FocusRun = { ...ticked, pressed: false, activeHoldId: null, activeHoldGrade: null }
    if (cue) {
      if (now >= cue.endAt - FOCUS_RELEASE_GRACE_MS) {
        const grade = ticked.activeHoldGrade === 'perfect' && now >= cue.endAt ? 'perfect' : 'good'
        return resolveHit(cleared, cue, grade, now, 0)
      }
      return resolveMiss(cleared, cue, now, '松早了 · 再提住一点')
    }
    return cleared
  }
  return { ...ticked, pressed: false }
}

/**
 * 卡片被收起 / 失焦时只松开「按住」输入，不结算当前续力拍：
 * 这次提住仍由时间轴在 endAt 自动完成，避免把老板键误判成「松早了」。
 */
export function suspendFocusPress(run: FocusRun): FocusRun {
  if (!run.pressed) return run
  return { ...run, pressed: false }
}

/**
 * 从暂停恢复：把暂停期间的墙钟平移掉，已用时间、谱面位置、按住续力和成绩都保持原样。
 * 调用方先用 tickFocusRun 在暂停时刻冻结状态，并在暂停时释放输入。
 */
export function resumeFocusRun(run: FocusRun, pausedAt: number, now: number): FocusRun {
  if (run.phase !== 'running' || now <= pausedAt) return run
  return { ...run, startedAt: run.startedAt + (now - pausedAt) }
}

export type FocusRailState = 'upcoming' | 'ready' | 'holding' | 'perfect' | 'good' | 'miss'

export interface FocusRailItem {
  readonly cue: FocusCue
  readonly label: string
  /** 0 在轨道顶端，1 正好压在判定线上。 */
  readonly progress: number
  readonly state: FocusRailState
}

export interface FocusFeedbackView extends FocusFeedback {
  readonly ageMs: number
}

export interface FocusView {
  readonly now: number
  readonly elapsedMs: number
  readonly remainingMs: number
  readonly elapsedLabel: string
  readonly timerLabel: string
  readonly level: FocusLevel
  readonly percent: number
  readonly headline: string
  readonly hintLabel: string
  readonly hintActive: boolean
  readonly boss: 'near' | 'none'
  readonly beatPhase: number
  readonly rail: readonly FocusRailItem[]
  readonly feedback: FocusFeedbackView | null
  readonly hits: number
  readonly perfect: number
  readonly good: number
  readonly misses: number
  readonly combo: number
  readonly bestCombo: number
  readonly pressed: boolean
  readonly finished: boolean
}

function isCueVisuallyActive(cue: FocusCue, elapsedMs: number): boolean {
  if (cue.kind === 'tap') return elapsedMs >= cue.at && elapsedMs < cue.at + FOCUS_TAP_VISUAL_MS
  return elapsedMs >= cue.at && elapsedMs < cue.endAt
}

export function getFocusView(run: FocusRun, now: number): FocusView {
  const rawElapsed = now - run.startedAt
  const elapsedMs = Math.max(0, Math.min(FOCUS_GAME_DURATION_MS, rawElapsed))
  const remainingMs = Math.max(0, FOCUS_GAME_DURATION_MS - elapsedMs)
  const level = getFocusLevel(elapsedMs)
  const percent = getFocusPercent(elapsedMs)
  const clockNow = run.startedAt + elapsedMs

  const recentFeedback = run.feedback && now - run.feedback.at >= 0 && now - run.feedback.at <= 240 ? run.feedback : null
  const holdingCue = run.activeHoldId ? FOCUS_CUE_BY_ID.get(run.activeHoldId) : undefined
  const playing = run.phase === 'running'
  // 和视频一样由时间轴自动点亮主提示、底部状态与小人核心；不要求人对 0.15 秒的闪烁做反应。
  const autoCue = playing ? FOCUS_CHART.find((cue) => isCueVisuallyActive(cue, elapsedMs)) : undefined
  let hintCue: FocusCue | undefined = playing ? (holdingCue ?? autoCue) : undefined
  if (!hintCue && playing && recentFeedback && recentFeedback.cueId && recentFeedback.kind !== 'miss' && recentFeedback.kind !== 'air') {
    const hitCue = FOCUS_CUE_BY_ID.get(recentFeedback.cueId)
    if (hitCue?.kind === 'tap') hintCue = hitCue
  }
  const hintActive = Boolean(hintCue) && playing
  const hintLabel = hintActive && hintCue ? getFocusCueLabel(hintCue, elapsedMs) : '放松'
  const headline = hintActive ? hintLabel : '放松'

  // 视频里的老板提示覆盖第四关前 12 秒；第 10 秒的持续拍就叫「老板走了」。
  const boss: FocusView['boss'] = elapsedMs >= 72_000 && elapsedMs < 84_000 ? 'near' : 'none'

  const rail: FocusRailItem[] = []
  for (const cue of FOCUS_CHART) {
    const result = run.results[cue.id]
    if (result) {
      const age = now - result.resolvedAt
      if (age >= 0 && age <= FOCUS_RESULT_VISUAL_MS) {
        rail.push({ cue, label: getFocusCueLabel(cue, elapsedMs), progress: 1, state: result.grade })
      }
      continue
    }
    if (run.activeHoldId === cue.id) {
      rail.push({ cue, label: getFocusCueLabel(cue, elapsedMs), progress: 1, state: 'holding' })
      continue
    }
    if (run.phase !== 'running') continue
    if (isCueVisuallyActive(cue, elapsedMs)) {
      rail.push({ cue, label: getFocusCueLabel(cue, elapsedMs), progress: 1, state: cue.kind === 'hold' ? 'holding' : 'ready' })
      continue
    }
    if (cue.kind === 'tap' && elapsedMs >= cue.at + FOCUS_TAP_VISUAL_MS && elapsedMs <= cue.at + FOCUS_HIT_WINDOW_MS) {
      // 点按提示脉冲结束后继续留在判定线上渐暗到漏拍，不要中途卸载再闪现。
      rail.push({ cue, label: getFocusCueLabel(cue, elapsedMs), progress: 1, state: 'upcoming' })
      continue
    }
    const delta = cue.at - elapsedMs
    if (delta > FOCUS_RAIL_LEAD_MS || delta < 0) continue
    const progress = 1 - delta / FOCUS_RAIL_LEAD_MS
    rail.push({ cue, label: getFocusCueLabel(cue, elapsedMs), progress, state: delta <= FOCUS_HIT_WINDOW_MS ? 'ready' : 'upcoming' })
  }

  const feedback: FocusFeedbackView | null =
    run.feedback && now - run.feedback.at >= 0 && now - run.feedback.at <= 650
      ? { ...run.feedback, ageMs: now - run.feedback.at }
      : null

  return {
    now: clockNow,
    elapsedMs,
    remainingMs,
    elapsedLabel: formatFocusElapsed(elapsedMs),
    timerLabel: formatFocusCountdown(remainingMs),
    level,
    percent,
    headline,
    hintLabel,
    hintActive,
    boss,
    beatPhase: (elapsedMs % FOCUS_BEAT_MS) / FOCUS_BEAT_MS,
    rail,
    feedback,
    hits: run.hits,
    perfect: run.perfect,
    good: run.good,
    misses: run.misses,
    combo: run.combo,
    bestCombo: run.bestCombo,
    pressed: run.pressed,
    finished: run.phase === 'finished'
  }
}
