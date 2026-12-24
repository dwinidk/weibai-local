import { ipcMain, type BrowserWindow } from 'electron'
import { monthRange } from '../shared/time'
import type {
  Attachment,
  CreateTodoInput,
  Todo,
  TodoChangesEvent,
  TodoDayPayload,
  TodoListQuery,
  TodoOverview,
  TodoQueryResult,
  TodoRangePayload,
  TodoSearchPayload,
  TodoStatus,
  UpdateTodoPatch
} from '../shared/todo'
import {
  MAX_ATTACHMENTS,
  importAttachmentUploads,
  removeImportedAttachments,
  type AttachmentUpload
} from '../core/attachments'
import { TodoValidationError } from '../core/errors'
import type { TodoStore } from '../core/store'
import { localTimezoneName } from './mcp/tools'

export interface TodoIpcHandle {
  dispose(): void
}

export function registerTodoIpc(
  store: TodoStore,
  getWindow: () => BrowserWindow | null
): TodoIpcHandle {
  const assertSender = (sender: Electron.WebContents): void => {
    const win = getWindow()
    if (!win || win.isDestroyed() || sender !== win.webContents) {
      throw new Error('未授权的数据请求')
    }
  }

  ipcMain.handle('todos:get-day', (event, day: unknown): TodoDayPayload => {
    assertSender(event.sender)
    if (typeof day !== 'string') {
      throw new Error('day 参数必须是 YYYY-MM-DD 字符串')
    }
    return store.getDayPayload(day)
  })

  ipcMain.handle('todos:get-month', (event, args: unknown): TodoRangePayload => {
    assertSender(event.sender)
    const { year, month } = parseMonthArgs(args)
    const { from, to } = monthRange(year, month)
    return store.getRangePayload(from, to)
  })

  ipcMain.handle('todos:search', (event, query: unknown): TodoSearchPayload => {
    assertSender(event.sender)
    if (typeof query !== 'string') {
      throw new Error('query 参数必须是字符串')
    }
    const keyword = query.trim()
    return {
      query: keyword,
      now: Date.now(),
      revision: store.currentRevision(),
      todos: keyword ? store.search(keyword) : []
    }
  })

  ipcMain.handle('todos:overview', (event): TodoOverview => {
    assertSender(event.sender)
    return store.overview(Date.now(), localTimezoneName())
  })

  ipcMain.handle('todos:list-trash', (event): Todo[] => {
    assertSender(event.sender)
    return store.list({ view: 'trash' })
  })

  ipcMain.handle('todos:query', (event, query: unknown): TodoQueryResult => {
    assertSender(event.sender)
    if (!isRecord(query)) throw new Error('查询参数格式不正确')
    return store.queryTodos(query as TodoListQuery)
  })

  ipcMain.handle('todos:create', async (event, args: unknown): Promise<Todo> => {
    assertSender(event.sender)
    const { input, uploads } = parseCreateArgs(args)
    const kept = existingAttachments(input)
    if (kept.length + uploads.length > MAX_ATTACHMENTS) {
      throw new TodoValidationError('最多 ' + MAX_ATTACHMENTS + ' 张附件')
    }
    const imported = uploads.length > 0 ? await importAttachmentUploads(store, uploads) : []
    let committed = false
    try {
      const nextInput = (
        imported.length > 0
          ? { ...(input as unknown as Record<string, unknown>), attachments: [...kept, ...imported] }
          : input
      ) as unknown as CreateTodoInput
      const todo = await store.create(nextInput)
      committed = true
      return todo
    } catch (err) {
      if (!committed && imported.length > 0) {
        await removeImportedAttachments(store, imported)
      }
      throw err
    }
  })

  ipcMain.handle('todos:update', async (event, args: unknown): Promise<Todo> => {
    assertSender(event.sender)
    if (!isRecord(args)) throw new Error('更新参数格式不正确')
    const id = requireId(args.id)
    if (!isRecord(args.patch)) throw new Error('更新参数格式不正确')
    const patch = args.patch as UpdateTodoPatch
    const expectedVersion = parseExpectedVersion(args.expectedVersion)
    const uploads = parseUploads(args.uploads)
    const existing = (patch as Record<string, unknown>).attachments
    const kept = Array.isArray(existing)
      ? (existing as Attachment[])
      : store.get(id)?.attachments ?? []
    if (kept.length + uploads.length > MAX_ATTACHMENTS) {
      throw new TodoValidationError('最多 ' + MAX_ATTACHMENTS + ' 张附件')
    }
    const imported = uploads.length > 0 ? await importAttachmentUploads(store, uploads) : []
    let committed = false
    try {
      const finalPatch: UpdateTodoPatch =
        imported.length > 0 ? { ...patch, attachments: [...kept, ...imported] } : patch
      const todo = await store.update(id, finalPatch, { expectedVersion })
      committed = true
      return todo
    } catch (err) {
      if (!committed && imported.length > 0) {
        await removeImportedAttachments(store, imported)
      }
      throw err
    }
  })

  ipcMain.handle('todos:delete', (event, id: unknown): Promise<boolean> => {
    assertSender(event.sender)
    return store.delete(requireId(id))
  })

  ipcMain.handle('todos:restore', (event, id: unknown): Promise<boolean> => {
    assertSender(event.sender)
    return store.restore(requireId(id))
  })

  ipcMain.handle('todos:purge', (event, id: unknown): Promise<boolean> => {
    assertSender(event.sender)
    return store.purge(requireId(id))
  })

  ipcMain.handle('todos:set-status', async (event, args: unknown): Promise<Todo> => {
    assertSender(event.sender)
    if (typeof args !== 'object' || args === null) {
      throw new Error('状态参数格式不正确')
    }
    const { id, status } = args as Record<string, unknown>
    if (typeof id !== 'string' || id === '') {
      throw new Error('待办 id 不正确')
    }
    if (status !== 'pending' && status !== 'done' && status !== 'cancelled') {
      throw new Error('状态不合法')
    }
    const expectedVersion = parseExpectedVersion((args as Record<string, unknown>).expectedVersion)
    return store.setStatus(id, status as TodoStatus, { expectedVersion })
  })

  const unsubscribe = store.subscribe((changes, revision) => {
    const win = getWindow()
    if (!win || win.isDestroyed()) return
    const payload: TodoChangesEvent = { revision, changes }
    win.webContents.send('todos:changed', payload)
  })

  return {
    dispose() {
      unsubscribe()
      ipcMain.removeHandler('todos:get-day')
      ipcMain.removeHandler('todos:get-month')
      ipcMain.removeHandler('todos:search')
      ipcMain.removeHandler('todos:overview')
      ipcMain.removeHandler('todos:list-trash')
      ipcMain.removeHandler('todos:query')
      ipcMain.removeHandler('todos:create')
      ipcMain.removeHandler('todos:update')
      ipcMain.removeHandler('todos:delete')
      ipcMain.removeHandler('todos:restore')
      ipcMain.removeHandler('todos:purge')
      ipcMain.removeHandler('todos:set-status')
    }
  }
}

function parseCreateArgs(value: unknown): { input: CreateTodoInput; uploads: AttachmentUpload[] } {
  if (!isRecord(value)) throw new Error('待办参数格式不正确')
  if ('input' in value) {
    if (!isRecord(value.input)) throw new Error('待办参数格式不正确')
    return {
      input: value.input as unknown as CreateTodoInput,
      uploads: parseUploads(value.uploads)
    }
  }
  return { input: value as unknown as CreateTodoInput, uploads: [] }
}

function existingAttachments(input: CreateTodoInput): Attachment[] {
  const value = (input as unknown as Record<string, unknown>).attachments
  return Array.isArray(value) ? (value as Attachment[]) : []
}

function parseUploads(value: unknown): AttachmentUpload[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error('附件参数格式不正确')
  if (value.length > MAX_ATTACHMENTS) {
    throw new TodoValidationError('最多 ' + MAX_ATTACHMENTS + ' 张附件')
  }
  return value.map((item) => {
    if (!isRecord(item)) throw new Error('附件参数格式不正确')
    if (typeof item.name !== 'string' || item.name.length === 0 || item.name.length > 255) {
      throw new Error('附件名称不正确')
    }
    const data = toUint8Array(item.data)
    if (!data) throw new Error('附件数据不正确')
    return { name: item.name, data }
  })
}

function toUint8Array(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  }
  return null
}

function parseExpectedVersion(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new Error('expectedVersion 需要是正整数')
  }
  return value
}

function requireId(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 128) {
    throw new Error('待办 id 不正确')
  }
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseMonthArgs(value: unknown): { year: number; month: number } {
  if (!isRecord(value)) {
    throw new Error('月份参数格式不正确')
  }
  const year = Number(value.year)
  const month = Number(value.month)
  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    throw new Error('月份参数格式不正确')
  }
  return { year, month }
}
