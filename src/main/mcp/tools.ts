import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { Attachment, CreateTodoInput, Todo, TodoStatus, UpdateTodoPatch } from '../../shared/todo'
import type { McpActivity, McpActivityAction } from '../../shared/types'
import { dayRange } from '../../shared/time'
import {
  AttachmentError,
  importAttachments,
  removeImportedAttachments
} from '../../core/attachments'
import { TodoNotFoundError, TodoValidationError } from '../../core/errors'
import type { TodoStore } from '../../core/store'
import { formatLocalIso, parseDayArg, parseZonedIso } from './time-args'

const statusSchema = z.enum(['pending', 'done', 'cancelled'], {
  error: '状态只能是 pending、done 或 cancelled'
})

export const listTodosInput = z
  .object({
    date: z.string().min(1).optional(),
    from: z.string().min(1).optional(),
    to: z.string().min(1).optional(),
    status: statusSchema.optional(),
    keyword: z.string().max(200).optional()
  })
  .superRefine((value, ctx) => {
    if (value.date !== undefined && (value.from !== undefined || value.to !== undefined)) {
      ctx.addIssue({ code: 'custom', message: 'date 不能与 from/to 同时使用' })
    }
    if ((value.from === undefined) !== (value.to === undefined)) {
      ctx.addIssue({ code: 'custom', message: 'from 与 to 需要同时提供' })
    }
  })

export const createTodoInput = z
  .object({
    kind: z.enum(['event', 'task']),
    title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字'),
    description: z.string().max(5000, '描述最长 5000 字').optional(),
    startAt: z.string().min(1).optional(),
    endAt: z.string().min(1).optional(),
    dueAt: z.string().min(1).optional(),
    attachments: z.array(z.string().min(1)).max(10, '最多 10 张附件').optional()
  })
  .superRefine((value, ctx) => {
    if (value.kind === 'event') {
      if (value.startAt === undefined) {
        ctx.addIssue({ code: 'custom', path: ['startAt'], message: '事件需要开始时间 startAt' })
      }
      if (value.endAt === undefined) {
        ctx.addIssue({ code: 'custom', path: ['endAt'], message: '事件需要结束时间 endAt' })
      }
      if (value.dueAt !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['dueAt'], message: '事件不支持截止时间' })
      }
    } else {
      if (value.dueAt === undefined) {
        ctx.addIssue({ code: 'custom', path: ['dueAt'], message: '任务需要截止时间 dueAt' })
      }
      if (value.startAt !== undefined || value.endAt !== undefined) {
        ctx.addIssue({ code: 'custom', message: '任务不支持开始/结束时间' })
      }
    }
  })

export const updateTodoInput = z
  .object({
    id: z.string().min(1, '缺少待办 id'),
    title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字').optional(),
    description: z.string().max(5000, '描述最长 5000 字').optional(),
    startAt: z.string().min(1).optional(),
    endAt: z.string().min(1).optional(),
    dueAt: z.string().min(1).optional(),
    status: statusSchema.optional(),
    attachments: z.array(z.string().min(1)).max(10, '最多 10 张附件').optional()
  })
  .superRefine((value, ctx) => {
    const fields = [
      value.title,
      value.description,
      value.startAt,
      value.endAt,
      value.dueAt,
      value.status,
      value.attachments
    ]
    if (fields.every((field) => field === undefined)) {
      ctx.addIssue({ code: 'custom', message: '没有需要更新的字段' })
    }
  })

export const setStatusInput = z.object({
  id: z.string().min(1, '缺少待办 id'),
  status: statusSchema
})

export const deleteTodoInput = z.object({
  id: z.string().min(1, '缺少待办 id')
})

export type ListTodosArgs = z.infer<typeof listTodosInput>
export type CreateTodoArgs = z.infer<typeof createTodoInput>
export type UpdateTodoArgs = z.infer<typeof updateTodoInput>
export type SetStatusArgs = z.infer<typeof setStatusInput>
export type DeleteTodoArgs = z.infer<typeof deleteTodoInput>

export interface ToolHooks {
  onActivity(activity: McpActivity): void
  now(): number
}

export interface TodoToolHandlers {
  listTodos(args: ListTodosArgs): Promise<CallToolResult>
  createTodo(args: CreateTodoArgs): Promise<CallToolResult>
  updateTodo(args: UpdateTodoArgs): Promise<CallToolResult>
  setStatus(args: SetStatusArgs): Promise<CallToolResult>
  deleteTodo(args: DeleteTodoArgs): Promise<CallToolResult>
}

interface PublicTodo {
  id: string
  kind: 'event' | 'task'
  title: string
  description: string
  status: TodoStatus
  source: string
  startAt?: string
  endAt?: string
  dueAt?: string
  attachments: { id: string; file: string; addedAt: string }[]
  createdAt: string
  updatedAt: string
}

const STATUS_ACTIVITY: Record<TodoStatus, McpActivityAction> = {
  pending: 'reopen',
  done: 'done',
  cancelled: 'cancel'
}

export function createToolHandlers(store: TodoStore, hooks: ToolHooks): TodoToolHandlers {
  return {
    async listTodos(args) {
      try {
        const now = hooks.now()
        let from: number
        let to: number
        let range: Record<string, string>
        if (args.from !== undefined && args.to !== undefined) {
          from = parseZonedIso(args.from, 'from')
          to = parseZonedIso(args.to, 'to')
          if (from >= to) throw new TodoValidationError('from 必须早于 to')
          range = { from: formatLocalIso(from), to: formatLocalIso(to) }
        } else {
          const day = parseDayArg(args.date ?? formatToday(now), 'date')
          const dayBounds = dayRange(day)
          from = dayBounds.from
          to = dayBounds.to
          range = { date: day, from: formatLocalIso(from), to: formatLocalIso(to) }
        }
        const todos = store.list({
          from,
          to,
          status: args.status,
          keyword: args.keyword
        })
        hooks.onActivity({ at: now, action: 'list', title: '待办列表' })
        return ok({ count: todos.length, range, todos: todos.map(toPublicTodo) })
      } catch (err) {
        return fail(describeError(err))
      }
    },

    async createTodo(args) {
      let imported: Attachment[] | undefined
      let committed = false
      try {
        const now = hooks.now()
        imported =
          args.attachments !== undefined && args.attachments.length > 0
            ? await importAttachments(store, args.attachments, now)
            : undefined
        const description = args.description
        const input: CreateTodoInput =
          args.kind === 'event'
            ? {
                kind: 'event',
                title: args.title,
                description,
                startAt: parseZonedIso(args.startAt ?? '', 'startAt'),
                endAt: parseZonedIso(args.endAt ?? '', 'endAt'),
                attachments: imported,
                source: 'mcp'
              }
            : {
                kind: 'task',
                title: args.title,
                description,
                dueAt: parseZonedIso(args.dueAt ?? '', 'dueAt'),
                attachments: imported,
                source: 'mcp'
              }
        const todo = await store.create(input)
        committed = true
        hooks.onActivity({ at: now, action: 'create', title: todo.title })
        return ok({ todo: toPublicTodo(todo) })
      } catch (err) {
        if (!committed && imported) await removeImportedAttachments(store, imported)
        return fail(describeError(err))
      }
    },

    async updateTodo(args) {
      let imported: Attachment[] | undefined
      let committed = false
      try {
        const now = hooks.now()
        const patch: UpdateTodoPatch = {}
        if (args.title !== undefined) patch.title = args.title
        if (args.description !== undefined) patch.description = args.description
        if (args.status !== undefined) patch.status = args.status
        if (args.startAt !== undefined) patch.startAt = parseZonedIso(args.startAt, 'startAt')
        if (args.endAt !== undefined) patch.endAt = parseZonedIso(args.endAt, 'endAt')
        if (args.dueAt !== undefined) patch.dueAt = parseZonedIso(args.dueAt, 'dueAt')
        if (args.attachments !== undefined) {
          imported = await importAttachments(store, args.attachments, now)
          patch.attachments = imported
        }
        const todo = await store.update(args.id, patch)
        committed = true
        hooks.onActivity({ at: now, action: 'update', title: todo.title })
        return ok({ todo: toPublicTodo(todo) })
      } catch (err) {
        if (!committed && imported) await removeImportedAttachments(store, imported)
        return fail(describeError(err))
      }
    },

    async setStatus(args) {
      try {
        const now = hooks.now()
        const todo = await store.setStatus(args.id, args.status)
        hooks.onActivity({ at: now, action: STATUS_ACTIVITY[todo.status], title: todo.title })
        return ok({ todo: toPublicTodo(todo) })
      } catch (err) {
        return fail(describeError(err))
      }
    },

    async deleteTodo(args) {
      try {
        const now = hooks.now()
        const existing = store.get(args.id)
        if (!existing) throw new TodoNotFoundError(args.id)
        await store.delete(args.id)
        hooks.onActivity({ at: now, action: 'delete', title: existing.title })
        return ok({ deleted: true, id: args.id })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  }
}

export function registerTodoTools(server: McpServer, store: TodoStore, hooks: ToolHooks): void {
  const handlers = createToolHandlers(store, hooks)

  server.registerTool(
    'list_todos',
    {
      title: '查询待办',
      description:
        '查询某一天（date）或某个时间范围（from/to）的待办，可按状态和关键字过滤。时间返回本地时区 ISO 8601。',
      inputSchema: listTodosInput,
      annotations: { readOnlyHint: true }
    },
    (args) => handlers.listTodos(args)
  )

  server.registerTool(
    'create_todo',
    {
      title: '新建待办',
      description:
        '创建事件（event，startAt/endAt，不可跨天）或任务（task，dueAt）。时间使用带时区的 ISO 8601。attachments 为图片绝对路径数组。',
      inputSchema: createTodoInput
    },
    (args) => handlers.createTodo(args)
  )

  server.registerTool(
    'update_todo',
    {
      title: '更新待办',
      description: '按 id 更新标题、描述、时间、状态或附件（附件为绝对路径数组，会替换原有附件）。',
      inputSchema: updateTodoInput
    },
    (args) => handlers.updateTodo(args)
  )

  server.registerTool(
    'set_status',
    {
      title: '设置状态',
      description: '把待办状态设为 pending、done 或 cancelled。',
      inputSchema: setStatusInput
    },
    (args) => handlers.setStatus(args)
  )

  server.registerTool(
    'delete_todo',
    {
      title: '删除待办',
      description: '按 id 删除待办及其附件文件。',
      inputSchema: deleteTodoInput,
      annotations: { destructiveHint: true }
    },
    (args) => handlers.deleteTodo(args)
  )
}

function formatToday(now: number): string {
  const date = new Date(now)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function ok(payload: unknown): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }]
  }
}

function fail(message: string): CallToolResult {
  return {
    content: [{ type: 'text', text: message }],
    isError: true
  }
}

function describeError(err: unknown): string {
  if (
    err instanceof AttachmentError ||
    err instanceof TodoValidationError ||
    err instanceof TodoNotFoundError
  ) {
    return err.message
  }
  if (err instanceof Error) return err.message
  return String(err)
}

function toPublicTodo(todo: Todo): PublicTodo {
  const base: PublicTodo = {
    id: todo.id,
    kind: todo.kind,
    title: todo.title,
    description: todo.description,
    status: todo.status,
    source: todo.source,
    attachments: todo.attachments.map((attachment) => ({
      id: attachment.id,
      file: attachment.file,
      addedAt: formatLocalIso(attachment.addedAt)
    })),
    createdAt: formatLocalIso(todo.createdAt),
    updatedAt: formatLocalIso(todo.updatedAt)
  }
  if (todo.kind === 'event') {
    return { ...base, startAt: formatLocalIso(todo.startAt), endAt: formatLocalIso(todo.endAt) }
  }
  return { ...base, dueAt: formatLocalIso(todo.dueAt) }
}