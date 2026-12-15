import { describe, expect, it } from 'vitest'
import {
  TILE_DRAG_THRESHOLD,
  TILE_FLOAT_SIZE,
  TILE_HEIGHT,
  TILE_SIDE_HYSTERESIS,
  clampTileCenterY,
  displayWorkAreaAt,
  sameArea,
  tileDockCenterX,
  tileDragExceeded,
  tileSideForPointer,
  tileSnapCenterX
} from './tile-drag'

describe('磁贴拖动判定', () => {
  it('移动达到 5px 才进入拖动', () => {
    expect(tileDragExceeded(3, 3)).toBe(false)
    expect(tileDragExceeded(TILE_DRAG_THRESHOLD, 0)).toBe(true)
    expect(tileDragExceeded(0, -6)).toBe(true)
  })

  it('左右切换带中线滞回区', () => {
    expect(tileSideForPointer(1920, 960 - TILE_SIDE_HYSTERESIS - 1, 'right')).toBe('left')
    expect(tileSideForPointer(1920, 960 - TILE_SIDE_HYSTERESIS + 1, 'right')).toBe('right')
    expect(tileSideForPointer(1920, 960 + TILE_SIDE_HYSTERESIS - 1, 'left')).toBe('left')
    expect(tileSideForPointer(1920, 960 + TILE_SIDE_HYSTERESIS + 1, 'left')).toBe('right')
  })

  it('窄屏时按中线直接判定，不产生反向滞回', () => {
    expect(tileSideForPointer(50, 10, 'right')).toBe('left')
    expect(tileSideForPointer(50, 40, 'left')).toBe('right')
  })
})

describe('磁贴吸附坐标', () => {
  it('纵向中心保留长条完整显示的安全区', () => {
    expect(clampTileCenterY(1040, 0)).toBe(TILE_HEIGHT / 2 + 16)
    expect(clampTileCenterY(1040, 5000)).toBe(1040 - TILE_HEIGHT / 2 - 16)
    expect(clampTileCenterY(1040, 300)).toBe(300)
  })

  it('极小屏幕时回退到垂直居中', () => {
    expect(clampTileCenterY(100, 0)).toBe(50)
  })

  it('圆形吸附与长条落位分别对齐各自边缘', () => {
    expect(tileSnapCenterX(1920, 'left')).toBe(TILE_FLOAT_SIZE / 2)
    expect(tileSnapCenterX(1920, 'right')).toBe(1920 - TILE_FLOAT_SIZE / 2)
    expect(tileDockCenterX(1920, 'left')).toBe(18)
    expect(tileDockCenterX(1920, 'right')).toBe(1902)
  })
})

describe('跨显示器定位', () => {
  const displays = [
    {
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 }
    },
    {
      bounds: { x: 1920, y: 0, width: 1920, height: 1080 },
      workArea: { x: 1920, y: 9, width: 1920, height: 1040 }
    }
  ]

  it('按指针屏幕坐标找到所在显示器的工作区', () => {
    expect(displayWorkAreaAt(displays, 100, 500)).toEqual(displays[0]!.workArea)
    expect(displayWorkAreaAt(displays, 2500, 500)).toEqual(displays[1]!.workArea)
    expect(displayWorkAreaAt(displays, 1919, 0)).toEqual(displays[0]!.workArea)
    expect(displayWorkAreaAt(displays, 1920, 500)).toEqual(displays[1]!.workArea)
  })

  it('指针落在所有显示器之外时返回 null', () => {
    expect(displayWorkAreaAt(displays, -10, 500)).toBeNull()
    expect(displayWorkAreaAt(displays, 2000, -5)).toBeNull()
  })

  it('工作区相等判定用于避免重复迁移窗口', () => {
    expect(sameArea(displays[0]!.workArea, { ...displays[0]!.workArea })).toBe(true)
    expect(sameArea(displays[0]!.workArea, displays[1]!.workArea)).toBe(false)
  })
})