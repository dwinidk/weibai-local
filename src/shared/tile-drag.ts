import type { DockEdge, ScreenArea, ScreenDisplay } from './types'

export const TILE_DRAG_THRESHOLD = 5
export const TILE_FLOAT_SIZE = 60
export const TILE_HEIGHT = 250
export const TILE_HALF_HEIGHT = TILE_HEIGHT / 2
export const TILE_SAFE_MARGIN = 16
export const TILE_SIDE_HYSTERESIS = 32
export const TILE_DOCK_WIDTH = 36

export function tileDragExceeded(deltaX: number, deltaY: number): boolean {
  return Math.hypot(deltaX, deltaY) >= TILE_DRAG_THRESHOLD
}

export function tileSideForPointer(width: number, x: number, current: DockEdge): DockEdge {
  const center = width / 2
  if (width <= TILE_SIDE_HYSTERESIS * 2) return x < center ? 'left' : 'right'
  if (current === 'left') {
    return x > center + TILE_SIDE_HYSTERESIS ? 'right' : 'left'
  }
  return x < center - TILE_SIDE_HYSTERESIS ? 'left' : 'right'
}

export function clampTileCenterY(height: number, y: number): number {
  const min = TILE_HALF_HEIGHT + TILE_SAFE_MARGIN
  const max = height - TILE_HALF_HEIGHT - TILE_SAFE_MARGIN
  if (max < min) return height / 2
  return Math.min(max, Math.max(min, y))
}

export function tileSnapCenterX(width: number, edge: DockEdge): number {
  const radius = TILE_FLOAT_SIZE / 2
  return edge === 'left' ? radius : width - radius
}

export function tileDockCenterX(width: number, edge: DockEdge): number {
  const radius = TILE_DOCK_WIDTH / 2
  return edge === 'left' ? radius : width - radius
}

export function displayWorkAreaAt(
  displays: readonly ScreenDisplay[],
  x: number,
  y: number
): ScreenArea | null {
  const display = displayAt(displays, x, y)
  return display ? display.workArea : null
}

export function displayBoundsAt(
  displays: readonly ScreenDisplay[],
  x: number,
  y: number
): ScreenArea | null {
  return displayAt(displays, x, y)?.bounds ?? null
}

function displayAt(
  displays: readonly ScreenDisplay[],
  x: number,
  y: number
): ScreenDisplay | null {
  for (const display of displays) {
    const { bounds } = display
    if (x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height) {
      return display
    }
  }
  return null
}

export function sameArea(a: ScreenArea, b: ScreenArea): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}