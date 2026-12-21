import { describe, expect, it } from 'vitest'
import {
  FOCUS_ACTION_META,
  FOCUS_CHART,
  FOCUS_GAME_BPM,
  FOCUS_GAME_DURATION_MS,
  FOCUS_HIT_WINDOW_MS,
  FOCUS_LEVELS,
  FOCUS_NOTE_CHART,
  FOCUS_OPEN_CHART,
  FOCUS_PERFECT_WINDOW_MS,
  FOCUS_TAP_VISUAL_MS,
  FOCUS_TOTAL_LIFTS,
  FOCUS_TOTAL_NOTES,
  FOCUS_TOTAL_OPENS,
  FOCUS_DIFFICULTIES,
  FOCUS_DEFAULT_DIFFICULTY,
  formatFocusCountdown,
  formatFocusElapsed,
  getFocusActionLabel,
  getFocusActionMeta,
  getFocusChartBundle,
  getFocusDifficultySpec,
  getFocusLevel,
  getFocusPercent,
  getFocusView,
  pressFocusRun,
  releaseFocusRun,
  resumeFocusRun,
  startFocusRun,
  suspendFocusPress,
  nextFocusDifficulty,
  sanitizeFocusDifficulty,
  tickFocusRun,
  type FocusActionKind,
  type FocusCue,
  type FocusDifficulty
} from './focus-game'
import {
  ACTION_RAIL_LEAD_MS,
  FOCUS_LANE_TAIL_GUARD_MS,
  FOCUS_LANE_TARGET_PCT,
  FOCUS_LANE_TRAVEL_PCT,
  getFocusActionBarsForDifficulty,
  getFocusLaneBeatLines,
  getFocusLaneNoteLayout,
  getVisibleFocusActionBars
} from './focus-action-rail'

const cuesOfLevel = (level: number, difficulty: FocusDifficulty = FOCUS_DEFAULT_DIFFICULTY): FocusCue[] =>
  getFocusChartBundle(difficulty).lifts.filter((cue) => cue.level === level)
const labelOf = (cue: FocusCue): string => cue.labels[0]!

describe('工位节拍小游戏的关卡与视频谱面', () => {
  it('是一场严格两分钟、120 BPM 的五段式节拍训练', () => {
    expect(FOCUS_GAME_DURATION_MS).toBe(120_000)
    expect(FOCUS_GAME_BPM).toBe(120)
    expect(FOCUS_LEVELS.map((level) => level.name)).toEqual([
      '摸鱼青铜',
      '工位白银',
      '隐形黄金',
      '核心钻石',
      '盆底王者'
    ])
    expect(FOCUS_LEVELS.map((level) => level.startsAt)).toEqual([0, 24_000, 48_000, 72_000, 96_000])
  })

  it('按附件视频还原 97 次发力与各段位真实分布', () => {
    expect(FOCUS_CHART).toHaveLength(97)
    expect(new Set(FOCUS_CHART.map((cue) => cue.id)).size).toBe(97)
    expect(FOCUS_LEVELS.map((level) => cuesOfLevel(level.number).length)).toEqual([12, 34, 22, 21, 8])
    let previousEnd = -1
    for (const cue of FOCUS_CHART) {
      expect(cue.at).toBeGreaterThanOrEqual(previousEnd)
      expect(cue.endAt).toBeGreaterThanOrEqual(cue.at)
      expect(cue.at).toBeLessThan(FOCUS_GAME_DURATION_MS)
      expect(cue.endAt).toBeLessThan(FOCUS_GAME_DURATION_MS)
      expect(labelOf(cue).trim().length).toBeGreaterThan(0)
      previousEnd = cue.endAt
    }
  })

  it('每个段位都保留了视频里的真实指令，不再混入臆造的「稳住」或中途换字', () => {
    const labelsByLevel = FOCUS_LEVELS.map((level) => [...new Set(cuesOfLevel(level.number).flatMap((cue) => cue.labels))])
    expect(labelsByLevel[0]).toEqual(expect.arrayContaining(['收紧', '准备晋级']))
    expect(labelsByLevel[1]).toEqual(expect.arrayContaining(['快收', '提住', '冲黄金!']))
    expect(labelsByLevel[1]).not.toContain('稳住')
    expect(labelsByLevel[2]).toEqual(expect.arrayContaining(['收50%', '拉满!', '顶峰停', '快收', '稳住呼吸', '冲钻石!']))
    expect(labelsByLevel[3]).toEqual(expect.arrayContaining(['淡定收紧', '稳住别抖', '老板走了', '核心提拉', '冲王者!']))
    expect(labelsByLevel[4]).toEqual(expect.arrayContaining(['王者保持', '快收!', '终极6拍!', '最后封神!']))
    expect(FOCUS_CHART.every((cue) => cue.labels.length === 1)).toBe(true)
    expect(FOCUS_CHART.some((cue) => (cue.kind as string) === 'ramp')).toBe(false)
  })

  it('关键拍点、持续时长与视频逐拍对齐', () => {
    expect(FOCUS_CHART[0]).toMatchObject({ level: 1, kind: 'hold', at: 0, endAt: 1_150, labels: ['收紧'] })
    const promote = cuesOfLevel(1).at(-1)!
    expect(promote).toMatchObject({ kind: 'hold', at: 22_000, endAt: 23_150, labels: ['准备晋级'] })

    const lv2Taps = cuesOfLevel(2).filter((cue) => cue.kind === 'tap')
    expect(lv2Taps.slice(0, 4).map((cue) => cue.at)).toEqual([24_000, 24_500, 25_000, 26_000])
    const lv2Holds = cuesOfLevel(2).filter((cue) => cue.kind === 'hold')
    expect(lv2Holds.map((cue) => [cue.at, labelOf(cue)])).toEqual([
      [33_000, '提住'],
      [35_000, '提住'],
      [37_000, '提住'],
      [39_000, '提住'],
      [42_000, '提住'],
      [46_000, '冲黄金!']
    ])
    expect(lv2Holds.at(-1)?.endAt).toBe(47_450)

    const lv3 = cuesOfLevel(3)
    expect(lv3[0]).toMatchObject({ kind: 'tap', at: 48_000, labels: ['收50%'] })
    expect(lv3[1]).toMatchObject({ kind: 'hold', at: 48_500, endAt: 49_650, labels: ['拉满!'] })
    expect(lv3.find((cue) => cue.at === 56_500)).toMatchObject({ kind: 'hold', labels: ['顶峰停'] })
    expect(lv3.at(-2)).toMatchObject({ kind: 'hold', at: 68_000, endAt: 69_650, labels: ['稳住呼吸'] })
    expect(lv3.at(-1)).toMatchObject({ kind: 'hold', at: 70_000, endAt: 71_450, labels: ['冲钻石!'] })

    const lv4 = cuesOfLevel(4)
    expect(lv4[0]).toMatchObject({ kind: 'hold', at: 72_000, endAt: 73_650, labels: ['淡定收紧'] })
    expect(lv4.find((cue) => labelOf(cue) === '老板走了')).toMatchObject({ kind: 'hold', at: 82_000, endAt: 83_650 })
    expect(lv4.find((cue) => cue.at === 84_000)).toMatchObject({ kind: 'tap', labels: ['快收'] })
    expect(lv4.at(-1)).toMatchObject({ kind: 'hold', at: 94_000, endAt: 95_650, labels: ['冲王者!'] })

    const lv5 = cuesOfLevel(5)
    expect(lv5[0]).toMatchObject({ kind: 'hold', at: 96_000, endAt: 98_150, labels: ['王者保持'] })
    expect(lv5.filter((cue) => cue.kind === 'tap').map((cue) => cue.at)).toEqual([102_000, 102_500, 103_000, 103_500])
    expect(lv5.find((cue) => labelOf(cue) === '终极6拍!')).toMatchObject({ at: 104_000, endAt: 107_150 })
    expect(lv5.at(-1)).toMatchObject({ kind: 'hold', at: 108_000, endAt: 111_150, labels: ['最后封神!'] })
  })
})

describe('段位、倒计时与超越百分比', () => {
  it('按视频节点实时换算超越百分比', () => {
    expect(getFocusPercent(0)).toBe(10)
    expect(getFocusPercent(2_000)).toBe(13)
    expect(getFocusPercent(20_000)).toBe(39)
    expect(getFocusPercent(24_000)).toBe(45)
    expect(getFocusPercent(48_000)).toBe(72)
    expect(getFocusPercent(72_000)).toBe(86)
    expect(getFocusPercent(96_000)).toBe(95)
    expect(getFocusPercent(112_000)).toBe(99)
    expect(getFocusPercent(120_000)).toBe(99)
  })

  it('在门槛时刻晋升下一段位', () => {
    expect(getFocusLevel(0).number).toBe(1)
    expect(getFocusLevel(23_999).number).toBe(1)
    expect(getFocusLevel(24_000).number).toBe(2)
    expect(getFocusLevel(47_999).number).toBe(2)
    expect(getFocusLevel(48_000).number).toBe(3)
    expect(getFocusLevel(72_000).number).toBe(4)
    expect(getFocusLevel(96_000).number).toBe(5)
    expect(getFocusLevel(120_000).number).toBe(5)
  })

  it('显示真实的两分钟倒计时和已坚持时间', () => {
    expect(formatFocusCountdown(0)).toBe('00:00')
    expect(formatFocusCountdown(120_000)).toBe('02:00')
    expect(formatFocusCountdown(119_100)).toBe('02:00')
    expect(formatFocusCountdown(119_000)).toBe('01:59')
    expect(formatFocusCountdown(500)).toBe('00:01')
    expect(formatFocusElapsed(0)).toBe('0:00')
    expect(formatFocusElapsed(65_900)).toBe('1:05')
  })
})

describe('八种节拍动作与双键音游模型', () => {
  it('按难度把 97 个提拍映射为逐级丰富的提动作，并把张减到真正休息点', () => {
    expect(FOCUS_TOTAL_LIFTS).toBe(97)
    expect(FOCUS_DEFAULT_DIFFICULTY).toBe(2)
    expect(FOCUS_DIFFICULTIES.map((spec) => [spec.id, spec.name])).toEqual([[1, 'Grok'], [2, 'Claude Code'], [3, 'ChatGPT']])
    expect(FOCUS_CHART).toHaveLength(97)
    expect(FOCUS_TOTAL_OPENS).toBe(FOCUS_OPEN_CHART.length)
    expect(FOCUS_TOTAL_NOTES).toBe(FOCUS_NOTE_CHART.length)

    // 难度 1 · Grok：只有短提/长提 + 少量长张；难度 2 · Claude Code：加入连拍/阶梯提与长张；难度 3 · ChatGPT：完整八动作。
    const one = getFocusChartBundle(1)
    const two = getFocusChartBundle(2)
    const three = getFocusChartBundle(3)
    for (const bundle of [one, two, three]) {
      expect(bundle.lifts).toHaveLength(97)
      expect(bundle.totalLifts).toBe(97)
      expect(bundle.totalNotes).toBe(97 + bundle.totalOpens)
      expect(bundle.totalOpens).toBeLessThan(93)
      expect(bundle.lifts.every((cue) => cue.direction === 'lift')).toBe(true)
      expect(bundle.opens.every((cue) => cue.direction === 'open')).toBe(true)
    }
    expect([one.totalOpens, two.totalOpens, three.totalOpens]).toEqual([17, 21, 39])
    expect(one.opens.every((cue) => cue.action === 'hold-open')).toBe(true)
    expect(two.opens.every((cue) => cue.action === 'hold-open')).toBe(true)
    expect(one.totalNotes).toBe(114)
    expect(two.totalNotes).toBe(118)
    expect(three.totalNotes).toBe(136)

    const countBy = (cues: readonly FocusCue[]): Record<string, number> => cues.reduce<Record<string, number>>((acc, cue) => {
      acc[cue.action] = (acc[cue.action] ?? 0) + 1
      return acc
    }, {})
    expect(countBy(one.lifts)).toEqual({ 'hold-lift': 41, 'quick-lift': 56 })
    expect(countBy(two.lifts)).toEqual({ 'hold-lift': 31, flutter: 48, 'quick-lift': 8, 'stairs-up': 10 })
    expect(countBy(three.lifts)).toEqual({ 'hold-lift': 26, flutter: 47, 'peak-lift': 6, 'quick-lift': 8, 'stairs-up': 10 })
    expect([...new Set(three.opens.map((cue) => cue.action))].sort()).toEqual(['hold-open', 'quick-open', 'stairs-down'])

    const all = new Set(three.notes.map((cue) => cue.action))
    const expected: FocusActionKind[] = ['quick-lift', 'quick-open', 'hold-lift', 'hold-open', 'flutter', 'stairs-up', 'stairs-down', 'peak-lift']
    expect([...all].sort()).toEqual([...expected].sort())
    for (const action of expected) {
      expect(FOCUS_ACTION_META[action].countsAsLift).toBe(FOCUS_ACTION_META[action].direction === 'lift')
      expect(getFocusActionLabel(action)).toBe(FOCUS_ACTION_META[action].label)
      expect(getFocusActionMeta(action).railLabel).toContain(getFocusActionMeta(action).glyph)
    }
  })

  it('每个原始拍点、时长和风味标签在三个难度下都不变，只是动作复杂度不同', () => {
    for (const difficulty of [1, 2, 3] as const) {
      const bundle = getFocusChartBundle(difficulty)
      expect(bundle.lifts[0]).toMatchObject({ kind: 'hold', at: 0, endAt: 1_150, direction: 'lift', labels: ['收紧'] })
      expect(bundle.lifts.map((cue) => [cue.at, cue.endAt, cue.kind, cue.labels])).toEqual(
        getFocusChartBundle(1).lifts.map((cue) => [cue.at, cue.endAt, cue.kind, cue.labels])
      )
    }
    expect(getFocusChartBundle(1).lifts[0]?.action).toBe('hold-lift')
    const flutter = cuesOfLevel(2, 2).find((cue) => cue.kind === 'tap')!
    expect(flutter).toMatchObject({ kind: 'tap', action: 'flutter', direction: 'lift', labels: ['快收'] })
    const half = cuesOfLevel(3, 3).find((cue) => labelOf(cue) === '收50%')!
    expect(half).toMatchObject({ kind: 'tap', action: 'quick-lift', direction: 'lift' })
    const stairs = cuesOfLevel(3, 3).find((cue) => labelOf(cue) === '拉满!')!
    expect(stairs).toMatchObject({ kind: 'hold', action: 'stairs-up', direction: 'lift' })
    const peak = cuesOfLevel(5, 3).find((cue) => labelOf(cue) === '最后封神!')!
    expect(peak).toMatchObject({ kind: 'hold', action: 'peak-lift', direction: 'lift' })
    const finalTap = cuesOfLevel(5, 3).filter((cue) => cue.kind === 'tap').at(-1)!
    expect(finalTap).toMatchObject({ kind: 'tap', action: 'peak-lift', direction: 'lift' })
    // 难度 2 把强提降为普通长提，但仍保留原拍点与标签。
    expect(cuesOfLevel(5, 2).find((cue) => labelOf(cue) === '最后封神!')?.action).toBe('hold-lift')
  })

  it('张只补在长休息或难度 3 的孤立提后：不再每个快拍都派生 Katsu', () => {
    const two = getFocusChartBundle(2)
    const three = getFocusChartBundle(3)
    const longOpen = two.opens.find((cue) => cue.action === 'hold-open')!
    expect(longOpen.at).toBe(FOCUS_CHART[0]!.endAt)
    expect(longOpen.kind).toBe('hold')
    expect(longOpen.endAt - longOpen.at).toBe(600)
    expect(longOpen.labels).toEqual(['长张'])
    expect(two.opens.some((cue) => cue.action === 'quick-open' || cue.action === 'stairs-down')).toBe(false)

    // 难度 3：孤立的「收50%」后补一拍短张，位于两段提之间而不是连拍组里。
    const isolated = three.lifts.find((cue) => cue.kind === 'tap' && labelOf(cue) === '收50%')!
    const quickOpen = three.opens.find((cue) => cue.action === 'quick-open' && cue.at === isolated.at + 250)!
    expect(quickOpen).toMatchObject({ kind: 'tap', direction: 'open', endAt: isolated.at + 250, labels: ['短张'] })
    expect(three.opens.filter((cue) => cue.action === 'quick-open')).toHaveLength(8)

    const stairsUp = three.lifts.find((cue) => cue.action === 'stairs-up')!
    const stairsDown = three.opens.find((cue) => cue.action === 'stairs-down' && cue.at === stairsUp.endAt)!
    expect(stairsDown).toMatchObject({ kind: 'hold', direction: 'open', labels: ['阶梯张'] })
    expect(stairsDown.endAt - stairsDown.at).toBeGreaterThanOrEqual(240)
  })
})

describe('双键跟练与判定', () => {
  it('F = 提、J = 张：长提与长张分别记录，张不计入节拍发力', () => {
    const firstLift = FOCUS_CHART[0]!
    const firstOpen = FOCUS_OPEN_CHART[0]!
    let run = pressFocusRun(tickFocusRun(startFocusRun(0), firstLift.at), firstLift.at, 'lift')
    expect(run).toMatchObject({ pressedLift: true, pressedOpen: false, activeLiftHoldId: firstLift.id })
    run = tickFocusRun(run, firstLift.endAt)
    expect(run).toMatchObject({ hits: 1, openHits: 0, perfect: 1, activeLiftHoldId: null })
    run = releaseFocusRun(run, firstLift.endAt + 10, 'lift')

    run = tickFocusRun(run, firstOpen.at)
    run = pressFocusRun(run, firstOpen.at, 'open')
    expect(run).toMatchObject({ pressedOpen: true, activeOpenHoldId: firstOpen.id, hits: 1, openHits: 0 })
    run = tickFocusRun(run, firstOpen.endAt)
    expect(run).toMatchObject({ hits: 1, openHits: 1, perfect: 2, activeOpenHoldId: null, misses: 0 })
    run = releaseFocusRun(run, firstOpen.endAt + 10, 'open')
    expect(run.pressed).toBe(false)
  })

  it('按错方向不会消耗音符；补按正确方向仍可命中', () => {
    const firstOpen = FOCUS_OPEN_CHART[0]!
    let run = tickFocusRun(startFocusRun(0), firstOpen.at)
    run = pressFocusRun(run, firstOpen.at, 'lift')
    expect(run.activeLiftHoldId).toBeNull()
    expect(run.activeOpenHoldId).toBeNull()
    expect(run.results[firstOpen.id]).toBeUndefined()
    run = releaseFocusRun(run, firstOpen.at + 10, 'lift')
    run = pressFocusRun(run, firstOpen.at + 20, 'open')
    expect(run.activeOpenHoldId).toBe(firstOpen.id)
    run = tickFocusRun(run, firstOpen.endAt)
    expect(run.results[firstOpen.id]?.grade).toBe('perfect')
    expect(run.openHits).toBe(1)
  })

  it('难度 3 孤立提后接一拍短张：Don–Katsu 交替，两者都参与连击', () => {
    const bundle = getFocusChartBundle(3)
    const lift = bundle.lifts.find((cue) => cue.kind === 'tap' && labelOf(cue) === '收50%')!
    const quickOpen = bundle.opens.find((cue) => cue.action === 'quick-open' && cue.at === lift.at + 250)!
    let run = startFocusRun(0, 3)
    run = tickFocusRun(run, lift.at)
    run = pressFocusRun(run, lift.at, 'lift')
    run = releaseFocusRun(run, lift.at + 5, 'lift')
    expect(run.hits).toBe(1)
    expect(run.openHits).toBe(0)
    run = tickFocusRun(run, quickOpen.at)
    run = pressFocusRun(run, quickOpen.at, 'open')
    run = releaseFocusRun(run, quickOpen.at + 5, 'open')
    expect(run).toMatchObject({ hits: 1, openHits: 1, combo: 2, perfect: 2 })
  })

  it('点按完美/良好窗与早按容错继续生效，且按难度收窄', () => {
    const tap = FOCUS_CHART.find((cue) => cue.action === 'quick-lift' && cue.kind === 'tap' && cue.at >= 48_000)!
    let run = tickFocusRun(startFocusRun(0), tap.at)
    run = pressFocusRun(run, tap.at + FOCUS_PERFECT_WINDOW_MS, 'lift')
    expect(run.results[tap.id]?.grade).toBe('perfect')
    run = releaseFocusRun(run, tap.at + FOCUS_PERFECT_WINDOW_MS + 5, 'lift')

    // 难度 3 的完美窗只有 55ms：同样 +60ms 会落到 GOOD；+120ms 仍可命中 GOOD。
    const strictTap = getFocusChartBundle(3).lifts.find((cue) => cue.kind === 'tap' && labelOf(cue) === '收50%')!
    let strict = tickFocusRun(startFocusRun(0, 3), strictTap.at + 60)
    strict = pressFocusRun(strict, strictTap.at + 60, 'lift')
    expect(strict.results[strictTap.id]?.grade).toBe('good')
    strict = releaseFocusRun(strict, strictTap.at + 65, 'lift')
    // 难度 1 的命中窗最宽（400ms）：难度 2 的连拍点晚 330ms 仍可 GOOD，标准/严格难度则漏拍。
    // 选 LV2 的连拍点（后一拍仍是提，不会被下一段长提的早按窗抢走）。
    const looseTap = getFocusChartBundle(1).lifts.find((cue) => cue.kind === 'tap' && cue.at >= 24_000 && cue.at < 48_000)!
    let loose = tickFocusRun(startFocusRun(0, 1), looseTap.at + 330)
    loose = pressFocusRun(loose, looseTap.at + 330, 'lift')
    expect(loose.results[looseTap.id]?.grade).toBe('good')
    const missedDefault = tickFocusRun(startFocusRun(0, 2), looseTap.at + 330)
    expect(missedDefault.results[looseTap.id]?.grade).toBe('miss')
    const missedStrict = tickFocusRun(startFocusRun(0, 3), strictTap.at + 330)
    expect(missedStrict.results[strictTap.id]?.grade).toBe('miss')

    const openTap = getFocusChartBundle(3).opens.find((cue) => cue.action === 'quick-open' && cue.at >= 48_000)!
    let openRun = tickFocusRun(startFocusRun(0, 3), openTap.at + 60)
    openRun = pressFocusRun(openRun, openTap.at + 60, 'open')
    expect(openRun.results[openTap.id]?.grade).toBe('good')
    openRun = releaseFocusRun(openRun, openTap.at + 70, 'open')
    expect(openRun.openHits).toBe(1)

    // 太早按不消耗提示，也不产生连击。
    const lateTap = FOCUS_CHART.find((cue) => cue.kind === 'tap' && cue.at > tap.at + 2_000)!
    let early = pressFocusRun(startFocusRun(0), lateTap.at - FOCUS_HIT_WINDOW_MS - 50, 'lift')
    expect(early.results[lateTap.id]).toBeUndefined()
    early = releaseFocusRun(early, lateTap.at - FOCUS_HIT_WINDOW_MS - 40, 'lift')
    early = tickFocusRun(early, lateTap.at + FOCUS_HIT_WINDOW_MS + 1)
    expect(early.results[lateTap.id]?.grade).toBe('miss')
  })

  it('长提/长张早松手分别提示，并保留续力迟到 GOOD 的宽容', () => {
    const liftHold = FOCUS_CHART[0]!
    let run = pressFocusRun(startFocusRun(0), 100, 'lift')
    run = releaseFocusRun(run, liftHold.at + 400, 'lift')
    expect(run.results[liftHold.id]?.grade).toBe('miss')
    expect(run.feedback?.text).toContain('松早了')

    const openHold = FOCUS_OPEN_CHART[0]!
    run = pressFocusRun(tickFocusRun(startFocusRun(0), openHold.at), openHold.at, 'open')
    run = releaseFocusRun(run, openHold.at + 100, 'open')
    expect(run.results[openHold.id]?.grade).toBe('miss')
    expect(run.feedback?.text).toContain('张早了')

    // 持续窗内晚 500ms 跟上长提，仍可在 endAt 结算为 GOOD。
    const secondHold = FOCUS_CHART[1]!
    let late = tickFocusRun(startFocusRun(0), secondHold.at + 500)
    late = pressFocusRun(late, secondHold.at + 500, 'lift')
    expect(late.activeLiftHoldId).toBe(secondHold.id)
    expect(late.activeLiftHoldGrade).toBe('good')
    late = tickFocusRun(late, secondHold.endAt)
    expect(late.results[secondHold.id]?.grade).toBe('good')
    expect(late.hits).toBe(1)
  })

  it('难度 3 的阶梯提与阶梯张各自按时段完成，强提/顶峰拥有独立动作元数据', () => {
    const bundle = getFocusChartBundle(3)
    const stairsUp = bundle.lifts.find((cue) => cue.action === 'stairs-up')!
    const stairsDown = bundle.opens.find((cue) => cue.action === 'stairs-down' && cue.at === stairsUp.endAt)!
    let run = pressFocusRun(tickFocusRun(startFocusRun(0, 3), stairsUp.at), stairsUp.at, 'lift')
    expect(run.activeLiftHoldId).toBe(stairsUp.id)
    run = tickFocusRun(run, stairsUp.endAt)
    expect(run.results[stairsUp.id]?.grade).toBe('perfect')
    run = releaseFocusRun(run, stairsUp.endAt + 1, 'lift')
    run = tickFocusRun(run, stairsDown.at)
    run = pressFocusRun(run, stairsDown.at, 'open')
    expect(run.activeOpenHoldId).toBe(stairsDown.id)
    run = tickFocusRun(run, stairsDown.endAt)
    expect(run.results[stairsDown.id]?.grade).toBe('perfect')
    expect(run.openHits).toBe(1)
    expect(FOCUS_ACTION_META['peak-lift']).toMatchObject({ direction: 'lift', label: '强提', countsAsLift: true })
  })
})

  it('同步按下才带 synced 标记：点按 / 长按按下为 true，长按自动完成为 undefined', () => {
    const tap = FOCUS_CHART.find((cue) => cue.action === 'quick-lift' && cue.kind === 'tap')!
    let run = tickFocusRun(startFocusRun(0), tap.at)
    run = pressFocusRun(run, tap.at, 'lift')
    expect(run.feedback).toMatchObject({ kind: 'perfect', synced: true })
    const afterRelease = releaseFocusRun(run, tap.at + 5, 'lift')
    expect(afterRelease.feedback?.synced).toBe(true)

    const hold = FOCUS_CHART[0]!
    let holding = pressFocusRun(startFocusRun(0), hold.at, 'lift')
    expect(holding.feedback).toMatchObject({ kind: 'hold', synced: true })
    holding = tickFocusRun(holding, hold.endAt)
    expect(holding.results[hold.id]?.grade).toBe('perfect')
    expect(holding.feedback?.synced).toBeUndefined()
    expect(holding.feedback?.kind).toBe('perfect')

    const missed = tickFocusRun(startFocusRun(0), hold.endAt + 1)
    expect(missed.feedback?.kind).toBe('miss')
    expect(missed.feedback?.synced).toBeUndefined()
    const air = pressFocusRun(startFocusRun(0), 50, 'open')
    expect(air.feedback).toMatchObject({ kind: 'air' })
    expect(air.feedback?.synced).toBeUndefined()
  })

describe('提示、轨道与整局', () => {
  it('主提示和轨道由时间轴自动点亮，当前动作显示具体动作名', () => {
    const run = startFocusRun(0)
    expect(getFocusView(run, 0)).toMatchObject({ hintActive: true, hintLabel: '长提', hintAction: 'hold-lift', hintDirection: 'lift', hintFlavor: '收紧' })
    expect(getFocusView(run, 1_150)).toMatchObject({ hintActive: true, hintLabel: '长张', hintAction: 'hold-open', hintDirection: 'open', hintFlavor: '长张' })
    const rest = getFocusView(run, 1_800)
    expect(rest).toMatchObject({ hintActive: false, hintLabel: '放松', hintAction: null, hintDirection: null })
    const next = FOCUS_CHART[1]!
    const approaching = getFocusView(run, next.at - 100)
    expect(approaching.hintActive).toBe(false)
    expect(approaching.rail.find((item) => item.cue.id === next.id)).toMatchObject({ state: 'ready', action: 'hold-lift' })
    expect(approaching.rail.find((item) => item.cue.id === next.id)?.progress).toBeGreaterThan(0.9)
    expect(getFocusView(run, next.at)).toMatchObject({ hintActive: true, hintLabel: '长提', hintFlavor: '收紧' })
  })

  it('轨道同时承载提拍与张拍，按住时保留 active 与 holdProgress', () => {
    const openHold = FOCUS_OPEN_CHART[0]!
    const run = startFocusRun(0)
    const upcoming = getFocusView(run, 500)
    expect(upcoming.rail.some((item) => item.direction === 'lift' && item.action === 'hold-lift')).toBe(true)
    expect(upcoming.rail.some((item) => item.direction === 'open' && item.action === 'hold-open')).toBe(true)

    const active = getFocusView(run, openHold.at + 300)
    const item = active.rail.find((entry) => entry.cue.id === openHold.id)
    expect(item).toMatchObject({ direction: 'open', state: 'holding', active: true })
    expect(item?.holdProgress).toBeGreaterThan(0.3)
    expect(item?.holdProgress).toBeLessThan(0.7)
  })

  it('点按提示在短暂窗亮起后沿判定线渐暗到漏拍', () => {
    const tap = FOCUS_CHART.find((cue) => cue.action === 'quick-lift' && cue.at >= 48_000)!
    const run = startFocusRun(0)
    const active = getFocusView(run, tap.at).rail.find((item) => item.cue.id === tap.id)
    const cooling = getFocusView(run, tap.at + FOCUS_TAP_VISUAL_MS).rail.find((item) => item.cue.id === tap.id)
    expect(active).toMatchObject({ progress: 1, state: 'ready', action: 'quick-lift' })
    expect(cooling).toMatchObject({ progress: 1, state: 'upcoming', action: 'quick-lift' })
  })

  it('第四关老板提示仍覆盖 72–84 秒，并保留逐拍风味标签', () => {
    const run = startFocusRun(0)
    expect(getFocusView(run, 71_999).boss).toBe('none')
    expect(getFocusView(run, 72_000).boss).toBe('near')
    expect(getFocusView(run, 82_000)).toMatchObject({ boss: 'near', hintActive: true, hintLabel: '长提', hintFlavor: '老板走了' })
    expect(getFocusView(run, 83_999).boss).toBe('near')
    const nextTap = FOCUS_CHART.find((cue) => cue.at === 84_000)!
    expect(getFocusView(run, 84_000)).toMatchObject({ boss: 'none', hintActive: true, hintLabel: '连拍', hintAction: 'flutter', hintFlavor: '快收' })
    expect(nextTap.action).toBe('flutter')
  })

  it('全程不操作会在两分钟时结束，全部提拍与张拍都记为漏拍', () => {
    const run = tickFocusRun(startFocusRun(0), FOCUS_GAME_DURATION_MS)
    expect(run.phase).toBe('finished')
    expect(run.hits).toBe(0)
    expect(run.openHits).toBe(0)
    expect(run.misses).toBe(FOCUS_TOTAL_NOTES)
    expect(getFocusView(run, FOCUS_GAME_DURATION_MS).finished).toBe(true)
  })

  it('完整跟完 97 提 + 派生张拍：完美全中、97 次发力且连击覆盖全部动作', () => {
    let run = startFocusRun(0)
    for (const cue of FOCUS_NOTE_CHART) {
      run = tickFocusRun(run, cue.at)
      run = pressFocusRun(run, cue.at, cue.direction)
      if (cue.kind === 'tap') {
        run = releaseFocusRun(run, cue.at + 1, cue.direction)
      } else {
        run = tickFocusRun(run, cue.endAt)
        run = releaseFocusRun(run, cue.endAt + 1, cue.direction)
      }
    }
    run = tickFocusRun(run, FOCUS_GAME_DURATION_MS)
    expect(run.phase).toBe('finished')
    expect(run.hits).toBe(97)
    expect(run.openHits).toBe(FOCUS_TOTAL_OPENS)
    expect(run.perfect).toBe(FOCUS_TOTAL_NOTES)
    expect(run.misses).toBe(0)
    expect(run.bestCombo).toBe(FOCUS_TOTAL_NOTES)
    const view = getFocusView(run, FOCUS_GAME_DURATION_MS)
    expect(view).toMatchObject({ finished: true, timerLabel: '00:00', percent: 99, hits: 97, openHits: FOCUS_TOTAL_OPENS })
  })
})

describe('收起卡片时的续力保护', () => {
  it('只松开按住输入，不把进行中的提住/长张判成提前松手', () => {
    const lift = pressFocusRun(startFocusRun(0), 100, 'lift')
    expect(lift).toMatchObject({ pressed: true, pressedLift: true, activeLiftHoldId: FOCUS_CHART[0]!.id })

    const suspended = suspendFocusPress(lift)
    expect(suspended).toMatchObject({ pressed: false, pressedLift: false, activeLiftHoldId: FOCUS_CHART[0]!.id })
    const settled = tickFocusRun(suspended, FOCUS_CHART[0]!.endAt)
    expect(settled.activeLiftHoldId).toBeNull()
    expect(settled.results[FOCUS_CHART[0]!.id]?.grade).toBe('good')
    expect(settled.misses).toBe(0)

    const openHold = FOCUS_OPEN_CHART[0]!
    const opened = pressFocusRun(tickFocusRun(startFocusRun(0), openHold.at), openHold.at, 'open')
    const suspendedOpen = suspendFocusPress(opened)
    expect(suspendedOpen).toMatchObject({ pressedOpen: false, activeOpenHoldId: openHold.id })
    const settledOpen = tickFocusRun(suspendedOpen, openHold.endAt)
    expect(settledOpen.results[openHold.id]?.grade).toBe('perfect')
    expect(settledOpen.openHits).toBe(1)
  })

  it('没有按住时保持原引用不变', () => {
    const idlePress = startFocusRun(0)
    expect(suspendFocusPress(idlePress)).toBe(idlePress)
  })
})

describe('暂停与继续的时间平移', () => {
  it('恢复后保持暂停时刻的已用时间与谱面状态', () => {
    const run = startFocusRun(1_000)
    const frozen = tickFocusRun(run, 5_000)
    expect(getFocusView(frozen, 5_000).elapsedMs).toBe(4_000)
    const resumed = resumeFocusRun(frozen, 5_000, 9_000)
    expect(getFocusView(resumed, 9_000).elapsedMs).toBe(4_000)
    expect(getFocusView(resumed, 9_500).elapsedMs).toBe(4_500)
    expect(resumed.results).toEqual(frozen.results)
  })

  it('暂停不结算进行中的续力拍，恢复后在原 endAt 自动完成', () => {
    const holding = pressFocusRun(startFocusRun(0), 100, 'lift')
    const frozen = suspendFocusPress(tickFocusRun(holding, 500))
    expect(frozen.activeLiftHoldId).toBe(FOCUS_CHART[0]!.id)
    const resumed = resumeFocusRun(frozen, 500, 5_500)
    expect(tickFocusRun(resumed, 6_000).activeLiftHoldId).toBe(FOCUS_CHART[0]!.id)
    const settled = tickFocusRun(resumed, 6_150)
    expect(settled.activeLiftHoldId).toBeNull()
    expect(settled.results[FOCUS_CHART[0]!.id]?.grade).toBe('good')
    expect(settled.misses).toBe(0)
  })
})

describe('水平太鼓式传送带：不重叠与节拍感', () => {
  it('120 BPM 节拍线随时钟向左流向判定鼓面，每 4 拍一条小节线', () => {
    const atZero = getFocusLaneBeatLines(0, ACTION_RAIL_LEAD_MS)
    expect(atZero[0]).toMatchObject({ beat: 0, measure: true })
    expect(atZero[0]?.xPct).toBeCloseTo(FOCUS_LANE_TARGET_PCT, 5)
    expect(atZero[1]?.xPct).toBeGreaterThan(atZero[0]!.xPct)
    expect(atZero.at(-1)!.xPct).toBeLessThanOrEqual(FOCUS_LANE_TARGET_PCT + FOCUS_LANE_TRAVEL_PCT + 1e-6)
    expect(atZero.every((line) => line.measure === (line.beat % 4 === 0))).toBe(true)
    expect(atZero.every((line) => line.opacity > 0 && line.opacity <= 1)).toBe(true)

    const atHalfSecond = getFocusLaneBeatLines(500, ACTION_RAIL_LEAD_MS)
    const beatOne = atHalfSecond.find((line) => line.beat === 1)!
    expect(beatOne.xPct).toBeCloseTo(FOCUS_LANE_TARGET_PCT, 5)
    const beatTwo = atHalfSecond.find((line) => line.beat === 2)!
    expect(beatTwo.xPct).toBeCloseTo(FOCUS_LANE_TARGET_PCT + FOCUS_LANE_TRAVEL_PCT * (500 / ACTION_RAIL_LEAD_MS), 5)

    const atOneSecond = getFocusLaneBeatLines(1_000, ACTION_RAIL_LEAD_MS)
    expect(atOneSecond.some((line) => line.beat === 4 && line.measure)).toBe(true)
    expect(getFocusLaneBeatLines(0, 0)).toEqual([])
  })

  it('横坐标只由「还有多少毫秒命中」决定：250ms 连拍在局部轨道约 47px，宽版更开', () => {
    const strictLead = getFocusDifficultySpec(3).railLeadMs
    const views = getVisibleFocusActionBars(48_250, getFocusActionBarsForDifficulty(3), strictLead)
    const hit = views.find((view) => view.action === 'quick-open' && view.deltaMs === 0)!
    const nextDon = views.find((view) => view.action === 'stairs-up' && view.deltaMs > 0)!
    expect(nextDon.deltaMs).toBe(250)
    const hitLayout = getFocusLaneNoteLayout(hit, 48_250, strictLead)
    const nextLayout = getFocusLaneNoteLayout(nextDon, 48_250, strictLead)
    expect(hitLayout.xPct).toBeCloseTo(FOCUS_LANE_TARGET_PCT, 5)
    expect(nextLayout.xPct).toBeCloseTo(FOCUS_LANE_TARGET_PCT + FOCUS_LANE_TRAVEL_PCT * (250 / strictLead), 5)
    expect(((nextLayout.xPct - hitLayout.xPct) / 100) * 315).toBeGreaterThan(45)
    expect(((nextLayout.xPct - hitLayout.xPct) / 100) * 470).toBeGreaterThan(68)
  })

  it('长条按剩余时间收缩：头部钉在鼓面，尾部始终给后续方块留出安全距', () => {
    const widths: number[] = []
    for (const t of [0, 300, 700, 1_000, 1_040]) {
      const view = getVisibleFocusActionBars(t).find((entry) => entry.id === 'lv1-01')!
      const layout = getFocusLaneNoteLayout(view, t)
      expect(view.active).toBe(true)
      expect(layout.xPct).toBeCloseTo(FOCUS_LANE_TARGET_PCT, 5)
      expect(layout.headHidden).toBe(true)
      expect(layout.barWidthPct).toBeCloseTo(Math.max(0, ((1_150 - t - FOCUS_LANE_TAIL_GUARD_MS) / ACTION_RAIL_LEAD_MS) * FOCUS_LANE_TRAVEL_PCT), 5)
      widths.push(layout.barWidthPct)
    }
    expect(widths[0]).toBeGreaterThan(widths[1]!)
    expect(widths[1]).toBeGreaterThan(widths[2]!)
    expect(widths[3]).toBeGreaterThan(widths[4]!)
    expect(widths[4]).toBe(0)

    const released = getVisibleFocusActionBars(1_200).find((entry) => entry.id === 'lv1-01')!
    expect(released.passed).toBe(true)
    expect(getFocusLaneNoteLayout(released, 1_200)).toMatchObject({ xPct: FOCUS_LANE_TARGET_PCT, barWidthPct: 0, remainingMs: 0, headHidden: false })

    // 提前 1.15 秒看下一枚长张：头还在右边，长条宽度已经完整对应 600ms 的未来时长。
    const upcomingOpen = getVisibleFocusActionBars(0).find((entry) => entry.action === 'hold-open')!
    const upcomingLayout = getFocusLaneNoteLayout(upcomingOpen, 0)
    expect(upcomingLayout.headHidden).toBe(false)
    expect(upcomingLayout.xPct).toBeCloseTo(FOCUS_LANE_TARGET_PCT + FOCUS_LANE_TRAVEL_PCT * (1 - upcomingOpen.progress), 5)
    expect(upcomingLayout.barWidthPct).toBeCloseTo(((600 - FOCUS_LANE_TAIL_GUARD_MS) / ACTION_RAIL_LEAD_MS) * FOCUS_LANE_TRAVEL_PCT, 5)
  })

  it('整局每 50ms 检查：任何长条的右端都不会压进下一枚方块的中心区', () => {
    let checks = 0
    for (let t = 0; t <= FOCUS_GAME_DURATION_MS; t += 50) {
      const views = getVisibleFocusActionBars(t)
      for (const view of views) {
        if (view.kind !== 'hold') continue
        const layout = getFocusLaneNoteLayout(view, t)
        if (layout.barWidthPct <= 0) continue
        const next = views
          .filter((entry) => entry.id !== view.id && entry.start >= view.endAt - 0.001)
          .sort((a, b) => a.start - b.start)[0]
        if (!next) continue
        const nextLayout = getFocusLaneNoteLayout(next, t)
        const tailPct = layout.xPct + layout.barWidthPct
        const guardPct = (FOCUS_LANE_TAIL_GUARD_MS / ACTION_RAIL_LEAD_MS) * FOCUS_LANE_TRAVEL_PCT
        expect(tailPct).toBeLessThanOrEqual(nextLayout.xPct - guardPct + 1e-6)
        checks += 1
      }
    }
    expect(checks).toBeGreaterThan(200)
  })
})

describe('三档难度：Grok / Claude Code / ChatGPT', () => {
  it('难度按 1 → 2 → 3 → 1 轮换，默认 Claude Code，存储值经过清洗', () => {
    expect(FOCUS_DEFAULT_DIFFICULTY).toBe(2)
    expect(nextFocusDifficulty(1)).toBe(2)
    expect(nextFocusDifficulty(2)).toBe(3)
    expect(nextFocusDifficulty(3)).toBe(1)
    expect(sanitizeFocusDifficulty(1)).toBe(1)
    expect(sanitizeFocusDifficulty(2)).toBe(2)
    expect(sanitizeFocusDifficulty(3)).toBe(3)
    expect(sanitizeFocusDifficulty(0)).toBe(2)
    expect(sanitizeFocusDifficulty('easy')).toBe(2)
    expect(sanitizeFocusDifficulty(null)).toBe(2)
    expect(FOCUS_DIFFICULTIES.map((spec) => spec.label)).toEqual(['难度 1 · Grok', '难度 2 · Claude Code', '难度 3 · ChatGPT'])
    // 判定窗口逐级收紧，轨道预告逐级变短。
    expect(FOCUS_DIFFICULTIES.map((spec) => spec.hitWindowMs)).toEqual([400, 300, 240])
    expect(FOCUS_DIFFICULTIES.map((spec) => spec.perfectWindowMs)).toEqual([120, 80, 55])
    expect(FOCUS_DIFFICULTIES.map((spec) => spec.railLeadMs)).toEqual([1_650, 1_350, 1_100])
  })

  it('每一局记录所选难度，视图显示难度名与对应张数 / 总音符数', () => {
    for (const difficulty of [1, 2, 3] as const) {
      const bundle = getFocusChartBundle(difficulty)
      const run = startFocusRun(1_000, difficulty)
      expect(run.difficulty).toBe(difficulty)
      const view = getFocusView(run, 1_000)
      expect(view).toMatchObject({
        difficulty,
        difficultyName: bundle.spec.name,
        openTotal: bundle.totalOpens,
        totalNotes: bundle.totalNotes
      })
      // 难度 3 预告更短（1100ms），到第 50ms 时第一条长张进入轨道。
      expect(getFocusView(run, 1_050).rail.some((entry) => entry.action === 'hold-open')).toBe(true)
    }
    expect(getFocusView(startFocusRun(0), 0).difficulty).toBe(2)
  })

  it('三档难度都能从 0 到 2 分钟完整全中：97 提 + 对应张数，零漏拍', () => {
    for (const difficulty of [1, 2, 3] as const) {
      const bundle = getFocusChartBundle(difficulty)
      let run = startFocusRun(0, difficulty)
      for (const cue of bundle.notes) {
        run = tickFocusRun(run, cue.at)
        run = pressFocusRun(run, cue.at, cue.direction)
        if (cue.kind === 'tap') {
          run = releaseFocusRun(run, cue.at + 1, cue.direction)
        } else {
          run = tickFocusRun(run, cue.endAt)
          run = releaseFocusRun(run, cue.endAt + 1, cue.direction)
        }
      }
      run = tickFocusRun(run, FOCUS_GAME_DURATION_MS)
      expect(run.phase).toBe('finished')
      expect(run.hits).toBe(97)
      expect(run.openHits).toBe(bundle.totalOpens)
      expect(run.perfect).toBe(bundle.totalNotes)
      expect(run.misses).toBe(0)
      expect(run.bestCombo).toBe(bundle.totalNotes)
    }
  })

  it('三档都以提为主：张占全部音符不到三成；1 级只有两种提，3 级才八动作齐全', () => {
    for (const difficulty of [1, 2, 3] as const) {
      const bundle = getFocusChartBundle(difficulty)
      expect(bundle.totalLifts).toBe(97)
      expect(bundle.totalOpens / bundle.totalNotes).toBeLessThan(0.3)
      expect(bundle.totalOpens).toBeLessThan(93)
    }
    expect(new Set(getFocusChartBundle(1).lifts.map((cue) => cue.action))).toEqual(new Set(['quick-lift', 'hold-lift']))
    expect(new Set(getFocusChartBundle(2).lifts.map((cue) => cue.action))).toEqual(new Set(['quick-lift', 'hold-lift', 'flutter', 'stairs-up']))
    expect(new Set(getFocusChartBundle(3).notes.map((cue) => cue.action)).size).toBe(8)
    expect(getFocusChartBundle(3).totalOpens).toBeGreaterThan(getFocusChartBundle(2).totalOpens)
  })
})
