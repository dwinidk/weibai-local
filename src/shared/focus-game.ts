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

/* ── 难度徽标：1 Grok（轻松）/ 2 Claude Code（标准）/ 3 ChatGPT（挑战）──────
   97 个原始提拍拍点保持不变；难度决定提动作的丰富度、张（放松）出现的频率与判定宽容度。
   默认难度 2 的标准窗口沿用旧版 300 / 80 / 100ms，与既有最佳纪录口径兼容。 */
export type FocusDifficulty = 1 | 2 | 3
export type FocusDifficultyName = 'Grok' | 'Claude Code' | 'ChatGPT'

export interface FocusDifficultySpec {
  readonly id: FocusDifficulty
  readonly name: FocusDifficultyName
  /** 含档位的完整名称，例如「难度 1 · Grok」。 */
  readonly label: string
  readonly description: string
  readonly hitWindowMs: number
  readonly perfectWindowMs: number
  readonly releaseGraceMs: number
  readonly railLeadMs: number
}

export const FOCUS_DEFAULT_DIFFICULTY: FocusDifficulty = 2

export const FOCUS_DIFFICULTIES: readonly FocusDifficultySpec[] = [
  {
    id: 1,
    name: 'Grok',
    label: '难度 1 · Grok',
    description: '主练提：短提与长提，少量长张放松；判定最宽、预告最早。',
    hitWindowMs: 400,
    perfectWindowMs: 120,
    releaseGraceMs: 180,
    railLeadMs: 1_650
  },
  {
    id: 2,
    name: 'Claude Code',
    label: '难度 2 · Claude Code',
    description: '加入连拍与阶梯提，长张收尾；张明显减少，标准节奏窗口。',
    hitWindowMs: 300,
    perfectWindowMs: 80,
    releaseGraceMs: 100,
    railLeadMs: 1_350
  },
  {
    id: 3,
    name: 'ChatGPT',
    label: '难度 3 · ChatGPT',
    description: '完整动作：强提、阶梯张与更克制的放松；判定更紧、方块更快。',
    hitWindowMs: 240,
    perfectWindowMs: 55,
    releaseGraceMs: 75,
    railLeadMs: 1_100
  }
]

export function getFocusDifficultySpec(difficulty: FocusDifficulty): FocusDifficultySpec {
  return FOCUS_DIFFICULTIES.find((item) => item.id === difficulty) ?? FOCUS_DIFFICULTIES[1]!
}

export function nextFocusDifficulty(difficulty: FocusDifficulty): FocusDifficulty {
  return (difficulty === 3 ? 1 : difficulty + 1) as FocusDifficulty
}

export function sanitizeFocusDifficulty(value: unknown): FocusDifficulty {
  return value === 1 || value === 3 ? value : FOCUS_DEFAULT_DIFFICULTY
}

export type FocusTone = 'green' | 'cyan' | 'violet' | 'rose' | 'gold'
export type FocusCueKind = 'tap' | 'hold'
export type FocusDirection = 'lift' | 'open'

/** 八种节拍动作：四种基础动作 + 连拍 / 两种阶梯 / 强提顶峰。行为由 cues 的 tap / hold 决定。 */
export type FocusActionKind =
  | 'quick-lift'
  | 'quick-open'
  | 'hold-lift'
  | 'hold-open'
  | 'flutter'
  | 'stairs-up'
  | 'stairs-down'
  | 'peak-lift'

export interface FocusActionMeta {
  readonly action: FocusActionKind
  readonly direction: FocusDirection
  readonly label: string
  readonly glyph: '↑' | '↓' | '★'
  readonly railLabel: string
  readonly countsAsLift: boolean
}

/** 动作元数据：本地卡片版、DSH 宽版与音游动作轨共用，避免两端对同一动作画法不一致。 */
export const FOCUS_ACTION_META: Readonly<Record<FocusActionKind, FocusActionMeta>> = {
  'quick-lift': { action: 'quick-lift', direction: 'lift', label: '短提', glyph: '↑', railLabel: '↑ 短提', countsAsLift: true },
  'quick-open': { action: 'quick-open', direction: 'open', label: '短张', glyph: '↓', railLabel: '↓ 短张', countsAsLift: false },
  'hold-lift': { action: 'hold-lift', direction: 'lift', label: '长提', glyph: '↑', railLabel: '↑ 长提', countsAsLift: true },
  'hold-open': { action: 'hold-open', direction: 'open', label: '长张', glyph: '↓', railLabel: '↓ 长张', countsAsLift: false },
  flutter: { action: 'flutter', direction: 'lift', label: '连拍', glyph: '↑', railLabel: '↑ 连拍', countsAsLift: true },
  'stairs-up': { action: 'stairs-up', direction: 'lift', label: '阶梯提', glyph: '↑', railLabel: '↑ 阶梯提', countsAsLift: true },
  'stairs-down': { action: 'stairs-down', direction: 'open', label: '阶梯张', glyph: '↓', railLabel: '↓ 阶梯张', countsAsLift: false },
  'peak-lift': { action: 'peak-lift', direction: 'lift', label: '强提', glyph: '★', railLabel: '★ 强提', countsAsLift: true }
}

export function getFocusActionMeta(action: FocusActionKind): FocusActionMeta {
  return FOCUS_ACTION_META[action]
}

export function getFocusActionLabel(action: FocusActionKind): string {
  return FOCUS_ACTION_META[action].label
}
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
  /** 输入时长：点按或按住。 */
  readonly kind: FocusCueKind
  /** 八种节拍动作；决定轨道形态、动画与按键方向。 */
  readonly action: FocusActionKind
  /** 提/收紧（F、红 Don）或张/舒展（J、蓝 Katsu）。 */
  readonly direction: FocusDirection
  /** 从整局开始的绝对毫秒数：点按命中点，或按住指令的起压时刻。 */
  readonly at: number
  /** 点按等于 at；续力／台阶指令为应保持到的时刻。 */
  readonly endAt: number
  readonly labels: readonly string[]
}

function buildLiftCues(): FocusCue[] {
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
      action: 'quick-lift',
      direction: 'lift',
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

const PEAK_HOLDS = new Set(['冲黄金!', '冲钻石!', '冲王者!', '终极6拍!', '最后封神!'])
const STAIRS_HOLDS = new Set(['拉满!', '顶峰停', '核心提拉'])

/** 原始 97 个提拍只生成一次；每个难度只重新分配动作，不改拍点、时长和风味标签。 */
const RAW_FOCUS_LIFTS: readonly FocusCue[] = buildLiftCues()

/** 按难度分配提动作：1 Grok 只保留短提/长提；2 Claude Code 加入连拍/阶梯提；3 ChatGPT 含强提。 */
function assignLiftActions(cues: readonly FocusCue[], difficulty: FocusDifficulty): FocusCue[] {
  return cues.map((cue, index) => {
    const prev = cues[index - 1]
    const next = cues[index + 1]
    const label = cue.labels[0] ?? ''
    let action: FocusActionKind = 'quick-lift'
    if (cue.kind === 'tap') {
      if (difficulty === 1) {
        action = 'quick-lift'
      } else {
        const nearPrev = Boolean(prev && prev.kind === 'tap' && cue.at - prev.at <= FOCUS_BEAT_MS + 0.5)
        const nearNextTap = Boolean(next && next.kind === 'tap' && next.at - cue.at <= FOCUS_BEAT_MS + 0.5)
        const nearNextHold = Boolean(next && next.kind === 'hold' && next.at - cue.at <= FOCUS_BEAT_MS + 0.5)
        if (difficulty === 3 && cue.level === 5 && label === '快收!' && nearNextHold) action = 'peak-lift'
        else if (label === '收50%') action = 'quick-lift'
        else if (label.startsWith('快收') || nearPrev || nearNextTap) action = 'flutter'
        else action = 'quick-lift'
      }
    } else if (difficulty === 1) {
      action = 'hold-lift'
    } else if (difficulty === 3 && PEAK_HOLDS.has(label)) {
      action = 'peak-lift'
    } else if (STAIRS_HOLDS.has(label)) {
      action = 'stairs-up'
    } else {
      action = 'hold-lift'
    }
    return { ...cue, action, direction: FOCUS_ACTION_META[action].direction }
  })
}

/**
 * 张（放松）大幅减量：不再在每个提拍后派生 Katsu，只在真正的休息点出现——
 * - 长保持结束后空隙 ≥700ms：补一条长张；3 级在阶梯提后补反向阶梯张；
 * - 一组连拍（或孤立拍）结束、且不在同组下一拍后：最多补一条短张 / 长张；
 * 难度 1 只保留长保持后的长张；难度 2 不含阶梯张；难度 3 才出现完整 8 动作。
 */
function buildOpenCues(lifts: readonly FocusCue[], difficulty: FocusDifficulty): FocusCue[] {
  const opens: FocusCue[] = []
  let serial = 0
  const push = (
    source: FocusCue,
    start: number,
    kind: FocusCueKind,
    action: FocusActionKind,
    label: string,
    durationMs: number
  ): void => {
    serial += 1
    opens.push({
      id: source.id + '-open-' + String(serial).padStart(3, '0'),
      level: source.level,
      kind,
      action,
      direction: 'open',
      at: start,
      endAt: start + durationMs,
      labels: [label]
    })
  }
  for (let index = 0; index < lifts.length; index += 1) {
    const cue = lifts[index]!
    const next = lifts[index + 1]
    const nextOrEnd = next ? next.at : FOCUS_GAME_DURATION_MS
    if (cue.kind === 'hold') {
      const openStart = cue.endAt
      const gap = nextOrEnd - openStart
      if (gap < 220) continue
      if (difficulty === 3 && cue.action === 'stairs-up' && gap >= 260) {
        const duration = Math.max(240, Math.min(520, Math.floor(gap - 140)))
        push(cue, openStart, 'hold', 'stairs-down', '阶梯张', duration)
      } else if (gap >= 700) {
        const duration = Math.min(600, Math.floor(gap - 160))
        push(cue, openStart, 'hold', 'hold-open', '长张', duration)
      }
      continue
    }
    // 张只留真正的休息点：1 级不派生任何点按张；2 级只在连拍组后有 ≥700ms 的长休息时补长张；
    // 3 级另给每个孤立的「收50%」后补一拍短张，作为两段提之间唯一的一次舒展。
    if (difficulty === 1) continue
    const prev = lifts[index - 1]
    const nextInSameRun = Boolean(next && next.kind === 'tap' && next.at - cue.at <= FOCUS_BEAT_MS + 0.5)
    if (nextInSameRun) continue
    const partOfRun = Boolean(prev && prev.kind === 'tap' && cue.at - prev.at <= FOCUS_BEAT_MS + 0.5)
    const openStart = cue.at + FOCUS_BEAT_MS / 2
    if (openStart >= FOCUS_GAME_DURATION_MS) continue
    const gap = nextOrEnd - openStart
    if (gap >= 700) {
      const duration = Math.min(560, Math.floor(gap - 160))
      push(cue, openStart, 'hold', 'hold-open', '长张', duration)
    } else if (difficulty === 3 && !partOfRun && gap >= 140 && next?.kind === 'hold') {
      push(cue, openStart, 'tap', 'quick-open', '短张', 0)
    }
  }
  return opens
}

export interface FocusChartBundle {
  readonly difficulty: FocusDifficulty
  readonly spec: FocusDifficultySpec
  readonly lifts: readonly FocusCue[]
  readonly opens: readonly FocusCue[]
  readonly notes: readonly FocusCue[]
  readonly totalLifts: number
  readonly totalOpens: number
  readonly totalNotes: number
  readonly cueById: ReadonlyMap<string, FocusCue>
}

const FOCUS_BUNDLES = new Map<FocusDifficulty, FocusChartBundle>()

/** 难度对应的共享谱面包（97 提 + 按难度减少的张）；结果缓存，状态机与两端视图共用。 */
export function getFocusChartBundle(difficulty: FocusDifficulty = FOCUS_DEFAULT_DIFFICULTY): FocusChartBundle {
  const cached = FOCUS_BUNDLES.get(difficulty)
  if (cached) return cached
  const spec = getFocusDifficultySpec(difficulty)
  const lifts = assignLiftActions(RAW_FOCUS_LIFTS, difficulty)
  const opens = buildOpenCues(lifts, difficulty)
  const notes = [...lifts, ...opens].sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at
    if (a.direction !== b.direction) return a.direction === 'lift' ? -1 : 1
    return a.id.localeCompare(b.id)
  })
  const bundle: FocusChartBundle = {
    difficulty,
    spec,
    lifts,
    opens,
    notes,
    totalLifts: lifts.length,
    totalOpens: opens.length,
    totalNotes: notes.length,
    cueById: new Map(notes.map((cue) => [cue.id, cue]))
  }
  FOCUS_BUNDLES.set(difficulty, bundle)
  return bundle
}

/** 默认（难度 2 · Claude Code）导出保持旧 API 可用；需要其他难度时用 getFocusChartBundle(difficulty)。 */
export const FOCUS_CHART: readonly FocusCue[] = getFocusChartBundle(FOCUS_DEFAULT_DIFFICULTY).lifts
export const FOCUS_OPEN_CHART: readonly FocusCue[] = getFocusChartBundle(FOCUS_DEFAULT_DIFFICULTY).opens
export const FOCUS_NOTE_CHART: readonly FocusCue[] = getFocusChartBundle(FOCUS_DEFAULT_DIFFICULTY).notes
export const FOCUS_TOTAL_LIFTS = FOCUS_CHART.length
export const FOCUS_TOTAL_OPENS = FOCUS_OPEN_CHART.length
export const FOCUS_TOTAL_NOTES = FOCUS_NOTE_CHART.length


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
  readonly action?: FocusActionKind
  readonly direction?: FocusDirection
  readonly grade?: FocusGrade
  /** 这一次命中是否来自用户当拍按下（同步按键）；自动结算 / 松手收尾为 false。 */
  readonly synced?: boolean
}

export interface FocusRun {
  readonly phase: 'running' | 'finished'
  readonly startedAt: number
  /** 当前这一局选择的难度；状态机据此选择谱面与判定窗口。 */
  readonly difficulty: FocusDifficulty
  /** 任一动作键处于按下状态（磁贴隐晦提示与 SVG 兼容字段）。 */
  readonly pressed: boolean
  readonly pressedLift: boolean
  readonly pressedOpen: boolean
  readonly activeLiftHoldId: string | null
  readonly activeOpenHoldId: string | null
  readonly activeLiftHoldGrade: 'perfect' | 'good' | null
  readonly activeOpenHoldGrade: 'perfect' | 'good' | null
  readonly results: Readonly<Record<string, FocusCueResult>>
  /** 节拍发力：只统计「提」动作，保持 97 上限与旧纪录兼容。 */
  readonly hits: number
  /** 放松到位：统计「张」动作，参与连击与判定，不占发力次数。 */
  readonly openHits: number
  readonly perfect: number
  readonly good: number
  readonly misses: number
  readonly combo: number
  readonly bestCombo: number
  readonly feedback: FocusFeedback | null
  readonly feedbackSeq: number
}

export function startFocusRun(startedAt: number, difficulty: FocusDifficulty = FOCUS_DEFAULT_DIFFICULTY): FocusRun {
  return {
    phase: 'running',
    startedAt,
    difficulty,
    pressed: false,
    pressedLift: false,
    pressedOpen: false,
    activeLiftHoldId: null,
    activeOpenHoldId: null,
    activeLiftHoldGrade: null,
    activeOpenHoldGrade: null,
    results: {},
    hits: 0,
    openHits: 0,
    perfect: 0,
    good: 0,
    misses: 0,
    combo: 0,
    bestCombo: 0,
    feedback: null,
    feedbackSeq: 0
  }
}

function nextFeedback(run: FocusRun, kind: FocusFeedbackKind, text: string, now: number, cue?: FocusCue, synced = false): FocusRun {
  const seq = run.feedbackSeq + 1
  return {
    ...run,
    feedbackSeq: seq,
    feedback: {
      seq,
      kind,
      text,
      at: now,
      ...(cue ? { cueId: cue.id, action: cue.action, direction: cue.direction } : {}),
      ...(synced ? { synced: true } : {})
    }
  }
}

function feedbackTextFor(cue: FocusCue, grade: 'perfect' | 'good'): string {
  if (cue.direction === 'open') {
    if (cue.kind === 'hold') return grade === 'perfect' ? '舒展开了' : '张开了'
    return grade === 'perfect' ? '舒展到位' : '跟上了'
  }
  if (cue.kind === 'hold') return grade === 'perfect' ? '稳住了！' : '提住了'
  return grade === 'perfect' ? '到位！' : '跟上节拍'
}

function resolveHit(
  run: FocusRun,
  cue: FocusCue,
  grade: 'perfect' | 'good',
  now: number,
  offsetMs: number,
  synced = false
): FocusRun {
  const lift = cue.direction === 'lift'
  const combo = run.combo + 1
  const scored: FocusRun = {
    ...run,
    results: { ...run.results, [cue.id]: { grade, resolvedAt: now, offsetMs } },
    hits: run.hits + (lift ? 1 : 0),
    openHits: run.openHits + (lift ? 0 : 1),
    perfect: run.perfect + (grade === 'perfect' ? 1 : 0),
    good: run.good + (grade === 'good' ? 1 : 0),
    combo,
    bestCombo: Math.max(run.bestCombo, combo)
  }
  return nextFeedback(scored, grade, feedbackTextFor(cue, grade), now, cue, synced)
}

function resolveMiss(run: FocusRun, cue: FocusCue, now: number, text = '漏拍了'): FocusRun {
  const missed: FocusRun = {
    ...run,
    results: { ...run.results, [cue.id]: { grade: 'miss', resolvedAt: now } },
    misses: run.misses + 1,
    combo: 0
  }
  const next = nextFeedback(missed, 'miss', text, now, cue)
  return { ...next, feedback: next.feedback ? { ...next.feedback, grade: 'miss' } : null }
}

export function tickFocusRun(run: FocusRun, now: number): FocusRun {
  if (run.phase !== 'running') return run
  const elapsed = now - run.startedAt
  if (elapsed < 0) return run
  const bundle = getFocusChartBundle(run.difficulty)
  const spec = bundle.spec
  let next = run

  if (next.activeLiftHoldId !== null) {
    const cue = bundle.cueById.get(next.activeLiftHoldId)
    if (cue && elapsed >= cue.endAt) {
      const grade = next.activeLiftHoldGrade ?? 'good'
      next = resolveHit({ ...next, activeLiftHoldId: null, activeLiftHoldGrade: null }, cue, grade, now, 0)
    }
  }
  if (next.activeOpenHoldId !== null) {
    const cue = bundle.cueById.get(next.activeOpenHoldId)
    if (cue && elapsed >= cue.endAt) {
      const grade = next.activeOpenHoldGrade ?? 'good'
      next = resolveHit({ ...next, activeOpenHoldId: null, activeOpenHoldGrade: null }, cue, grade, now, 0)
    }
  }

  for (const cue of bundle.notes) {
    if (next.results[cue.id]) continue
    const activeHold = cue.direction === 'lift' ? next.activeLiftHoldId : next.activeOpenHoldId
    if (activeHold === cue.id) continue
    if (cue.kind === 'tap') {
      if (elapsed > cue.at + spec.hitWindowMs) next = resolveMiss(next, cue, now)
      continue
    }
    // 续力指令在整段持续窗内都可以跟上；只有到结束仍未开始才算漏拍。
    if (elapsed >= cue.endAt) next = resolveMiss(next, cue, now)
  }

  if (elapsed >= FOCUS_GAME_DURATION_MS) {
    next = {
      ...next,
      phase: 'finished',
      pressed: false,
      pressedLift: false,
      pressedOpen: false,
      activeLiftHoldId: null,
      activeOpenHoldId: null,
      activeLiftHoldGrade: null,
      activeOpenHoldGrade: null
    }
  }
  return next
}

function gradeForOffset(offsetMs: number, spec: FocusDifficultySpec): 'perfect' | 'good' {
  return Math.abs(offsetMs) <= spec.perfectWindowMs ? 'perfect' : 'good'
}

export function pressFocusRun(run: FocusRun, now: number, direction: FocusDirection = 'lift'): FocusRun {
  const ticked = tickFocusRun(run, now)
  if (ticked.phase !== 'running') return ticked
  if (direction === 'lift' ? ticked.pressedLift : ticked.pressedOpen) return ticked
  const elapsed = now - ticked.startedAt
  const bundle = getFocusChartBundle(ticked.difficulty)
  const spec = bundle.spec
  const activeHold = direction === 'lift' ? ticked.activeLiftHoldId : ticked.activeOpenHoldId
  const pending = bundle.notes.filter(
    (candidate) => candidate.direction === direction && !ticked.results[candidate.id] && activeHold !== candidate.id
  )
  // 当前按键方向上的续力优先；其余按谱面顺序匹配同方向点按。
  const holdCue = pending.find((candidate) =>
    candidate.kind === 'hold' && elapsed >= candidate.at - spec.hitWindowMs && elapsed < candidate.endAt
  )
  const tapCue = pending.find((candidate) =>
    candidate.kind === 'tap' && elapsed >= candidate.at - spec.hitWindowMs && elapsed <= candidate.at + spec.hitWindowMs
  )
  const cue = holdCue ?? tapCue
  const markedPressed: FocusRun = direction === 'lift'
    ? { ...ticked, pressedLift: true, pressed: true }
    : { ...ticked, pressedOpen: true, pressed: true }
  if (!cue) return nextFeedback(markedPressed, 'air', '', now)
  const offset = elapsed - cue.at
  const grade = gradeForOffset(offset, spec)
  if (cue.kind === 'tap') return resolveHit(markedPressed, cue, grade, now, offset, true)
  const holding: FocusRun = direction === 'lift'
    ? { ...markedPressed, activeLiftHoldId: cue.id, activeLiftHoldGrade: grade }
    : { ...markedPressed, activeOpenHoldId: cue.id, activeOpenHoldGrade: grade }
  return nextFeedback(holding, 'hold', getFocusActionLabel(cue.action), now, cue, true)
}

export function releaseFocusRun(run: FocusRun, now: number, direction: FocusDirection = 'lift'): FocusRun {
  const ticked = tickFocusRun(run, now)
  if (ticked.phase !== 'running') return ticked
  const pressed = direction === 'lift' ? ticked.pressedLift : ticked.pressedOpen
  const activeId = direction === 'lift' ? ticked.activeLiftHoldId : ticked.activeOpenHoldId
  if (!pressed && activeId === null) return ticked
  if (activeId !== null) {
    const bundle = getFocusChartBundle(ticked.difficulty)
    const spec = bundle.spec
    const cue = bundle.cueById.get(activeId)
    const gradeAtStart = direction === 'lift' ? ticked.activeLiftHoldGrade : ticked.activeOpenHoldGrade
    const cleared: FocusRun = direction === 'lift'
      ? { ...ticked, pressedLift: false, pressed: ticked.pressedOpen, activeLiftHoldId: null, activeLiftHoldGrade: null }
      : { ...ticked, pressedOpen: false, pressed: ticked.pressedLift, activeOpenHoldId: null, activeOpenHoldGrade: null }
    if (cue) {
      if (now >= cue.endAt - spec.releaseGraceMs) {
        const grade = gradeAtStart === 'perfect' && now >= cue.endAt ? 'perfect' : 'good'
        return resolveHit(cleared, cue, grade, now, 0)
      }
      return resolveMiss(cleared, cue, now, direction === 'lift' ? '松早了 · 再提住一点' : '张早了 · 再舒展一点')
    }
    return cleared
  }
  return direction === 'lift'
    ? { ...ticked, pressedLift: false, pressed: ticked.pressedOpen }
    : { ...ticked, pressedOpen: false, pressed: ticked.pressedLift }
}

/**
 * 卡片被收起 / 失焦时只松开按住输入，不结算进行中的续力拍：
 * 这次提/张仍由时间轴在 endAt 自动完成，避免把老板键误判成提前松手。
 */
export function suspendFocusPress(run: FocusRun): FocusRun {
  if (!run.pressed && !run.pressedLift && !run.pressedOpen) return run
  return { ...run, pressed: false, pressedLift: false, pressedOpen: false }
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
  readonly action: FocusActionKind
  readonly direction: FocusDirection
  readonly label: string
  /** 0 在轨道顶端，1 正好压在判定线上。 */
  readonly progress: number
  readonly state: FocusRailState
  readonly active: boolean
  readonly holdProgress: number | null
}

export interface FocusFeedbackView extends FocusFeedback {
  readonly ageMs: number
}

export interface FocusView {
  readonly now: number
  readonly elapsedMs: number
  readonly difficulty: FocusDifficulty
  readonly difficultyName: FocusDifficultyName
  readonly remainingMs: number
  readonly elapsedLabel: string
  readonly timerLabel: string
  readonly level: FocusLevel
  readonly percent: number
  readonly headline: string
  readonly hintLabel: string
  /** 原谱面风味标签（如「提住」「收50%」「王者保持」），用于磁贴隐晦提示强度与无障碍说明。 */
  readonly hintFlavor: string | null
  readonly hintAction: FocusActionKind | null
  readonly hintDirection: FocusDirection | null
  readonly hintActive: boolean
  readonly boss: 'near' | 'none'
  readonly beatPhase: number
  readonly rail: readonly FocusRailItem[]
  readonly feedback: FocusFeedbackView | null
  readonly hits: number
  readonly openHits: number
  readonly openTotal: number
  readonly totalNotes: number
  readonly perfect: number
  readonly good: number
  readonly misses: number
  readonly combo: number
  readonly bestCombo: number
  readonly pressed: boolean
  readonly pressedLift: boolean
  readonly pressedOpen: boolean
  readonly finished: boolean
}

function isCueVisuallyActive(cue: FocusCue, elapsedMs: number): boolean {
  if (cue.kind === 'tap') return elapsedMs >= cue.at && elapsedMs < cue.at + FOCUS_TAP_VISUAL_MS
  return elapsedMs >= cue.at && elapsedMs < cue.endAt
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function getFocusView(run: FocusRun, now: number): FocusView {
  const bundle = getFocusChartBundle(run.difficulty)
  const spec = bundle.spec
  const rawElapsed = now - run.startedAt
  const elapsedMs = Math.max(0, Math.min(FOCUS_GAME_DURATION_MS, rawElapsed))
  const remainingMs = FOCUS_GAME_DURATION_MS - elapsedMs
  const level = getFocusLevel(elapsedMs)
  const percent = getFocusPercent(elapsedMs)
  const clockNow = run.startedAt + elapsedMs

  const recentFeedback = run.feedback && now - run.feedback.at >= 0 && now - run.feedback.at <= 240 ? run.feedback : null
  const activeHolds = [run.activeLiftHoldId, run.activeOpenHoldId]
    .map((id) => (id ? bundle.cueById.get(id) : undefined))
    .filter((cue): cue is FocusCue => Boolean(cue))
    .sort((a, b) => b.at - a.at)
  const playing = run.phase === 'running'
  // 跟练模式：主提示与小人由时间轴自动点亮，不要求人对 0.18 秒闪烁即时反应。
  const autoCue = playing ? bundle.notes.find((cue) => isCueVisuallyActive(cue, elapsedMs)) : undefined
  let hintCue: FocusCue | undefined = playing ? (activeHolds[0] ?? autoCue) : undefined
  if (!hintCue && playing && recentFeedback && recentFeedback.cueId && recentFeedback.kind !== 'miss' && recentFeedback.kind !== 'air') {
    hintCue = bundle.cueById.get(recentFeedback.cueId)
  }
  const hintActive = Boolean(hintCue) && playing
  const hintMeta = hintCue ? getFocusActionMeta(hintCue.action) : null
  const hintLabel = hintActive && hintMeta ? hintMeta.label : '放松'
  const hintFlavor = hintActive && hintCue ? (hintCue.labels[0] ?? null) : null
  const headline = hintLabel

  // 视频里的老板提示覆盖第四关前 12 秒；第 10 秒的持续拍就叫「老板走了」。
  const boss: FocusView['boss'] = elapsedMs >= 72_000 && elapsedMs < 84_000 ? 'near' : 'none'

  const rail: FocusRailItem[] = []
  for (const cue of bundle.notes) {
    const meta = getFocusActionMeta(cue.action)
    const result = run.results[cue.id]
    if (result) {
      const age = now - result.resolvedAt
      if (age >= 0 && age <= FOCUS_RESULT_VISUAL_MS) {
        rail.push({ cue, action: cue.action, direction: cue.direction, label: meta.railLabel, progress: 1, state: result.grade, active: false, holdProgress: null })
      }
      continue
    }
    const activeHoldId = cue.direction === 'lift' ? run.activeLiftHoldId : run.activeOpenHoldId
    if (activeHoldId === cue.id) {
      const holdProgress = clamp01((elapsedMs - cue.at) / Math.max(1, cue.endAt - cue.at))
      rail.push({ cue, action: cue.action, direction: cue.direction, label: meta.railLabel, progress: 1, state: 'holding', active: true, holdProgress })
      continue
    }
    if (run.phase !== 'running') continue
    if (isCueVisuallyActive(cue, elapsedMs)) {
      const holdProgress = cue.kind === 'hold' ? clamp01((elapsedMs - cue.at) / Math.max(1, cue.endAt - cue.at)) : null
      rail.push({
        cue,
        action: cue.action,
        direction: cue.direction,
        label: meta.railLabel,
        progress: 1,
        state: cue.kind === 'hold' ? 'holding' : 'ready',
        active: true,
        holdProgress
      })
      continue
    }
    if (cue.kind === 'tap' && elapsedMs >= cue.at + FOCUS_TAP_VISUAL_MS && elapsedMs <= cue.at + spec.hitWindowMs) {
      // 点按提示脉冲结束后继续留在判定线上渐暗到漏拍，不中途消失再闪现。
      rail.push({ cue, action: cue.action, direction: cue.direction, label: meta.railLabel, progress: 1, state: 'upcoming', active: false, holdProgress: null })
      continue
    }
    const delta = cue.at - elapsedMs
    if (delta > spec.railLeadMs || delta < 0) continue
    const progress = 1 - delta / spec.railLeadMs
    rail.push({
      cue,
      action: cue.action,
      direction: cue.direction,
      label: meta.railLabel,
      progress,
      state: delta <= spec.hitWindowMs ? 'ready' : 'upcoming',
      active: false,
      holdProgress: null
    })
  }

  const feedback: FocusFeedbackView | null =
    run.feedback && now - run.feedback.at >= 0 && now - run.feedback.at <= 650
      ? { ...run.feedback, ageMs: now - run.feedback.at }
      : null

  return {
    now: clockNow,
    elapsedMs,
    difficulty: run.difficulty,
    difficultyName: spec.name,
    remainingMs,
    elapsedLabel: formatFocusElapsed(elapsedMs),
    timerLabel: formatFocusCountdown(remainingMs),
    level,
    percent,
    headline,
    hintLabel,
    hintFlavor,
    hintAction: hintActive && hintCue ? hintCue.action : null,
    hintDirection: hintActive && hintCue ? hintCue.direction : null,
    hintActive,
    boss,
    beatPhase: (elapsedMs % FOCUS_BEAT_MS) / FOCUS_BEAT_MS,
    rail,
    feedback,
    hits: run.hits,
    openHits: run.openHits,
    openTotal: bundle.totalOpens,
    totalNotes: bundle.totalNotes,
    perfect: run.perfect,
    good: run.good,
    misses: run.misses,
    combo: run.combo,
    bestCombo: run.bestCombo,
    pressed: run.pressed,
    pressedLift: run.pressedLift,
    pressedOpen: run.pressedOpen,
    finished: run.phase === 'finished'
  }
}
