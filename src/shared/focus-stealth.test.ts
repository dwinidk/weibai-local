import { describe, expect, it } from 'vitest'
import {
  FOCUS_GAME_DURATION_MS,
  getFocusView,
  pressFocusRun,
  startFocusRun,
  tickFocusRun,
  type FocusRun,
  type FocusView
} from './focus-game'
import {
  FOCUS_STEALTH_DOT_COUNT,
  FOCUS_STEALTH_PERIOD,
  FOCUS_STEALTH_VIEWBOX,
  getFocusStealthSignal,
  sameFocusStealthSignal,
  sampleFocusStealthDots,
  type FocusDotSample
} from './focus-stealth'

const restingRun = startFocusRun(0)
const viewAt = (timeMs: number, run: FocusRun = restingRun): FocusView => getFocusView(run, timeMs)

function metrics(samples: readonly FocusDotSample[]) {
  const count = samples.length
  const mean = (pick: (dot: FocusDotSample) => number): number =>
    samples.reduce((total, dot) => total + pick(dot), 0) / count
  return {
    centroidY: mean((dot) => dot.cy),
    spreadX: Math.max(...samples.map((dot) => dot.cx)) - Math.min(...samples.map((dot) => dot.cx)),
    meanRadius: mean((dot) => dot.rx),
    meanOpacity: mean((dot) => dot.opacity)
  }
}

describe('磁贴三点隐晦提示 · 游戏信号', () => {
  it('运行中始终 active；放松拍回落到 0，收紧拍上提，收 50% 只做半程', () => {
    const rest = getFocusStealthSignal(viewAt(1_800))
    expect(rest).toEqual({ active: true, phase: 'rest', target: 0, boss: false, pressed: false })

    const tighten = getFocusStealthSignal(viewAt(100))
    expect(tighten).toMatchObject({ active: true, phase: 'lift', target: 1, boss: false })

    const half = getFocusStealthSignal(viewAt(48_050))
    expect(half).toMatchObject({ active: true, phase: 'half', boss: false })
    expect(half.target).toBeCloseTo(0.55, 5)
  })

  it('张/舒展动作让三点回落摊开，即使按住 J 也不会误上提', () => {
    const openHold = viewAt(1_200)
    expect(openHold.hintDirection).toBe('open')
    expect(getFocusStealthSignal(openHold)).toEqual({ active: true, phase: 'rest', target: 0, boss: false, pressed: false })
    const opened = pressFocusRun(tickFocusRun(startFocusRun(0), 1_150), 1_150, 'open')
    expect(getFocusStealthSignal(viewAt(1_150, opened))).toEqual({ active: true, phase: 'rest', target: 0, boss: false, pressed: true })
  })

  it('第四关老板路过时压低提拉幅度并标记 boss，离开后恢复', () => {
    const bossHold = getFocusStealthSignal(viewAt(72_100))
    expect(bossHold).toMatchObject({ active: true, phase: 'lift', boss: true })
    expect(bossHold.target).toBeCloseTo(0.82, 5)

    // 82s 的「老板走了」仍处在老板彩蛋窗内（72–84s），动作依旧收着。
    const bossGone = getFocusStealthSignal(viewAt(82_100))
    expect(bossGone).toMatchObject({ active: true, phase: 'lift', boss: true })
    expect(bossGone.target).toBeCloseTo(0.8 * 0.82, 5)

    const afterBoss = getFocusStealthSignal(viewAt(84_100))
    expect(afterBoss.boss).toBe(false)
  })

  it('跟拍按住只给一点额外回应，且不会越过 1；结束或空帧回到 inactive', () => {
    const holding = pressFocusRun(startFocusRun(0), 72_100)
    const pressedView = viewAt(72_100, holding)
    expect(pressedView.pressed).toBe(true)
    expect(getFocusStealthSignal(pressedView).target).toBeCloseTo(0.86, 5)

    const finishedRun = tickFocusRun(startFocusRun(0), FOCUS_GAME_DURATION_MS)
    expect(getFocusStealthSignal(viewAt(FOCUS_GAME_DURATION_MS, finishedRun)).active).toBe(false)
    expect(getFocusStealthSignal(null).active).toBe(false)

    const a = getFocusStealthSignal(viewAt(100))
    expect(sameFocusStealthSignal(a, { ...a })).toBe(true)
    expect(sameFocusStealthSignal(a, { ...a, phase: 'half' })).toBe(false)
    expect(sameFocusStealthSignal(null, null)).toBe(true)
    expect(sameFocusStealthSignal(a, null)).toBe(false)
  })
})

describe('磁贴三点隐晦提示 · 提肛包络', () => {
  it('收紧时三点聚拢、整体上提、略微饱满并变亮', () => {
    const rest = metrics(sampleFocusStealthDots(0.6, 0, false))
    const half = metrics(sampleFocusStealthDots(0.6, 0.55, false))
    const lift = metrics(sampleFocusStealthDots(0.6, 1, false))

    expect(lift.centroidY).toBeLessThan(rest.centroidY - 6)
    expect(lift.spreadX).toBeLessThan(rest.spreadX * 0.8)
    expect(lift.meanRadius).toBeGreaterThan(rest.meanRadius * 1.1)
    expect(lift.meanOpacity).toBeGreaterThan(rest.meanOpacity + 0.15)

    // 收 50% 正好落在放松与拉满之间。
    expect(half.centroidY).toBeLessThan(rest.centroidY)
    expect(half.centroidY).toBeGreaterThan(lift.centroidY)
    expect(half.spreadX).toBeLessThan(rest.spreadX)
    expect(half.spreadX).toBeGreaterThan(lift.spreadX)
  })

  it('老板在旁时同样收紧，但上提更少、整体更淡', () => {
    const normal = metrics(sampleFocusStealthDots(0.6, 1, false))
    const boss = metrics(sampleFocusStealthDots(0.6, 1, true))
    expect(boss.centroidY).toBeGreaterThan(normal.centroidY + 1)
    expect(boss.meanOpacity).toBeLessThan(normal.meanOpacity - 0.1)
  })

  it('三点始终是有限的 48×48 环绕，跨周期无缝衔接', () => {
    for (let step = 0; step < 180; step += 1) {
      const time = (step * FOCUS_STEALTH_PERIOD) / 180
      for (const lift of [0, 0.55, 1]) {
        for (const boss of [false, true]) {
          const dots = sampleFocusStealthDots(time, lift, boss)
          expect(dots).toHaveLength(FOCUS_STEALTH_DOT_COUNT)
          for (const dot of dots) {
            for (const value of [dot.cx, dot.cy, dot.rx, dot.ry, dot.opacity]) {
              expect(Number.isFinite(value)).toBe(true)
            }
            expect(dot.cx - dot.rx).toBeGreaterThanOrEqual(0)
            expect(dot.cx + dot.rx).toBeLessThanOrEqual(FOCUS_STEALTH_VIEWBOX)
            expect(dot.cy - dot.rx).toBeGreaterThanOrEqual(0)
            expect(dot.cy + dot.rx).toBeLessThanOrEqual(FOCUS_STEALTH_VIEWBOX)
            expect(dot.opacity).toBeGreaterThan(0)
            expect(dot.opacity).toBeLessThanOrEqual(1)
          }
        }
      }
    }

    for (const time of [0.1, 0.9, 1.7, 2.8, 4.25]) {
      const a = sampleFocusStealthDots(time, 1, false)
      const b = sampleFocusStealthDots(time + FOCUS_STEALTH_PERIOD, 1, false)
      a.forEach((dot, index) => {
        expect(dot.cx).toBeCloseTo(b[index]!.cx, 6)
        expect(dot.cy).toBeCloseTo(b[index]!.cy, 6)
        expect(dot.rx).toBeCloseTo(b[index]!.rx, 6)
      })
    }
  })
})
