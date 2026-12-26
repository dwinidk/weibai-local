import { BrowserWindow, shell } from 'electron'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Theme } from '../shared/types'
import {
  NOTES_MIN_HEIGHT,
  NOTES_MIN_WIDTH,
  SYNC_MIN_HEIGHT,
  SYNC_MIN_WIDTH,
  type LayoutRect
} from './window-layout'
import { surfaceWindow } from './window-activation'

const currentDir = dirname(fileURLToPath(import.meta.url))

function rendererPreferences(initialTheme: Theme, extraArgs: string[] = []) {
  return {
    preload: join(currentDir, '../preload/index.mjs'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: false,
    // 置顶磁贴需要持续流畅的拖动与吸附动画；关闭后台节流，避免窗口失焦或
    // 被系统误判为被遮挡时 rAF 被降频。
    backgroundThrottling: false,
    additionalArguments: [`--weibai-theme=${initialTheme}`, ...extraArgs]
  }
}

function lockNavigation(win: BrowserWindow): void {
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
}

function loadRenderer(win: BrowserWindow): void {
  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (devUrl) {
    void win.loadURL(devUrl)
  } else {
    void win.loadFile(join(currentDir, '../renderer/index.html'))
  }
}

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
    webPreferences: rendererPreferences(initialTheme)
  })

  win.removeMenu()
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setSkipTaskbar(true)
  lockNavigation(win)

  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return
    win.show()
    // 应用一启动磁贴就必须存在并置顶，之后由 ShellController 定时重申层级。
    win.setAlwaysOnTop(true, 'screen-saver')
    win.moveTop()
  })

  loadRenderer(win)
  return win
}

// 笔记管理窗口必须与透明磁贴分离：Windows 上的透明无边框窗口不会获得原生
// WS_THICKFRAME，无法用鼠标拖动边缘缩放。独立的实体窗口才能自由缩放与最大化。
export function createNotesWindow(bounds: LayoutRect, initialTheme: Theme): BrowserWindow {
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    show: false,
    frame: false,
    backgroundColor: initialTheme === 'night' ? '#101614' : '#f4f1e7',
    hasShadow: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: false,
    skipTaskbar: false,
    alwaysOnTop: false,
    title: '未白 — 笔记',
    autoHideMenuBar: true,
    minWidth: Math.min(NOTES_MIN_WIDTH, bounds.width),
    minHeight: Math.min(NOTES_MIN_HEIGHT, bounds.height),
    webPreferences: rendererPreferences(initialTheme, ['--weibai-window=notes'])
  })

  win.removeMenu()
  lockNavigation(win)

  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return
    // 从文件关联 / 后台启动时 Windows 可能拒绝把新窗口提到前台；统一走 surfaceWindow。
    surfaceWindow(win)
  })

  loadRenderer(win)
  return win
}


// 云端同步窗口：独立、可缩放、单实例由 SyncWindowManager 保证；关闭它不会取消主进程里的同步任务。
export function createSyncWindow(bounds: LayoutRect, initialTheme: Theme): BrowserWindow {
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    show: false,
    frame: false,
    backgroundColor: initialTheme === 'night' ? '#1c241e' : '#f7f7ed',
    hasShadow: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: false,
    skipTaskbar: false,
    alwaysOnTop: false,
    title: '未白 — 云端同步',
    autoHideMenuBar: true,
    minWidth: Math.min(SYNC_MIN_WIDTH, bounds.width),
    minHeight: Math.min(SYNC_MIN_HEIGHT, bounds.height),
    webPreferences: rendererPreferences(initialTheme, ['--weibai-window=sync'])
  })

  win.removeMenu()
  lockNavigation(win)

  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return
    surfaceWindow(win)
  })

  loadRenderer(win)
  return win
}

function safeOrigin(value: string): string | null {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}
