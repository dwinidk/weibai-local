import { describe, expect, it } from 'vitest'
import {
  DOCK_SHADOW_GUTTER,
  DOCK_WIDTH,
  STRIP_HEIGHT,
  STRIP_WIDTH,
  clampRatio,
  expandedBounds,
  notesManagerBounds,
  pickOuterDisplay,
  ratioFromStripY,
  stripBounds
} from './window-layout'

const area = { x: 0, y: 0, width: 1920, height: 1040 }

describe('窄条布局', () => {
  it('贴左/右边时横向位置正确', () => {
    expect(stripBounds(area, 'left', 0)).toMatchObject({ x: 0, y: 0, width: STRIP_WIDTH, height: STRIP_HEIGHT })
    expect(stripBounds(area, 'right', 0)).toMatchObject({ x: 1920 - STRIP_WIDTH, y: 0 })
  })

  it('纵向比例被夹在可用范围内', () => {
    const span = area.height - STRIP_HEIGHT
    expect(stripBounds(area, 'right', 0.5).y).toBe(Math.round(span / 2))
    expect(stripBounds(area, 'right', -3).y).toBe(0)
    expect(stripBounds(area, 'right', 9).y).toBe(span)
    expect(stripBounds(area, 'right', Number.NaN).y).toBe(Math.round(span * 0.35))
  })

  it('所有窗口边界为整数，避免 BrowserWindow 忽略位置', () => {
    const dragged = stripBounds(area, 'right', 0.1860759493670886)
    expect(Number.isInteger(dragged.x)).toBe(true)
    expect(Number.isInteger(dragged.y)).toBe(true)
    expect(Number.isInteger(stripBounds(area, 'right', 0.35).y)).toBe(true)
    expect(Number.isInteger(stripBounds({ ...area, x: 1920, y: 9 }, 'left', 0.35).y)).toBe(true)
    expect(stripBounds({ x: 0, y: 0, width: 1920, height: 131 }, 'left', 0.35).height).toBe(120)
  })

  it('由窄条顶部反算比例', () => {
    expect(ratioFromStripY(area, 0)).toBe(0)
    expect(ratioFromStripY(area, area.height - STRIP_HEIGHT)).toBe(1)
    expect(ratioFromStripY(area, 100000)).toBe(1)
    expect(ratioFromStripY(area, -100000)).toBe(0)
  })

  it('比例夹取对非法值回退默认', () => {
    expect(clampRatio(Number.POSITIVE_INFINITY)).toBe(0.35)
    expect(clampRatio(1.5)).toBe(1)
  })

  it('展开窗口只覆盖面板、磁贴与阴影净空', () => {
    const width = DOCK_WIDTH + DOCK_SHADOW_GUTTER
    expect(expandedBounds(area, 'right')).toEqual({
      x: area.x + area.width - width,
      y: area.y,
      width,
      height: area.height
    })
    expect(expandedBounds(area, 'left')).toEqual({
      x: area.x,
      y: area.y,
      width,
      height: area.height
    })
    const narrow = expandedBounds({ ...area, width: 400 }, 'right')
    expect(narrow.width).toBe(400)
    expect(narrow.x).toBe(area.x)
  })
  it('笔记管理窗口居中铺在所在显示器并保持整数边界', () => {
    const bounds = notesManagerBounds(area)
    expect(bounds).toEqual({ x: 340, y: 83, width: 1240, height: 874 })
    const small = notesManagerBounds({ x: 1920, y: 9, width: 800, height: 700 })
    expect(small).toEqual({ x: 1920, y: 49, width: 800, height: 620 })
    expect(Number.isInteger(small.x)).toBe(true)
  })
})

describe('多显示器起始吸附', () => {
  const displays = [
    { id: 'left', workArea: { x: -1920, y: 0, width: 1920, height: 1080 } },
    { id: 'primary', workArea: { x: 0, y: 0, width: 1920, height: 1080 } },
    { id: 'right', workArea: { x: 1920, y: 0, width: 1920, height: 1080 } }
  ]

  it('右侧取整张桌面的最右屏，左侧取最左屏', () => {
    expect(pickOuterDisplay(displays, 'right')?.id).toBe('right')
    expect(pickOuterDisplay(displays, 'left')?.id).toBe('left')
  })

  it('单屏或空列表时回退安全', () => {
    expect(pickOuterDisplay([displays[1]!], 'right')?.id).toBe('primary')
    expect(pickOuterDisplay([], 'right')).toBeNull()
  })
})