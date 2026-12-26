export type DockEdge = 'left' | 'right'

export interface LayoutRect {
  x: number
  y: number
  width: number
  height: number
}

export const STRIP_WIDTH = 36
export const STRIP_HEIGHT = 250
export const DOCK_PANEL_WIDTH = 448
// 面板阴影最大偏移 18px + 模糊 38px，展开窗口留出净空避免裁切。
export const DOCK_SHADOW_GUTTER = 56
export const DOCK_WIDTH = STRIP_WIDTH + DOCK_PANEL_WIDTH
export const DEFAULT_OFFSET_RATIO = 0.35
// 笔记窗口可自由缩放，但保留足以容纳三栏工作区的最小尺寸。
export const NOTES_MIN_WIDTH = 720
export const NOTES_MIN_HEIGHT = 480
export const SYNC_MIN_WIDTH = 560
export const SYNC_MIN_HEIGHT = 480

export function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_OFFSET_RATIO
  return Math.min(1, Math.max(0, value))
}

export function stripSize(area: LayoutRect): { width: number; height: number } {
  return {
    width: Math.min(STRIP_WIDTH, Math.max(20, area.width)),
    height: Math.min(STRIP_HEIGHT, Math.max(120, area.height - 16))
  }
}

export function stripBounds(area: LayoutRect, edge: DockEdge, ratio: number): LayoutRect {
  const { width, height } = stripSize(area)
  const span = Math.max(0, area.height - height)
  const top = Math.min(span, Math.max(0, clampRatio(ratio) * span))
  return toIntRect({
    x: edge === 'left' ? area.x : area.x + area.width - width,
    y: area.y + top,
    width,
    height
  })
}

// 展开态窗口只覆盖面板、磁贴和阴影净空，不再铺满整块桌面以降低透明合成表面。
export function expandedBounds(area: LayoutRect, edge: DockEdge): LayoutRect {
  const width = Math.min(area.width, DOCK_WIDTH + DOCK_SHADOW_GUTTER)
  return toIntRect({
    x: edge === 'left' ? area.x : area.x + area.width - width,
    y: area.y,
    width,
    height: area.height
  })
}

// 笔记管理复用外壳窗口，展开到居中大窗；关闭后恢复原外壳边界。
export function notesManagerBounds(area: LayoutRect): LayoutRect {
  const width = Math.min(area.width, Math.min(1240, Math.max(900, Math.round(area.width * 0.78))))
  const height = Math.min(
    area.height,
    Math.min(900, Math.max(620, Math.round(area.height * 0.84)))
  )
  return toIntRect({
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    width,
    height
  })
}

// 云端同步窗口是独立的居中可缩放窗口，原型上限为 1040 × 940。
export function syncWindowBounds(area: LayoutRect): LayoutRect {
  const width = Math.min(area.width, Math.min(1040, Math.max(720, Math.round(area.width * 0.82))))
  const height = Math.min(area.height, Math.min(940, Math.max(560, Math.round(area.height * 0.86))))
  return toIntRect({
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    width,
    height
  })
}

// BrowserWindow 构造时遇到小数坐标会忽略位置并居中到主屏，所有窗口边界必须是整数。
function toIntRect(rect: LayoutRect): LayoutRect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  }
}

export function ratioFromStripY(area: LayoutRect, y: number): number {
  const { height } = stripSize(area)
  const span = area.height - height
  if (span <= 0) return 0
  return clampRatio((y - area.y) / span)
}

export function pickOuterDisplay<T extends { workArea: LayoutRect }>(  displays: readonly T[],
  edge: DockEdge
): T | null {
  let best: T | null = null
  for (const display of displays) {
    if (!best) {
      best = display
      continue
    }
    const right = display.workArea.x + display.workArea.width
    const bestRight = best.workArea.x + best.workArea.width
    if (edge === 'right' ? right > bestRight : display.workArea.x < best.workArea.x) {
      best = display
    }
  }
  return best
}