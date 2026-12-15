import { ipcMain } from 'electron'
import type { AppInfo } from '../shared/types'

export interface IpcContext {
  mcpUrl: string
}

export function registerIpcHandlers(getContext: () => IpcContext): void {
  ipcMain.handle('app:get-info', (): AppInfo => {
    const { mcpUrl } = getContext()
    return {
      versions: {
        electron: process.versions.electron ?? '',
        chrome: process.versions.chrome ?? '',
        node: process.versions.node
      },
      platform: process.platform,
      mcpUrl
    }
  })
}