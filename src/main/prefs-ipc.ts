import { ipcMain, type BrowserWindow } from 'electron'
import type { AppPrefs, PrefsPatch } from '../shared/types'
import { isHomeView, isSkin, isThemeMode, type PrefsStore } from './prefs'
import { isSenderAllowed } from './sender'

export interface PrefsIpcHandle {
  dispose(): void
}

export function registerPrefsIpc(
  store: PrefsStore,
  getWindow: () => BrowserWindow | null,
  getNotesWindow?: () => BrowserWindow | null
): PrefsIpcHandle {
  const assertSender = (sender: Electron.WebContents): void => {
    if (!isSenderAllowed(sender, [getWindow, getNotesWindow])) {
      throw new Error('未授权的偏好请求')
    }
  }

  ipcMain.handle('prefs:get', (event): AppPrefs => {
    assertSender(event.sender)
    return store.get()
  })

  ipcMain.handle('prefs:set', async (event, patch: unknown): Promise<AppPrefs> => {
    assertSender(event.sender)
    return store.set(parsePatch(patch))
  })

  return {
    dispose() {
      ipcMain.removeHandler('prefs:get')
      ipcMain.removeHandler('prefs:set')
    }
  }
}

function parsePatch(value: unknown): PrefsPatch {
  if (typeof value !== 'object' || value === null) {
    throw new Error('偏好设置格式不正确')
  }
  const record = value as Record<string, unknown>
  const patch: PrefsPatch = {}
  if (record.theme !== undefined) {
    if (!isThemeMode(record.theme)) throw new Error('主题设置不合法')
    patch.theme = record.theme
  }
  if (record.view !== undefined) {
    if (!isHomeView(record.view)) throw new Error('视图设置不合法')
    patch.view = record.view
  }
  if (record.skin !== undefined) {
    if (!isSkin(record.skin)) throw new Error('皮肤设置不合法')
    patch.skin = record.skin
  }
  return patch
}