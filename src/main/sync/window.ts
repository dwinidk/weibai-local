import { BrowserWindow, screen } from 'electron'
import type { Theme } from '../../shared/types'
import type { SyncUiState } from '../../shared/sync'
import { createSyncWindow } from '../window'
import { syncWindowBounds } from '../window-layout'
import { surfaceWindow } from '../window-activation'

/** 同步窗口的显隐壳：单实例、可缩放；关闭窗口不触碰 SyncService 的任务。 */
export class SyncWindowManager {
  private win: BrowserWindow | null = null
  private ready = false

  constructor(private readonly getTheme: () => Theme) {}

  getWindow(): BrowserWindow | null {
    return this.win && !this.win.isDestroyed() ? this.win : null
  }

  isOpen(): boolean {
    return this.getWindow() !== null
  }

  open(): void {
    const existing = this.getWindow()
    if (existing) {
      if (existing.isMinimized()) existing.restore()
      existing.show()
      existing.focus()
      return
    }
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const theme = this.getTheme()
    const win = createSyncWindow(syncWindowBounds(display.workArea), theme)
    this.win = win
    this.ready = false
    win.webContents.on('did-finish-load', () => {
      if (this.win !== win) return
      this.ready = true
    })
    win.on('closed', () => {
      if (this.win !== win) return
      this.win = null
      this.ready = false
    })
  }

  close(): void {
    const win = this.getWindow()
    if (win) win.close()
  }

  surface(): void {
    const win = this.getWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    surfaceWindow(win)
  }

  forwardState(state: SyncUiState): void {
    const win = this.getWindow()
    if (!win || win.isDestroyed()) return
    if (!win.webContents.isLoadingMainFrame() || this.ready) {
      win.webContents.send('sync:state', state)
    }
  }
}