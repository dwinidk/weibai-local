import { describe, expect, it } from 'vitest'
import {
  FOCUS_CHART,
  FOCUS_GAME_BPM,
  FOCUS_GAME_DURATION_MS,
  FOCUS_HIT_WINDOW_MS,
  FOCUS_LEVELS,
  FOCUS_PERFECT_WINDOW_MS,
  FOCUS_TAP_VISUAL_MS,
  formatFocusCountdown,
  formatFocusElapsed,
  getFocusLevel,
  getFocusPercent,
  getFocusView,
  pressFocusRun,
  releaseFocusRun,
  resumeFocusRun,
  startFocusRun,
  suspendFocusPress,
  tickFocusRun,
  type FocusCue
} from './focus-game'

const cuesOfLevel = (level: number): FocusCue[] => FOCUS_CHART.filter((cue) => cue.level === level)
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

describe('跟练动画与更宽容的人类反应窗', () => {
  it('无需先按下去，主提示和核心会按时间轴自动收紧、保持并放松', () => {
    const run = startFocusRun(0)
    const startView = getFocusView(run, 0)
    expect(startView.hintActive).toBe(true)
    expect(startView.hintLabel).toBe('收紧')
    expect(startView.headline).toBe('收紧')
    expect(startView.rail.find((item) => item.cue.id === FOCUS_CHART[0]!.id)).toMatchObject({ progress: 1, state: 'holding' })

    expect(getFocusView(run, 500)).toMatchObject({ hintActive: true, hintLabel: '收紧', headline: '收紧' })
    expect(getFocusView(run, 1_150)).toMatchObject({ hintActive: false, hintLabel: '放松', headline: '放松' })
    expect(getFocusView(run, 1_900).hintActive).toBe(false)
    expect(getFocusView(run, 1_900).rail.find((item) => item.cue.id === FOCUS_CHART[1]!.id)?.progress).toBeGreaterThan(0)
    expect(getFocusView(run, 2_000)).toMatchObject({ hintActive: true, hintLabel: '收紧', headline: '收紧' })
  })

  it('点按在完美窗内得分，晚到 200ms 仍给 GOOD', () => {
    const firstTap = cuesOfLevel(2).find((cue) => cue.kind === 'tap')!
    const secondTap = cuesOfLevel(2).filter((cue) => cue.kind === 'tap')[1]!
    let run = tickFocusRun(startFocusRun(0), firstTap.at)
    expect(run.misses).toBe(12)
    run = pressFocusRun(run, firstTap.at + FOCUS_PERFECT_WINDOW_MS)
    expect(run).toMatchObject({ hits: 1, perfect: 1, good: 0, combo: 1 })
    run = releaseFocusRun(run, firstTap.at + FOCUS_PERFECT_WINDOW_MS + 10)
    expect(run.pressed).toBe(false)

    run = tickFocusRun(run, secondTap.at + 200)
    run = pressFocusRun(run, secondTap.at + 200)
    expect(run).toMatchObject({ hits: 2, perfect: 1, good: 1, combo: 2 })
  })

  it('点按判定窗放宽到 ±300ms，太早按不消耗提示，错过才记漏拍', () => {
    const firstTap = cuesOfLevel(2).find((cue) => cue.kind === 'tap')!
    expect(FOCUS_HIT_WINDOW_MS).toBe(300)
    let run = tickFocusRun(startFocusRun(0), firstTap.at + FOCUS_HIT_WINDOW_MS)
    run = pressFocusRun(run, firstTap.at + FOCUS_HIT_WINDOW_MS)
    expect(run).toMatchObject({ hits: 1, perfect: 0, good: 1, combo: 1 })

    run = pressFocusRun(startFocusRun(0), firstTap.at - FOCUS_HIT_WINDOW_MS - 50)
    expect(run.hits).toBe(0)
    run = releaseFocusRun(run, firstTap.at - FOCUS_HIT_WINDOW_MS - 40)
    run = tickFocusRun(run, firstTap.at + FOCUS_HIT_WINDOW_MS + 1)
    expect(run.results[firstTap.id]?.grade).toBe('miss')
    expect(run.misses).toBeGreaterThanOrEqual(13)
    expect(run.combo).toBe(0)
  })

  it('点按类提示只在短暂窗口亮起；续力类会整段保持亮起', () => {
    const firstTap = cuesOfLevel(2).find((cue) => cue.kind === 'tap')!
    const run = startFocusRun(0)
    expect(getFocusView(run, firstTap.at)).toMatchObject({ hintActive: true, hintLabel: '快收', headline: '快收' })
    expect(getFocusView(run, firstTap.at + FOCUS_TAP_VISUAL_MS)).toMatchObject({ hintActive: false, hintLabel: '放松', headline: '放松' })

    const hold = cuesOfLevel(5)[0]!
    expect(getFocusView(run, hold.at + 1_000)).toMatchObject({ hintActive: true, hintLabel: '王者保持', headline: '王者保持' })
    expect(getFocusView(run, hold.endAt)).toMatchObject({ hintActive: false, hintLabel: '放松', headline: '放松' })
  })

  it('点按脉冲结束后会留在判定线上渐暗到漏拍，不会中途消失再闪现', () => {
    const firstTap = cuesOfLevel(2).find((cue) => cue.kind === 'tap')!
    const run = startFocusRun(0)
    const active = getFocusView(run, firstTap.at).rail.find((item) => item.cue.id === firstTap.id)
    const cooling = getFocusView(run, firstTap.at + FOCUS_TAP_VISUAL_MS).rail.find((item) => item.cue.id === firstTap.id)
    expect(active).toMatchObject({ progress: 1, state: 'ready' })
    expect(cooling).toMatchObject({ progress: 1, state: 'upcoming' })
  })

  it('续力按住到结束得 Perfect，早松手会漏拍', () => {
    const firstHold = FOCUS_CHART[0]!
    let run = pressFocusRun(tickFocusRun(startFocusRun(0), firstHold.at), firstHold.at)
    expect(run.activeHoldId).toBe(firstHold.id)
    run = tickFocusRun(run, firstHold.at + 500)
    expect(run.activeHoldId).toBe(firstHold.id)
    run = tickFocusRun(run, firstHold.endAt)
    expect(run).toMatchObject({ activeHoldId: null, hits: 1, perfect: 1, misses: 0 })
    run = releaseFocusRun(run, firstHold.endAt + 20)
    expect(run.pressed).toBe(false)
    expect(run.misses).toBe(0)

    run = pressFocusRun(startFocusRun(0), firstHold.at)
    run = releaseFocusRun(run, firstHold.at + 400)
    expect(run.results[firstHold.id]?.grade).toBe('miss')
    expect(run).toMatchObject({ hits: 0, misses: 1, combo: 0 })
    run = tickFocusRun(run, firstHold.endAt)
    expect(run.misses).toBe(1)
  })

  it('续力不必卡在起拍瞬间：持续窗内晚 600ms 跟上仍可 GOOD', () => {
    const secondHold = cuesOfLevel(1)[1]!
    let run = tickFocusRun(startFocusRun(0), secondHold.at + 600)
    expect(run.misses).toBe(1)
    expect(run.results[secondHold.id]).toBeUndefined()
    run = pressFocusRun(run, secondHold.at + 600)
    expect(run.activeHoldId).toBe(secondHold.id)
    expect(run.activeHoldGrade).toBe('good')
    run = tickFocusRun(run, secondHold.endAt)
    expect(run).toMatchObject({ activeHoldId: null, hits: 1, good: 1, misses: 1 })
    run = releaseFocusRun(run, secondHold.endAt + 20)
    expect(run.misses).toBe(1)
  })

  it('收50% 与 拉满! 是视频里的先后两拍，不是同一个提示中途换字', () => {
    const lv3 = cuesOfLevel(3)
    const first = lv3[0]!
    const second = lv3[1]!
    expect(first).toMatchObject({ kind: 'tap', at: 48_000, labels: ['收50%'] })
    expect(second).toMatchObject({ kind: 'hold', at: 48_500, endAt: 49_650, labels: ['拉满!'] })
    const run = startFocusRun(0)
    expect(getFocusView(run, first.at)).toMatchObject({ hintActive: true, hintLabel: '收50%', headline: '收50%' })
    expect(getFocusView(run, first.at + FOCUS_TAP_VISUAL_MS).hintActive).toBe(false)
    expect(getFocusView(run, second.at)).toMatchObject({ hintActive: true, hintLabel: '拉满!', headline: '拉满!' })
    expect(getFocusView(run, second.endAt - 100)).toMatchObject({ hintActive: true, hintLabel: '拉满!', headline: '拉满!' })
  })

  it('第四关前 12 秒老板提示常驻，第 10 秒的拍点就是「老板走了」，第 12 秒恢复快收', () => {
    const run = startFocusRun(0)
    expect(getFocusView(run, 71_999).boss).toBe('none')
    expect(getFocusView(run, 72_000).boss).toBe('near')
    expect(getFocusView(run, 82_000)).toMatchObject({ boss: 'near', hintActive: true, hintLabel: '老板走了', headline: '老板走了' })
    expect(getFocusView(run, 83_999).boss).toBe('near')
    expect(getFocusView(run, 84_000)).toMatchObject({ boss: 'none', hintActive: true, hintLabel: '快收', headline: '快收' })
  })
})

describe('完整一局', () => {
  it('提示会沿轨道靠近判定线，主提示和底部由时间轴自动点亮', () => {
    const secondHold = FOCUS_CHART[1]!
    const run = startFocusRun(0)
    const resting = getFocusView(run, 1_200)
    expect(resting).toMatchObject({ hintActive: false, hintLabel: '放松', headline: '放松' })
    expect(resting.rail.some((item) => item.cue.id === secondHold.id)).toBe(true)
    const ready = getFocusView(run, secondHold.at - 100)
    expect(ready.hintActive).toBe(false)
    expect(ready.rail.find((item) => item.cue.id === secondHold.id)).toMatchObject({ state: 'ready' })
    expect(ready.rail.find((item) => item.cue.id === secondHold.id)?.progress).toBeGreaterThan(0.9)
    expect(getFocusView(run, secondHold.at)).toMatchObject({ hintActive: true, hintLabel: '收紧', headline: '收紧' })
  })

  it('全程不操作会在两分钟时结束并记录 97 次漏拍', () => {
    const run = tickFocusRun(startFocusRun(0), FOCUS_GAME_DURATION_MS)
    expect(run.phase).toBe('finished')
    expect(run.hits).toBe(0)
    expect(run.misses).toBe(97)
    expect(getFocusView(run, FOCUS_GAME_DURATION_MS).finished).toBe(true)
  })

  it('完美跟完整套谱面会完成 97 次节拍发力并保持 97 连拍', () => {
    let run = startFocusRun(0)
    for (const cue of FOCUS_CHART) {
      run = tickFocusRun(run, cue.at)
      run = pressFocusRun(run, cue.at)
      if (cue.kind === 'tap') {
        run = releaseFocusRun(run, cue.at + 1)
      } else {
        run = tickFocusRun(run, cue.endAt)
        run = releaseFocusRun(run, cue.endAt + 1)
      }
    }
    run = tickFocusRun(run, FOCUS_GAME_DURATION_MS)
    expect(run.phase).toBe('finished')
    expect(run.hits).toBe(97)
    expect(run.perfect).toBe(97)
    expect(run.misses).toBe(0)
    expect(run.bestCombo).toBe(97)
    const view = getFocusView(run, FOCUS_GAME_DURATION_MS)
    expect(view.finished).toBe(true)
    expect(view.timerLabel).toBe('00:00')
    expect(view.percent).toBe(99)
  })
})


describe('收起卡片时的续力保护', () => {
  it('只松开按住输入，不把进行中的提住判成松早了', () => {
    const holding = pressFocusRun(startFocusRun(0), 100)
    expect(holding.pressed).toBe(true)
    expect(holding.activeHoldId).toBe(FOCUS_CHART[0]!.id)

    const suspended = suspendFocusPress(holding)
    expect(suspended.pressed).toBe(false)
    expect(suspended.activeHoldId).toBe(holding.activeHoldId)
    expect(suspended.misses).toBe(holding.misses)

    // 时间轴继续在 endAt 自动结算这一拍，恢复后不会丢成绩。
    const settled = tickFocusRun(suspended, 1_150)
    expect(settled.activeHoldId).toBeNull()
    expect(settled.results[FOCUS_CHART[0]!.id]?.grade).toBe('good')
    expect(settled.misses).toBe(0)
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
    const holding = pressFocusRun(startFocusRun(0), 100)
    const frozen = suspendFocusPress(tickFocusRun(holding, 500))
    expect(frozen.activeHoldId).toBe(FOCUS_CHART[0]!.id)

    const resumed = resumeFocusRun(frozen, 500, 5_500)
    expect(tickFocusRun(resumed, 6_000).activeHoldId).toBe(FOCUS_CHART[0]!.id)
    const settled = tickFocusRun(resumed, 6_150)
    expect(settled.activeHoldId).toBeNull()
    expect(settled.results[FOCUS_CHART[0]!.id]?.grade).toBe('good')
    expect(settled.misses).toBe(0)
  })
})
