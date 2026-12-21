import { app, ipcMain, type BrowserWindow } from 'electron'
import type { MarkdownDefaultState, MarkdownRegistrationResult } from '../shared/notes'
import {
  getMarkdownDefaultState,
  openDefaultAppsSettings,
  registerMarkdownAssociation
} from './file-association'
import { isSenderAllowed } from './sender'

export interface AppIpcHandle {
  dispose(): void
}

export function registerAppIpc(
  getWindow: () => BrowserWindow | null,
  getNotesWindow?: () => BrowserWindow | null
): AppIpcHandle {
  const assertAllowed = (sender: Electron.WebContents): void => {
    if (!isSenderAllowed(sender, [getWindow, getNotesWindow])) {
      throw new Error('未授权的应用请求')
    }
  }

  const onQuit = (event: Electron.IpcMainEvent): void => {
    assertAllowed(event.sender)
    app.quit()
  }

  const onGetMarkdownDefaultState = async (
    event: Electron.IpcMainInvokeEvent
  ): Promise<MarkdownDefaultState> => {
    assertAllowed(event.sender)
    return getMarkdownDefaultState()
  }

  const onRegisterMarkdown = async (
    event: Electron.IpcMainInvokeEvent
  ): Promise<MarkdownRegistrationResult> => {
    assertAllowed(event.sender)
    const state = await registerMarkdownAssociation()
    let settingsOpened = false
    // 注册只让未白成为候选；Windows 的默认应用必须由用户在系统设置里确认一次。
    if (state.status === 'registered') {
      settingsOpened = await openDefaultAppsSettings()
    }
    return { state, settingsOpened }
  }

  ipcMain.on('app:quit', onQuit)
  ipcMain.handle('app:markdown-default-state', onGetMarkdownDefaultState)
  ipcMain.handle('app:register-markdown', onRegisterMarkdown)

  return {
    dispose() {
      ipcMain.off('app:quit', onQuit)
      ipcMain.removeHandler('app:markdown-default-state')
      ipcMain.removeHandler('app:register-markdown')
    }
  }
}
