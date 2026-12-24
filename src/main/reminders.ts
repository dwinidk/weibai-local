import { Notification } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { atomicWriteJson } from '../core/atomic'
import type { TodoStore } from '../core/store'
import { collectDueReminders, type DueReminder } from '../shared/reminders'

const POLL_INTERVAL_MS = 15_000
const STARTUP_GRACE_MS = 5 * 60_000
const STATE_VERSION = 1

interface FiredState {
  version: number
  fired: Record<string, true>
}

export interface ReminderServiceOptions {
  store: TodoStore
  dataDir: string
  getWindow: () => Electron.BrowserWindow | null
}

/** 应用运行期间的本地单次提醒。关闭应用后不会触发，也不做开机自启。 */
export class ReminderService {
  private readonly store: TodoStore
  private readonly getWindow: () => Electron.BrowserWindow | null
  private readonly statePath: string
  private fired: Record<string, true> = {}
  private timer: NodeJS.Timeout | null = null
  private startedAt = Date.now()
  private disposed = false
  private loaded = false

  constructor(options: ReminderServiceOptions) {
    this.store = options.store
    this.getWindow = options.getWindow
    this.statePath = join(options.dataDir, 'reminder-state.json')
  }

  start(): void {
    if (this.timer || this.disposed) return
    this.startedAt = Date.now()
    void this.loadState().then(() => this.check(true))
    this.timer = setInterval(() => {
      void this.check(false)
    }, POLL_INTERVAL_MS)
  }

  dispose(): void {
    this.disposed = true
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  private async loadState(): Promise<void> {
    try {
      const parsed = JSON.parse(await readFile(this.statePath, 'utf8')) as Partial<FiredState>
      if (parsed.version === STATE_VERSION && parsed.fired && typeof parsed.fired === 'object') {
        this.fired = { ...parsed.fired }
      }
    } catch {
      // 首次运行或状态损坏时从空状态开始。
    }
    this.loaded = true
  }

  private async check(initial: boolean): Promise<void> {
    if (this.disposed || !this.loaded) return
    const now = Date.now()
    const open = this.store.list({ view: 'open', now })
    const due = collectDueReminders(
      open,
      now,
      this.fired,
      initial ? this.startedAt - STARTUP_GRACE_MS : undefined
    )
    if (due.length === 0) return
    for (const item of due) this.fired[item.key] = true
    await this.persistState()
    for (const item of due) this.notify(item)
  }

  private notify(item: DueReminder): void {
    if (!Notification.isSupported()) return
    const todo = item.todo
    const body = todo.description.trim()
      ? todo.description.trim().slice(0, 160)
      : todo.kind === 'task'
        ? '待办提醒到点了'
        : '日程提醒到点了'
    const notification = new Notification({
      title: '未白提醒 · ' + todo.title,
      body
    })
    notification.on('click', () => {
      const win = this.getWindow()
      if (!win || win.isDestroyed()) return
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    })
    notification.show()
  }

  private async persistState(): Promise<void> {
    const activeKeys = new Set<string>()
    for (const todo of this.store.list({ includeDeleted: false })) {
      if (todo.remindAt !== undefined) activeKeys.add(todo.id + ':' + todo.remindAt)
    }
    for (const key of Object.keys(this.fired)) {
      if (!activeKeys.has(key)) delete this.fired[key]
    }
    const payload: FiredState = { version: STATE_VERSION, fired: this.fired }
    await atomicWriteJson(this.statePath, payload).catch((err: unknown) => {
      console.error('[reminders] 保存提醒状态失败', err)
    })
  }
}
