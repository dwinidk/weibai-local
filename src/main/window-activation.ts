import type { BrowserWindow } from 'electron'

/**
 * Windows 的 SetForegroundWindow 受前台锁限制：后台进程只调用 show()/focus() 时，
 * 系统可能只闪任务栏，窗口仍留在其他窗口后面或保持最小化。先让窗口短暂置顶回到
 * 最前层并请求焦点，脉冲结束后再把原本不是置顶的窗口恢复为普通层级。
 */
export const SURFACE_PULSE_MS = 120

interface SurfacePulse {
  timer: NodeJS.Timeout
  keepTopmost: boolean
}

const surfacePulses = new WeakMap<BrowserWindow, SurfacePulse>()

/** 把窗口从最小化 / 后台带到最前层并尽量取得焦点。 */
export function surfaceWindow(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  if (win.isMinimized()) win.restore()

  const existing = surfacePulses.get(win)
  if (existing) {
    clearTimeout(existing.timer)
    surfacePulses.delete(win)
  }
  const keepTopmost = existing ? existing.keepTopmost : win.isAlwaysOnTop()
  if (!keepTopmost && !win.isAlwaysOnTop()) {
    win.setAlwaysOnTop(true)
  }

  win.show()
  win.focus()
  win.moveTop()

  if (keepTopmost) return
  const timer = setTimeout(() => {
    surfacePulses.delete(win)
    if (!win.isDestroyed()) win.setAlwaysOnTop(false)
  }, SURFACE_PULSE_MS)
  timer.unref?.()
  surfacePulses.set(win, { timer, keepTopmost })
}
