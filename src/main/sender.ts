import type { BrowserWindow } from 'electron'

export type WindowGetter = () => BrowserWindow | null | undefined

/** 校验 IPC 发送方是否来自允许的窗口，防止其他渲染进程伪造请求。 */
export function isSenderAllowed(
  sender: Electron.WebContents,
  getters: readonly (WindowGetter | undefined)[]
): boolean {
  return getters.some((get) => {
    if (!get) return false
    const win = get()
    return Boolean(win && !win.isDestroyed() && win.webContents === sender)
  })
}

export function liveWindows(...getters: readonly WindowGetter[]): BrowserWindow[] {
  const result: BrowserWindow[] = []
  for (const get of getters) {
    const win = get()
    if (win && !win.isDestroyed() && !result.includes(win)) result.push(win)
  }
  return result
}
