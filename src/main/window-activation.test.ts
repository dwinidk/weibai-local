import { afterEach, describe, expect, it, vi } from 'vitest'
import { SURFACE_PULSE_MS, surfaceWindow } from './window-activation'

function makeWin(overrides: Partial<Record<string, unknown>> = {}) {
  const calls: string[] = []
  const win: any = {
    calls,
    destroyed: false,
    minimized: false,
    alwaysOnTop: false,
    visible: false,
    focused: false,
    isDestroyed: () => win.destroyed,
    isMinimized: () => win.minimized,
    isAlwaysOnTop: () => win.alwaysOnTop,
    restore: () => {
      calls.push('restore')
      win.minimized = false
    },
    setAlwaysOnTop: (flag: boolean) => {
      calls.push('setAlwaysOnTop:' + String(flag))
      win.alwaysOnTop = flag
    },
    show: () => {
      calls.push('show')
      win.visible = true
    },
    focus: () => {
      calls.push('focus')
      win.focused = true
    },
    moveTop: () => {
      calls.push('moveTop')
    },
    ...overrides
  }
  return win
}

describe('surfaceWindow', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('从最小化恢复、提到最前并取得焦点，置顶脉冲结束后回到普通层级', () => {
    vi.useFakeTimers()
    const win = makeWin({ minimized: true, alwaysOnTop: false })
    surfaceWindow(win)

    expect(win.minimized).toBe(false)
    expect(win.visible).toBe(true)
    expect(win.focused).toBe(true)
    expect(win.alwaysOnTop).toBe(true)
    expect(win.calls.indexOf('restore')).toBeLessThan(win.calls.indexOf('show'))
    expect(win.calls).toContain('focus')
    expect(win.calls).toContain('moveTop')

    vi.advanceTimersByTime(SURFACE_PULSE_MS)
    expect(win.alwaysOnTop).toBe(false)
  })

  it('原本就是置顶的窗口（外壳磁贴）保持置顶，不会被恢复成普通层级', () => {
    vi.useFakeTimers()
    const win = makeWin({ alwaysOnTop: true })
    surfaceWindow(win)
    vi.advanceTimersByTime(SURFACE_PULSE_MS * 2)
    expect(win.alwaysOnTop).toBe(true)
    expect(win.calls).not.toContain('setAlwaysOnTop:false')
  })

  it('脉冲期间重复调用会重新计时，不会把窗口永久留在置顶层', () => {
    vi.useFakeTimers()
    const win = makeWin()
    surfaceWindow(win)
    vi.advanceTimersByTime(SURFACE_PULSE_MS - 20)
    surfaceWindow(win)
    expect(win.alwaysOnTop).toBe(true)
    vi.advanceTimersByTime(SURFACE_PULSE_MS - 20)
    expect(win.alwaysOnTop).toBe(true)
    vi.advanceTimersByTime(20)
    expect(win.alwaysOnTop).toBe(false)
  })

  it('已销毁窗口直接忽略', () => {
    const win = makeWin({ destroyed: true })
    surfaceWindow(win)
    expect(win.calls).toEqual([])
  })
})
