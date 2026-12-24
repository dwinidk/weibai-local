import dayjs from 'dayjs'
import type {
  Attachment,
  CreateTaskInput,
  Todo,
  TodoPriority,
  TodoRecurrence,
  TodoStatus,
  UpdateTodoPatch
} from '../../shared/todo'
import type { RecurrenceFrequency } from '../../shared/todo'
import { dayKey, endOfLocalDay, startOfLocalDay } from '../../shared/time'

export interface PanelTodo {
  id: string
  title: string
  notes: string
  /** 行内展示的辅助文本：任务为备注，事件附带时间段。 */
  detail: string
  date: string
  /** 是否真正完成；已取消任务不算完成。 */
  done: boolean
  cancelled: boolean
  status: TodoStatus
  trashed: boolean
  raw: Todo
}

export const MAX_ATTACHMENTS = 10
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
export const ALLOWED_ATTACHMENT_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'] as const
const ALLOWED_ATTACHMENT_SET = new Set<string>(ALLOWED_ATTACHMENT_EXTENSIONS)

export const PRIORITY_OPTIONS: ReadonlyArray<{ value: TodoPriority; label: string }> = [
  { value: 0, label: '无' },
  { value: 1, label: '低' },
  { value: 2, label: '中' },
  { value: 3, label: '高' }
]

export const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'] as const

export const RECURRENCE_OPTIONS: ReadonlyArray<{ value: '' | RecurrenceFrequency; label: string }> = [
  { value: '', label: '不重复' },
  { value: 'daily', label: '每天' },
  { value: 'weekly', label: '每周' },
  { value: 'monthly', label: '每月' }
]

export interface RecurrenceDraft {
  frequency: '' | RecurrenceFrequency
  interval: number
  /** 1=周一 … 7=周日，与后端一致。 */
  weekdays: number[]
}

export interface PendingAttachment {
  key: string
  name: string
  bytes: Uint8Array
  previewUrl: string
}

export interface TodoDraft {
  id: string | null
  raw: Todo | null
  title: string
  notes: string
  /** 安排日期：任务为 scheduledFor 的日期；事件为开始日期。 */
  date: string
  priority: TodoPriority
  dueDate: string
  /** 空字符串表示全天，截止为当天 23:59:59.999。 */
  dueTime: string
  /** datetime-local 值 YYYY-MM-DDTHH:mm，空字符串表示未设置。 */
  remindAt: string
  recurrence: RecurrenceDraft
  parentId: string
  noteId: string
  existingAttachments: Attachment[]
  pendingAttachments: PendingAttachment[]
}

/** 面板只显示一个“安排日期”：优先计划日，其次截止日；事件取开始日。 */
export function panelDateForTodo(todo: Todo): string {
  if (todo.kind === 'event') return dayKey(todo.startAt)
  const anchor = todo.scheduledFor ?? todo.dueAt
  return anchor === undefined ? '' : dayKey(anchor)
}

export function toPanelTodo(todo: Todo): PanelTodo {
  let detail = todo.description
  if (todo.kind === 'event') {
    const time = dayjs(todo.startAt).format('HH:mm') + '–' + dayjs(todo.endAt).format('HH:mm')
    detail = todo.description ? time + ' · ' + todo.description : time
  }
  if (todo.status === 'cancelled') detail = detail ? detail + ' · 已取消' : '已取消'
  return {
    id: todo.id,
    title: todo.title,
    notes: todo.description,
    detail,
    date: panelDateForTodo(todo),
    done: todo.status === 'done',
    cancelled: todo.status === 'cancelled',
    status: todo.status,
    trashed: todo.deletedAt !== undefined,
    raw: todo
  }
}

export function newTaskInput(title: string, notes: string, date: string): CreateTaskInput {
  const base: CreateTaskInput = {
    kind: 'task',
    title,
    description: notes
  }
  if (!date) return base
  return {
    ...base,
    scheduledFor: dayjs(date).startOf('day').valueOf(),
    scheduledAllDay: true
  }
}

function atSameClock(dayStart: number, original: number): number {
  const source = dayjs(original)
  return dayjs(dayStart).hour(source.hour()).minute(source.minute()).second(0).millisecond(0).valueOf()
}

/**
 * 把面板上的“安排日期”转换为数据层补丁。
 * - 日期未变化：不动时间字段，保留隐藏的计划时刻/截止/提醒等。
 * - 任务已有计划日：改计划日并保留原时刻（若原来是全天则继续全天）。
 * - 任务只有截止日：改截止日，保留原时刻/全天标志。
 * - 无日期任务：新增全天计划日。
 * - 事件：整体平移起止时间，保持同一日的时刻不变。
 */
export function buildDatePatch(raw: Todo, nextDate: string): UpdateTodoPatch {
  const currentDate = panelDateForTodo(raw)
  if (nextDate === currentDate) return {}
  if (raw.kind === 'event') {
    if (!nextDate) return {}
    const deltaDays = Math.round(
      (new Date(nextDate + 'T12:00:00').getTime() - new Date(currentDate + 'T12:00:00').getTime()) /
        86_400_000
    )
    const shift = (timestamp: number): number => {
      const date = new Date(timestamp)
      date.setDate(date.getDate() + deltaDays)
      return date.getTime()
    }
    return { startAt: shift(raw.startAt), endAt: shift(raw.endAt) }
  }
  if (!nextDate) {
    if (raw.scheduledFor !== undefined && raw.dueAt === undefined) return { scheduledFor: null }
    if (raw.scheduledFor === undefined && raw.dueAt !== undefined) return { dueAt: null }
    if (raw.scheduledFor !== undefined && raw.dueAt !== undefined) return { scheduledFor: null }
    return {}
  }
  const dayStart = dayjs(nextDate).startOf('day').valueOf()
  if (raw.scheduledFor !== undefined) {
    const allDay = raw.scheduledAllDay === true
    return {
      scheduledFor: allDay ? dayStart : atSameClock(dayStart, raw.scheduledFor),
      scheduledAllDay: allDay
    }
  }
  if (raw.dueAt !== undefined) {
    const allDay = raw.dueAllDay === true
    return {
      dueAt: allDay ? dayjs(nextDate).endOf('day').valueOf() : atSameClock(dayStart, raw.dueAt),
      dueAllDay: allDay
    }
  }
  return { scheduledFor: dayStart, scheduledAllDay: true }
}

export function matchesQuery(task: PanelTodo, query: string): boolean {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return true
  return (task.title + ' ' + task.raw.description).toLocaleLowerCase().includes(normalized)
}

export function priorityName(value: TodoPriority | undefined): string {
  return PRIORITY_OPTIONS.find((option) => option.value === (value ?? 0))?.label ?? '无'
}

export function priorityBadge(value: TodoPriority): string {
  return value > 0 ? priorityName(value) + '优先级' : ''
}

/** 只有未完成、未取消、未删除且已超过 dueAt 的任务才算逾期（全天截止存当天日末）。 */
export function isOverdue(todo: Todo, now: number): boolean {
  return (
    todo.kind === 'task' &&
    todo.status === 'pending' &&
    todo.deletedAt === undefined &&
    todo.dueAt !== undefined &&
    todo.dueAt < now
  )
}

export function isPending(todo: Todo): boolean {
  return todo.status === 'pending' && todo.deletedAt === undefined
}

export function deadlineTimestamp(todo: Todo): number {
  return todo.kind === 'task' && todo.dueAt !== undefined ? todo.dueAt : Number.POSITIVE_INFINITY
}

export function anchorDate(todo: Todo): string {
  return panelDateForTodo(todo)
}

export function recurrenceLabel(
  rule:
    | { frequency: '' | RecurrenceFrequency; interval: number; weekdays?: number[] }
    | TodoRecurrence
    | undefined
    | null
): string {
  if (!rule || !rule.frequency) return ''
  const interval = rule.interval > 1 ? String(rule.interval) : ''
  const unit = { daily: '天', weekly: '周', monthly: '月' }[rule.frequency]
  let label = '每' + interval + unit
  if (rule.frequency === 'weekly' && rule.weekdays && rule.weekdays.length > 0) {
    const sorted = [...new Set(rule.weekdays)].sort((a, b) => a - b)
    label += sorted
      .map((day) => WEEKDAY_LABELS[day - 1] ?? '')
      .filter(Boolean)
      .join('、')
  }
  return label
}

export function shortDateLabel(key: string): string {
  const date = dayjs(key)
  return date.isValid() ? date.format('M月D日') : ''
}

export interface DueDisplay {
  text: string
  overdue: boolean
}

export function dueDisplay(todo: Todo, now: number): DueDisplay | null {
  if (todo.kind !== 'task' || todo.dueAt === undefined) return null
  const overdue = isOverdue(todo, now)
  const date = shortDateLabel(dayKey(todo.dueAt))
  const time = todo.dueAllDay === true ? '' : ' ' + dayjs(todo.dueAt).format('HH:mm')
  return { text: (overdue ? '已逾期 ' : '截止 ') + date + time, overdue }
}

export function formatDateTimeInput(timestamp: number | undefined): string {
  return timestamp === undefined ? '' : dayjs(timestamp).format('YYYY-MM-DDTHH:mm')
}

export function parseDateTimeInput(value: string): number | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const date = dayjs(trimmed)
  if (!date.isValid()) return undefined
  return date.second(0).millisecond(0).valueOf()
}

export function attachmentPreviewUrl(file: string): string {
  const path = file
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')
  return 'weibai-asset://local/' + path
}

export function attachmentDisplayName(file: string, index: number): string {
  const name = file.split('/').pop() ?? ''
  return name || '图片 ' + (index + 1)
}

export function validateAttachmentSelection(
  files: ReadonlyArray<{ name: string; size: number }>,
  remaining: number
): string | null {
  if (files.length === 0) return null
  if (files.length > remaining) {
    return '最多 ' + MAX_ATTACHMENTS + ' 张，还可添加 ' + Math.max(0, remaining) + ' 张。'
  }
  for (const file of files) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!ALLOWED_ATTACHMENT_SET.has(ext)) {
      return '请选择 PNG、JPEG、WebP 或 GIF 图片。'
    }
    if (file.size === 0) return '图片为空：' + file.name
    if (file.size > MAX_ATTACHMENT_BYTES) return '每张图片不可超过 20 MB：' + file.name
  }
  return null
}

export function emptyTodoDraft(date = ''): TodoDraft {
  return {
    id: null,
    raw: null,
    title: '',
    notes: '',
    date,
    priority: 0,
    dueDate: '',
    dueTime: '',
    remindAt: '',
    recurrence: { frequency: '', interval: 1, weekdays: [] },
    parentId: '',
    noteId: '',
    existingAttachments: [],
    pendingAttachments: []
  }
}

export function draftFromTodo(todo: Todo): TodoDraft {
  let date = ''
  let dueDate = ''
  let dueTime = ''
  let recurrence: RecurrenceDraft = { frequency: '', interval: 1, weekdays: [] }
  if (todo.kind === 'event') {
    date = dayKey(todo.startAt)
  } else {
    date = todo.scheduledFor !== undefined ? dayKey(todo.scheduledFor) : ''
    if (todo.dueAt !== undefined) {
      dueDate = dayKey(todo.dueAt)
      dueTime = todo.dueAllDay === true ? '' : dayjs(todo.dueAt).format('HH:mm')
    }
    if (todo.recurrence) {
      recurrence = {
        frequency: todo.recurrence.frequency,
        interval: todo.recurrence.interval,
        weekdays: [...(todo.recurrence.weekdays ?? [])].sort((a, b) => a - b)
      }
    }
  }
  return {
    id: todo.id,
    raw: todo,
    title: todo.title,
    notes: todo.description,
    date,
    priority: todo.priority,
    dueDate,
    dueTime,
    remindAt: formatDateTimeInput(todo.remindAt),
    recurrence,
    parentId: todo.kind === 'task' ? todo.parentId ?? '' : '',
    noteId: todo.noteId ?? '',
    existingAttachments: todo.attachments.map((attachment) => ({ ...attachment })),
    pendingAttachments: []
  }
}

export function draftFingerprint(draft: TodoDraft): string {
  return JSON.stringify({
    id: draft.id,
    title: draft.title,
    notes: draft.notes,
    date: draft.date,
    priority: draft.priority,
    dueDate: draft.dueDate,
    dueTime: draft.dueTime,
    remindAt: draft.remindAt,
    recurrence: {
      frequency: draft.recurrence.frequency,
      interval: draft.recurrence.interval,
      weekdays: [...draft.recurrence.weekdays].sort((a, b) => a - b)
    },
    parentId: draft.parentId,
    noteId: draft.noteId,
    existingAttachmentIds: draft.existingAttachments.map((attachment) => attachment.id),
    pendingAttachmentNames: draft.pendingAttachments.map((attachment) => attachment.name)
  })
}

export function draftRecurrenceError(draft: TodoDraft): string | null {
  if (!draft.recurrence.frequency) return null
  if (!draft.date && !draft.dueDate) return '先设置安排日期或截止日期。'
  const interval = draft.recurrence.interval
  if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
    return '重复间隔需为 1–365 的整数。'
  }
  if (draft.recurrence.frequency === 'weekly' && draft.recurrence.weekdays.length === 0) {
    return '每周至少选择一天。'
  }
  return null
}

function normalizedRecurrence(rule: TodoRecurrence | null | undefined): TodoRecurrence | null {
  if (!rule) return null
  const normalized: TodoRecurrence = { frequency: rule.frequency, interval: rule.interval }
  if (rule.frequency === 'weekly' && rule.weekdays && rule.weekdays.length > 0) {
    normalized.weekdays = [...new Set(rule.weekdays)].sort((a, b) => a - b)
  }
  return normalized
}

function recurrenceFromDraft(draft: TodoDraft): TodoRecurrence | null {
  const frequency = draft.recurrence.frequency
  if (!frequency) return null
  const rule: TodoRecurrence = { frequency, interval: draft.recurrence.interval }
  if (frequency === 'weekly') {
    rule.weekdays = [...new Set(draft.recurrence.weekdays)].sort((a, b) => a - b)
  }
  return rule
}

function dueFromDraft(draft: TodoDraft): { dueAt: number; dueAllDay: boolean } | null {
  if (!draft.dueDate) return null
  if (!draft.dueTime) {
    return { dueAt: endOfLocalDay(dayjs(draft.dueDate).valueOf()), dueAllDay: true }
  }
  const timestamp = parseDateTimeInput(draft.dueDate + 'T' + draft.dueTime)
  if (timestamp === undefined) throw new Error('截止时间格式不正确')
  return { dueAt: timestamp, dueAllDay: false }
}

export function buildCreateInput(draft: TodoDraft): CreateTaskInput {
  const input: CreateTaskInput = {
    kind: 'task',
    title: draft.title.trim(),
    description: draft.notes.trim(),
    priority: draft.priority
  }
  if (draft.date) {
    input.scheduledFor = startOfLocalDay(dayjs(draft.date).valueOf())
    input.scheduledAllDay = true
  }
  const due = dueFromDraft(draft)
  if (due) {
    input.dueAt = due.dueAt
    input.dueAllDay = due.dueAllDay
  }
  const remindAt = parseDateTimeInput(draft.remindAt)
  if (remindAt !== undefined) input.remindAt = remindAt
  if (draft.parentId) input.parentId = draft.parentId
  if (draft.noteId) input.noteId = draft.noteId
  const recurrence = recurrenceFromDraft(draft)
  if (recurrence) input.recurrence = recurrence
  return input
}

function sameAttachments(a: readonly Attachment[], b: readonly Attachment[]): boolean {
  return a.length === b.length && a.every((item, index) => item.id === b[index]?.id && item.file === b[index]?.file)
}

/**
 * 只提交与原任务不同的字段；附件列表只在删除既有附件或新增待上传附件时提交，
 * 新附件字节由 IPC 的 uploads 参数追加。
 */
export function buildUpdatePatch(draft: TodoDraft, pendingUploadCount = 0): UpdateTodoPatch {
  const raw = draft.raw
  if (!raw) throw new Error('缺少原始待办')
  const patch: UpdateTodoPatch = {}
  const title = draft.title.trim()
  const notes = draft.notes.trim()
  if (title !== raw.title) patch.title = title
  if (notes !== raw.description) patch.description = notes
  if (draft.priority !== raw.priority) patch.priority = draft.priority

  const nextRemind = parseDateTimeInput(draft.remindAt)
  if (nextRemind !== raw.remindAt) patch.remindAt = nextRemind ?? null

  if (draft.noteId !== (raw.noteId ?? '')) patch.noteId = draft.noteId || null

  if (raw.kind === 'event') {
    if (draft.date !== dayKey(raw.startAt)) {
      if (!draft.date) throw new Error('事件必须保留日期')
      Object.assign(patch, buildDatePatch(raw, draft.date))
    }
    if (!sameAttachments(raw.attachments, draft.existingAttachments) || pendingUploadCount > 0) {
      patch.attachments = draft.existingAttachments.map((attachment) => ({ ...attachment }))
    }
    return patch
  }

  if (draft.date !== (raw.scheduledFor !== undefined ? dayKey(raw.scheduledFor) : '')) {
    if (!draft.date) {
      patch.scheduledFor = null
      patch.scheduledAllDay = null
    } else if (raw.scheduledFor !== undefined) {
      const allDay = raw.scheduledAllDay === true
      patch.scheduledFor = allDay
        ? startOfLocalDay(dayjs(draft.date).valueOf())
        : atSameClock(dayjs(draft.date).startOf('day').valueOf(), raw.scheduledFor)
      patch.scheduledAllDay = allDay
    } else {
      patch.scheduledFor = startOfLocalDay(dayjs(draft.date).valueOf())
      patch.scheduledAllDay = true
    }
  }

  const rawDueDate = raw.dueAt !== undefined ? dayKey(raw.dueAt) : ''
  const rawDueTime = raw.dueAt !== undefined && raw.dueAllDay !== true ? dayjs(raw.dueAt).format('HH:mm') : ''
  if (draft.dueDate !== rawDueDate || draft.dueTime !== rawDueTime) {
    const due = dueFromDraft(draft)
    if (!due) {
      patch.dueAt = null
      patch.dueAllDay = null
    } else {
      patch.dueAt = due.dueAt
      patch.dueAllDay = due.dueAllDay
    }
  }

  if (draft.parentId !== (raw.parentId ?? '')) patch.parentId = draft.parentId || null

  const rawRecurrence = normalizedRecurrence(raw.recurrence)
  const nextRecurrence = recurrenceFromDraft(draft)
  if (JSON.stringify(rawRecurrence) !== JSON.stringify(nextRecurrence)) {
    patch.recurrence = nextRecurrence
  }

  if (!sameAttachments(raw.attachments, draft.existingAttachments) || pendingUploadCount > 0) {
    patch.attachments = draft.existingAttachments.map((attachment) => ({ ...attachment }))
  }
  return patch
}
