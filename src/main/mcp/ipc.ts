import { ipcMain, type BrowserWindow, type WebContents } from 'electron'
import type {
  McpConfigPreviewResult,
  McpCopyResult,
  McpState,
  McpTransport
} from '../../shared/types'
import { McpConfigError, type McpService, type McpServiceEvent } from './service'

export interface McpIpcHandle {
  dispose(): void
}

export interface McpIpcDeps {
  service: McpService
  getWindow: () => BrowserWindow | null
  clipboard: { writeText(text: string): void }
}

export function registerMcpIpc(deps: McpIpcDeps): McpIpcHandle {
  const assertSender = (sender: WebContents): void => {
    const win = deps.getWindow()
    if (!win || win.isDestroyed() || sender !== win.webContents) {
      throw new Error('未授权的 MCP 请求')
    }
  }

  const isTransport = (value: unknown): value is McpTransport =>
    value === 'http' || value === 'stdio'

  ipcMain.handle('mcp:get-state', (event): McpState => {
    assertSender(event.sender)
    return deps.service.state()
  })

  ipcMain.handle('mcp:get-config-preview', (event, transport: unknown): McpConfigPreviewResult => {
    assertSender(event.sender)
    if (!isTransport(transport)) return { ok: false, message: '未知的接入方式' }
    try {
      const config = deps.service.getConfig(transport)
      return {
        ok: true,
        preview: {
          transport,
          displayPreview: config.masked,
          displayAddress: config.displayAddress
        }
      }
    } catch (err) {
      return { ok: false, message: messageOf(err) }
    }
  })

  ipcMain.handle('mcp:copy-config', (event, transport: unknown): McpCopyResult => {
    assertSender(event.sender)
    if (!isTransport(transport)) return { ok: false, message: '未知的接入方式' }
    let full: string
    try {
      full = deps.service.getConfig(transport).full
    } catch (err) {
      return { ok: false, message: messageOf(err) }
    }
    try {
      deps.clipboard.writeText(full)
    } catch {
      return { ok: false, message: '无法写入剪贴板，请检查系统权限。' }
    }
    return { ok: true }
  })

  ipcMain.handle('mcp:reset-key', async (event): Promise<McpState> => {
    assertSender(event.sender)
    return deps.service.resetKey()
  })

  ipcMain.handle('mcp:retry', async (event): Promise<McpState> => {
    assertSender(event.sender)
    return deps.service.retry()
  })

  ipcMain.handle('mcp:set-waiting', (event): McpState => {
    assertSender(event.sender)
    return deps.service.beginWaiting()
  })

  return {
    dispose() {
      ipcMain.removeHandler('mcp:get-state')
      ipcMain.removeHandler('mcp:get-config-preview')
      ipcMain.removeHandler('mcp:copy-config')
      ipcMain.removeHandler('mcp:reset-key')
      ipcMain.removeHandler('mcp:retry')
      ipcMain.removeHandler('mcp:set-waiting')
    }
  }
}

export function forwardMcpEvent(win: BrowserWindow | null, event: McpServiceEvent): void {
  if (!win || win.isDestroyed()) return
  switch (event.type) {
    case 'service-ready':
      win.webContents.send('mcp:service-ready', { port: event.port })
      break
    case 'called':
      win.webContents.send('mcp:called', {
        calledAt: event.calledAt,
        activity: event.activity
      })
      break
    case 'error':
      win.webContents.send('mcp:error', event.error)
      break
    case 'key-reset':
      win.webContents.send('mcp:key-reset')
      break
  }
}

function messageOf(err: unknown): string {
  if (err instanceof McpConfigError) return err.message
  if (err instanceof Error) return err.message
  return String(err)
}