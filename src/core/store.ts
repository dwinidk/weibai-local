import { randomUUID } from 'node:crypto'
import { watch, type FSWatcher } from 'node:fs'
import { mkdir, readFile, rename, stat, unlink } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { anchorTime, sortByAnchor } from '../shared/derive'
import { nextRecurrenceTime } from '../shared/recurrence'
import { dayKey, dayRange } from '../shared/time'
import type {
  TodoChange,
  TodoDayPayload,
  TodoListQuery,
  TodoOverview,
  TodoQueryResult,
  TodoRangePayload,
  TodoSort,
  TodoSortOrder,
  TodoView
} from '../shared/todo'
import { atomicWriteJson } from './atomic'
import {
  TodoConflictError,
  TodoNotFoundError,
  TodoValidationError
} from './errors'
import { withFileLock } from './file-lock'
import {
  createTodoInputSchema,
  dataFileSchema,
  formatZodIssues,
  todoSchema,
  todoStatusSchema,
  updateTodoPatchSchema,
  type CreateTodoInput,
  type TaskTodo,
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

export interface TodoUpdateOptions {
  expectedVersion?: number
}

export interface StoreInitResult {
  recoveredFromBackup: boolean
  quarantinedFile?: string
}

export interface BatchCreateItemResult {
  todo: Todo
  created: boolean
}

export interface BatchCreateResult {
  items: BatchCreateItemResult[]
  createdCount: number
  deduplicatedCount: number
}

export type TodoStoreListener = (changes: readonly TodoChange[], revision: number) => void

const DATA_VERSION = 2 as const
const DEFAULT_QUERY_LIMIT = 50
const MAX_QUERY_LIMIT = 200
const DEFAULT_TIMEZONE = 'Local'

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
    this.backupPath = join(this.dataDir, 'todos.json.bak')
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
      console.warn('[store] 主数据文件不可用（' + describeReadFailure(main) + '），已回退到备份')
      return { recoveredFromBackup: true }
    }

    let quarantinedFile: string | undefined
    if (main.status === 'invalid') {
      const target = this.filePath + '.corrupt-' + Date.now()
      try {
        await rename(this.filePath, target)
        quarantinedFile = target
        console.error('[store] 数据文件损坏（' + main.detail + '），已隔离到 ' + target)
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

  findByIdempotencyKey(key: string): Todo | undefined {
    return this.todos.find((todo) => todo.idempotencyKey === key)
  }

  /** 返回全部匹配项（不分页）；需要总数/分页时用 queryTodos。 */
  list(query: TodoListQuery = {}): Todo[] {
    return this.filterAndSort(query, query.now ?? Date.now())
  }

  queryTodos(query: TodoListQuery = {}): TodoQueryResult {
    const now = query.now ?? Date.now()
    const matched = this.filterAndSort(query, now)
    const total = matched.length
    const offset = parseCursor(query.cursor)
    const limit =
      query.limit === undefined
        ? DEFAULT_QUERY_LIMIT
        : Math.min(MAX_QUERY_LIMIT, Math.max(1, Math.trunc(query.limit)))
    const todos = matched.slice(offset, offset + limit)
    const nextOffset = offset + todos.length
    const hasMore = nextOffset < total
    return {
      todos,
      total,
      hasMore,
      nextCursor: hasMore ? String(nextOffset) : null
    }
  }

  overview(now: number = Date.now(), timezone: string = DEFAULT_TIMEZONE): TodoOverview {
    const active = this.todos.filter((todo) => todo.deletedAt === undefined)
    const { from: todayFrom, to: todayTo } = dayRange(dayKey(now))
    const weekStart = startOfNaturalWeek(now)
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 7)
    let inbox = 0
    let today = 0
    let upcoming = 0
    let overdue = 0
    let open = 0
    let completedThisWeek = 0
    for (const todo of active) {
      if (todo.status === 'pending') {
        open += 1
        if (todo.kind === 'task') {
          if (todo.scheduledFor === undefined && todo.dueAt === undefined) inbox += 1
          if (todo.dueAt !== undefined && todo.dueAt < now) overdue += 1
        }
        const anchor = anchorTime(todo)
        if (anchor !== null && anchor >= todayFrom && anchor < todayTo) today += 1
        if (anchor !== null && anchor >= todayTo) upcoming += 1
      }
      if (
        todo.status === 'done' &&
        todo.completedAt !== undefined &&
        todo.completedAt >= weekStart &&
        todo.completedAt < weekEnd.getTime()
      ) {
        completedThisWeek += 1
      }
    }
    return {
      now,
      timezone,
      inbox,
      today,
      upcoming,
      overdue,
      open,
      completedThisWeek,
      trash: this.todos.filter((todo) => todo.deletedAt !== undefined).length
    }
  }

  getDayPayload(day: string): TodoDayPayload {
    const { from, to } = dayRange(day)
    const todos = this.todos.filter((todo) => {
      if (todo.deletedAt !== undefined) return false
      const anchor = anchorTime(todo)
      return anchor !== null && anchor >= from && anchor < to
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
      if (todo.deletedAt !== undefined) return false
      const anchor = anchorTime(todo)
      return anchor !== null && anchor >= from && anchor < to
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
    const data = parsed.data as CreateTodoInput
    const now = Date.now()

    return this.runWrite(async () => {
      if (data.idempotencyKey) {
        const existing = this.todos.find((todo) => todo.idempotencyKey === data.idempotencyKey)
        if (existing) return existing
      }
      if (data.parentId !== undefined) this.assertParent(data.parentId, data.kind, undefined)
      const created = buildNewTodo(data, now)
      await this.commit([...this.todos, created])
      return created
    })
  }

  /**
   * 原子批量创建：任意一项校验失败则整批不落盘。
   * 已存在的 idempotencyKey 会返回原任务并标记 created=false；同批重复键也只创建一次。
   */
  async batchCreate(inputs: readonly CreateTodoInput[]): Promise<BatchCreateResult> {
    if (!Array.isArray(inputs) || inputs.length === 0) {
      throw new TodoValidationError('待办列表不能为空')
    }
    if (inputs.length > 50) {
      throw new TodoValidationError('单次最多批量创建 50 条待办')
    }
    const parsedInputs = inputs.map((input, index) => {
      const parsed = createTodoInputSchema.safeParse(input)
      if (!parsed.success) {
        throw new TodoValidationError('第 ' + (index + 1) + ' 项：' + formatZodIssues(parsed.error))
      }
      return parsed.data as CreateTodoInput
    })

    return this.runWrite(async () => {
      const now = Date.now()
      const nextTodos = [...this.todos]
      const byKey = new Map<string, Todo>()
      for (const todo of nextTodos) {
        if (todo.idempotencyKey) byKey.set(todo.idempotencyKey, todo)
      }
      const items: BatchCreateItemResult[] = []
      let createdCount = 0
      let deduplicatedCount = 0
      for (const data of parsedInputs) {
        if (data.idempotencyKey) {
          const existing = byKey.get(data.idempotencyKey)
          if (existing) {
            items.push({ todo: existing, created: false })
            deduplicatedCount += 1
            continue
          }
        }
        if (data.parentId !== undefined) this.assertParent(data.parentId, data.kind, undefined)
        const created = buildNewTodo(data, now)
        nextTodos.push(created)
        if (created.idempotencyKey) byKey.set(created.idempotencyKey, created)
        items.push({ todo: created, created: true })
        createdCount += 1
      }
      if (createdCount > 0) await this.commit(nextTodos)
      return { items, createdCount, deduplicatedCount }
    })
  }

  async update(
    id: string,
    patch: UpdateTodoPatch,
    options: TodoUpdateOptions = {}
  ): Promise<Todo> {
    const parsedPatch = updateTodoPatchSchema.safeParse(patch)
    if (!parsedPatch.success) {
      throw new TodoValidationError(formatZodIssues(parsedPatch.error))
    }
    const incoming = parsedPatch.data as Record<string, unknown>
    const cleanPatch: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(incoming)) {
      if (value !== undefined) cleanPatch[key] = value
    }

    return this.runWrite(async () => {
      const index = this.todos.findIndex((todo) => todo.id === id)
      if (index === -1) throw new TodoNotFoundError(id)
      const current = this.todos[index]!
      if (current.deletedAt !== undefined) {
        throw new TodoValidationError('回收站中的待办不能修改，请先恢复')
      }
      if (options.expectedVersion !== undefined && options.expectedVersion !== current.version) {
        throw new TodoConflictError(
          '待办已被其他窗口或 AI 修改，请读取最新版本后重试',
          current
        )
      }
      if (
        current.kind === 'task' &&
        (cleanPatch.startAt !== undefined || cleanPatch.endAt !== undefined)
      ) {
        throw new TodoValidationError('任务是计划/截止时间模型，不支持开始/结束时间')
      }
      if (current.kind === 'event') {
        if (cleanPatch.dueAt !== undefined || cleanPatch.scheduledFor !== undefined) {
          throw new TodoValidationError('事件不支持计划时间或截止时间')
        }
        if (cleanPatch.recurrence !== undefined) {
          throw new TodoValidationError('事件不支持重复规则')
        }
        if (cleanPatch.parentId !== undefined && cleanPatch.parentId !== null) {
          throw new TodoValidationError('事件不能作为子任务')
        }
      }

      const merged: Record<string, unknown> = { ...current, ...cleanPatch }
      // null 表示清空可选字段。
      for (const key of [
        'scheduledFor',
        'scheduledAllDay',
        'dueAt',
        'dueAllDay',
        'recurrence',
        'remindAt',
        'parentId',
        'noteId'
      ]) {
        if (merged[key] === null) delete merged[key]
      }
      if (merged.scheduledFor === undefined) delete merged.scheduledAllDay
      if (merged.dueAt === undefined) delete merged.dueAllDay

      const now = Date.now()
      if (cleanPatch.status !== undefined) {
        const nextStatus = cleanPatch.status as TodoStatus
        if (nextStatus === 'done' && current.status !== 'done') merged.completedAt = now
        if (nextStatus !== 'done') delete merged.completedAt
      }
      merged.updatedAt = now
      merged.version = current.version + 1

      if (
        merged.kind === 'task' &&
        cleanPatch.parentId !== undefined &&
        merged.parentId !== undefined
      ) {
        this.assertParent(String(merged.parentId), 'task', id)
      }
      const validated = todoSchema.safeParse(merged)
      if (!validated.success) {
        throw new TodoValidationError(formatZodIssues(validated.error))
      }
      const nextTodo = validated.data
      const nextTodos = [...this.todos]
      nextTodos[index] = nextTodo
      if (
        cleanPatch.status === 'done' &&
        current.status !== 'done' &&
        nextTodo.kind === 'task'
      ) {
        const generated = buildNextRecurringTodo(nextTodo, now)
        if (generated) nextTodos.push(generated)
      }
      await this.commit(nextTodos)

      if (current.attachments.length > 0) {
        const removed = current.attachments.filter(
          (attachment) => !nextTodo.attachments.some((kept) => kept.file === attachment.file)
        )
        for (const attachment of removed) {
          await this.removeAttachmentFile(attachment.file)
        }
      }
      return nextTodo
    })
  }

  async setStatus(
    id: string,
    status: TodoStatus,
    options: TodoUpdateOptions = {}
  ): Promise<Todo> {
    const parsed = todoStatusSchema.safeParse(status)
    if (!parsed.success) {
      throw new TodoValidationError('状态不合法: ' + String(status))
    }
    return this.update(id, { status: parsed.data }, options)
  }

  /** 软删除：移入回收站，保留附件与数据，可 restore。 */
  async delete(id: string): Promise<boolean> {
    return this.runWrite(async () => {
      const todo = this.todos.find((item) => item.id === id)
      if (!todo) return false
      if (todo.deletedAt !== undefined) return true
      const now = Date.now()
      const next: Todo = { ...todo, deletedAt: now, updatedAt: now, version: todo.version + 1 }
      await this.commit(this.todos.map((item) => (item.id === id ? next : item)))
      return true
    })
  }

  async restore(id: string): Promise<boolean> {
    return this.runWrite(async () => {
      const todo = this.todos.find((item) => item.id === id)
      if (!todo) return false
      if (todo.deletedAt === undefined) return true
      const now = Date.now()
      const next = { ...todo, updatedAt: now, version: todo.version + 1 }
      delete next.deletedAt
      await this.commit(this.todos.map((item) => (item.id === id ? next : item)))
      return true
    })
  }

  /** 永久删除：仅从回收站彻底移除时使用，同时清理附件文件。 */
  async purge(id: string): Promise<boolean> {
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
    const validated = dataFileSchema.safeParse({ version: DATA_VERSION, todos })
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
      throw new Error('附件不在图片目录内: ' + file)
    }
    return absolute
  }

  private filterAndSort(query: TodoListQuery, now: number): Todo[] {
    const keyword = query.keyword?.trim().toLowerCase() ?? ''
    const { from: todayFrom, to: todayTo } = dayRange(dayKey(now))
    const view = query.view
    const includeDeleted = query.includeDeleted === true
    const filtered = this.todos.filter((todo) => {
      const deleted = todo.deletedAt !== undefined
      if (view === 'trash') {
        if (!deleted) return false
      } else if (view !== undefined) {
        if (deleted) return false
      } else if (!includeDeleted && deleted) {
        return false
      }
      if (view !== undefined && view !== 'trash' && !matchesView(todo, view, now, todayFrom, todayTo)) {
        return false
      }
      if (query.status !== undefined && todo.status !== query.status) return false
      if (query.priority !== undefined && todo.priority !== query.priority) return false
      if (query.priorities !== undefined && !query.priorities.includes(todo.priority)) return false
      if (query.parentId !== undefined && todo.parentId !== query.parentId) return false
      if (query.noteId !== undefined && todo.noteId !== query.noteId) return false
      if (query.hasReminder !== undefined && (todo.remindAt !== undefined) !== query.hasReminder) {
        return false
      }
      if (
        query.recurring !== undefined &&
        (todo.kind === 'task' && todo.recurrence !== undefined) !== query.recurring
      ) {
        return false
      }
      if (query.from !== undefined || query.to !== undefined) {
        const anchor = anchorTime(todo)
        if (anchor === null) return false
        if (query.from !== undefined && anchor < query.from) return false
        if (query.to !== undefined && anchor >= query.to) return false
      }
      if (keyword) {
        const haystack = (todo.title + '\n' + todo.description).toLowerCase()
        if (!haystack.includes(keyword)) return false
      }
      return true
    })

    if (query.sort !== undefined && query.sort !== 'default') {
      return sortFilteredTodos(filtered, query.sort, query.order)
    }
    if (view === 'completed' || query.status === 'done') {
      return [...filtered].sort((a, b) => {
        const completed = (b.completedAt ?? 0) - (a.completedAt ?? 0)
        if (completed !== 0) return completed
        return b.updatedAt - a.updatedAt
      })
    }
    if (view === 'trash') {
      return [...filtered].sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
    }
    if (view === 'overdue') {
      return [...filtered].sort((a, b) => {
        const aDue = a.kind === 'task' ? a.dueAt ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER
        const bDue = b.kind === 'task' ? b.dueAt ?? Number.MAX_SAFE_INTEGER : Number.MAX_SAFE_INTEGER
        if (aDue !== bDue) return aDue - bDue
        return b.priority - a.priority
      })
    }
    return sortByAnchor(filtered)
  }

  private assertParent(parentId: string, kind: 'event' | 'task', selfId: string | undefined): void {
    if (kind !== 'task') throw new TodoValidationError('只有任务可以有父任务')
    if (parentId === selfId) throw new TodoValidationError('任务不能把自己设为父任务')
    const parent = this.todos.find((todo) => todo.id === parentId)
    if (!parent || parent.deletedAt !== undefined) throw new TodoValidationError('父任务不存在')
    if (parent.kind !== 'task') throw new TodoValidationError('父任务必须是任务')
    if (parent.parentId !== undefined) throw new TodoValidationError('子任务只支持一层')
    const child = this.todos.find(
      (todo) => todo.id === selfId && todo.deletedAt === undefined
    )
    if (child) {
      const hasChildren = this.todos.some(
        (todo) => todo.parentId === selfId && todo.deletedAt === undefined
      )
      if (hasChildren) throw new TodoValidationError('已有子任务的父任务不能再成为子任务')
    }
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
    const migrated = migrateDataFile(json)
    const parsed = dataFileSchema.safeParse(migrated)
    if (!parsed.success) return { status: 'invalid', detail: formatZodIssues(parsed.error) }
    return { status: 'ok', todos: parsed.data.todos }
  }

  private async commit(nextTodos: Todo[]): Promise<void> {
    const changedAt = Date.now()
    const changes = diffTodos(this.todos, nextTodos, changedAt)
    if (this.hasPreviousState) {
      await atomicWriteJson(this.backupPath, { version: DATA_VERSION, todos: this.todos })
    }
    await atomicWriteJson(this.filePath, { version: DATA_VERSION, todos: nextTodos })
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
        console.error('[store] 删除附件文件失败: ' + file, err)
      }
    }
  }
}

function sortFilteredTodos(
  todos: Todo[],
  sort: TodoSort,
  order?: TodoSortOrder
): Todo[] {
  const direction: 1 | -1 =
    order === 'asc'
      ? 1
      : order === 'desc'
        ? -1
        : sort === 'priority' || sort === 'created' || sort === 'updated' || sort === 'completed'
          ? -1
          : 1
  const compareNumbers = (a: number, b: number): number => {
    if (a === b) return 0
    return a < b ? -direction : direction
  }
  const dueKey = (todo: Todo): number =>
    todo.kind === 'task' && todo.dueAt !== undefined ? todo.dueAt : Number.POSITIVE_INFINITY
  const scheduledKey = (todo: Todo): number =>
    todo.kind === 'task' && todo.scheduledFor !== undefined
      ? todo.scheduledFor
      : Number.POSITIVE_INFINITY
  return [...todos].sort((a, b) => {
    let compared = 0
    switch (sort) {
      case 'due':
        compared = compareNumbers(dueKey(a), dueKey(b))
        break
      case 'scheduled':
        compared = compareNumbers(scheduledKey(a), scheduledKey(b))
        break
      case 'priority':
        compared = compareNumbers(a.priority, b.priority)
        break
      case 'created':
        compared = compareNumbers(a.createdAt, b.createdAt)
        break
      case 'updated':
        compared = compareNumbers(a.updatedAt, b.updatedAt)
        break
      case 'completed':
        compared = compareNumbers(a.completedAt ?? 0, b.completedAt ?? 0)
        break
      case 'title':
        compared = a.title.localeCompare(b.title, 'zh-CN') * direction
        break
      default:
        compared = 0
    }
    if (compared !== 0) return compared
    if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt
    return a.id.localeCompare(b.id)
  })
}

function matchesView(
  todo: Todo,
  view: TodoView,
  now: number,
  todayFrom: number,
  todayTo: number
): boolean {
  const anchor = anchorTime(todo)
  switch (view) {
    case 'inbox':
      return (
        todo.kind === 'task' &&
        todo.status === 'pending' &&
        todo.scheduledFor === undefined &&
        todo.dueAt === undefined
      )
    case 'today':
      return anchor !== null && anchor >= todayFrom && anchor < todayTo
    case 'upcoming':
      return todo.status === 'pending' && anchor !== null && anchor >= todayTo
    case 'overdue':
      return (
        todo.kind === 'task' &&
        todo.status === 'pending' &&
        todo.dueAt !== undefined &&
        todo.dueAt < now
      )
    case 'open':
      return todo.status === 'pending'
    case 'completed':
      return todo.status === 'done'
    case 'all':
      return true
    case 'trash':
      return true
  }
}

function parseCursor(cursor: string | undefined): number {
  if (cursor === undefined || cursor === '') return 0
  if (!/^\d+$/.test(cursor)) throw new TodoValidationError('cursor 不合法')
  const value = Number(cursor)
  if (!Number.isSafeInteger(value) || value < 0) throw new TodoValidationError('cursor 不合法')
  return value
}

function buildNewTodo(data: CreateTodoInput, now: number): Todo {
  const base: Record<string, unknown> = {
    id: randomUUID(),
    title: data.title,
    description: data.description ?? '',
    status: 'pending',
    priority: data.priority ?? 0,
    attachments: data.attachments ?? [],
    source: data.source ?? 'manual',
    createdAt: now,
    updatedAt: now,
    version: 1
  }
  if (data.remindAt !== undefined) base.remindAt = data.remindAt
  if (data.parentId !== undefined) base.parentId = data.parentId
  if (data.noteId !== undefined) base.noteId = data.noteId
  if (data.idempotencyKey !== undefined) base.idempotencyKey = data.idempotencyKey

  let candidate: Todo
  if (data.kind === 'event') {
    candidate = { ...base, kind: 'event', startAt: data.startAt, endAt: data.endAt } as unknown as Todo
  } else {
    const task: TaskTodo = { ...(base as unknown as TaskTodo), kind: 'task' }
    if (data.scheduledFor !== undefined) task.scheduledFor = data.scheduledFor
    if (data.scheduledAllDay !== undefined) task.scheduledAllDay = data.scheduledAllDay
    if (data.dueAt !== undefined) task.dueAt = data.dueAt
    if (data.dueAllDay !== undefined) task.dueAllDay = data.dueAllDay
    if (data.recurrence !== undefined) task.recurrence = data.recurrence
    candidate = task
  }
  const validated = todoSchema.safeParse(candidate)
  if (!validated.success) throw new TodoValidationError(formatZodIssues(validated.error))
  return validated.data
}

function buildNextRecurringTodo(todo: TaskTodo, now: number): TaskTodo | undefined {
  const anchor = todo.scheduledFor ?? todo.dueAt
  if (anchor === undefined || !todo.recurrence) return undefined
  const nextAnchor = nextRecurrenceTime(anchor, todo.recurrence)
  const delta = nextAnchor - anchor
  const next: TaskTodo = {
    ...todo,
    id: randomUUID(),
    status: 'pending',
    attachments: [],
    createdAt: now,
    updatedAt: now,
    version: 1,
    ...(todo.scheduledFor !== undefined ? { scheduledFor: todo.scheduledFor + delta } : {}),
    ...(todo.dueAt !== undefined ? { dueAt: todo.dueAt + delta } : {}),
    ...(todo.remindAt !== undefined ? { remindAt: todo.remindAt + delta } : {})
  }
  delete next.completedAt
  delete next.deletedAt
  delete next.idempotencyKey
  return next
}

function startOfNaturalWeek(now: number): number {
  const date = new Date(now)
  const mondayOffset = (date.getDay() + 6) % 7
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - mondayOffset,
    0,
    0,
    0,
    0
  ).getTime()
}

function migrateDataFile(json: unknown): unknown {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return json
  const record = json as Record<string, unknown>
  if (record.version !== 1 || !Array.isArray(record.todos)) return json
  const todos = record.todos.map((item) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return item
    const todo = item as Record<string, unknown>
    return {
      ...todo,
      priority: todo.priority ?? 0,
      version: todo.version ?? 1
    }
  })
  return { version: DATA_VERSION, todos }
}

function diffTodos(prev: readonly Todo[], next: readonly Todo[], changedAt: number): TodoChange[] {
  const prevById = new Map(prev.map((todo) => [todo.id, todo]))
  const nextIds = new Set(next.map((todo) => todo.id))
  const changes: TodoChange[] = []
  for (const todo of next) {
    const before = prevById.get(todo.id)
    if (!before) {
      if (todo.deletedAt === undefined) changes.push({ type: 'created', todo, changedAt })
      continue
    }
    const wasDeleted = before.deletedAt !== undefined
    const isDeleted = todo.deletedAt !== undefined
    if (!wasDeleted && isDeleted) {
      changes.push({ type: 'deleted', todoId: todo.id, changedAt })
    } else if (wasDeleted && !isDeleted) {
      changes.push({ type: 'created', todo, changedAt })
    } else if (!isDeleted && before !== todo) {
      changes.push({ type: 'updated', todo, changedAt })
    }
  }
  for (const todo of prev) {
    if (!nextIds.has(todo.id) && todo.deletedAt === undefined) {
      changes.push({ type: 'deleted', todoId: todo.id, changedAt })
    }
  }
  return changes
}

function describeReadFailure(result: Exclude<ReadResult, { status: 'ok' }>): string {
  return result.status === 'missing' ? '文件缺失' : result.detail
}
