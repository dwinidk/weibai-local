import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type {
  Attachment,
  CreateTodoInput,
  Todo,
  TodoListQuery,
  TodoPriority,
  TodoRecurrence,
  TodoStatus,
  UpdateTodoPatch
} from '../../shared/todo'
import type { McpActivity, McpActivityAction } from '../../shared/types'
import { dayRange } from '../../shared/time'
import { getDisplayState } from '../../shared/derive'
import {
  AttachmentError,
  importAttachments,
  removeImportedAttachments
} from '../../core/attachments'
import {
  TodoConflictError,
  TodoNotFoundError,
  TodoValidationError
} from '../../core/errors'
import type { TodoStore } from '../../core/store'
import {
  formatLocalIso,
  formatTaskTime,
  parseDayArg,
  parseTaskTimeArg,
  parseZonedIso
} from './time-args'

const statusSchema = z.enum(['pending', 'done', 'cancelled'], {
  error: '状态只能是 pending、done 或 cancelled'
})
const prioritySchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)], {
  error: 'priority 只能是 0、1、2、3'
})
const viewSchema = z.enum(['inbox', 'today', 'upcoming', 'overdue', 'open', 'completed', 'all', 'trash'])
const recurrenceSchema = z.object({
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  interval: z.number().int().min(1).max(365).default(1),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional()
})

export const listTodosInput = z
  .object({
    view: viewSchema.optional().describe('语义视图：inbox/today/upcoming/overdue/open/completed/all/trash'),
    date: z.string().min(1).optional().describe('查看某一天 YYYY-MM-DD'),
    from: z.string().min(1).optional().describe('时间范围起（带时区 ISO）'),
    to: z.string().min(1).optional().describe('时间范围止（带时区 ISO）'),
    status: statusSchema.optional(),
    keyword: z.string().max(200).optional().describe('跨日期搜索标题与描述'),
    priority: prioritySchema.optional(),
    priorities: z
      .array(prioritySchema)
      .min(1)
      .max(4)
      .optional()
      .describe('按多个优先级过滤（高=3、中=2、低=1、无=0）'),
    parentId: z.string().min(1).optional(),
    noteId: z.string().min(1).max(128).optional().describe('只返回关联了指定笔记 id 的待办'),
    hasReminder: z.boolean().optional().describe('按是否设置提醒过滤'),
    recurring: z.boolean().optional().describe('按是否为重复任务过滤'),
    sort: z
      .enum(['default', 'due', 'scheduled', 'priority', 'created', 'updated', 'completed', 'title'])
      .optional()
      .describe('排序字段；默认按当前视图智能排序'),
    detail: z
      .enum(['full', 'brief'])
      .optional()
      .describe('brief 只返回 id/标题/状态/优先级/日期/关联/版本等调度必需字段（省略描述与附件数组），用于省上下文；默认 full'),
    order: z.enum(['asc', 'desc']).optional().describe('排序方向；不传则按字段默认方向'),
    limit: z.number().int().min(1).max(200).optional(),
    cursor: z.string().optional()
  })
  .superRefine((value, ctx) => {
    if (value.date !== undefined && (value.from !== undefined || value.to !== undefined)) {
      ctx.addIssue({ code: 'custom', message: 'date 不能与 from/to 同时使用' })
    }
    if ((value.from === undefined) !== (value.to === undefined)) {
      ctx.addIssue({ code: 'custom', message: 'from 与 to 需要同时提供' })
    }
    if (value.view !== undefined && (value.date !== undefined || value.from !== undefined || value.to !== undefined)) {
      ctx.addIssue({ code: 'custom', message: 'view 不能与 date/from/to 同时使用' })
    }
  })

export const getTodoInput = z.object({
  id: z.string().min(1, '缺少待办 id'),
  includeDeleted: z.boolean().optional().describe('是否允许读取回收站中的待办')
})

export const getTodoOverviewInput = z.object({})

export const createTodoInput = z
  .object({
    kind: z.enum(['event', 'task']),
    title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字'),
    description: z.string().max(5000, '描述最长 5000 字').optional(),
    startAt: z.string().min(1).optional(),
    endAt: z.string().min(1).optional(),
    scheduledFor: z.string().min(1).optional().describe('计划何时做；YYYY-MM-DD 或带时区 ISO'),
    dueAt: z.string().min(1).optional().describe('最晚何时完成；YYYY-MM-DD 或带时区 ISO'),
    remindAt: z.string().min(1).optional().describe('提醒时间，带时区 ISO 8601'),
    priority: prioritySchema.optional(),
    parentId: z.string().min(1).optional(),
    noteId: z.string().min(1).max(128).optional(),
    recurrence: recurrenceSchema.optional().describe('简单重复：daily/weekly/monthly'),
    idempotencyKey: z.string().trim().min(1).max(200).optional().describe('幂等键；重试同键不会重复创建'),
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
      if (value.dueAt !== undefined || value.scheduledFor !== undefined || value.recurrence !== undefined) {
        ctx.addIssue({ code: 'custom', message: '事件不支持计划时间、截止时间或重复规则' })
      }
      if (value.parentId !== undefined) {
        ctx.addIssue({ code: 'custom', message: '事件不能作为子任务' })
      }
    } else if (value.startAt !== undefined || value.endAt !== undefined) {
      ctx.addIssue({ code: 'custom', message: '任务不支持开始/结束时间，请使用 scheduledFor/dueAt' })
    }
    if (value.recurrence !== undefined && value.scheduledFor === undefined && value.dueAt === undefined) {
      ctx.addIssue({ code: 'custom', path: ['recurrence'], message: '重复任务需要计划时间或截止时间' })
    }
  })

export const updateTodoInput = z
  .object({
    id: z.string().min(1, '缺少待办 id'),
    expectedVersion: z.number().int().positive().optional().describe('乐观并发版本；不一致时返回最新快照'),
    title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字').optional(),
    description: z.string().max(5000, '描述最长 5000 字').optional(),
    startAt: z.string().min(1).optional(),
    endAt: z.string().min(1).optional(),
    scheduledFor: z.string().min(1).nullable().optional(),
    dueAt: z.string().min(1).nullable().optional(),
    remindAt: z.string().min(1).nullable().optional(),
    priority: prioritySchema.optional(),
    parentId: z.string().min(1).nullable().optional(),
    noteId: z.string().min(1).max(128).nullable().optional(),
    recurrence: recurrenceSchema.nullable().optional(),
    status: statusSchema.optional(),
    attachments: z.array(z.string().min(1)).max(10, '最多 10 张附件').optional()
  })
  .superRefine((value, ctx) => {
    const fields = [
      value.title,
      value.description,
      value.startAt,
      value.endAt,
      value.scheduledFor,
      value.dueAt,
      value.remindAt,
      value.priority,
      value.parentId,
      value.noteId,
      value.recurrence,
      value.status,
      value.attachments
    ]
    if (fields.every((field) => field === undefined)) {
      ctx.addIssue({ code: 'custom', message: '没有需要更新的字段' })
    }
  })

export const setStatusInput = z.object({
  id: z.string().min(1, '缺少待办 id'),
  status: statusSchema,
  expectedVersion: z.number().int().positive().optional()
})

export const deleteTodoInput = z.object({
  id: z.string().min(1, '缺少待办 id')
})

export const restoreTodoInput = z.object({
  id: z.string().min(1, '缺少待办 id')
})

const BATCH_LIMIT = 50

export const batchCreateTodosInput = z.object({
  todos: z
    .array(createTodoInput)
    .min(1, '至少提供 1 条待办')
    .max(BATCH_LIMIT, '单次最多批量创建 50 条待办')
    .describe('按顺序创建；任意一项校验失败则整批不写入')
})

export const batchUpdateTodosInput = z.object({
  updates: z
    .array(updateTodoInput)
    .min(1, '至少提供 1 项更新')
    .max(BATCH_LIMIT, '单次最多批量更新 50 条待办')
    .describe('逐项独立更新；每一项可带 expectedVersion，也可通过 status 批量完成或重开')
})

export const batchDeleteTodosInput = z.object({
  ids: z
    .array(z.string().min(1))
    .min(1, '至少提供 1 个待办 id')
    .max(BATCH_LIMIT, '单次最多批量移入回收站 50 条待办')
})

export type ListTodosArgs = z.infer<typeof listTodosInput>
export type GetTodoArgs = z.infer<typeof getTodoInput>
export type CreateTodoArgs = z.infer<typeof createTodoInput>
export type UpdateTodoArgs = z.infer<typeof updateTodoInput>
export type SetStatusArgs = z.infer<typeof setStatusInput>
export type DeleteTodoArgs = z.infer<typeof deleteTodoInput>
export type RestoreTodoArgs = z.infer<typeof restoreTodoInput>
export type BatchCreateTodosArgs = z.infer<typeof batchCreateTodosInput>
export type BatchUpdateTodosArgs = z.infer<typeof batchUpdateTodosInput>
export type BatchDeleteTodosArgs = z.infer<typeof batchDeleteTodosInput>

export interface ToolHooks {
  onActivity(activity: McpActivity): void
  now(): number
}

export interface TodoToolHandlers {
  listTodos(args: ListTodosArgs): Promise<CallToolResult>
  getTodo(args: GetTodoArgs): Promise<CallToolResult>
  getOverview(): Promise<CallToolResult>
  createTodo(args: CreateTodoArgs): Promise<CallToolResult>
  updateTodo(args: UpdateTodoArgs): Promise<CallToolResult>
  setStatus(args: SetStatusArgs): Promise<CallToolResult>
  deleteTodo(args: DeleteTodoArgs): Promise<CallToolResult>
  restoreTodo(args: RestoreTodoArgs): Promise<CallToolResult>
  batchCreateTodos(args: BatchCreateTodosArgs): Promise<CallToolResult>
  batchUpdateTodos(args: BatchUpdateTodosArgs): Promise<CallToolResult>
  batchDeleteTodos(args: BatchDeleteTodosArgs): Promise<CallToolResult>
}

interface PublicTodo {
  id: string
  kind: 'event' | 'task'
  title: string
  description: string
  status: TodoStatus
  priority: TodoPriority
  source: string
  version: number
  scheduledFor?: string
  dueAt?: string
  startAt?: string
  endAt?: string
  remindAt?: string
  recurrence?: TodoRecurrence
  parentId?: string
  noteId?: string
  attachments: { id: string; file: string; addedAt: string }[]
  createdAt: string
  updatedAt: string
  completedAt?: string
  deletedAt?: string
  displayState: string
  isOverdue: boolean
}

const STATUS_ACTIVITY: Record<TodoStatus, McpActivityAction> = {
  pending: 'reopen',
  done: 'done',
  cancelled: 'cancel'
}

export function localTimezoneName(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'
  } catch {
    return 'Local'
  }
}

export function createToolHandlers(store: TodoStore, hooks: ToolHooks): TodoToolHandlers {
  function errorCode(err: unknown): string {
    if (err instanceof TodoConflictError) return 'conflict'
    if (err instanceof TodoNotFoundError) return 'not_found'
    if (err instanceof TodoValidationError || err instanceof AttachmentError) return 'validation'
    const code = (err as { code?: unknown } | null)?.code
    return typeof code === 'string' ? code : 'error'
  }

  function errorMessage(err: unknown): string {
    return err instanceof Error ? err.message : String(err)
  }

  async function cleanupUnusedImports(imported: Attachment[] | undefined, todo?: Todo): Promise<void> {
    if (!imported || imported.length === 0) return
    if (todo && imported.every((attachment) => todo.attachments.some((kept) => kept.id === attachment.id))) {
      return
    }
    await removeImportedAttachments(store, imported)
  }

  async function prepareCreate(
    args: CreateTodoArgs,
    now: number
  ): Promise<{ input: CreateTodoInput; imported?: Attachment[] }> {
    const common = {
      title: args.title,
      description: args.description,
      source: 'mcp' as const,
      priority: args.priority,
      remindAt:
        args.remindAt !== undefined ? parseZonedIso(args.remindAt, 'remindAt') : undefined,
      parentId: args.parentId,
      noteId: args.noteId,
      idempotencyKey: args.idempotencyKey
    }
    let input: CreateTodoInput
    if (args.kind === 'event') {
      input = {
        ...common,
        kind: 'event',
        startAt: parseZonedIso(args.startAt ?? '', 'startAt'),
        endAt: parseZonedIso(args.endAt ?? '', 'endAt')
      }
    } else {
      const scheduled =
        args.scheduledFor !== undefined
          ? parseTaskTimeArg(args.scheduledFor, 'scheduledFor', 'scheduled')
          : undefined
      const due =
        args.dueAt !== undefined ? parseTaskTimeArg(args.dueAt, 'dueAt', 'due') : undefined
      input = {
        ...common,
        kind: 'task',
        scheduledFor: scheduled?.value,
        scheduledAllDay: scheduled?.allDay,
        dueAt: due?.value,
        dueAllDay: due?.allDay,
        recurrence: args.recurrence
      }
    }
    if (args.attachments !== undefined && args.attachments.length > 0) {
      const imported = await importAttachments(store, args.attachments, now)
      return { input: { ...input, attachments: imported }, imported }
    }
    return { input }
  }

  function buildUpdatePatch(args: UpdateTodoArgs): UpdateTodoPatch {
    const patch: UpdateTodoPatch = {}
    if (args.title !== undefined) patch.title = args.title
    if (args.description !== undefined) patch.description = args.description
    if (args.status !== undefined) patch.status = args.status
    if (args.priority !== undefined) patch.priority = args.priority
    if (args.startAt !== undefined) patch.startAt = parseZonedIso(args.startAt, 'startAt')
    if (args.endAt !== undefined) patch.endAt = parseZonedIso(args.endAt, 'endAt')
    if (args.scheduledFor !== undefined) {
      if (args.scheduledFor === null) patch.scheduledFor = null
      else {
        const parsed = parseTaskTimeArg(args.scheduledFor, 'scheduledFor', 'scheduled')
        patch.scheduledFor = parsed.value
        patch.scheduledAllDay = parsed.allDay
      }
    }
    if (args.dueAt !== undefined) {
      if (args.dueAt === null) patch.dueAt = null
      else {
        const parsed = parseTaskTimeArg(args.dueAt, 'dueAt', 'due')
        patch.dueAt = parsed.value
        patch.dueAllDay = parsed.allDay
      }
    }
    if (args.remindAt !== undefined) {
      patch.remindAt = args.remindAt === null ? null : parseZonedIso(args.remindAt, 'remindAt')
    }
    if (args.parentId !== undefined) patch.parentId = args.parentId
    if (args.noteId !== undefined) patch.noteId = args.noteId
    if (args.recurrence !== undefined) patch.recurrence = args.recurrence
    return patch
  }

  async function applyUpdate(args: UpdateTodoArgs): Promise<Todo> {
    let imported: Attachment[] | undefined
    let committed = false
    try {
      const patch = buildUpdatePatch(args)
      if (args.attachments !== undefined) {
        imported = await importAttachments(store, args.attachments, hooks.now())
        patch.attachments = imported
      }
      const todo = await store.update(args.id, patch, { expectedVersion: args.expectedVersion })
      committed = true
      return todo
    } catch (err) {
      if (!committed && imported) await removeImportedAttachments(store, imported)
      throw err
    }
  }

  return {
    async listTodos(args) {
      try {
        const now = hooks.now()
        const query: TodoListQuery = {
          status: args.status,
          keyword: args.keyword,
          priority: args.priority,
          priorities: args.priorities,
          parentId: args.parentId,
          noteId: args.noteId,
          hasReminder: args.hasReminder,
          recurring: args.recurring,
          sort: args.sort,
          order: args.order,
          limit: args.limit,
          cursor: args.cursor,
          now
        }
        let range: Record<string, string> | null = null
        if (args.from !== undefined && args.to !== undefined) {
          const from = parseZonedIso(args.from, 'from')
          const to = parseZonedIso(args.to, 'to')
          if (from >= to) throw new TodoValidationError('from 必须早于 to')
          query.from = from
          query.to = to
          range = { from: formatLocalIso(from), to: formatLocalIso(to) }
        } else if (args.date !== undefined) {
          const day = parseDayArg(args.date, 'date')
          const bounds = dayRange(day)
          query.from = bounds.from
          query.to = bounds.to
          range = { date: day, from: formatLocalIso(bounds.from), to: formatLocalIso(bounds.to) }
        } else if (args.view !== undefined) {
          query.view = args.view
        } else if (args.keyword && args.keyword.trim()) {
          query.view = 'all'
        } else if (args.status !== undefined && args.status !== 'pending') {
          query.view = 'all'
        } else {
          query.view = 'open'
        }
        const result = store.queryTodos(query)
        hooks.onActivity({ at: now, action: 'list', title: args.keyword?.trim() ? '待办搜索' : '待办列表' })
        return ok({
          view: query.view ?? null,
          range,
          now: formatLocalIso(now),
          timezone: localTimezoneName(),
          count: result.todos.length,
          total: result.total,
          hasMore: result.hasMore,
          nextCursor: result.nextCursor,
          detail: args.detail === 'brief' ? 'brief' : 'full',
          todos: result.todos.map((todo) =>
            args.detail === 'brief' ? toBriefTodo(todo, now) : toPublicTodo(todo, now)
          )
        })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async getTodo(args) {
      try {
        const now = hooks.now()
        const todo = store.get(args.id)
        if (!todo) throw new TodoNotFoundError(args.id)
        if (todo.deletedAt !== undefined && !args.includeDeleted) {
          throw new TodoValidationError('该待办在回收站中；如确需读取请传 includeDeleted=true，或先恢复')
        }
        hooks.onActivity({ at: now, action: 'list', title: todo.title })
        return ok({ now: formatLocalIso(now), timezone: localTimezoneName(), todo: toPublicTodo(todo, now) })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async getOverview() {
      try {
        const now = hooks.now()
        const overview = store.overview(now, localTimezoneName())
        hooks.onActivity({ at: now, action: 'list', title: '待办概览' })
        return ok({
          now: formatLocalIso(overview.now),
          timezone: overview.timezone,
          inbox: overview.inbox,
          today: overview.today,
          upcoming: overview.upcoming,
          overdue: overview.overdue,
          open: overview.open,
          completedThisWeek: overview.completedThisWeek,
          trash: overview.trash
        })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async createTodo(args) {
      let prepared: { input: CreateTodoInput; imported?: Attachment[] } | undefined
      let committed = false
      try {
        const now = hooks.now()
        if (args.idempotencyKey) {
          const existing = store.findByIdempotencyKey(args.idempotencyKey)
          if (existing) {
            return ok({
              now: formatLocalIso(now),
              deduplicated: true,
              todo: toPublicTodo(existing, now)
            })
          }
        }
        prepared = await prepareCreate(args, now)
        const todo = await store.create(prepared.input)
        committed = true
        await cleanupUnusedImports(prepared.imported, todo)
        hooks.onActivity({ at: now, action: 'create', title: todo.title })
        return ok({ now: formatLocalIso(now), todo: toPublicTodo(todo, now) })
      } catch (err) {
        if (!committed) await cleanupUnusedImports(prepared?.imported)
        return failError(err, hooks.now())
      }
    },

    async updateTodo(args) {
      try {
        const now = hooks.now()
        const todo = await applyUpdate(args)
        hooks.onActivity({ at: now, action: 'update', title: todo.title })
        return ok({ now: formatLocalIso(now), todo: toPublicTodo(todo, now) })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async setStatus(args) {
      try {
        const now = hooks.now()
        const todo = await store.setStatus(args.id, args.status, {
          expectedVersion: args.expectedVersion
        })
        hooks.onActivity({ at: now, action: STATUS_ACTIVITY[todo.status], title: todo.title })
        return ok({ now: formatLocalIso(now), todo: toPublicTodo(todo, now) })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async deleteTodo(args) {
      try {
        const now = hooks.now()
        const existing = store.get(args.id)
        if (!existing) throw new TodoNotFoundError(args.id)
        await store.delete(args.id)
        hooks.onActivity({ at: now, action: 'delete', title: existing.title })
        return ok({ deleted: true, trashed: true, id: args.id })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async restoreTodo(args) {
      try {
        const now = hooks.now()
        const existing = store.get(args.id)
        if (!existing) throw new TodoNotFoundError(args.id)
        await store.restore(args.id)
        const todo = store.get(args.id) ?? existing
        hooks.onActivity({ at: now, action: 'restore', title: todo.title })
        return ok({ restored: true, todo: toPublicTodo(todo, now) })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async batchCreateTodos(args) {
      const prepared: Array<{ input: CreateTodoInput; imported?: Attachment[] }> = []
      let committed = false
      try {
        const now = hooks.now()
        for (const item of args.todos) {
          prepared.push(await prepareCreate(item, now))
        }
        const result = await store.batchCreate(prepared.map((item) => item.input))
        committed = true
        for (let index = 0; index < result.items.length; index += 1) {
          await cleanupUnusedImports(prepared[index]?.imported, result.items[index]!.todo)
        }
        hooks.onActivity({
          at: now,
          action: 'create',
          title: '批量新建 ' + result.createdCount + ' 条待办'
        })
        return ok({
          now: formatLocalIso(now),
          createdCount: result.createdCount,
          deduplicatedCount: result.deduplicatedCount,
          items: result.items.map((item, index) => ({
            index,
            created: item.created,
            todo: toPublicTodo(item.todo, now)
          }))
        })
      } catch (err) {
        if (!committed) {
          for (const item of prepared) await cleanupUnusedImports(item.imported)
        }
        return failError(err, hooks.now())
      }
    },

    async batchUpdateTodos(args) {
      try {
        const now = hooks.now()
        const results: Array<Record<string, unknown>> = []
        let succeeded = 0
        let failed = 0
        for (let index = 0; index < args.updates.length; index += 1) {
          const item = args.updates[index]!
          try {
            const todo = await applyUpdate(item)
            succeeded += 1
            results.push({
              index,
              id: item.id,
              ok: true,
              todo: toPublicTodo(todo, now)
            })
          } catch (err) {
            failed += 1
            results.push({
              index,
              id: item.id,
              ok: false,
              code: errorCode(err),
              message: errorMessage(err),
              ...(err instanceof TodoConflictError
                ? { latest: toPublicTodo(err.latest, now) }
                : {})
            })
          }
        }
        hooks.onActivity({
          at: now,
          action: 'update',
          title: '批量更新待办（成功 ' + succeeded + '，失败 ' + failed + '）'
        })
        return ok({
          now: formatLocalIso(now),
          total: args.updates.length,
          succeeded,
          failed,
          results
        })
      } catch (err) {
        return failError(err, hooks.now())
      }
    },

    async batchDeleteTodos(args) {
      try {
        const now = hooks.now()
        const results: Array<Record<string, unknown>> = []
        let succeeded = 0
        let failed = 0
        for (let index = 0; index < args.ids.length; index += 1) {
          const id = args.ids[index]!
          try {
            const existing = store.get(id)
            if (!existing) throw new TodoNotFoundError(id)
            await store.delete(id)
            succeeded += 1
            results.push({ index, id, ok: true, deleted: true, trashed: true })
          } catch (err) {
            failed += 1
            results.push({
              index,
              id,
              ok: false,
              code: errorCode(err),
              message: errorMessage(err)
            })
          }
        }
        hooks.onActivity({
          at: now,
          action: 'delete',
          title: '批量移入回收站（成功 ' + succeeded + '，失败 ' + failed + '）'
        })
        return ok({
          now: formatLocalIso(now),
          total: args.ids.length,
          succeeded,
          failed,
          results
        })
      } catch (err) {
        return failError(err, hooks.now())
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
        '按语义视图（inbox/today/upcoming/overdue/open/completed/all/trash）、某天或时间范围查询待办；keyword 为跨日期搜索。不传条件时返回全部未完成，不再默认只看今天。返回总数与分页游标；detail="brief" 可只取调度必需字段以省上下文。',
      inputSchema: listTodosInput,
      annotations: { readOnlyHint: true }
    },
    (args) => handlers.listTodos(args)
  )

  server.registerTool(
    'get_todo',
    {
      title: '读取单条待办',
      description: '按 id 读取一条待办，包含完成时间、版本号和派生显示状态。',
      inputSchema: getTodoInput,
      annotations: { readOnlyHint: true }
    },
    (args) => handlers.getTodo(args)
  )

  server.registerTool(
    'get_todo_overview',
    {
      title: '待办概览',
      description:
        '一次返回当前时间 now、时区 timezone，以及收集箱、今天、即将到来、已逾期、全部未完成、本周已完成与回收站数量；适合每次对话开始先调用，作为相对日期换算的时钟与全局概览。',
      inputSchema: getTodoOverviewInput,
      annotations: { readOnlyHint: true }
    },
    () => handlers.getOverview()
  )

  server.registerTool(
    'create_todo',
    {
      title: '新建待办',
      description:
        '创建事件（event，startAt/endAt，不可跨天）或任务（task，scheduledFor 计划何时做、dueAt 最晚何时完成，均可省略表示收集箱）。日期可用 YYYY-MM-DD（全天）或带时区 ISO。可带 priority、remindAt、parentId、noteId、recurrence、idempotencyKey。',
      inputSchema: createTodoInput
    },
    (args) => handlers.createTodo(args)
  )

  server.registerTool(
    'update_todo',
    {
      title: '更新待办',
      description:
        '按 id 更新字段；传 null 可清空 scheduledFor/dueAt/remindAt/parentId/noteId/recurrence。建议传 expectedVersion，不一致会返回最新快照。',
      inputSchema: updateTodoInput
    },
    (args) => handlers.updateTodo(args)
  )

  server.registerTool(
    'set_status',
    {
      title: '设置状态',
      description: '把待办状态设为 pending、done 或 cancelled；完成时写入 completedAt。建议传 expectedVersion。',
      inputSchema: setStatusInput
    },
    (args) => handlers.setStatus(args)
  )

  server.registerTool(
    'delete_todo',
    {
      title: '移入回收站',
      description: '把待办软删除到回收站，保留数据与附件，可用 restore_todo 恢复。',
      inputSchema: deleteTodoInput,
      annotations: { destructiveHint: true }
    },
    (args) => handlers.deleteTodo(args)
  )

  server.registerTool(
    'restore_todo',
    {
      title: '恢复待办',
      description: '从回收站恢复一条待办。',
      inputSchema: restoreTodoInput
    },
    (args) => handlers.restoreTodo(args)
  )

  server.registerTool(
    'batch_create_todos',
    {
      title: '批量新建待办',
      description:
        '原子批量创建 1–50 条待办，单条字段与 create_todo 相同。任意一项校验失败则整批不写入；相同 idempotencyKey 会复用已有任务。返回逐项 index、created 与 todo。',
      inputSchema: batchCreateTodosInput
    },
    (args) => handlers.batchCreateTodos(args)
  )

  server.registerTool(
    'batch_update_todos',
    {
      title: '批量更新待办',
      description:
        '逐项更新 1–50 条待办，每条可带任意 update_todo 字段（含 status、scheduledFor、dueAt、priority 等），用于批量完成、重排或改优先级。每项独立返回 ok/todo 或 code/message/latest，允许部分成功；建议带 expectedVersion。',
      inputSchema: batchUpdateTodosInput
    },
    (args) => handlers.batchUpdateTodos(args)
  )

  server.registerTool(
    'batch_delete_todos',
    {
      title: '批量移入回收站',
      description:
        '把 1–50 条待办批量移入回收站，保留恢复能力；逐项返回结果，允许部分成功。',
      inputSchema: batchDeleteTodosInput,
      annotations: { destructiveHint: true }
    },
    (args) => handlers.batchDeleteTodos(args)
  )
}

function ok(payload: unknown): CallToolResult {
  const normalized =
    typeof payload === 'object' && payload !== null && !Array.isArray(payload)
      ? { ok: true, ...(payload as Record<string, unknown>) }
      : payload
  return {
    content: [{ type: 'text', text: JSON.stringify(normalized, null, 2) }]
  }
}

function fail(message: string): CallToolResult {
  return {
    content: [{ type: 'text', text: message }],
    isError: true
  }
}

function failError(err: unknown, now: number): CallToolResult {
  if (err instanceof TodoConflictError) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              ok: false,
              code: 'conflict',
              message: err.message,
              latest: toPublicTodo(err.latest, now)
            },
            null,
            2
          )
        }
      ]
    }
  }
  return fail(describeError(err))
}

function describeError(err: unknown): string {
  if (
    err instanceof AttachmentError ||
    err instanceof TodoValidationError ||
    err instanceof TodoNotFoundError ||
    err instanceof TodoConflictError
  ) {
    return err.message
  }
  // 未预期异常可能带绝对路径或底层系统细节，只记录到主进程日志，不通过 MCP 返回。
  console.error('[mcp] 待办工具内部错误', err)
  return '待办操作失败'
}

function toBriefTodo(todo: Todo, now: number): Record<string, unknown> {
  const state = getDisplayState(todo, now)
  const base: Record<string, unknown> = {
    id: todo.id,
    kind: todo.kind,
    title: todo.title,
    status: todo.status,
    priority: todo.priority,
    version: todo.version,
    displayState: state,
    isOverdue: state === 'overdue',
    attachmentCount: todo.attachments.length
  }
  if (todo.completedAt !== undefined) base.completedAt = formatLocalIso(todo.completedAt)
  if (todo.deletedAt !== undefined) base.deletedAt = formatLocalIso(todo.deletedAt)
  if (todo.remindAt !== undefined) base.remindAt = formatLocalIso(todo.remindAt)
  if (todo.parentId !== undefined) base.parentId = todo.parentId
  if (todo.noteId !== undefined) base.noteId = todo.noteId
  if (todo.kind === 'event') {
    base.startAt = formatLocalIso(todo.startAt)
    base.endAt = formatLocalIso(todo.endAt)
    return base
  }
  if (todo.scheduledFor !== undefined) {
    const formatted = formatTaskTime(todo.scheduledFor, todo.scheduledAllDay)
    if (formatted !== undefined) base.scheduledFor = formatted
  }
  if (todo.dueAt !== undefined) {
    const formatted = formatTaskTime(todo.dueAt, todo.dueAllDay)
    if (formatted !== undefined) base.dueAt = formatted
  }
  if (todo.recurrence !== undefined) base.recurrence = todo.recurrence
  return base
}

function toPublicTodo(todo: Todo, now: number): PublicTodo {
  const state = getDisplayState(todo, now)
  const base: PublicTodo = {
    id: todo.id,
    kind: todo.kind,
    title: todo.title,
    description: todo.description,
    status: todo.status,
    priority: todo.priority,
    source: todo.source,
    version: todo.version,
    attachments: todo.attachments.map((attachment) => ({
      id: attachment.id,
      file: attachment.file,
      addedAt: formatLocalIso(attachment.addedAt)
    })),
    createdAt: formatLocalIso(todo.createdAt),
    updatedAt: formatLocalIso(todo.updatedAt),
    displayState: state,
    isOverdue: state === 'overdue'
  }
  if (todo.completedAt !== undefined) base.completedAt = formatLocalIso(todo.completedAt)
  if (todo.deletedAt !== undefined) base.deletedAt = formatLocalIso(todo.deletedAt)
  if (todo.remindAt !== undefined) base.remindAt = formatLocalIso(todo.remindAt)
  if (todo.parentId !== undefined) base.parentId = todo.parentId
  if (todo.noteId !== undefined) base.noteId = todo.noteId
  if (todo.kind === 'event') {
    return { ...base, startAt: formatLocalIso(todo.startAt), endAt: formatLocalIso(todo.endAt) }
  }
  if (todo.scheduledFor !== undefined) {
    const formatted = formatTaskTime(todo.scheduledFor, todo.scheduledAllDay)
    if (formatted !== undefined) base.scheduledFor = formatted
  }
  if (todo.dueAt !== undefined) {
    const formatted = formatTaskTime(todo.dueAt, todo.dueAllDay)
    if (formatted !== undefined) base.dueAt = formatted
  }
  if (todo.recurrence !== undefined) base.recurrence = todo.recurrence
  return base
}
