export type TodoKind = 'event' | 'task'
export type TodoStatus = 'pending' | 'done' | 'cancelled'
export type TodoSource = 'manual' | 'mcp'
export type TodoPriority = 0 | 1 | 2 | 3
export type TodoView =
  | 'inbox'
  | 'today'
  | 'upcoming'
  | 'overdue'
  | 'open'
  | 'completed'
  | 'all'
  | 'trash'
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly'

/** 简单周期：daily / weekly / monthly；weekly 可指定 ISO 星期（1=周一 … 7=周日）。 */
export interface TodoRecurrence {
  frequency: RecurrenceFrequency
  interval: number
  weekdays?: number[]
}

export interface Attachment {
  id: string
  file: string
  addedAt: number
}

interface TodoBase {
  id: string
  title: string
  description: string
  status: TodoStatus
  /** 0=无，1=低，2=中，3=高。 */
  priority: TodoPriority
  attachments: Attachment[]
  source: TodoSource
  createdAt: number
  updatedAt: number
  /** 每次更新递增，用于乐观并发控制。 */
  version: number
  completedAt?: number
  /** 单次提醒时间；独立于计划日与截止日。 */
  remindAt?: number
  /** 仅一层子任务：指向父任务 id。 */
  parentId?: string
  /** 关联本机笔记 id，保留“为什么做”。 */
  noteId?: string
  /** 软删除时间；存在时位于回收站，默认查询不返回。 */
  deletedAt?: number
  /** 创建幂等键；同键重试返回同一条任务。 */
  idempotencyKey?: string
}

export interface EventTodo extends TodoBase {
  kind: 'event'
  startAt: number
  endAt: number
}

export interface TaskTodo extends TodoBase {
  kind: 'task'
  /** 打算何时做；与截止日分开。 */
  scheduledFor?: number
  scheduledAllDay?: boolean
  /** 最晚何时完成。 */
  dueAt?: number
  dueAllDay?: boolean
  /** 重复规则；最小模型只支持固定周期。 */
  recurrence?: TodoRecurrence
}

export type Todo = EventTodo | TaskTodo

interface CreateTodoBase {
  title: string
  description?: string
  attachments?: Attachment[]
  source?: TodoSource
  priority?: TodoPriority
  remindAt?: number
  parentId?: string
  noteId?: string
  idempotencyKey?: string
}

export interface CreateEventInput extends CreateTodoBase {
  kind: 'event'
  startAt: number
  endAt: number
}

export interface CreateTaskInput extends CreateTodoBase {
  kind: 'task'
  scheduledFor?: number
  scheduledAllDay?: boolean
  dueAt?: number
  dueAllDay?: boolean
  recurrence?: TodoRecurrence
}

export type CreateTodoInput = CreateEventInput | CreateTaskInput

export interface UpdateTodoPatch {
  title?: string
  description?: string
  startAt?: number
  endAt?: number
  scheduledFor?: number | null
  scheduledAllDay?: boolean | null
  dueAt?: number | null
  dueAllDay?: boolean | null
  recurrence?: TodoRecurrence | null
  remindAt?: number | null
  parentId?: string | null
  noteId?: string | null
  attachments?: Attachment[]
  status?: TodoStatus
  priority?: TodoPriority
}

export type TodoSort =
  | 'default'
  | 'due'
  | 'scheduled'
  | 'priority'
  | 'created'
  | 'updated'
  | 'completed'
  | 'title'

export type TodoSortOrder = 'asc' | 'desc'

export interface TodoListQuery {
  view?: TodoView
  from?: number
  to?: number
  status?: TodoStatus
  keyword?: string
  priority?: TodoPriority
  /** 多选优先级过滤（与 priority 同时存在时取交集）。 */
  priorities?: TodoPriority[]
  parentId?: string
  noteId?: string
  hasReminder?: boolean
  recurring?: boolean
  sort?: TodoSort
  order?: TodoSortOrder
  limit?: number
  cursor?: string
  now?: number
  includeDeleted?: boolean
}

export interface TodoQueryResult {
  todos: Todo[]
  total: number
  hasMore: boolean
  nextCursor: string | null
}

export interface TodoOverview {
  now: number
  timezone: string
  inbox: number
  today: number
  upcoming: number
  overdue: number
  open: number
  completedThisWeek: number
  trash: number
}

export type TodoChange =
  | { type: 'created'; todo: Todo; changedAt: number }
  | { type: 'updated'; todo: Todo; changedAt: number }
  | { type: 'deleted'; todoId: string; changedAt: number }

export interface TodoDayPayload {
  dayKey: string
  from: number
  to: number
  now: number
  revision: number
  todos: Todo[]
}

export interface TodoChangesEvent {
  revision: number
  changes: readonly TodoChange[]
}

export interface TodoRangePayload {
  from: number
  to: number
  now: number
  revision: number
  todos: Todo[]
}

export interface TodoSearchPayload {
  query: string
  now: number
  revision: number
  todos: Todo[]
}
