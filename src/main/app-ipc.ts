import { app, ipcMain, type BrowserWindow } from 'electron'

export interface AppIpcHandle {
  dispose(): void
}

export function registerAppIpc(getWindow: () => BrowserWindow | null): AppIpcHandle {
  const onQuit = (event: Electron.IpcMainEvent): void => {
    const win = getWindow()
    if (!win || win.isDestroyed() || event.sender !== win.webContents) {
      throw new Error('未授权的应用请求')
    }
    app.quit()
  }

  ipcMain.on('app:quit', onQuit)

  return {
    dispose() {
      ipcMain.off('app:quit', onQuit)
    }
  }
}