import { z } from 'zod'
import type {
  Attachment as SharedAttachment,
  CreateTodoInput as SharedCreateTodoInput,
  EventTodo as SharedEventTodo,
  TaskTodo as SharedTaskTodo,
  Todo as SharedTodo,
  TodoSource as SharedTodoSource,
  TodoStatus as SharedTodoStatus,
  UpdateTodoPatch as SharedUpdateTodoPatch
} from '../../shared/todo'
import { isSameLocalDay } from '../../shared/time'

export const todoKindSchema = z.enum(['event', 'task'])
export const todoStatusSchema = z.enum(['pending', 'done', 'cancelled'])
export const todoSourceSchema = z.enum(['manual', 'mcp'])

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
  attachments: z.array(attachmentSchema),
  source: todoSourceSchema,
  createdAt: z.number().int(),
  updatedAt: z.number().int()
})

export const eventTodoSchema = todoBaseSchema.extend({
  kind: z.literal('event'),
  startAt: z.number().int(),
  endAt: z.number().int()
})

export const taskTodoSchema = todoBaseSchema.extend({
  kind: z.literal('task'),
  dueAt: z.number().int()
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

const createTodoBaseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).optional(),
  attachments: z.array(attachmentSchema).optional(),
  source: todoSourceSchema.optional()
})

export const createTodoInputSchema = z
  .discriminatedUnion('kind', [
    createTodoBaseSchema.extend({
      kind: z.literal('event'),
      startAt: z.number().int(),
      endAt: z.number().int()
    }),
    createTodoBaseSchema.extend({
      kind: z.literal('task'),
      dueAt: z.number().int()
    })
  ])
  .refine((todo) => todo.kind !== 'event' || todo.endAt > todo.startAt, {
    message: '结束时间必须晚于开始时间',
    path: ['endAt']
  })
  .refine((todo) => todo.kind !== 'event' || isSameLocalDay(todo.startAt, todo.endAt), {
    message: '事件不能跨天',
    path: ['endAt']
  })

export const updateTodoPatchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  startAt: z.number().int().optional(),
  endAt: z.number().int().optional(),
  dueAt: z.number().int().optional(),
  attachments: z.array(attachmentSchema).optional(),
  status: todoStatusSchema.optional()
})

export const dataFileSchema = z.object({
  version: z.literal(1),
  todos: z.array(todoSchema).refine(
    (todos) => new Set(todos.map((todo) => todo.id)).size === todos.length,
    { message: '待办 id 重复' }
  )
})

export type TodoKind = z.infer<typeof todoKindSchema>
export type TodoStatus = z.infer<typeof todoStatusSchema>
export type TodoSource = z.infer<typeof todoSourceSchema>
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