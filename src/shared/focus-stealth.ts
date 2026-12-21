/**
 * 工位一分钟 · 收起磁贴上的「隐晦提示」核心。
 *
 * 三点轨道的参数方程改编自开源项目 corner-dots（MIT）的 think 状态：
 *   https://github.com/sentacraft/corner-dots （commit f29d2b3）
 *   Copyright (c) 2026 SentaCraft，完整许可见仓库 THIRD_PARTY_NOTICES.md。
 * 这里只保留 48×48 视口里的 3D 倾斜圆环公式，并在外层叠加原创的提肛包络：
 * 收紧 → 三点向中心聚拢并整体上提、略微饱满；放松 → 摊开、回落、变淡。
 * 不包含任何 Anthropic 的美术素材。
 */
import type { FocusView } from './focus-game'

export const FOCUS_STEALTH_VIEWBOX = 48
export const FOCUS_STEALTH_DOT_COUNT = 3
/** 与参考的 Claude Desktop think 动效同一节拍：3.667 秒完成两圈俯仰环绕。 */
export const FOCUS_STEALTH_PERIOD = 3.6667

export type FocusStealthPhase = 'rest' | 'half' | 'lift'

export interface FocusStealthSignal {
  /** 小游戏仍在计时。 */
  readonly active: boolean
  /** 当前提示的语义：放松 / 收一半 / 收紧上提。 */
  readonly phase: FocusStealthPhase
  /** 0 = 放松，1 = 完全收紧上提；已包含「老板在旁」时的收敛系数。 */
  readonly target: number
  /** 第四关老板路过时进一步收敛、变淡。 */
  readonly boss: boolean
  /** 玩家此刻是否正按住跟拍。 */
  readonly pressed: boolean
}

export interface FocusDotSample {
  readonly cx: number
  readonly cy: number
  readonly rx: number
  readonly ry: number
  readonly opacity: number
}

const TAU = Math.PI * 2

const INACTIVE_SIGNAL: FocusStealthSignal = Object.freeze({
  active: false,
  phase: 'rest',
  target: 0,
  boss: false,
  pressed: false
})

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

function smoothstep(value: number): number {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}

interface RingPose {
  readonly dx: number
  readonly dy: number
  readonly radius: number
}

// corner-dots think：三颗点相隔 120° 落在同一个 3D 环上，环在透视投影下前后俯仰。
// 返回相对 48×48 视口中心 (24, 24) 的偏移与投影后的半径。
function sampleThinkRing(timeSeconds: number): RingPose[] {
  const u = (((timeSeconds / FOCUS_STEALTH_PERIOD) % 1) + 1) % 1
  const R = 16.26
  const d = 64.27
  const r0 = 3.62
  const half = u < 0.5 ? 0 : 1
  const s = (u * 2) % 1
  const spin = 2.475 - TAU * (half + s - (0.383 * Math.sin(TAU * s)) / TAU)
  const bell = Math.sin(Math.PI * s) ** 2 * Math.exp(-0.5 * ((s - 0.365) / 0.182) ** 2)
  const alpha = ((half === 0 ? -37.37 : 32.05) * Math.PI * bell) / 180
  const sinA = Math.sin(alpha)
  const cosA = Math.cos(alpha)
  return [0, 1, 2].map((index) => {
    const phase = spin + (index * TAU) / 3
    const x = R * Math.cos(phase)
    const zPlane = R * Math.sin(phase)
    const y = -zPlane * sinA
    const z = zPlane * cosA
    const scale = d / (d - z)
    return { dx: x * scale, dy: y * scale, radius: r0 * scale }
  })
}

/**
 * 在任意时刻采样三颗圆点的位置与大小（48×48 视口，可直接写入 SVG ellipse）。
 * lift 为 0–1 的平滑提升量；boss 为 true 时动作幅度和明度都再压低一档。
 */
export function sampleFocusStealthDots(
  timeSeconds: number,
  lift: number,
  boss = false
): FocusDotSample[] {
  const time = Number.isFinite(timeSeconds) ? timeSeconds : 0
  const eased = smoothstep(lift)
  const calm = boss ? 0.82 : 1
  // 收紧时水平收拢 30%、纵向收拢 16%，整体从略低的位置上提约 9.4 个单位。
  const act = eased * calm
  const squeezeX = 1 - 0.3 * act
  const squeezeY = 1 - 0.16 * act
  const yOffset = 2.4 - 9.4 * act
  const radiusScale = 1 + 0.16 * act
  const opacity = (0.72 + 0.28 * eased) * (boss ? 0.82 : 1)
  return sampleThinkRing(time).map((pose) => ({
    cx: 24 + pose.dx * squeezeX,
    cy: 24 + yOffset + pose.dy * squeezeY,
    rx: pose.radius * radiusScale,
    ry: pose.radius * radiusScale,
    opacity
  }))
}

function cueLift(label: string): { readonly base: number; readonly phase: FocusStealthPhase } {
  if (label.includes('50%')) return { base: 0.55, phase: 'half' }
  // 呼吸、准备、缓冲类提示保留上提意象，但略收一点，避免和真正冲刺混淆。
  if (label.includes('稳住呼吸') || label.includes('准备晋级')) return { base: 0.72, phase: 'lift' }
  if (label.includes('老板走了')) return { base: 0.8, phase: 'lift' }
  return { base: 1, phase: 'lift' }
}

/**
 * 把一帧游戏状态压成磁贴需要的少量信号。只在阶段 / 目标变化时发给 React，
 * 不把 60fps 的进度塞进 App 状态。
 */
export function getFocusStealthSignal(frame: FocusView | null | undefined): FocusStealthSignal {
  if (!frame || frame.finished) return INACTIVE_SIGNAL
  const boss = frame.boss === 'near'
  // 「张/舒展」是主动打开，三点回落摊开；只有「提」动作才聚拢上提。
  if (!frame.hintActive || frame.hintDirection === 'open') {
    return { active: true, phase: 'rest', target: 0, boss, pressed: frame.pressed }
  }
  const cue = cueLift(frame.hintFlavor ?? frame.hintLabel)
  // 老板在旁时把提拉幅度压到 82%，动作更小、更低调；跟拍按住时给一点点额外回应。
  const bossScale = boss ? 0.82 : 1
  const follow = frame.pressed ? 0.04 : 0
  const target = Math.min(1, cue.base * bossScale + follow)
  return { active: true, phase: cue.phase, target, boss, pressed: frame.pressed }
}

export function sameFocusStealthSignal(
  a: FocusStealthSignal | null | undefined,
  b: FocusStealthSignal | null | undefined
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.active === b.active &&
    a.phase === b.phase &&
    a.target === b.target &&
    a.boss === b.boss &&
    a.pressed === b.pressed
  )
}
