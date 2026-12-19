import { BrowserWindow, ipcMain, screen, shell } from 'electron'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ImageViewerRequest } from '../shared/api'
import type { Theme } from '../shared/types'

const currentDir = dirname(fileURLToPath(import.meta.url))
const ASSET_PREFIX = 'weibai-asset://local/'
const VIEWER_ARG_PREFIX = '--weibai-viewer='
const MAX_IMAGES = 40

let viewer: BrowserWindow | null = null

export function isImageViewerOpen(): boolean {
  return viewer !== null && !viewer.isDestroyed()
}

export interface ImageViewerIpcHandle {
  dispose(): void
}

export function registerImageViewerIpc(
  getShellWindow: () => BrowserWindow | null,
  getTheme: () => Theme
): ImageViewerIpcHandle {
  ipcMain.on('viewer:open', (event, payload: unknown) => {
    const shellWin = getShellWindow()
    if (!shellWin || shellWin.isDestroyed() || event.sender !== shellWin.webContents) return
    const request = sanitizeRequest(payload)
    if (!request) return
    openImageViewer(shellWin, request, getTheme())
  })

  ipcMain.on('viewer:close', (event) => {
    if (!viewer || viewer.isDestroyed() || event.sender !== viewer.webContents) return
    viewer.close()
  })

  return {
    dispose() {
      ipcMain.removeAllListeners('viewer:open')
      ipcMain.removeAllListeners('viewer:close')
    }
  }
}

function openImageViewer(shellWin: BrowserWindow, request: ImageViewerRequest, theme: Theme): void {
  if (viewer && !viewer.isDestroyed()) {
    const previous = viewer
    viewer = null
    previous.destroy()
  }

  const area = screen.getDisplayMatching(shellWin.getBounds()).workArea
  const width = Math.min(1180, Math.max(560, Math.round(area.width * 0.72)))
  const height = Math.min(860, Math.max(420, Math.round(area.height * 0.76)))
  const win = new BrowserWindow({
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    width,
    height,
    show: false,
    frame: false,
    backgroundColor: '#0b0f0d',
    hasShadow: true,
    resizable: true,
    minimizable: false,
    maximizable: true,
    fullscreenable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    title: '未白 — 图片查看',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(currentDir, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      additionalArguments: [
        `--weibai-theme=${theme}`,
        `${VIEWER_ARG_PREFIX}${encodeURIComponent(JSON.stringify(request))}`
      ]
    }
  })
  viewer = win

  win.removeMenu()
  win.setAlwaysOnTop(true, 'screen-saver')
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
    if (win.isDestroyed()) return
    win.show()
    win.focus()
  })

  win.once('closed', () => {
    if (viewer === win) viewer = null
    if (!shellWin.isDestroyed()) shellWin.focus()
  })

  if (devUrl) {
    void win.loadURL(devUrl)
  } else {
    void win.loadFile(join(currentDir, '../renderer/index.html'))
  }
}

function sanitizeRequest(value: unknown): ImageViewerRequest | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  const images = record.images
  if (!Array.isArray(images) || images.length === 0 || images.length > MAX_IMAGES) return null
  const list: string[] = []
  for (const item of images) {
    if (typeof item !== 'string' || !item.startsWith(ASSET_PREFIX) || item.length > 2048) {
      return null
    }
    list.push(item)
  }
  const index = record.index
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= list.length) {
    return null
  }
  const title = typeof record.title === 'string' ? record.title.slice(0, 120) : ''
  return { images: list, index, title }
}

function safeOrigin(value: string): string | null {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}