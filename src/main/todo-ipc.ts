import { ipcMain, type BrowserWindow } from 'electron'
import { monthRange } from '../shared/time'
import type {
  CreateTodoInput,
  Todo,
  TodoChangesEvent,
  TodoDayPayload,
  TodoRangePayload,
  TodoSearchPayload,
  TodoStatus
} from '../shared/todo'
import type { TodoStore } from './data/store'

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

  ipcMain.handle('todos:create', (event, input: unknown): Promise<Todo> => {
    assertSender(event.sender)
    return store.create(input as CreateTodoInput)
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
    return store.setStatus(id, status as TodoStatus)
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
      ipcMain.removeHandler('todos:create')
      ipcMain.removeHandler('todos:set-status')
    }
  }
}

function parseMonthArgs(value: unknown): { year: number; month: number } {
  if (typeof value !== 'object' || value === null) {
    throw new Error('月份参数格式不正确')
  }
  const record = value as Record<string, unknown>
  const year = Number(record.year)
  const month = Number(record.month)
  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    throw new Error('月份参数格式不正确')
  }
  return { year, month }
}