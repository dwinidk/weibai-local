import { ipcMain, type BrowserWindow, type WebContents } from 'electron'
import type { SyncUiState } from '../../shared/sync'
import { isSenderAllowed } from '../sender'
import type { SyncService } from './service'
import type { SyncWindowManager } from './window'

export interface SyncIpcHandle {
  dispose(): void
}

export interface SyncIpcDeps {
  service: SyncService
  windowManager: SyncWindowManager
  getShellWindow: () => BrowserWindow | null
  getNotesWindow: () => BrowserWindow | null
}

export function registerSyncIpc(deps: SyncIpcDeps): SyncIpcHandle {
  const getSyncWindow = (): BrowserWindow | null => deps.windowManager.getWindow()
  const assertAllowed = (sender: WebContents): void => {
    if (!isSenderAllowed(sender, [deps.getShellWindow, deps.getNotesWindow, getSyncWindow])) {
      throw new Error('未授权的同步请求')
    }
  }
  const assertSyncSender = (sender: WebContents): void => {
    const win = getSyncWindow()
    if (!win || win.isDestroyed() || sender !== win.webContents) {
      throw new Error('未授权的同步操作')
    }
  }
  const stateAction = async (sender: WebContents, run: () => Promise<SyncUiState>): Promise<SyncUiState> => {
    assertSyncSender(sender)
    return run()
  }

  const onOpenWindow = (event: Electron.IpcMainEvent): void => {
    assertAllowed(event.sender)
    deps.windowManager.open()
  }
  const onCloseWindow = (event: Electron.IpcMainEvent): void => {
    assertSyncSender(event.sender)
    deps.windowManager.close()
  }
  ipcMain.on('sync:open-window', onOpenWindow)
  ipcMain.on('sync:window-close', onCloseWindow)

  ipcMain.handle('sync:get-state', (event): Promise<SyncUiState> => {
    assertAllowed(event.sender)
    return deps.service.state()
  })

  ipcMain.handle('sync:refresh', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.refreshConnection()))
  ipcMain.handle('sync:begin-pairing', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.beginPairing()))
  ipcMain.handle('sync:reopen-pairing', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.reopenPairingPage()))
  ipcMain.handle('sync:copy-pair-link', (event) => {
    assertSyncSender(event.sender)
    return deps.service.copyPairingLink()
  })
  ipcMain.handle('sync:cancel-pairing', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.cancelPairing()))
  ipcMain.handle('sync:start', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.startSync()))
  ipcMain.handle('sync:retry-failed', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.retryFailed()))
  ipcMain.handle('sync:retry-item', (event, rowId: unknown): Promise<SyncUiState> => {
    assertSyncSender(event.sender)
    if (typeof rowId !== 'string' || !rowId) throw new Error('无效的同步条目')
    return deps.service.retryItem(rowId)
  })
  ipcMain.handle('sync:force-overwrite', (event, rowId: unknown): Promise<SyncUiState> => {
    assertSyncSender(event.sender)
    if (typeof rowId !== 'string' || !rowId) throw new Error('无效的同步条目')
    return deps.service.forceOverwrite(rowId)
  })
  ipcMain.handle('sync:reupload-missing', (event, rowId: unknown): Promise<SyncUiState> => {
    assertSyncSender(event.sender)
    if (typeof rowId !== 'string' || !rowId) throw new Error('无效的同步条目')
    return deps.service.reuploadMissing(rowId)
  })
  ipcMain.handle('sync:stop', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.stopSync()))
  ipcMain.handle('sync:pause-item', (event, rowId: unknown, stopped: unknown): Promise<SyncUiState> => {
    assertSyncSender(event.sender)
    if (typeof rowId !== 'string' || !rowId) throw new Error('无效的同步条目')
    return deps.service.pauseItem(rowId, stopped === true)
  })
  ipcMain.handle('sync:dismiss-preview', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.dismissFirstPreview()))
  ipcMain.handle('sync:disconnect', (event): Promise<SyncUiState> => stateAction(event.sender, () => deps.service.disconnect()))

  return {
    dispose() {
      ipcMain.off('sync:open-window', onOpenWindow)
      ipcMain.off('sync:window-close', onCloseWindow)
      const channels = [
        'sync:get-state',
        'sync:refresh',
        'sync:begin-pairing',
        'sync:reopen-pairing',
        'sync:copy-pair-link',
        'sync:cancel-pairing',
        'sync:start',
        'sync:retry-failed',
        'sync:retry-item',
        'sync:force-overwrite',
        'sync:reupload-missing',
        'sync:stop',
        'sync:pause-item',
        'sync:dismiss-preview',
        'sync:disconnect'
      ]
      for (const channel of channels) ipcMain.removeHandler(channel)
    }
  }
}

export function broadcastSyncState(state: SyncUiState, windows: readonly (BrowserWindow | null | undefined)[]): void {
  const sent = new Set<WebContents>()
  for (const win of windows) {
    if (!win || win.isDestroyed()) continue
    const contents = win.webContents
    if (sent.has(contents)) continue
    sent.add(contents)
    contents.send('sync:state', state)
  }
}