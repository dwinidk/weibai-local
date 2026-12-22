import { randomUUID } from 'node:crypto'
import { ipcMain, type BrowserWindow } from 'electron'
import type { UpdateRestartResult, UpdateState } from '../shared/update'
import { isSenderAllowed, liveWindows } from './sender'
import type { BeforeInstallResult, UpdateService } from './updater/service'

export interface UpdateIpcHandle {
  dispose(): void
}

export function registerUpdateIpc(
  service: UpdateService,
  getWindow: () => BrowserWindow | null,
  getNotesWindow?: () => BrowserWindow | null
): UpdateIpcHandle {
  const assertAllowed = (sender: Electron.WebContents): void => {
    if (!isSenderAllowed(sender, [getWindow, getNotesWindow])) {
      throw new Error('未授权的更新请求')
    }
  }

  const off = service.subscribe((state: UpdateState) => {
    const windows = [getWindow, ...(getNotesWindow ? [getNotesWindow] : [])]
    for (const win of liveWindows(...windows)) {
      try {
        win.webContents.send('updates:state', state)
      } catch {
        // 窗口正在销毁时忽略推送
      }
    }
  })

  ipcMain.handle('updates:get-state', (event): UpdateState => {
    assertAllowed(event.sender)
    return service.getState()
  })

  ipcMain.handle('updates:check', async (event): Promise<UpdateState> => {
    assertAllowed(event.sender)
    return service.checkForUpdates()
  })

  ipcMain.handle('updates:retry-download', async (event): Promise<UpdateState> => {
    assertAllowed(event.sender)
    return service.retryDownload()
  })

  ipcMain.handle('updates:restart', async (event): Promise<UpdateRestartResult> => {
    assertAllowed(event.sender)
    return service.restartToUpdate()
  })

  return {
    dispose() {
      off()
      ipcMain.removeHandler('updates:get-state')
      ipcMain.removeHandler('updates:check')
      ipcMain.removeHandler('updates:retry-download')
      ipcMain.removeHandler('updates:restart')
    }
  }
}

/**
 * 重启更新前先让笔记窗口把未保存的草稿落盘；若保存冲突或窗口无响应，中止替换。
 */
export function flushNotesBeforeUpdate(
  notesWindow: BrowserWindow | null
): Promise<BeforeInstallResult> {
  if (!notesWindow || notesWindow.isDestroyed()) return Promise.resolve({ ok: true })
  const requestId = randomUUID()
  const win = notesWindow

  return new Promise((resolvePromise) => {
    let settled = false
    const finish = (result: BeforeInstallResult): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      ipcMain.off('notes:flush-before-update-result', onResult)
      resolvePromise(result)
    }
    const onResult = (event: Electron.IpcMainEvent, id: unknown, ok: unknown): void => {
      if (event.sender !== win.webContents || id !== requestId) return
      finish(
        ok === true
          ? { ok: true }
          : {
              ok: false,
              message: '笔记还有未保存的修改，请先保存或处理冲突，再重启更新。'
            }
      )
    }
    const timer = setTimeout(() => {
      finish({
        ok: false,
        message: '笔记窗口未响应保存请求，请先保存笔记并关闭笔记窗口后再试。'
      })
    }, 2500)
    timer.unref?.()

    ipcMain.on('notes:flush-before-update-result', onResult)
    try {
      win.webContents.send('notes:flush-before-update', requestId)
    } catch {
      finish({ ok: false, message: '无法通知笔记窗口保存，请先保存笔记后再试。' })
    }
  })
}