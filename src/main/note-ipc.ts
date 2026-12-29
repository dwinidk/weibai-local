import { BrowserWindow, dialog, ipcMain } from 'electron'
import { extname } from 'node:path'
import type {
  NoteConnections,
  NoteFolderNode,
  NoteGraphPayload,
  NoteHistoryEntry,
  NoteImageResult,
  NoteListPayload,
  NoteRecord,
  NoteSearchPayload,
  NoteTrashItem,
  NoteVaultState,
  NotesManagerRequest
} from '../shared/notes'
import type { NoteVault } from '../core/note-vault'
import type { ExternalDocStore } from '../core/external-docs'
import {
  parseHistoryRestoreInput,
  parseNoteCreateInput,
  parseNoteUpdateInput
} from './note-ipc-input'
import { openFolderInExplorer, revealFileInFolder } from './reveal'
import { isSenderAllowed, liveWindows } from './sender'
import { fromExternalEditorMarkdown } from '../shared/external-links'

export interface NoteIpcHandle {
  dispose(): void
}

interface NoteIpcOptions {
  vault: NoteVault
  externalDocs?: ExternalDocStore
  getShellWindow: () => BrowserWindow | null
  getNotesWindow?: () => BrowserWindow | null
  openNotesManager: (request: NotesManagerRequest) => void
  closeNotesManager: () => void
}

const IMPORTABLE_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])

export function registerNoteIpc(options: NoteIpcOptions): NoteIpcHandle {
  const { vault } = options

  // 外壳的笔记概览和独立笔记管理窗口都会访问笔记接口，只接受这两个窗口的请求。
  const assertAllowed = (sender: Electron.WebContents): void => {
    if (!isSenderAllowed(sender, [options.getShellWindow, options.getNotesWindow])) {
      throw new Error('未授权的笔记请求')
    }
  }

  const assertShell = (sender: Electron.WebContents): void => {
    const shellWin = options.getShellWindow()
    if (!shellWin || shellWin.isDestroyed() || sender !== shellWin.webContents) {
      throw new Error('未授权的笔记请求')
    }
  }

  const state = (): NoteVaultState => ({
    vaultPath: vault.vaultPath(),
    error: vault.lastError()
  })

  ipcMain.handle('notes:list', (event): NoteListPayload => {
    assertAllowed(event.sender)
    return vault.getListPayload()
  })

  ipcMain.handle('notes:get', (event, id: unknown): NoteRecord | null => {
    assertAllowed(event.sender)
    return vault.get(requireString(id, '笔记编号不正确'))
  })

  ipcMain.handle('notes:create', async (event, input: unknown): Promise<NoteRecord> => {
    assertAllowed(event.sender)
    const parsed = parseNoteCreateInput(input)
    const externalId = parsed.fromExternalDocId
    if (!externalId) return vault.create(parsed)
    const docs = options.externalDocs
    if (!docs) throw new Error('外部文档导入不可用')
    const doc = await docs.get(externalId)
    if (!doc) throw new Error('外部文档已关闭，请重新打开后再导入')
    const content = fromExternalEditorMarkdown(parsed.content ?? doc.content, doc.id)
    return vault.createFromExternal(
      { title: parsed.title, content, folder: parsed.folder },
      async (relativePath) => {
        try {
          // NoteVault 传入解码后的相对路径；ExternalDocStore.assetPath 需要先编码再解码一次，避免特殊字符二次解释。
          const lookup = relativePath
            .split('/')
            .map((part) => encodeURIComponent(part))
            .join('/')
          const absolute = await docs.assetPath(externalId, lookup)
          return IMPORTABLE_IMAGE_EXTENSIONS.has(extname(absolute).toLowerCase()) ? absolute : null
        } catch {
          // 缺失、越界、符号链接逃逸或超过 20MB 的图片不阻断整篇导入，保留原链接。
          return null
        }
      }
    )
  })

  ipcMain.handle('notes:update', (event, input: unknown): Promise<NoteRecord> => {
    assertAllowed(event.sender)
    return vault.update(parseNoteUpdateInput(input))
  })

  ipcMain.handle('notes:delete', (event, id: unknown): Promise<boolean> => {
    assertAllowed(event.sender)
    return vault.remove(requireString(id, '笔记编号不正确'))
  })

  ipcMain.handle('notes:move', (event, args: unknown): Promise<NoteRecord> => {
    assertAllowed(event.sender)
    const record = requireRecord(args, '移动参数不正确')
    return vault.move(
      requireString(record.id, '笔记编号不正确'),
      requireString(record.folder, '目标文件夹不正确')
    )
  })

  ipcMain.handle('notes:folder-create', (event, folder: unknown): Promise<NoteFolderNode[]> => {
    assertAllowed(event.sender)
    return vault.createFolder(requireString(folder, '文件夹名称不正确'))
  })

  ipcMain.handle('notes:search', (event, args: unknown): NoteSearchPayload => {
    assertAllowed(event.sender)
    const { query, limit, offset } = parseNoteSearchRequest(args)
    const page = query ? vault.searchPage(query, limit, offset) : { hits: [], total: 0 }
    const hasMore = offset + page.hits.length < page.total
    return {
      query,
      hits: page.hits,
      total: page.total,
      offset,
      limit,
      hasMore,
      nextOffset: hasMore ? offset + page.hits.length : null,
      revision: vault.currentRevision()
    }
  })

  ipcMain.handle('notes:connections', (event, id: unknown): NoteConnections | null => {
    assertAllowed(event.sender)
    return vault.getConnections(requireString(id, '笔记编号不正确'))
  })

  ipcMain.handle('notes:graph', (event): NoteGraphPayload => {
    assertAllowed(event.sender)
    return vault.getGraph()
  })

  ipcMain.handle('notes:history-list', (event, id: unknown): Promise<NoteHistoryEntry[]> => {
    assertAllowed(event.sender)
    return vault.listHistory(requireString(id, '笔记编号不正确'))
  })

  ipcMain.handle('notes:history-restore', (event, args: unknown): Promise<NoteRecord> => {
    assertAllowed(event.sender)
    const parsed = parseHistoryRestoreInput(args)
    return vault.restoreHistory(parsed.id, parsed.file)
  })

  ipcMain.handle('notes:trash-list', (event): Promise<NoteTrashItem[]> => {
    assertAllowed(event.sender)
    return vault.readTrash()
  })

  ipcMain.handle('notes:trash-restore', (event, id: unknown): Promise<boolean> => {
    assertAllowed(event.sender)
    return vault.restoreTrash(requireString(id, '笔记编号不正确'))
  })

  ipcMain.handle('notes:trash-purge', (event, id: unknown): Promise<boolean> => {
    assertAllowed(event.sender)
    return vault.purgeTrash(requireString(id, '笔记编号不正确'))
  })

  ipcMain.handle('notes:image-save', (event, args: unknown): Promise<NoteImageResult> => {
    assertAllowed(event.sender)
    const record = requireRecord(args, '图片参数不正确')
    const id = requireString(record.id, '笔记编号不正确')
    const ext = requireString(record.ext, '图片格式不正确')
    const data = toBuffer(record.data)
    if (!data) throw new Error('图片数据不正确')
    // 外部文档使用 ext_ 前缀的会话 id，图片写到原文件旁的 <文件名>.assets 目录。
    if (id.startsWith('ext_') && options.externalDocs) {
      return options.externalDocs.saveImage(id, data, ext)
    }
    return vault.saveImage(id, data, ext)
  })

  ipcMain.handle('notes:image-pick', async (event, id: unknown): Promise<NoteImageResult | null> => {
    assertAllowed(event.sender)
    const noteId = requireString(id, '笔记编号不正确')
    const owner = BrowserWindow.fromWebContents(event.sender)
    const result = owner
      ? await dialog.showOpenDialog(owner, imageDialogOptions())
      : await dialog.showOpenDialog(imageDialogOptions())
    if (result.canceled || result.filePaths.length === 0) return null
    const file = result.filePaths[0]
    if (!file) return null
    if (!isImageFile(file)) throw new Error('只支持 PNG、JPG 图片')
    return vault.chooseImageFromPath(noteId, file)
  })

  ipcMain.handle('notes:vault-state', (event): NoteVaultState => {
    assertAllowed(event.sender)
    return state()
  })

  ipcMain.handle('notes:vault-choose', async (event): Promise<NoteVaultState | null> => {
    assertAllowed(event.sender)
    const owner = BrowserWindow.fromWebContents(event.sender)
    const result = owner
      ? await dialog.showOpenDialog(owner, {
          title: '选择笔记保存位置',
          properties: ['openDirectory', 'createDirectory']
        })
      : await dialog.showOpenDialog({
          title: '选择笔记保存位置',
          properties: ['openDirectory', 'createDirectory']
        })
    if (result.canceled || result.filePaths.length === 0) return null
    const root = result.filePaths[0]
    if (!root) return null
    await vault.setRoot(root)
    return state()
  })

  ipcMain.handle('notes:default-folder-set', async (event, folder: unknown): Promise<string> => {
    assertAllowed(event.sender)
    // 允许空字符串：它表示把新笔记默认放在笔记库根目录。
    if (typeof folder !== 'string' || folder.length > 4096) {
      throw new Error('默认文件夹不正确')
    }
    return vault.setDefaultFolder(folder)
  })

  ipcMain.handle('notes:reveal-note', async (event, id: unknown): Promise<boolean> => {
    assertAllowed(event.sender)
    const file = vault.filePath(requireString(id, '笔记编号不正确'))
    if (!file) return false
    return revealFileInFolder(file)
  })

  ipcMain.handle('notes:open-vault-folder', async (event): Promise<boolean> => {
    assertAllowed(event.sender)
    const root = vault.vaultPath()
    if (!root) return false
    return openFolderInExplorer(root)
  })

  ipcMain.on('notes:open-manager', (event, payload: unknown) => {
    assertShell(event.sender)
    const request = sanitizeManagerRequest(payload)
    if (!request) throw new Error('笔记窗口参数不正确')
    options.openNotesManager(request)
  })

  ipcMain.on('notes:close-manager', (event) => {
    assertAllowed(event.sender)
    options.closeNotesManager()
  })

  const unsubscribe = vault.subscribe((revision) => {
    for (const win of liveWindows(options.getShellWindow, options.getNotesWindow ?? (() => null))) {
      win.webContents.send('notes:changed', { revision })
    }
  })

  return {
    dispose() {
      unsubscribe()
      ipcMain.removeHandler('notes:list')
      ipcMain.removeHandler('notes:get')
      ipcMain.removeHandler('notes:create')
      ipcMain.removeHandler('notes:update')
      ipcMain.removeHandler('notes:delete')
      ipcMain.removeHandler('notes:move')
      ipcMain.removeHandler('notes:folder-create')
      ipcMain.removeHandler('notes:search')
      ipcMain.removeHandler('notes:connections')
      ipcMain.removeHandler('notes:graph')
      ipcMain.removeHandler('notes:history-list')
      ipcMain.removeHandler('notes:history-restore')
      ipcMain.removeHandler('notes:trash-list')
      ipcMain.removeHandler('notes:trash-restore')
      ipcMain.removeHandler('notes:trash-purge')
      ipcMain.removeHandler('notes:image-save')
      ipcMain.removeHandler('notes:image-pick')
      ipcMain.removeHandler('notes:vault-state')
      ipcMain.removeHandler('notes:vault-choose')
      ipcMain.removeHandler('notes:default-folder-set')
      ipcMain.removeHandler('notes:reveal-note')
      ipcMain.removeHandler('notes:open-vault-folder')
      ipcMain.removeAllListeners('notes:open-manager')
      ipcMain.removeAllListeners('notes:close-manager')
    }
  }
}

const DEFAULT_NOTE_SEARCH_LIMIT = 30
const MAX_NOTE_SEARCH_LIMIT = 200

/** 兼容旧的纯字符串查询，同时接受界面翻页传入的 { query, limit, offset }。 */
function parseNoteSearchRequest(value: unknown): { query: string; limit: number; offset: number } {
  if (typeof value === 'string') return { query: value.trim(), limit: DEFAULT_NOTE_SEARCH_LIMIT, offset: 0 }
  if (typeof value !== 'object' || value === null) {
    return { query: '', limit: DEFAULT_NOTE_SEARCH_LIMIT, offset: 0 }
  }
  const record = value as Record<string, unknown>
  const query = typeof record.query === 'string' ? record.query.trim() : ''
  const limit =
    typeof record.limit === 'number' && Number.isFinite(record.limit)
      ? Math.min(MAX_NOTE_SEARCH_LIMIT, Math.max(1, Math.trunc(record.limit)))
      : DEFAULT_NOTE_SEARCH_LIMIT
  const offset =
    typeof record.offset === 'number' && Number.isFinite(record.offset)
      ? Math.max(0, Math.trunc(record.offset))
      : 0
  return { query, limit, offset }
}

function sanitizeManagerRequest(value: unknown): NotesManagerRequest | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  if (record.noteId !== null && typeof record.noteId !== 'string') return null
  if (typeof record.create !== 'boolean') return null
  if (record.noteId !== null && (record.noteId as string).length > 80) return null
  const request: NotesManagerRequest = {
    noteId: record.noteId as string | null,
    create: record.create
  }
  if (typeof record.externalDocId === 'string' && /^ext_[0-9a-f]{12}$/.test(record.externalDocId)) {
    request.externalDocId = record.externalDocId
  }
  return request
}

function requireString(value: unknown, message: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 4096) {
    throw new Error(message)
  }
  return value
}

function requireRecord(value: unknown, message: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error(message)
  return value as Record<string, unknown>
}

function toBuffer(value: unknown): Buffer | null {
  if (value instanceof Uint8Array) return Buffer.from(value)
  if (value instanceof ArrayBuffer) return Buffer.from(new Uint8Array(value))
  return null
}

function imageDialogOptions(): Electron.OpenDialogOptions {
  return {
    title: '插入图片',
    properties: ['openFile'],
    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg'] }]
  }
}

function isImageFile(file: string): boolean {
  const ext = extname(file).toLowerCase()
  return ext === '.png' || ext === '.jpg' || ext === '.jpeg'
}
