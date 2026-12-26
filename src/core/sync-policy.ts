import { createHash } from 'node:crypto'
import type { NoteMeta, NoteRecord, NoteTrashItem } from '../shared/notes'
import type { Todo } from '../shared/todo'
import type {
  SyncIssue,
  SyncItemType,
  SyncReceiptView,
  SyncRow,
  SyncRowStatus
} from '../shared/sync'

export const TODO_LOCAL_ONLY = ['优先级', '重复规则', '子任务', '提醒', '附件'] as const
export const NOTE_LOCAL_ONLY = ['自定义属性', '别名', '历史版本'] as const
export const ISSUE_LABELS: Record<SyncIssue, string> = {
  conflict: '本地和云端都改过',
  failed: '上次上传失败',
  missing: '云端记录已不存在'
}
export const SYNC_PREVIEW_LIMIT = 1400

export type SyncEntity = 'event' | 'task' | 'note'

export interface SyncDraft {
  id: string
  localId: string
  entity: SyncEntity
  type: SyncItemType
  title: string
  context: string
  bodyExcerpt: string
  bodyTruncated: boolean
  revision: string
  localOnly: string[]
  topics: string[]
  payload: Record<string, unknown>
}

export interface SyncSourceView {
  draft: SyncDraft | null
  row: SyncRow
}

export interface CollectSyncRowsInput {
  todos: readonly Todo[]
  activeNotes: readonly NoteRecord[]
  trashNotes: readonly NoteTrashItem[]
  receipts: Readonly<Record<string, SyncReceiptView>>
  todayStart: number
  timeZone?: string
  currentId?: string
}

export interface CollectSyncRowsResult {
  rows: SyncRow[]
  drafts: Map<string, SyncDraft>
}

export function stableHash(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export function normalizeTopicIdentity(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function normalizedRevisionTopics(tags: readonly string[]): string[] {
  const out = new Set<string>()
  for (const raw of tags) {
    if (typeof raw !== 'string') continue
    const normalized = normalizeTopicIdentity(raw)
    if (normalized) out.add(normalized)
  }
  return [...out].sort()
}

export function excerptForSync(
  text: string,
  limit = SYNC_PREVIEW_LIMIT
): { excerpt: string; truncated: boolean } {
  const value = String(text ?? '')
  return { excerpt: value.slice(0, limit), truncated: value.length > limit }
}

export function localTimezoneName(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
  } catch {
    return 'Asia/Shanghai'
  }
}

export function startOfLocalDay(now: number): number {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

export function formatSyncDate(ms: number, withTime = false): string {
  const date = new Date(ms)
  const pad = (value: number): string => String(value).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return withTime ? `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}` : day
}

export function noteTitleForSync(note: Pick<NoteMeta, 'title'>): string {
  return note.title.trim() || '未命名笔记'
}

export function noteRevision(note: Pick<NoteRecord, 'title' | 'content' | 'folder' | 'tags'>): string {
  return stableHash({
    title: noteTitleForSync(note),
    content: String(note.content ?? '').trim(),
    folder: String(note.folder ?? ''),
    // 仅同步字段参与指纹；自定义属性、别名、本地版本号等不改变 revision。
    topics: normalizedRevisionTopics(note.tags ?? [])
  })
}

export function taskDueMs(todo: Extract<Todo, { kind: 'task' }>): number | undefined {
  return todo.dueAt ?? todo.scheduledFor
}

export function todoRevision(todo: Todo): string {
  if (todo.kind === 'event') {
    return stableHash({
      kind: 'event',
      title: todo.title.trim(),
      description: todo.description.trim(),
      start: todo.startAt,
      end: todo.endAt,
      status: todo.status
    })
  }
  return stableHash({
    kind: 'task',
    title: todo.title.trim(),
    description: todo.description.trim(),
    // 云端只认 due：有 dueAt 用 dueAt，否则用 scheduledFor；同时存在时 scheduledFor 仅本地。
    due: taskDueMs(todo) ?? 0,
    status: todo.status
  })
}

export function todoContext(todo: Todo): string {
  if (todo.kind === 'event') return formatSyncDate(todo.startAt, true)
  const date = taskDueMs(todo)
  return date === undefined ? '未排期' : formatSyncDate(date)
}

export function buildTodoDraft(todo: Todo, options: { timeZone?: string } = {}): SyncDraft {
  const title = todo.title.trim()
  const description = todo.description
  const preview = excerptForSync(description)
  const base = {
    local_id: todo.id,
    title,
    description,
    status: todo.status,
    force: false
  }
  const payload: Record<string, unknown> =
    todo.kind === 'event'
      ? {
          ...base,
          kind: 'event',
          start_at: todo.startAt,
          end_at: todo.endAt,
          timezone: options.timeZone ?? localTimezoneName()
        }
      : {
          ...base,
          kind: 'task',
          due_at: taskDueMs(todo) ?? 0
        }
  return {
    id: `todo:${todo.id}`,
    localId: todo.id,
    entity: todo.kind,
    type: '待办',
    title,
    context: todoContext(todo),
    bodyExcerpt: preview.excerpt,
    bodyTruncated: preview.truncated,
    revision: todoRevision(todo),
    localOnly: [...TODO_LOCAL_ONLY],
    topics: [],
    payload
  }
}

export function buildNoteDraft(note: NoteRecord): SyncDraft {
  const title = noteTitleForSync(note)
  const preview = excerptForSync(note.content)
  return {
    id: `note:${note.id}`,
    localId: note.id,
    entity: 'note',
    type: '笔记',
    title,
    context: note.folder || '未分类',
    bodyExcerpt: preview.excerpt,
    bodyTruncated: preview.truncated,
    revision: noteRevision(note),
    localOnly: [...NOTE_LOCAL_ONLY],
    topics: [...note.tags],
    payload: {
      local_id: note.id,
      title,
      content: note.content,
      folder: note.folder || '',
      topics: [...note.tags],
      force: false
    }
  }
}

export interface TodoEligibility {
  sync: boolean
  reason?: string
  /** task 已同步后本地取消：需要向云端尝试并得到明确不支持的结果。 */
  unsupportedTaskCancel?: boolean
}

export function classifyTodo(
  todo: Todo,
  options: { todayStart: number; linked: boolean }
): TodoEligibility {
  const linked = options.linked
  if (todo.deletedAt !== undefined) {
    return { sync: false, reason: '在回收站' }
  }
  if (todo.status === 'done') {
    if (!linked) return { sync: false, reason: '已完成或已取消' }
    return { sync: true }
  }
  if (todo.status === 'cancelled') {
    if (!linked) return { sync: false, reason: '已完成或已取消' }
    if (todo.kind === 'task') return { sync: true, unsupportedTaskCancel: true }
    return { sync: true }
  }
  if (todo.kind === 'event') {
    if (todo.startAt < options.todayStart) {
      return {
        sync: false,
        reason: linked ? '日期已早于今天，保留云端版本' : '日期早于今天'
      }
    }
    return { sync: true }
  }
  const dates = [todo.scheduledFor, todo.dueAt].filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value)
  )
  if (dates.length === 0) {
    return {
      sync: false,
      reason: linked ? '已无日期，保留云端版本' : '无日期，不在同步范围'
    }
  }
  if (Math.max(...dates) < options.todayStart) {
    return {
      sync: false,
      reason: linked ? '日期已早于今天，保留云端版本' : '日期早于今天'
    }
  }
  return { sync: true }
}

function hasSyncedReceipt(receipt: SyncReceiptView | undefined): boolean {
  if (!receipt) return false
  return (
    receipt.uploadedRevision !== undefined ||
    receipt.issue === 'conflict' ||
    receipt.issue === 'missing'
  )
}

function clock(ms: number): string {
  const date = new Date(ms)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function resolveStatus(options: {
  excludedReason?: string
  receipt?: SyncReceiptView
  revision: string
  current: boolean
}): { status: SyncRowStatus; reason: string } {
  const { excludedReason, receipt, revision, current } = options
  if (excludedReason) return { status: '不同步', reason: excludedReason }
  if (current) return { status: '同步中', reason: '正在上传本次选定的版本…' }
  if (receipt?.issue) {
    return {
      status: '需处理',
      reason: receipt.issueMessage || ISSUE_LABELS[receipt.issue]
    }
  }
  const pending = receipt?.uploadedRevision !== revision
  if (pending) {
    return {
      status: '待同步',
      reason: receipt?.uploadedAt
        ? `本地有修改 · 上次同步 ${clock(receipt.uploadedAt)}`
        : '尚未同步'
    }
  }
  return {
    status: '已同步',
    reason: `上次同步 ${clock(receipt?.uploadedAt ?? 0)}`
  }
}

/** 根据当前本地数据与成功回执推导所有条目状态；不修改任何一端。 */
export function collectSyncRows(input: CollectSyncRowsInput): CollectSyncRowsResult {
  const rows: SyncRow[] = []
  const drafts = new Map<string, SyncDraft>()

  for (const todo of input.todos) {
    const id = `todo:${todo.id}`
    const receipt = input.receipts[id]
    const draft = buildTodoDraft(todo, { timeZone: input.timeZone })
    if (todo.deletedAt === undefined) drafts.set(id, draft)
    let excludedReason: string | undefined
    if (receipt?.stopped) {
      excludedReason = '已停止同步，保留云端版本'
    } else {
      const eligibility = classifyTodo(todo, {
        todayStart: input.todayStart,
        linked: hasSyncedReceipt(receipt)
      })
      if (!eligibility.sync) excludedReason = eligibility.reason
    }
    const resolved = resolveStatus({
      excludedReason,
      receipt,
      revision: draft.revision,
      current: input.currentId === id
    })
    rows.push({
      id,
      type: draft.type,
      title: draft.title,
      context: draft.context,
      bodyExcerpt: draft.bodyExcerpt,
      bodyTruncated: draft.bodyTruncated,
      revision: draft.revision,
      status: resolved.status,
      reason: resolved.reason,
      excludedReason,
      localOnly: draft.localOnly,
      topics: [],
      receipt: receipt ? { ...receipt } : undefined
    })
  }

  for (const note of input.activeNotes) {
    const id = `note:${note.id}`
    const receipt = input.receipts[id]
    const draft = buildNoteDraft(note)
    drafts.set(id, draft)
    let excludedReason: string | undefined
    if (receipt?.stopped) excludedReason = '已停止同步，保留云端版本'
    else if (note.hasImage) excludedReason = '含本地图片，暂不支持'
    const resolved = resolveStatus({
      excludedReason,
      receipt,
      revision: draft.revision,
      current: input.currentId === id
    })
    rows.push({
      id,
      type: draft.type,
      title: draft.title,
      context: draft.context,
      bodyExcerpt: draft.bodyExcerpt,
      bodyTruncated: draft.bodyTruncated,
      revision: draft.revision,
      status: resolved.status,
      reason: resolved.reason,
      excludedReason,
      localOnly: draft.localOnly,
      topics: draft.topics,
      receipt: receipt ? { ...receipt } : undefined
    })
  }

  for (const note of input.trashNotes) {
    const id = `note:${note.id}`
    if (rows.some((row) => row.id === id)) continue
    const receipt = input.receipts[id]
    rows.push({
      id,
      type: '笔记',
      title: note.title.trim() || '未命名笔记',
      context: note.folder || '未分类',
      bodyExcerpt: '',
      bodyTruncated: false,
      revision: stableHash({ trash: true, id }),
      status: '不同步',
      reason: '在回收站',
      excludedReason: '在回收站',
      localOnly: [...NOTE_LOCAL_ONLY],
      topics: [],
      receipt: receipt ? { ...receipt } : undefined
    })
  }

  return { rows, drafts }
}

export interface SyncRowCounts {
  pendingTodos: number
  pendingNotes: number
  attention: number
}

export function countSyncRows(rows: readonly SyncRow[]): SyncRowCounts {
  let pendingTodos = 0
  let pendingNotes = 0
  let attention = 0
  for (const row of rows) {
    if (row.status === '待同步') {
      if (row.type === '待办') pendingTodos += 1
      else pendingNotes += 1
    } else if (row.status === '需处理') {
      attention += 1
    }
  }
  return { pendingTodos, pendingNotes, attention }
}