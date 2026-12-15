export type TodoKind = 'event' | 'task'
export type TodoStatus = 'pending' | 'done' | 'cancelled'
export type TodoSource = 'manual' | 'mcp'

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
  attachments: Attachment[]
  source: TodoSource
  createdAt: number
  updatedAt: number
}

export interface EventTodo extends TodoBase {
  kind: 'event'
  startAt: number
  endAt: number
}

export interface TaskTodo extends TodoBase {
  kind: 'task'
  dueAt: number
}

export type Todo = EventTodo | TaskTodo

export interface CreateEventInput {
  kind: 'event'
  title: string
  description?: string
  attachments?: Attachment[]
  source?: TodoSource
  startAt: number
  endAt: number
}

export interface CreateTaskInput {
  kind: 'task'
  title: string
  description?: string
  attachments?: Attachment[]
  source?: TodoSource
  dueAt: number
}

export type CreateTodoInput = CreateEventInput | CreateTaskInput

export interface UpdateTodoPatch {
  title?: string
  description?: string
  startAt?: number
  endAt?: number
  dueAt?: number
  attachments?: Attachment[]
  status?: TodoStatus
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