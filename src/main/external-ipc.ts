import { BrowserWindow, ipcMain } from 'electron'
import type { ExternalDocRecord, ExternalDocSaveInput } from '../shared/notes'
import type { ExternalDocStore } from '../core/external-docs'

export interface ExternalDocIpcHandle {
  dispose(): void
}

interface ExternalDocIpcOptions {
  store: ExternalDocStore
  getShellWindow: () => BrowserWindow | null
}

const EXTERNAL_ID = /^ext_[0-9a-f]{12}$/

export function registerExternalDocIpc(options: ExternalDocIpcOptions): ExternalDocIpcHandle {
  const { store } = options
  const assertAllowed = (sender: Electron.WebContents): void => {
    const shellWin = options.getShellWindow()
    if (!shellWin || shellWin.isDestroyed() || sender !== shellWin.webContents) {
      throw new Error('未授权的外部文档请求')
    }
  }

  ipcMain.handle('external-doc:get', (event, id: unknown): Promise<ExternalDocRecord | null> => {
    assertAllowed(event.sender)
    if (typeof id !== 'string' || !EXTERNAL_ID.test(id)) return Promise.resolve(null)
    return store.get(id)
  })

  ipcMain.handle('external-doc:save', (event, value: unknown): Promise<ExternalDocRecord> => {
    assertAllowed(event.sender)
    return store.save(parseSaveInput(value))
  })

  const unsubscribe = store.subscribe((change) => {
    const shellWin = options.getShellWindow()
    if (shellWin && !shellWin.isDestroyed()) {
      shellWin.webContents.send('external-doc:changed', change)
    }
  })

  return {
    dispose() {
      unsubscribe()
      ipcMain.removeHandler('external-doc:get')
      ipcMain.removeHandler('external-doc:save')
    }
  }
}

function parseSaveInput(value: unknown): ExternalDocSaveInput {
  if (typeof value !== 'object' || value === null) {
    throw new Error('外部文档保存参数不正确')
  }
  const record = value as Record<string, unknown>
  if (typeof record.id !== 'string' || !EXTERNAL_ID.test(record.id)) {
    throw new Error('外部文档编号不正确')
  }
  if (typeof record.content !== 'string') {
    throw new Error('外部文档内容不正确')
  }
  if (typeof record.baseUpdatedAt !== 'number' || !Number.isFinite(record.baseUpdatedAt)) {
    throw new Error('外部文档基线时间不正确')
  }
  return { id: record.id, content: record.content, baseUpdatedAt: record.baseUpdatedAt }
}
