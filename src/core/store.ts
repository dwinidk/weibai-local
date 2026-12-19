import { randomUUID } from 'node:crypto'
import { watch, type FSWatcher } from 'node:fs'
import { mkdir, readFile, rename, stat, unlink } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { anchorTime, sortByAnchor } from '../shared/derive'
import { dayRange } from '../shared/time'
import type { TodoChange, TodoDayPayload, TodoRangePayload } from '../shared/todo'
import { atomicWriteJson } from './atomic'
import { TodoNotFoundError, TodoValidationError } from './errors'
import { withFileLock } from './file-lock'
import {
  createTodoInputSchema,
  dataFileSchema,
  formatZodIssues,
  todoSchema,
  todoStatusSchema,
  updateTodoPatchSchema,
  type CreateTodoInput,
  type Todo,
  type TodoStatus,
  type UpdateTodoPatch
} from './schema'

export interface TodoQuery {
  from?: number
  to?: number
  status?: TodoStatus
  keyword?: string
}

export interface StoreInitResult {
  recoveredFromBackup: boolean
  quarantinedFile?: string
}

export type TodoStoreListener = (changes: readonly TodoChange[], revision: number) => void

type ReadResult =
  | { status: 'ok'; todos: Todo[] }
  | { status: 'missing' }
  | { status: 'invalid'; detail: string }

export class TodoStore {
  readonly dataDir: string
  readonly filePath: string
  readonly backupPath: string
  readonly imagesDir: string

  private todos: Todo[] = []
  private hasPreviousState = false
  private revision = 0
  private queue: Promise<unknown> = Promise.resolve()
  private readonly listeners = new Set<TodoStoreListener>()
  private readonly lockPath: string
  private loadedMtimeMs = 0
  private watcher: FSWatcher | null = null
  private watchTimer: NodeJS.Timeout | null = null
  private disposed = false

  constructor(dataDir: string) {
    this.dataDir = resolve(dataDir)
    this.filePath = join(this.dataDir, 'todos.json')
    this.backupPath = `${this.filePath}.bak`
    this.imagesDir = join(this.dataDir, 'images')
    this.lockPath = join(this.dataDir, '.weibai-todos.lock')
  }

  async init(): Promise<StoreInitResult> {
    await mkdir(this.dataDir, { recursive: true })
    await mkdir(this.imagesDir, { recursive: true })

    const main = await this.readDataFile(this.filePath)
    if (main.status === 'ok') {
      this.todos = main.todos
      this.hasPreviousState = true
      this.loadedMtimeMs = await stat(this.filePath).then((info) => info.mtimeMs).catch(() => 0)
      return { recoveredFromBackup: false }
    }

    const backup = await this.readDataFile(this.backupPath)
    if (backup.status === 'ok') {
      this.todos = backup.todos
      this.hasPreviousState = true
      console.warn(`[store] 主数据文件不可用（${describeReadFailure(main)}），已回退到备份`)
      return { recoveredFromBackup: true }
    }

    let quarantinedFile: string | undefined
    if (main.status === 'invalid') {
      const target = `${this.filePath}.corrupt-${Date.now()}`
      try {
        await rename(this.filePath, target)
        quarantinedFile = target
        console.error(`[store] 数据文件损坏（${main.detail}），已隔离到 ${target}`)
      } catch (err) {
        console.error('[store] 隔离损坏数据文件失败', err)
      }
    }
    return { recoveredFromBackup: false, quarantinedFile }
  }

  /** 监听外部进程（例如 DSH 插件或外部脚本）写入，并把增量变化通知给订阅方。 */
  startWatching(): void {
    if (this.watcher || this.disposed) return
    try {
      this.watcher = watch(this.dataDir, (_event, filename) => {
        if (!filename || filename.toString() !== 'todos.json') return
        if (this.watchTimer) clearTimeout(this.watchTimer)
        this.watchTimer = setTimeout(() => {
          this.watchTimer = null
          void this.runExclusive(async () => {
            await withFileLock(this.lockPath, () => this.syncFromDisk())
          }).catch((err: unknown) => console.warn('[store] 同步外部待办变更失败', err))
        }, 120)
      })
      this.watcher.on('error', (err) => console.warn('[store] 待办目录监听异常', err))
    } catch (err) {
      console.warn('[store] 无法监听待办文件，外部修改可能需要重新加载', err)
    }
  }

  async dispose(): Promise<void> {
    this.disposed = true
    if (this.watchTimer) {
      clearTimeout(this.watchTimer)
      this.watchTimer = null
    }
    this.watcher?.close()
    this.watcher = null
    await this.queue.catch(() => undefined)
    this.listeners.clear()
  }

  get(id: string): Todo | undefined {
    return this.todos.find((todo) => todo.id === id)
  }

  list(query: TodoQuery = {}): Todo[] {
    const keyword = query.keyword?.trim().toLowerCase()
    const result = this.todos.filter((todo) => {
      if (query.status !== undefined && todo.status !== query.status) return false
      if (query.from !== undefined || query.to !== undefined) {
        const anchor = anchorTime(todo)
        if (query.from !== undefined && anchor < query.from) return false
        if (query.to !== undefined && anchor >= query.to) return false
      }
      if (keyword) {
        const haystack = `${todo.title}\n${todo.description}`.toLowerCase()
        if (!haystack.includes(keyword)) return false
      }
      return true
    })
    return sortByAnchor(result)
  }

  getDayPayload(day: string): TodoDayPayload {
    const { from, to } = dayRange(day)
    const todos = this.todos.filter((todo) => {
      const anchor = anchorTime(todo)
      return anchor >= from && anchor < to
    })
    return {
      dayKey: day,
      from,
      to,
      now: Date.now(),
      revision: this.revision,
      todos: sortByAnchor(todos)
    }
  }

  getRangePayload(from: number, to: number): TodoRangePayload {
    const todos = this.todos.filter((todo) => {
      const anchor = anchorTime(todo)
      return anchor >= from && anchor < to
    })
    return {
      from,
      to,
      now: Date.now(),
      revision: this.revision,
      todos: sortByAnchor(todos)
    }
  }

  search(keyword: string): Todo[] {
    const trimmed = keyword.trim()
    return trimmed ? this.list({ keyword: trimmed }) : []
  }

  currentRevision(): number {
    return this.revision
  }

  subscribe(listener: TodoStoreListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async create(input: CreateTodoInput): Promise<Todo> {
    const parsed = createTodoInputSchema.safeParse(input)
    if (!parsed.success) {
      throw new TodoValidationError(formatZodIssues(parsed.error))
    }
    const data = parsed.data
    const now = Date.now()
    const base = {
      id: randomUUID(),
      title: data.title,
      description: data.description ?? '',
      status: 'pending' as const,
      attachments: data.attachments ?? [],
      source: data.source ?? 'manual',
      createdAt: now,
      updatedAt: now
    }
    const candidate: Todo =
      data.kind === 'event'
        ? { ...base, kind: 'event', startAt: data.startAt, endAt: data.endAt }
        : { ...base, kind: 'task', dueAt: data.dueAt }

    return this.runWrite(async () => {
      await this.commit([...this.todos, candidate])
      return candidate
    })
  }

  async update(id: string, patch: UpdateTodoPatch): Promise<Todo> {
    const parsedPatch = updateTodoPatchSchema.safeParse(patch)
    if (!parsedPatch.success) {
      throw new TodoValidationError(formatZodIssues(parsedPatch.error))
    }
    const cleanPatch = stripUndefined(parsedPatch.data)

    return this.runWrite(async () => {
      const index = this.todos.findIndex((todo) => todo.id === id)
      if (index === -1) throw new TodoNotFoundError(id)
      const current = this.todos[index]!
      if (
        current.kind === 'task' &&
        (cleanPatch.startAt !== undefined || cleanPatch.endAt !== undefined)
      ) {
        throw new TodoValidationError('任务是截止时间模型，不支持开始/结束时间')
      }
      if (current.kind === 'event' && cleanPatch.dueAt !== undefined) {
        throw new TodoValidationError('事件不支持截止时间')
      }

      const merged = todoSchema.safeParse({ ...current, ...cleanPatch, updatedAt: Date.now() })
      if (!merged.success) {
        throw new TodoValidationError(formatZodIssues(merged.error))
      }
      const nextTodo = merged.data
      const nextTodos = [...this.todos]
      nextTodos[index] = nextTodo

      await this.commit(nextTodos)

      const removed = current.attachments.filter(
        (attachment) => !nextTodo.attachments.some((kept) => kept.file === attachment.file)
      )
      for (const attachment of removed) {
        await this.removeAttachmentFile(attachment.file)
      }
      return nextTodo
    })
  }

  async setStatus(id: string, status: TodoStatus): Promise<Todo> {
    const parsed = todoStatusSchema.safeParse(status)
    if (!parsed.success) {
      throw new TodoValidationError(`状态不合法: ${String(status)}`)
    }
    return this.update(id, { status: parsed.data })
  }

  async delete(id: string): Promise<boolean> {
    return this.runWrite(async () => {
      const target = this.todos.find((todo) => todo.id === id)
      if (!target) return false
      await this.commit(this.todos.filter((todo) => todo.id !== id))
      for (const attachment of target.attachments) {
        await this.removeAttachmentFile(attachment.file)
      }
      return true
    })
  }

  async replaceAll(todos: readonly Todo[]): Promise<void> {
    const validated = dataFileSchema.safeParse({ version: 1, todos })
    if (!validated.success) {
      throw new TodoValidationError(formatZodIssues(validated.error))
    }
    await this.runWrite(async () => {
      await this.commit(validated.data.todos)
    })
  }

  attachmentPath(file: string): string {
    const absolute = resolve(this.dataDir, file)
    const root = resolve(this.imagesDir)
    const rel = relative(root, absolute)
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
      throw new Error(`附件不在图片目录内: ${file}`)
    }
    return absolute
  }

  private async readDataFile(file: string): Promise<ReadResult> {
    let raw: string
    try {
      raw = await readFile(file, 'utf8')
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { status: 'missing' }
      return { status: 'invalid', detail: String(err) }
    }
    if (raw.trim() === '') return { status: 'invalid', detail: '文件为空' }

    let json: unknown
    try {
      json = JSON.parse(raw)
    } catch {
      return { status: 'invalid', detail: 'JSON 解析失败' }
    }
    const parsed = dataFileSchema.safeParse(json)
    if (!parsed.success) return { status: 'invalid', detail: formatZodIssues(parsed.error) }
    return { status: 'ok', todos: parsed.data.todos }
  }

  private async commit(nextTodos: Todo[]): Promise<void> {
    const changedAt = Date.now()
    const changes = diffTodos(this.todos, nextTodos, changedAt)
    if (this.hasPreviousState) {
      await atomicWriteJson(this.backupPath, { version: 1, todos: this.todos })
    }
    await atomicWriteJson(this.filePath, { version: 1, todos: nextTodos })
    this.loadedMtimeMs = await stat(this.filePath).then((info) => info.mtimeMs).catch(() => 0)
    this.todos = nextTodos
    this.hasPreviousState = true
    this.revision += 1
    this.emit(changes)
  }

  private emit(changes: readonly TodoChange[]): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(changes, this.revision)
      } catch (err) {
        console.error('[store] 变更监听器异常', err)
      }
    }
  }

  private runWrite<T>(task: () => Promise<T>): Promise<T> {
    return this.runExclusive(() =>
      withFileLock(this.lockPath, async () => {
        if (this.disposed) throw new Error('待办存储已关闭')
        await this.syncFromDisk()
        return task()
      })
    )
  }

  private async syncFromDisk(): Promise<boolean> {
    const mtimeMs = await stat(this.filePath).then((info) => info.mtimeMs).catch(() => null)
    if (mtimeMs === null || mtimeMs === this.loadedMtimeMs) return false
    const result = await this.readDataFile(this.filePath)
    if (result.status !== 'ok') return false
    const previous = this.todos
    this.todos = result.todos
    this.loadedMtimeMs = mtimeMs
    this.hasPreviousState = true
    const changes = diffTodos(previous, result.todos, Date.now())
    if (changes.length > 0) {
      this.revision += 1
      this.emit(changes)
    }
    return true
  }

  private runExclusive<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.then(
      () => undefined,
      () => undefined
    )
    return run
  }

  private async removeAttachmentFile(file: string): Promise<void> {
    try {
      await unlink(this.attachmentPath(file))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error(`[store] 删除附件文件失败: ${file}`, err)
      }
    }
  }
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  const result: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) result[key] = entry
  }
  return result as Partial<T>
}

function diffTodos(prev: readonly Todo[], next: readonly Todo[], changedAt: number): TodoChange[] {
  const prevById = new Map(prev.map((todo) => [todo.id, todo]))
  const nextIds = new Set(next.map((todo) => todo.id))
  const changes: TodoChange[] = []
  for (const todo of next) {
    const before = prevById.get(todo.id)
    if (!before) changes.push({ type: 'created', todo, changedAt })
    else if (before !== todo) changes.push({ type: 'updated', todo, changedAt })
  }
  for (const todo of prev) {
    if (!nextIds.has(todo.id)) changes.push({ type: 'deleted', todoId: todo.id, changedAt })
  }
  return changes
}

function describeReadFailure(result: Exclude<ReadResult, { status: 'ok' }>): string {
  return result.status === 'missing' ? '文件缺失' : result.detail
}