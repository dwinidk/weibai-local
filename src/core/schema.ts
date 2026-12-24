import { z } from 'zod'
import type {
  Attachment as SharedAttachment,
  CreateTodoInput as SharedCreateTodoInput,
  EventTodo as SharedEventTodo,
  TaskTodo as SharedTaskTodo,
  Todo as SharedTodo,
  TodoPriority as SharedTodoPriority,
  TodoRecurrence as SharedTodoRecurrence,
  TodoSource as SharedTodoSource,
  TodoStatus as SharedTodoStatus,
  UpdateTodoPatch as SharedUpdateTodoPatch
} from '../shared/todo'
import { isSameLocalDay } from '../shared/time'

export const todoKindSchema = z.enum(['event', 'task'])
export const todoStatusSchema = z.enum(['pending', 'done', 'cancelled'])
export const todoSourceSchema = z.enum(['manual', 'mcp'])
export const todoPrioritySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3)
])
export const recurrenceFrequencySchema = z.enum(['daily', 'weekly', 'monthly'])

export const todoRecurrenceSchema = z
  .object({
    frequency: recurrenceFrequencySchema,
    interval: z.number().int().min(1).max(365),
    weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional()
  })
  .refine((value) => !value.weekdays || new Set(value.weekdays).size === value.weekdays.length, {
    message: 'weekdays 不能重复',
    path: ['weekdays']
  })

export const attachmentSchema = z.object({
  id: z.string().min(1),
  file: z.string().min(1),
  addedAt: z.number().int().nonnegative()
})

const todoBaseSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().max(5000),
  status: todoStatusSchema,
  priority: todoPrioritySchema.default(0),
  attachments: z.array(attachmentSchema),
  source: todoSourceSchema,
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  version: z.number().int().positive().default(1),
  completedAt: z.number().int().optional(),
  remindAt: z.number().int().optional(),
  parentId: z.string().min(1).optional(),
  noteId: z.string().min(1).max(128).optional(),
  deletedAt: z.number().int().optional(),
  idempotencyKey: z.string().min(1).max(200).optional()
})

export const eventTodoSchema = todoBaseSchema.extend({
  kind: z.literal('event'),
  startAt: z.number().int(),
  endAt: z.number().int()
})

export const taskTodoSchema = todoBaseSchema.extend({
  kind: z.literal('task'),
  scheduledFor: z.number().int().optional(),
  scheduledAllDay: z.boolean().optional(),
  dueAt: z.number().int().optional(),
  dueAllDay: z.boolean().optional(),
  recurrence: todoRecurrenceSchema.optional()
})

export const todoSchema = z
  .discriminatedUnion('kind', [eventTodoSchema, taskTodoSchema])
  .refine((todo) => todo.kind !== 'event' || todo.endAt > todo.startAt, {
    message: '结束时间必须晚于开始时间',
    path: ['endAt']
  })
  .refine((todo) => todo.kind !== 'event' || isSameLocalDay(todo.startAt, todo.endAt), {
    message: '事件不能跨天',
    path: ['endAt']
  })
  .refine(
    (todo) =>
      todo.kind !== 'task' || !todo.recurrence || todo.scheduledFor !== undefined || todo.dueAt !== undefined,
    { message: '重复任务需要计划时间或截止时间', path: ['recurrence'] }
  )

const createTodoBaseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).optional(),
  attachments: z.array(attachmentSchema).optional(),
  source: todoSourceSchema.optional(),
  priority: todoPrioritySchema.optional(),
  remindAt: z.number().int().optional(),
  parentId: z.string().min(1).optional(),
  noteId: z.string().min(1).max(128).optional(),
  idempotencyKey: z.string().trim().min(1).max(200).optional()
})

const createTaskSchema = createTodoBaseSchema
  .extend({
    kind: z.literal('task'),
    scheduledFor: z.number().int().optional(),
    scheduledAllDay: z.boolean().optional(),
    dueAt: z.number().int().optional(),
    dueAllDay: z.boolean().optional(),
    recurrence: todoRecurrenceSchema.optional()
  })
  .refine(
    (todo) => !todo.recurrence || todo.scheduledFor !== undefined || todo.dueAt !== undefined,
    { message: '重复任务需要计划时间或截止时间', path: ['recurrence'] }
  )

export const createTodoInputSchema = z.discriminatedUnion('kind', [
  createTodoBaseSchema.extend({
    kind: z.literal('event'),
    startAt: z.number().int(),
    endAt: z.number().int()
  }),
  createTaskSchema
]).refine((todo) => todo.kind !== 'event' || todo.endAt > todo.startAt, {
  message: '结束时间必须晚于开始时间',
  path: ['endAt']
}).refine((todo) => todo.kind !== 'event' || isSameLocalDay(todo.startAt, todo.endAt), {
  message: '事件不能跨天',
  path: ['endAt']
})

export const updateTodoPatchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  startAt: z.number().int().optional(),
  endAt: z.number().int().optional(),
  scheduledFor: z.number().int().nullable().optional(),
  scheduledAllDay: z.boolean().nullable().optional(),
  dueAt: z.number().int().nullable().optional(),
  dueAllDay: z.boolean().nullable().optional(),
  recurrence: todoRecurrenceSchema.nullable().optional(),
  remindAt: z.number().int().nullable().optional(),
  parentId: z.string().min(1).nullable().optional(),
  noteId: z.string().min(1).max(128).nullable().optional(),
  attachments: z.array(attachmentSchema).optional(),
  status: todoStatusSchema.optional(),
  priority: todoPrioritySchema.optional()
})

export const dataFileSchema = z.object({
  version: z.literal(2),
  todos: z.array(todoSchema).refine(
    (todos) => new Set(todos.map((todo) => todo.id)).size === todos.length,
    { message: '待办 id 重复' }
  )
})

export type TodoKind = z.infer<typeof todoKindSchema>
export type TodoStatus = z.infer<typeof todoStatusSchema>
export type TodoSource = z.infer<typeof todoSourceSchema>
export type TodoPriority = z.infer<typeof todoPrioritySchema>
export type TodoRecurrence = z.infer<typeof todoRecurrenceSchema>
export type Attachment = z.infer<typeof attachmentSchema>
export type EventTodo = z.infer<typeof eventTodoSchema>
export type TaskTodo = z.infer<typeof taskTodoSchema>
export type Todo = z.infer<typeof todoSchema>
export type CreateTodoInput = z.input<typeof createTodoInputSchema>
export type UpdateTodoPatch = z.input<typeof updateTodoPatchSchema>

type AssertTrue<T extends true> = T
type Exact<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
  ? true
  : false

export type SharedTypeParity = [
  AssertTrue<Exact<TodoStatus, SharedTodoStatus>>,
  AssertTrue<Exact<TodoPriority, SharedTodoPriority>>,
  AssertTrue<Exact<TodoRecurrence, SharedTodoRecurrence>>,
  AssertTrue<Exact<TodoSource, SharedTodoSource>>,
  AssertTrue<Exact<Attachment, SharedAttachment>>,
  AssertTrue<Exact<EventTodo, SharedEventTodo>>,
  AssertTrue<Exact<TaskTodo, SharedTaskTodo>>,
  AssertTrue<Exact<Todo, SharedTodo>>,
  AssertTrue<Exact<CreateTodoInput, SharedCreateTodoInput>>,
  AssertTrue<Exact<UpdateTodoPatch, SharedUpdateTodoPatch>>
]

export function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.map(String).join('.') : '(root)'
      return `${path}: ${issue.message}`
    })
    .join('；')
}
