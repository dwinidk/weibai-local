import { BrowserWindow, shell } from 'electron'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Theme } from '../shared/types'
import type { LayoutRect } from './window-layout'

const currentDir = dirname(fileURLToPath(import.meta.url))

export function createShellWindow(bounds: LayoutRect, initialTheme: Theme): BrowserWindow {
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: '未白',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(currentDir, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      // 置顶磁贴需要持续流畅的拖动与吸附动画；关闭后台节流，避免窗口失焦或
      // 被系统误判为被遮挡时 rAF 被降频。
      backgroundThrottling: false,
      additionalArguments: [`--weibai-theme=${initialTheme}`]
    }
  })

  win.removeMenu()
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setSkipTaskbar(true)

  win.webContents.setWindowOpenHandler(({ url }) => {
    // 仅把常规外链交给系统浏览器，拒绝 file:/javascript: 等危险协议。
    if (/^(https?:|mailto:)/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  const devUrl = process.env.ELECTRON_RENDERER_URL
  const devOrigin = devUrl ? safeOrigin(devUrl) : null
  win.webContents.on('will-navigate', (event, url) => {
    const allowed = devOrigin !== null ? safeOrigin(url) === devOrigin : url.startsWith('file://')
    if (!allowed) {
      event.preventDefault()
    }
  })

  win.once('ready-to-show', () => {
    win.show()
  })

  if (devUrl) {
    void win.loadURL(devUrl)
  } else {
    void win.loadFile(join(currentDir, '../renderer/index.html'))
  }

  return win
}

function safeOrigin(value: string): string | null {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}