import type { FocusActionKind, FocusDirection } from './focus-game'

export type FocusFigurePhase = 'idle' | 'running' | 'paused' | 'finished'

export interface FocusFigurePoseInput {
  readonly phase: FocusFigurePhase
  readonly action: FocusActionKind | null
  readonly direction: FocusDirection | null
  readonly holding: boolean
  readonly holdProgress: number | null
}

export interface FocusFigurePose {
  /** 核心 / 骨盆共同的竖向位移（px，负值为上提）。 */
  readonly hipShift: number
  /** 躯干绕上端点纵向缩放，使躯干末端始终落在 64 + hipShift。 */
  readonly torsoScale: number
  /** 小腿绕脚踝纵向缩放，使小腿上端始终落在 69 + hipShift，脚踝固定在 y=90。 */
  readonly shinScale: number
}

export interface FocusFigureJoints {
  readonly torsoBottomY: number
  readonly hipY: number
  readonly kneeY: number
  readonly shinTopY: number
  readonly ankleY: number
}

/** 骨架基准坐标：所有位移都围绕这三段固定比例推导，避免关节脱节或脚掌离地。 */
export const FOCUS_FIGURE_RIG = {
  torsoTopY: 31,
  torsoHeight: 33,
  hipY: 64,
  kneeY: 69,
  shinHeight: 21,
  ankleY: 90
} as const

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** 八种动作共用的目标高度；只在 running / paused 生效，idle / finished 回到站姿。 */
export function getFocusFigureHipShift(input: FocusFigurePoseInput): number {
  const { phase, action, direction, holding, holdProgress } = input
  if ((phase !== 'running' && phase !== 'paused') || !direction) return 0
  if (holding && holdProgress !== null) {
    const progress = clamp01(holdProgress)
    // 阶梯动作保留原有三档语义；其余按住动作连续推进。暂停时同样保留冻结进度。
    const step = Math.ceil(progress * 3 - 0.0001) / 3
    if (action === 'hold-lift') return -(3.2 + progress * 1.8)
    if (action === 'peak-lift') return -(4.6 + progress * 2.2)
    if (action === 'hold-open') return 1.6 + progress * 1.2
    if (action === 'stairs-up') return -step * 7.2
    if (action === 'stairs-down') return -6.8 + step * 9.0
  }
  if (direction === 'lift') {
    return action === 'peak-lift' ? -2.8 : action === 'stairs-up' ? -2.2 : action === 'flutter' ? -1.2 : -1.8
  }
  return action === 'stairs-down' ? 1.4 : action === 'hold-open' ? 1.6 : 0.9
}

export function getFocusFigurePose(input: FocusFigurePoseInput): FocusFigurePose {
  const hipShift = getFocusFigureHipShift(input)
  return {
    hipShift,
    torsoScale: (FOCUS_FIGURE_RIG.torsoHeight + hipShift) / FOCUS_FIGURE_RIG.torsoHeight,
    shinScale: (FOCUS_FIGURE_RIG.shinHeight - hipShift) / FOCUS_FIGURE_RIG.shinHeight
  }
}

/** 供纯函数测试验证：相邻骨骼端点使用同一坐标，脚踝始终落在脚掌基准线上。 */
export function getFocusFigureJoints(pose: FocusFigurePose): FocusFigureJoints {
  const rig = FOCUS_FIGURE_RIG
  return {
    torsoBottomY: rig.torsoTopY + rig.torsoHeight * pose.torsoScale,
    hipY: rig.hipY + pose.hipShift,
    kneeY: rig.kneeY + pose.hipShift,
    shinTopY: rig.ankleY + (rig.kneeY - rig.ankleY) * pose.shinScale,
    ankleY: rig.ankleY
  }
}
