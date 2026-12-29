import dayjs from 'dayjs'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode
} from 'react'
import type { TodoAttachmentUpload } from '../../shared/api'
import type {
  Todo,
  TodoPriority,
  TodoStatus,
  UpdateTodoPatch
} from '../../shared/todo'
import { anchorTime } from '../../shared/derive'
import { TodoDetails, type PreviewAttachment } from './TodoDetails'
import {
  MAX_ATTACHMENTS,
  buildCreateInput,
  buildUpdatePatch,
  draftFingerprint,
  draftFromTodo,
  draftRecurrenceError,
  dueDisplay,
  emptyTodoDraft,
  isOverdue,
  matchesQuery,
  panelDateForTodo,
  priorityBadge,
  priorityName,
  recurrenceLabel,
  shortDateLabel,
  toPanelTodo,
  validateAttachmentSelection,
  type PanelTodo,
  type PendingAttachment,
  type TodoDraft
} from './todo-panel-model'
import { useNotes } from './useNotes'
import './todo-panel.css'

type View = 'day' | 'month' | 'inbox' | 'trash'
type Smart = 'focus' | 'upcoming' | 'overdue'
type SortField = '' | 'due' | 'scheduled' | 'priority' | 'title'
type Glyph =
  | 'left'
  | 'right'
  | 'search'
  | 'plus'
  | 'close'
  | 'check'
  | 'inbox'
  | 'trash'
  | 'calendar'
  | 'restore'
  | 'edit'

interface FilterState {
  priority: TodoPriority[]
  status: '' | TodoStatus
  reminder: boolean
  recurring: boolean
  note: string
  from: string
  to: string
  sort: SortField
  desc: boolean
}

const DEFAULT_FILTERS: FilterState = {
  priority: [],
  status: '',
  reminder: false,
  recurring: false,
  note: '',
  from: '',
  to: '',
  sort: '',
  desc: false
}

const SORT_OPTIONS: ReadonlyArray<{ value: SortField; label: string }> = [
  { value: '', label: '默认' },
  { value: 'due', label: '截止时间' },
  { value: 'scheduled', label: '计划时间' },
  { value: 'priority', label: '优先级' },
  { value: 'title', label: '标题' }
]

const SMART_VIEWS: ReadonlyArray<{ id: Smart; label: string }> = [
  { id: 'focus', label: '今日焦点' },
  { id: 'upcoming', label: '即将到来' },
  { id: 'overdue', label: '已逾期' }
]

const icons: Record<Glyph, ReactNode> = {
  left: <path d="m14 6-6 6 6 6" />,
  right: <path d="m10 6 6 6-6 6" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 4 4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  check: <path d="m5 12 4 4 10-10" />,
  inbox: (
    <>
      <path d="m4 13 2-7h12l2 7v6H4z" />
      <path d="M4 13h5l1 2h4l1-2h5" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="6" width="16" height="14" rx="2" />
      <path d="M8 4v4m8-4v4M4 11h16" />
    </>
  ),
  restore: (
    <>
      <path d="M5 10a7.5 7.5 0 1 1 2 7M5 5v5h5" />
    </>
  ),
  edit: <path d="m5 15 10-10 4 4-10 10H5zM13 7l4 4" />
}

function Mark({ name, size = 18 }: { name: Glyph; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  )
}

const views: ReadonlyArray<{ id: View; label: string }> = [
  { id: 'day', label: '日' },
  { id: 'month', label: '月' },
  { id: 'inbox', label: '收集箱' },
  { id: 'trash', label: '回收站' }
]
const weekdays = ['一', '二', '三', '四', '五', '六', '日']

const pad = (value: number): string => String(value).padStart(2, '0')
const dateKey = (date: Date): string =>
  date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
const localDate = (key: string): Date => new Date(key + 'T12:00:00')
const stepDay = (date: Date, offset: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12)
const weekday = (date: Date): number => (date.getDay() + 6) % 7
const shortDate = (key: string): string => shortDateLabel(key)
const longDate = (key: string): string =>
  localDate(key).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  })

function errorText(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err)
  return message.replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '')
}

function isConflict(err: unknown): boolean {
  return /冲突|已被.*修改|conflict/i.test(errorText(err))
}

function statusText(status: TodoStatus): string {
  return status === 'cancelled' ? '已取消' : status === 'done' ? '已完成' : '待完成'
}

function sortLabel(value: SortField): string {
  return SORT_OPTIONS.find((option) => option.value === value)?.label ?? '默认'
}

function sortByAnchorTasks(items: readonly PanelTodo[]): PanelTodo[] {
  return [...items].sort((a, b) => {
    const aAnchor = anchorTime(a.raw)
    const bAnchor = anchorTime(b.raw)
    if (aAnchor !== null || bAnchor !== null) {
      if (aAnchor === null) return 1
      if (bAnchor === null) return -1
      if (aAnchor !== bAnchor) return aAnchor - bAnchor
    }
    if (a.raw.priority !== b.raw.priority) return b.raw.priority - a.raw.priority
    if (a.raw.createdAt !== b.raw.createdAt) return a.raw.createdAt - b.raw.createdAt
    return a.id.localeCompare(b.id)
  })
}

function sortByDeadline(items: readonly PanelTodo[]): PanelTodo[] {
  return [...items].sort((a, b) => {
    const aDue = a.raw.kind === 'task' && a.raw.dueAt !== undefined ? a.raw.dueAt : Number.MAX_SAFE_INTEGER
    const bDue = b.raw.kind === 'task' && b.raw.dueAt !== undefined ? b.raw.dueAt : Number.MAX_SAFE_INTEGER
    if (aDue !== bDue) return aDue - bDue
    if (a.raw.priority !== b.raw.priority) return b.raw.priority - a.raw.priority
    return a.id.localeCompare(b.id)
  })
}

function sortSearchResults(items: readonly PanelTodo[], sort: SortField, desc: boolean): PanelTodo[] {
  if (!sort) {
    const copy = [...items]
    if (desc) copy.reverse()
    return copy
  }
  const direction = desc ? -1 : 1
  return [...items].sort((a, b) => {
    let compared = 0
    if (sort === 'due') {
      const aDue = a.raw.kind === 'task' && a.raw.dueAt !== undefined ? a.raw.dueAt : Number.POSITIVE_INFINITY
      const bDue = b.raw.kind === 'task' && b.raw.dueAt !== undefined ? b.raw.dueAt : Number.POSITIVE_INFINITY
      compared = aDue === bDue ? 0 : aDue < bDue ? -1 : 1
    } else if (sort === 'scheduled') {
      const aScheduled = a.raw.kind === 'task' && a.raw.scheduledFor !== undefined ? a.raw.scheduledFor : Number.POSITIVE_INFINITY
      const bScheduled = b.raw.kind === 'task' && b.raw.scheduledFor !== undefined ? b.raw.scheduledFor : Number.POSITIVE_INFINITY
      compared = aScheduled === bScheduled ? 0 : aScheduled < bScheduled ? -1 : 1
    } else if (sort === 'priority') {
      compared = a.raw.priority - b.raw.priority
    } else if (sort === 'title') {
      compared = a.title.localeCompare(b.title, 'zh-CN')
    }
    return compared * direction
  })
}

async function fetchAllTodos(): Promise<Todo[]> {
  const all: Todo[] = []
  let cursor: string | undefined
  for (let page = 0; page < 100; page += 1) {
    const result = await window.api.queryTodos({
      includeDeleted: true,
      limit: 200,
      ...(cursor ? { cursor } : {})
    })
    all.push(...result.todos)
    if (!result.hasMore || !result.nextCursor) break
    cursor = result.nextCursor
  }
  return all
}

function TaskDialog({
  children,
  onClose,
  title,
  onOpenChange
}: {
  children: ReactNode
  onClose: () => void
  title: string
  onOpenChange?: (open: boolean) => void
}) {
  const layer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement
    const first =
      layer.current?.querySelector<HTMLElement>('[data-dialog-focus]') ??
      layer.current?.querySelector<HTMLElement>('button')
    first?.focus()
    onOpenChange?.(true)
    return () => {
      onOpenChange?.(false)
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [onOpenChange])

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab' || !layer.current) return
    const focusable = Array.from(
      layer.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    )
    if (focusable.length === 0) {
      event.preventDefault()
      return
    }
    const first = focusable[0]!
    const last = focusable[focusable.length - 1]!
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div ref={layer} className="tp-dialog-layer" onKeyDown={onKeyDown}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tp-dialog-title"
        className="tp-dialog"
      >
        <div className="tp-dialog__head">
          <h2 id="tp-dialog-title" className="tp-dialog__title">
            {title}
          </h2>
          <button type="button" aria-label="关闭" className="tp-icon-btn" onClick={onClose}>
            <Mark name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function TaskRow({
  task,
  tasks,
  context,
  now,
  onToggle,
  onEdit,
  onRestore,
  onDestroy
}: {
  task: PanelTodo
  tasks: readonly PanelTodo[]
  context: boolean
  now: number
  onToggle: () => void
  onEdit: () => void
  onRestore: () => void
  onDestroy: () => void
}) {
  const raw = task.raw
  const isDone = raw.status === 'done'
  const isCancelled = raw.status === 'cancelled'
  const dueInfo = task.trashed ? null : dueDisplay(raw, now)
  const children = tasks.filter(
    (item) =>
      !item.trashed &&
      item.raw.parentId === task.id &&
      item.raw.status !== 'cancelled'
  )
  const badges = [
    priorityBadge(raw.priority),
    raw.remindAt !== undefined ? '有提醒' : '',
    raw.kind === 'task' ? recurrenceLabel(raw.recurrence) : '',
    children.length > 0
      ? '子任务 ' + children.filter((item) => item.status === 'done').length + '/' + children.length
      : raw.parentId
        ? '子任务'
        : '',
    raw.noteId ? '关联笔记' : '',
    raw.attachments.length > 0 ? raw.attachments.length + ' 张附件' : ''
  ].filter(Boolean)
  const notes = raw.description.trim()
  let timeText = ''
  if (raw.kind === 'event') {
    timeText = dayjs(raw.startAt).format('HH:mm') + '–' + dayjs(raw.endAt).format('HH:mm')
  } else if (raw.scheduledFor !== undefined && raw.scheduledAllDay !== true) {
    timeText = '计划 ' + dayjs(raw.scheduledFor).format('HH:mm')
  }
  const noteText = [timeText, notes].filter(Boolean).join(' · ')
  const detail = context
    ? [task.date ? shortDate(task.date) : '收集箱', noteText].filter(Boolean).join(' · ')
    : noteText
  const secondary = [badges[0], detail].filter(Boolean).join(' · ')
  const fullMeta = [isCancelled ? '已取消' : '', dueInfo?.text ?? '', ...badges, detail]
    .filter(Boolean)
    .join(' · ')
  const hasMeta = isCancelled || Boolean(dueInfo) || badges.length > 0 || Boolean(detail)

  return (
    <li className="tp-task-row">
      {!task.trashed && (
        <button
          id={'tp-toggle-' + task.id}
          type="button"
          aria-label={(isCancelled ? '重新打开' : isDone ? '取消完成' : '完成') + '：' + task.title}
          aria-pressed={isCancelled ? undefined : isDone}
          onClick={onToggle}
          className="tp-icon-btn tp-task-toggle"
        >
          {isCancelled ? (
            <span className="tp-cancel-icon">
              <Mark name="restore" size={17} />
            </span>
          ) : (
            <span className={'tp-check' + (isDone ? ' is-done' : '')}>
              {isDone && <Mark name="check" size={14} />}
            </span>
          )}
        </button>
      )}
      {task.trashed ? (
        <div className="tp-task-row__trash-body">
          <p className="tp-task-row__title">{task.title}</p>
          <p className="tp-task-row__sub">
            {(task.date ? shortDate(task.date) : '收集箱') + ' · ' + statusText(task.status)}
          </p>
        </div>
      ) : (
        <button
          id={'tp-edit-' + task.id}
          type="button"
          aria-label={[
            '编辑：' + task.title,
            isCancelled ? '已取消' : isDone ? '已完成' : '',
            dueInfo?.text ?? '',
            ...badges,
            detail
          ]
            .filter(Boolean)
            .join('，')}
          onClick={onEdit}
          className="tp-task-row__main"
        >
          <span className="tp-task-row__copy">
            <span
              className={
                'tp-task-row__title' +
                (isDone ? ' is-done' : '') +
                (isCancelled ? ' is-cancelled' : '')
              }
            >
              {task.title}
            </span>
            {hasMeta && (
              <span className="tp-task-row__meta">
                <span className="tp-task-row__meta-text" title={fullMeta}>
                  {isCancelled && <span>已取消</span>}
                  {isCancelled && (dueInfo || secondary) && <span>{' · '}</span>}
                  {dueInfo && (
                    <span className={dueInfo.overdue ? 'tp-task-row__due is-overdue' : 'tp-task-row__due'}>
                      {dueInfo.text}
                    </span>
                  )}
                  {dueInfo && secondary && <span>{' · '}</span>}
                  {secondary && <span>{secondary}</span>}
                </span>
                {badges.length > 1 && (
                  <span className="tp-task-row__more">+{badges.length - 1}</span>
                )}
              </span>
            )}
          </span>
          <span className="tp-task-row__edit-icon">
            <Mark name="edit" size={15} />
          </span>
        </button>
      )}
      {task.trashed && (
        <>
          <button
            type="button"
            title="恢复"
            aria-label={'恢复：' + task.title}
            className="tp-icon-btn"
            onClick={onRestore}
          >
            <Mark name="restore" />
          </button>
          <button
            type="button"
            title="彻底删除"
            aria-label={'彻底删除：' + task.title}
            className="tp-icon-btn"
            onClick={onDestroy}
          >
            <Mark name="trash" />
          </button>
        </>
      )}
    </li>
  )
}

export interface TodoPanelProps {
  active: boolean
  statusText: string
  statusTone: string
  onOpenStatus: () => void
  onModalOpenChange?: (open: boolean) => void
}

export default function TodoPanel({
  active,
  statusText,
  statusTone,
  onOpenStatus,
  onModalOpenChange
}: TodoPanelProps) {
  const today = dateKey(new Date())
  const [navigation, setNavigation] = useState<{ view: View; selected: string; smart?: Smart }>({
    view: 'day',
    selected: today
  })
  const { view, selected } = navigation
  const smart = view === 'day' || view === 'month' ? navigation.smart : undefined

  const [rawTodos, setRawTodos] = useState<Todo[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const loadSeq = useRef(0)
  const refresh = useCallback(async (): Promise<void> => {
    const seq = ++loadSeq.current
    try {
      const todos = await fetchAllTodos()
      if (seq !== loadSeq.current) return
      setRawTodos(todos)
      setLoaded(true)
      setLoadError(null)
    } catch (err) {
      if (seq !== loadSeq.current) return
      setLoadError(errorText(err))
    }
  }, [])

  useEffect(() => {
    if (active) void refresh()
  }, [active, refresh])

  useEffect(() => {
    return window.api.onTodosChanged(() => {
      if (active) void refresh()
    })
  }, [active, refresh])

  const tasks = useMemo(() => rawTodos.map(toPanelTodo), [rawTodos])

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    // 面板收起时不保留无消费者的刷新时钟；恢复可见时立即校准一次再恢复 15 秒节拍。
    if (!active) return
    const tick = (): void => setNow(Date.now())
    tick()
    const timer = window.setInterval(tick, 15000)
    return () => window.clearInterval(timer)
  }, [active])

  const [search, setSearch] = useState(false)
  const [query, setQuery] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [editor, setEditor] = useState<TodoDraft | null>(null)
  const editorRef = useRef<TodoDraft | null>(null)
  editorRef.current = editor
  const originalDraft = useRef('')
  const originalPanelDate = useRef('')
  const [confirm, setConfirm] = useState<'discard' | 'cancel' | null>(null)
  const [photo, setPhoto] = useState<PreviewAttachment | null>(null)
  const [editorError, setEditorError] = useState<string | null>(null)
  const [attachmentError, setAttachmentError] = useState<string | null>(null)
  const [destroy, setDestroy] = useState<PanelTodo | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ text: string; undoId?: string } | null>(null)
  const noticeTimer = useRef<number | null>(null)
  const searchButton = useRef<HTMLButtonElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const filterButton = useRef<HTMLButtonElement>(null)
  const focusedTask = useRef<string | null>(null)
  const listScroll = useRef<HTMLDivElement>(null)
  const searchScroll = useRef(0)
  const editorTitle = useRef<HTMLInputElement>(null)
  const editorReturn = useRef<{
    trigger: string
    scrollTop: number
    view: View
    selected: string
    smart?: Smart
  } | null>(null)
  const editing = editor !== null
  const notesState = useNotes(active && (editing || search))
  const notes = notesState.data?.notes ?? []

  const closeSearch = useCallback((focusButton = true): void => {
    setSearch(false)
    setQuery('')
    setFiltersOpen(false)
    setFilters(DEFAULT_FILTERS)
    if (focusButton) searchButton.current?.focus()
    window.requestAnimationFrame(() => {
      if (listScroll.current) listScroll.current.scrollTop = searchScroll.current
    })
  }, [])

  function releasePending(draft: TodoDraft | null): void {
    if (!draft) return
    for (const attachment of draft.pendingAttachments) {
      if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl)
    }
  }

  function closeEditor(): void {
    releasePending(editorRef.current)
    setEditor(null)
    setConfirm(null)
    setPhoto(null)
    setEditorError(null)
    setAttachmentError(null)
  }

  function leaveEditor(): void {
    const current = editorRef.current
    if (!current) return
    if (draftFingerprint(current) !== originalDraft.current) {
      setConfirm('discard')
      return
    }
    closeEditor()
  }

  useEffect(() => {
    if (editing) {
      editorTitle.current?.focus({ preventScroll: true })
    } else if (editorReturn.current) {
      const {
        trigger,
        scrollTop,
        view: previousView,
        selected: previousDate,
        smart: previousSmart
      } = editorReturn.current
      const sameView =
        previousView === view && previousDate === selected && previousSmart === smart
      if (sameView && listScroll.current) listScroll.current.scrollTop = scrollTop
      const target =
        (sameView ? document.getElementById(trigger) : null) ??
        document.getElementById('tp-list-title')
      target?.focus({ preventScroll: sameView })
      editorReturn.current = null
    }
  }, [editing, view, selected, smart])

  useEffect(() => {
    if (!editing) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      if (confirm || photo) return
      const current = document.activeElement
      // 焦点在表单内时由表单自己的 Esc 处理；焦点因按钮隐藏落到页面时这里兜底。
      if (current instanceof HTMLElement && current.closest('.tp-editor-form')) return
      event.preventDefault()
      event.stopPropagation()
      leaveEditor()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [editing, confirm, photo])

  useEffect(() => {
    if (!search || editing || destroy) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      event.preventDefault()
      event.stopPropagation()
      if (filtersOpen) {
        setFiltersOpen(false)
        filterButton.current?.focus()
      } else {
        closeSearch()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [search, editing, destroy, filtersOpen, closeSearch])

  useEffect(() => {
    if (search && !editing) searchField.current?.focus()
  }, [search, editing])

  useEffect(() => {
    if (!focusedTask.current) return
    const element =
      document.getElementById('tp-toggle-' + focusedTask.current) ??
      document.getElementById('tp-list-title')
    if (element instanceof HTMLElement) element.focus()
    focusedTask.current = null
  }, [tasks])

  useEffect(() => {
    return () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
      releasePending(editorRef.current)
    }
  }, [])

  function showNotice(text: string, undoId?: string): void {
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
    setNotice({ text, ...(undoId ? { undoId } : {}) })
    noticeTimer.current = window.setTimeout(
      () => setNotice(null),
      undoId ? 8000 : 4000
    )
  }

  const activeTasks = tasks.filter((task) => !task.trashed)
  const selectedDate = localDate(selected)
  const month = selected.slice(0, 7)
  const weekStart = stepDay(selectedDate, -weekday(selectedDate))
  const first = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1, 12)
  const monthStart = stepDay(first, -weekday(first))
  const monthLength = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0).getDate()
  const dayTasks = activeTasks.filter((task) => task.date === selected)
  const scope =
    view === 'month'
      ? activeTasks.filter((task) => task.date.startsWith(month) && task.status !== 'cancelled')
      : view === 'day'
        ? dayTasks.filter((task) => task.status !== 'cancelled')
        : []
  const complete = scope.filter((task) => task.status === 'done').length

  const todayDate = localDate(today)
  const tomorrow = dateKey(stepDay(todayDate, 1))
  const weekEnd = dateKey(stepDay(todayDate, 6 - weekday(todayDate)))
  const late = sortByDeadline(
    activeTasks.filter((task) => task.raw.kind === 'task' && isOverdue(task.raw, now))
  )
  const focus = sortByAnchorTasks(
    activeTasks.filter(
      (task) =>
        task.status === 'pending' && task.date === today && !isOverdue(task.raw, now)
    )
  )
  const future = sortByAnchorTasks(
    activeTasks.filter(
      (task) =>
        task.status === 'pending' &&
        task.date !== '' &&
        task.date >= tomorrow &&
        !isOverdue(task.raw, now)
    )
  )
  const smartCounts: Record<Smart, number> = {
    focus: late.length + focus.length,
    upcoming: future.length,
    overdue: late.length
  }
  const statsReady = loaded && !loadError

  function setFilter(updates: Partial<FilterState>): void {
    setFilters((previous) => {
      const next: FilterState = { ...previous, ...updates }
      if (Object.prototype.hasOwnProperty.call(updates, 'sort')) {
        // 选“优先级”时默认高优先级在前；其他字段默认升序；清空排序回默认。
        next.desc = updates.sort === 'priority'
      }
      return next
    })
  }

  const filterTags: Array<{ label: string; reset: Partial<FilterState> }> = []
  if (filters.priority.length > 0) {
    filterTags.push({
      label:
        '优先级：' +
        [...filters.priority].sort((a, b) => b - a).map((value) => priorityName(value)).join('、'),
      reset: { priority: [] }
    })
  }
  if (filters.status) {
    filterTags.push({
      label: filters.status === 'pending' ? '待完成' : filters.status === 'done' ? '已完成' : '已取消',
      reset: { status: '' }
    })
  }
  if (filters.reminder) filterTags.push({ label: '有提醒', reset: { reminder: false } })
  if (filters.recurring) filterTags.push({ label: '重复任务', reset: { recurring: false } })
  if (filters.note) {
    const noteTitle = notes.find((note) => note.id === filters.note)?.title ?? '关联笔记'
    filterTags.push({ label: '笔记：' + noteTitle, reset: { note: '' } })
  }
  if (filters.from || filters.to) {
    filterTags.push({
      label: '日期：' + (filters.from || '不限') + ' 至 ' + (filters.to || '不限'),
      reset: { from: '', to: '' }
    })
  }
  if (filters.sort || filters.desc) {
    filterTags.push({
      label: '排序：' + sortLabel(filters.sort) + ' · ' + (filters.desc ? '降序' : '升序'),
      reset: { sort: '', desc: false }
    })
  }

  const searchResults = search
    ? sortSearchResults(
        activeTasks.filter((task) => {
          if (!matchesQuery(task, query)) return false
          if (filters.priority.length > 0 && !filters.priority.includes(task.raw.priority)) return false
          if (filters.status && task.raw.status !== filters.status) return false
          if (filters.reminder && task.raw.remindAt === undefined) return false
          if (
            filters.recurring &&
            !(task.raw.kind === 'task' && task.raw.recurrence !== undefined)
          ) {
            return false
          }
          if (filters.note && task.raw.noteId !== filters.note) return false
          if (filters.from || filters.to) {
            if (!task.date) return false
            if (filters.from && task.date < filters.from) return false
            if (filters.to && task.date > filters.to) return false
          }
          return true
        }),
        filters.sort,
        filters.desc
      )
    : []

  const results: PanelTodo[] = search
    ? searchResults
    : view === 'inbox'
      ? activeTasks.filter((task) => !task.date)
      : view === 'trash'
        ? tasks
            .filter((task) => task.trashed)
            .sort((a, b) => (b.raw.deletedAt ?? 0) - (a.raw.deletedAt ?? 0))
        : smart === 'focus'
          ? [...late, ...focus]
          : smart === 'overdue'
            ? late
            : smart === 'upcoming'
              ? future
              : dayTasks

  const calendar = !search && (view === 'day' || view === 'month')
  const title = search
    ? '搜索待办'
    : smart
      ? SMART_VIEWS.find((item) => item.id === smart)?.label ?? ''
      : view === 'inbox'
        ? '收集箱'
        : view === 'trash'
          ? '回收站'
          : view === 'day' && selected === today
            ? '今日安排'
            : shortDate(selected) + '安排'
  const dateTitle =
    view === 'month'
      ? selectedDate.getFullYear() + '年' + (selectedDate.getMonth() + 1) + '月'
      : shortDate(selected)

  const groups: Array<{ label: string; items: PanelTodo[]; tone?: 'danger' }> = search
    ? [{ label: '', items: results }]
    : smart === 'focus'
      ? [
          { label: '已逾期', items: late, tone: 'danger' as const },
          { label: '今日', items: focus }
        ]
      : smart === 'upcoming'
        ? [
            { label: '明天', items: future.filter((task) => task.date === tomorrow) },
            {
              label: '本周剩余',
              items: future.filter((task) => task.date > tomorrow && task.date <= weekEnd)
            },
            {
              label: '更晚',
              items: future.filter((task) => task.date > tomorrow && task.date > weekEnd)
            }
          ]
        : smart === 'overdue' || view === 'trash'
          ? [{ label: '', items: results }]
          : [
              { label: '待完成', items: results.filter((task) => task.status === 'pending') },
              { label: '已完成', items: results.filter((task) => task.status === 'done') },
              { label: '已取消', items: results.filter((task) => task.status === 'cancelled') }
            ]

  let emptyTitle = '这天没有待办'
  let emptyDesc = '可以为这一天添加一件小事。'
  if (search) {
    if (filterTags.length > 0) {
      emptyTitle = '没有符合筛选条件的待办'
      emptyDesc = '调整或清除筛选。'
    } else {
      emptyTitle = '没找到相关待办'
      emptyDesc = '试试其他关键词。'
    }
  } else if (smart === 'focus') {
    emptyTitle = '今天没有待办'
    emptyDesc = '留一点余地，或添加一件小事。'
  } else if (smart === 'upcoming') {
    emptyTitle = '未来还没有安排'
    emptyDesc = '给接下来几天留一点计划。'
  } else if (smart === 'overdue') {
    emptyTitle = '没有逾期任务'
    emptyDesc = '节奏很好，继续保持。'
  } else if (view === 'inbox') {
    emptyTitle = '收集箱是空的'
    emptyDesc = '没设置日期的待办会出现在这里。'
  } else if (view === 'trash') {
    emptyTitle = '回收站是空的'
    emptyDesc = '移除的待办会先出现在这里。'
  }

  function selectView(next: View): void {
    if (search) closeSearch(false)
    setNavigation((previous) => ({ ...previous, view: next, smart: undefined }))
  }

  function selectDate(next: string): void {
    setNavigation((previous) => ({ ...previous, selected: next, smart: undefined }))
  }

  function move(offset: number): void {
    if (view === 'day') {
      selectDate(dateKey(stepDay(selectedDate, offset)))
      return
    }
    const next = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + offset, 1, 12)
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
    next.setDate(Math.min(last, selectedDate.getDate()))
    selectDate(dateKey(next))
  }

  function openEditorForTask(task: PanelTodo): void {
    const draft = draftFromTodo(task.raw)
    editorReturn.current = {
      trigger: 'tp-edit-' + task.id,
      scrollTop: listScroll.current?.scrollTop ?? 0,
      view,
      selected,
      ...(smart ? { smart } : {})
    }
    originalDraft.current = draftFingerprint(draft)
    originalPanelDate.current = task.date
    setEditor(draft)
    setEditorError(null)
    setAttachmentError(null)
    setConfirm(null)
    setPhoto(null)
  }

  function create(): void {
    const date =
      search || view === 'inbox'
        ? ''
        : smart === 'upcoming'
          ? tomorrow
          : smart
            ? today
            : selected
    const draft = emptyTodoDraft(date)
    editorReturn.current = {
      trigger: 'tp-new',
      scrollTop: listScroll.current?.scrollTop ?? 0,
      view,
      selected,
      ...(smart ? { smart } : {})
    }
    originalDraft.current = draftFingerprint(draft)
    originalPanelDate.current = ''
    setEditor(draft)
    setEditorError(null)
    setAttachmentError(null)
    setConfirm(null)
    setPhoto(null)
  }

  function patchDraft(updates: Partial<TodoDraft>): void {
    setEditor((current) => (current ? { ...current, ...updates } : current))
  }

  async function addFiles(files: File[]): Promise<void> {
    const current = editorRef.current
    if (!current || files.length === 0) return
    const editingId = current.id
    const remaining =
      MAX_ATTACHMENTS - current.existingAttachments.length - current.pendingAttachments.length
    const validation = validateAttachmentSelection(files, remaining)
    if (validation) {
      setAttachmentError(validation)
      return
    }
    setAttachmentError(null)
    const added: PendingAttachment[] = []
    try {
      for (const file of files) {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const previewUrl = URL.createObjectURL(file)
        added.push({ key: crypto.randomUUID(), name: file.name, bytes, previewUrl })
      }
      setEditor((previous) =>
        previous && previous.id === editingId
          ? { ...previous, pendingAttachments: [...previous.pendingAttachments, ...added] }
          : previous
      )
      if (editorRef.current?.id !== editingId) {
        for (const attachment of added) URL.revokeObjectURL(attachment.previewUrl)
      }
    } catch {
      for (const attachment of added) URL.revokeObjectURL(attachment.previewUrl)
      setAttachmentError('附件读取失败，请重试。')
    }
  }

  function removeExistingAttachment(id: string): void {
    setAttachmentError(null)
    setEditor((current) =>
      current
        ? {
            ...current,
            existingAttachments: current.existingAttachments.filter((item) => item.id !== id)
          }
        : current
    )
  }

  function removePendingAttachment(key: string): void {
    setAttachmentError(null)
    const target = editorRef.current?.pendingAttachments.find((item) => item.key === key)
    if (target) URL.revokeObjectURL(target.previewUrl)
    setEditor((current) =>
      current
        ? {
            ...current,
            pendingAttachments: current.pendingAttachments.filter((item) => item.key !== key)
          }
        : current
    )
  }

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const draft = editorRef.current
    if (!draft || saving) return
    if (!draft.title.trim()) return
    const recurrenceProblem = draftRecurrenceError(draft)
    if (recurrenceProblem) {
      setEditorError(recurrenceProblem)
      return
    }
    const uploads: TodoAttachmentUpload[] = draft.pendingAttachments.map((attachment) => ({
      name: attachment.name,
      data: attachment.bytes
    }))
    setSaving(true)
    setEditorError(null)
    const isNew = draft.id === null
    try {
      let saved: Todo
      if (isNew) {
        saved = await window.api.createTodo(buildCreateInput(draft), uploads)
        if (!search && !smart) {
          const anchor = panelDateForTodo(saved)
          if (anchor) {
            setNavigation((previous) => ({
              ...previous,
              selected: anchor,
              view: previous.view === 'month' ? 'month' : 'day'
            }))
          } else {
            setNavigation((previous) => ({ ...previous, view: 'inbox' }))
          }
        }
        showNotice('已添加待办')
      } else {
        if (!draft.raw || !draft.id) return
        const patch: UpdateTodoPatch = buildUpdatePatch(draft, uploads.length)
        if (Object.keys(patch).length === 0 && uploads.length === 0) {
          closeEditor()
          return
        }
        saved = await window.api.updateTodo(draft.id, patch, uploads, draft.raw.version)
        if (!search && !smart) {
          const anchor = panelDateForTodo(saved)
          if (anchor !== originalPanelDate.current) {
            if (anchor) {
              setNavigation((previous) => ({
                ...previous,
                selected: anchor,
                view: previous.view === 'month' ? 'month' : 'day'
              }))
            } else {
              setNavigation((previous) => ({ ...previous, view: 'inbox' }))
            }
          }
        }
        showNotice('已保存修改')
      }
      closeEditor()
      await refresh()
    } catch (err) {
      if (isConflict(err)) {
        closeEditor()
        showNotice('待办已被其他窗口或 AI 修改，已刷新，请重新编辑')
        await refresh()
      } else {
        setEditorError(errorText(err))
      }
    } finally {
      setSaving(false)
    }
  }

  async function moveEditorToTrash(): Promise<void> {
    const current = editorRef.current
    if (!current?.id) return
    const id = current.id
    try {
      await window.api.deleteTodo(id)
      closeEditor()
      showNotice('已移到回收站', id)
      await refresh()
    } catch (err) {
      setEditorError(errorText(err))
    }
  }

  async function cancelTaskFromEditor(): Promise<void> {
    const current = editorRef.current
    if (!current?.id || !current.raw) return
    setConfirm(null)
    try {
      await window.api.setTodoStatus(current.id, 'cancelled', current.raw.version)
      closeEditor()
      showNotice('待办已取消')
      await refresh()
    } catch (err) {
      if (isConflict(err)) {
        closeEditor()
        showNotice('待办已被其他窗口或 AI 修改，已刷新')
        await refresh()
      } else {
        setEditorError(errorText(err))
      }
    }
  }

  async function reopenFromEditor(): Promise<void> {
    const current = editorRef.current
    if (!current?.id || !current.raw) return
    try {
      await window.api.setTodoStatus(current.id, 'pending', current.raw.version)
      closeEditor()
      showNotice('待办已重新打开')
      await refresh()
    } catch (err) {
      if (isConflict(err)) {
        closeEditor()
        showNotice('待办已被其他窗口或 AI 修改，已刷新')
        await refresh()
      } else {
        setEditorError(errorText(err))
      }
    }
  }

  async function undoRemove(): Promise<void> {
    if (!notice?.undoId) return
    try {
      const restored = await window.api.restoreTodo(notice.undoId)
      showNotice(restored ? '已撤销移除' : '该待办已不存在')
      await refresh()
    } catch (err) {
      showNotice(errorText(err))
    }
  }

  async function restore(task: PanelTodo): Promise<void> {
    try {
      const restored = await window.api.restoreTodo(task.id)
      showNotice(restored ? '待办已恢复' : '该待办已不存在')
      await refresh()
    } catch (err) {
      showNotice(errorText(err))
    }
  }

  async function destroyTask(): Promise<void> {
    if (!destroy) return
    try {
      await window.api.purgeTodo(destroy.id)
      setDestroy(null)
      showNotice('待办已彻底删除')
      await refresh()
    } catch (err) {
      showNotice(errorText(err))
    }
  }

  async function toggle(task: PanelTodo): Promise<void> {
    focusedTask.current = task.id
    const next: TodoStatus =
      task.raw.status === 'cancelled' ? 'pending' : task.raw.status === 'done' ? 'pending' : 'done'
    try {
      await window.api.setTodoStatus(task.id, next, task.raw.version)
      await refresh()
    } catch (err) {
      if (isConflict(err)) {
        showNotice('待办已被其他窗口或 AI 修改，已刷新')
        await refresh()
      } else {
        showNotice(errorText(err))
      }
    }
  }

  function renderCell(date: Date, monthly: boolean): ReactNode {
    const key = dateKey(date)
    const day = activeTasks.filter((task) => task.date === key && task.status !== 'cancelled')
    const done = day.length > 0 && day.every((task) => task.status === 'done')
    const picked = selected === key
    const classes = ['tp-cell']
    if (picked) classes.push('is-selected')
    else if (key === today) classes.push('is-today')
    else if (monthly && !key.startsWith(month)) classes.push('is-outside')
    const label =
      longDate(key) + (day.length ? '，' + day.length + ' 项待办' + (done ? '，全部完成' : '') : '')
    return (
      <button
        key={key}
        type="button"
        aria-current={key === today ? 'date' : undefined}
        aria-pressed={picked}
        aria-label={label}
        onClick={() => selectDate(key)}
        className={classes.join(' ')}
      >
        {!monthly && <span className="tp-cell__weekday">{weekdays[weekday(date)]}</span>}
        <span className="tp-cell__num">{date.getDate()}</span>
        <span aria-hidden="true" className="tp-cell__dot-slot">
          {day.length > 0 && <i className={'tp-cell__dot' + (done ? ' is-done' : '')} />}
        </span>
      </button>
    )
  }

  if (editor) {
    const isNew = editor.id === null
    const isEvent = editor.raw?.kind === 'event'
    const recurrenceProblem = draftRecurrenceError(editor)
    const dateHelp = isEvent
      ? '事件保留当天原有时刻，只调整日期。'
      : editor.date
        ? '保存到所选日期的日程。'
        : editor.dueDate
          ? '未设置安排日期，将以截止日期作为列表日期。'
          : '不设日期，保存到收集箱。'
    return (
      <section aria-label="待办工作区" className="todo-panel">
        <form
          aria-labelledby="tp-editor-title"
          className="tp-editor-form"
          onSubmit={(event) => void save(event)}
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              !event.defaultPrevented &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              event.stopPropagation()
              leaveEditor()
            }
          }}
        >
          <div className="tp-editor-head">
            <button
              type="button"
              aria-label="返回待办列表"
              className="tp-icon-btn"
              onClick={leaveEditor}
            >
              <Mark name="left" />
            </button>
            <h1 id="tp-editor-title" className="tp-editor-title">
              {isNew ? '新建待办' : '编辑待办'}
            </h1>
          </div>
          <div className="tp-editor-scroll">
            <div className="tp-editor-card">
              <label className="tp-field-group">
                标题
                <input
                  ref={editorTitle}
                  required
                  maxLength={200}
                  className="tp-field"
                  value={editor.title}
                  placeholder="写下要做的事"
                  onChange={(event) => patchDraft({ title: event.target.value })}
                />
              </label>
              <div className="tp-field-group">
                <label htmlFor="tp-editor-date" className="tp-field-label">
                  安排日期
                </label>
                <input
                  id="tp-editor-date"
                  aria-describedby="tp-date-help"
                  type="date"
                  className="tp-field"
                  value={editor.date}
                  required={isEvent}
                  onChange={(event) => patchDraft({ date: event.target.value })}
                />
                <div className="tp-date-help-row">
                  <p id="tp-date-help" className="tp-date-help">
                    {dateHelp}
                  </p>
                  {!isEvent && (
                    <button
                      type="button"
                      disabled={!editor.date}
                      className="tp-remove-date"
                      onClick={() => patchDraft({ date: '' })}
                    >
                      移除日期
                    </button>
                  )}
                </div>
              </div>
              <label className="tp-field-group">
                备注
                <textarea
                  maxLength={5000}
                  rows={3}
                  className="tp-field tp-textarea"
                  value={editor.notes}
                  placeholder="可选"
                  onChange={(event) => patchDraft({ notes: event.target.value })}
                />
              </label>
            </div>

            <TodoDetails
              draft={editor}
              tasks={activeTasks}
              notes={notes}
              notesLoading={notesState.loading}
              notesError={notesState.error}
              onRetryNotes={() => void notesState.refresh()}
              onChange={patchDraft}
              onAddFiles={(files) => void addFiles(files)}
              onRemoveExistingAttachment={removeExistingAttachment}
              onRemovePendingAttachment={removePendingAttachment}
              onPreview={setPhoto}
              attachmentError={attachmentError}
            />

            {!isNew && (
              <div className="tp-editor-danger-row">
                {editor.raw?.status === 'cancelled' ? (
                  <button
                    type="button"
                    className="tp-editor-danger-btn"
                    onClick={() => void reopenFromEditor()}
                  >
                    <Mark name="restore" size={16} />
                    重新打开
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tp-editor-danger-btn"
                    onClick={() => setConfirm('cancel')}
                  >
                    标记为已取消
                  </button>
                )}
                <button
                  type="button"
                  className="tp-editor-danger-btn"
                  onClick={() => void moveEditorToTrash()}
                >
                  <Mark name="trash" size={16} />
                  移到回收站
                </button>
              </div>
            )}
            {editorError && (
              <p role="alert" className="tp-editor-error">
                {editorError}
              </p>
            )}
          </div>
          <footer className="tp-editor-footer">
            <button type="button" className="tp-editor-cancel" onClick={leaveEditor}>
              取消
            </button>
            <button
              type="submit"
              disabled={!editor.title.trim() || Boolean(recurrenceProblem) || saving}
              className="tp-save-btn"
            >
              {saving ? '保存中…' : isNew ? '添加待办' : '保存修改'}
            </button>
          </footer>
        </form>

        {confirm && (
          <TaskDialog
            title={confirm === 'discard' ? '放弃未保存的修改？' : '标记为已取消？'}
            onClose={() => setConfirm(null)}
            onOpenChange={onModalOpenChange}
          >
            <p className="tp-confirm-text">
              {confirm === 'discard'
                ? '本次修改不会保存。'
                : '任务会保留，但不再计入待办。'}
            </p>
            <div className="tp-dialog-actions tp-dialog-actions--confirm">
              <button
                type="button"
                data-dialog-focus
                className="tp-secondary-btn"
                onClick={() => setConfirm(null)}
              >
                继续编辑
              </button>
              <button
                type="button"
                className="tp-danger-btn"
                onClick={() => {
                  if (confirm === 'discard') closeEditor()
                  else void cancelTaskFromEditor()
                }}
              >
                {confirm === 'discard' ? '放弃修改' : '取消任务'}
              </button>
            </div>
          </TaskDialog>
        )}

        {photo && (
          <TaskDialog
            title={photo.name}
            onClose={() => setPhoto(null)}
            onOpenChange={onModalOpenChange}
          >
            <img src={photo.source} alt={photo.name} className="tp-photo-preview" />
            <div className="tp-dialog-actions">
              <button
                type="button"
                data-dialog-focus
                className="tp-secondary-btn"
                onClick={() => setPhoto(null)}
              >
                关闭预览
              </button>
            </div>
          </TaskDialog>
        )}
      </section>
    )
  }

  return (
    <section aria-label="待办工作区" className="todo-panel">
      <div className="tp-header">
        <div className="tp-nav-row">
          <nav aria-label="待办视图" className="tp-nav">
            {views.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={view === item.id && !search}
                onClick={() => selectView(item.id)}
                className={
                  'tp-nav-btn' + (view === item.id && !search ? ' is-active' : '')
                }
              >
                {item.label}
              </button>
            ))}
          </nav>
          <button
            ref={searchButton}
            aria-label={search ? '关闭搜索' : '搜索待办'}
            aria-expanded={search}
            type="button"
            onClick={() => {
              if (search) {
                closeSearch()
              } else {
                searchScroll.current = listScroll.current?.scrollTop ?? 0
                if (listScroll.current) listScroll.current.scrollTop = 0
                setSearch(true)
              }
            }}
            className="tp-icon-btn tp-search-btn"
          >
            <Mark name={search ? 'close' : 'search'} />
          </button>
        </div>
        {search && (
          <div className="tp-search-row">
            <label className="tp-search-field">
              <span className="tp-sr-only">搜索标题或备注</span>
              <input
                ref={searchField}
                type="search"
                className="tp-field"
                placeholder="搜索标题或备注"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <button
              ref={filterButton}
              type="button"
              aria-expanded={filtersOpen}
              className={'tp-filter-btn' + (filtersOpen ? ' is-active' : '')}
              onClick={() => setFiltersOpen((value) => !value)}
            >
              筛选{filterTags.length > 0 ? ' · ' + filterTags.length : ''}
            </button>
          </div>
        )}
      </div>

      <div ref={listScroll} className="tp-scroll">
        {!loaded && !loadError && <p className="tp-loading">正在读取待办…</p>}
        {loadError && (
          <div className="tp-load-error">
            <p>{loadError}</p>
            <button type="button" className="tp-secondary-btn" onClick={() => void refresh()}>
              重试
            </button>
          </div>
        )}

        {calendar && (
          <section aria-label={view === 'day' ? '周日历' : '月历'} className="tp-calendar-card">
            <div className="tp-calendar-head">
              <div className="tp-calendar-title">
                <p className="tp-kicker">
                  {view === 'day'
                    ? selectedDate.getFullYear() + ' · 周' + weekdays[weekday(selectedDate)]
                    : '月度概览'}
                </p>
                <h1 className="tp-date-title">{dateTitle}</h1>
              </div>
              <div className="tp-calendar-nav">
                <button
                  type="button"
                  aria-label={view === 'day' ? '前一天' : '上个月'}
                  onClick={() => move(-1)}
                  className="tp-icon-btn"
                >
                  <Mark name="left" size={16} />
                </button>
                <button type="button" onClick={() => selectDate(today)} className="tp-today-btn">
                  今天
                </button>
                <button
                  type="button"
                  aria-label={view === 'day' ? '后一天' : '下个月'}
                  onClick={() => move(1)}
                  className="tp-icon-btn"
                >
                  <Mark name="right" size={16} />
                </button>
              </div>
            </div>
            <div className="tp-progress-row">
              <span className="tp-progress-label">
                {view === 'month' ? '本月' : '当日'}完成 <b>{complete}/{scope.length}</b>
              </span>
              <div
                role="progressbar"
                aria-label={view === 'month' ? '本月完成进度' : '当日完成进度'}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={scope.length ? Math.round((complete / scope.length) * 100) : 0}
                className="tp-progress-track"
              >
                <div
                  className="tp-progress-fill"
                  style={{ width: (scope.length ? (complete / scope.length) * 100 : 0) + '%' }}
                />
              </div>
            </div>
            <div className="tp-calendar-grid-wrap">
              {view === 'month' && (
                <div aria-hidden="true" className="tp-weekdays">
                  {weekdays.map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
              )}
              <div className="tp-grid">
                {Array.from(
                  {
                    length:
                      view === 'month'
                        ? Math.ceil((weekday(first) + monthLength) / 7) * 7
                        : 7
                  },
                  (_, index) =>
                    renderCell(
                      stepDay(view === 'month' ? monthStart : weekStart, index),
                      view === 'month'
                    )
                )}
              </div>
            </div>
          </section>
        )}

        {calendar && (
          <div aria-label="智能视图" className="tp-smart-row">
            {SMART_VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={smart === item.id}
                className={'tp-chip tp-smart-chip' + (smart === item.id ? ' is-selected' : '')}
                onClick={() =>
                  setNavigation((previous) => ({
                    ...previous,
                    smart: previous.smart === item.id ? undefined : item.id
                  }))
                }
              >
                {item.label}
                <span className="tp-chip__count">
                  {statsReady ? smartCounts[item.id] : '…'}
                </span>
              </button>
            ))}
          </div>
        )}

        {search && filtersOpen && (
          <section aria-label="筛选与排序" className="tp-filter-panel">
            <fieldset className="tp-adv-fieldset">
              <legend className="tp-adv-legend">优先级</legend>
              <div className="tp-chip-row">
                {[
                  { value: 0 as TodoPriority, label: '无' },
                  { value: 1 as TodoPriority, label: '低' },
                  { value: 2 as TodoPriority, label: '中' },
                  { value: 3 as TodoPriority, label: '高' }
                ].map((option) => {
                  const pressed = filters.priority.includes(option.value)
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={pressed}
                      className={'tp-chip' + (pressed ? ' is-selected' : '')}
                      onClick={() =>
                        setFilter({
                          priority: pressed
                            ? filters.priority.filter((value) => value !== option.value)
                            : [...filters.priority, option.value]
                        })
                      }
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <label className="tp-filter-label">
              状态
              <select
                className="tp-field"
                value={filters.status}
                onChange={(event) => setFilter({ status: event.target.value as '' | TodoStatus })}
              >
                <option value="">全部</option>
                <option value="pending">待完成</option>
                <option value="done">已完成</option>
                <option value="cancelled">已取消</option>
              </select>
            </label>
            <div className="tp-chip-row">
              <button
                type="button"
                aria-pressed={filters.reminder}
                className={'tp-chip' + (filters.reminder ? ' is-selected' : '')}
                onClick={() => setFilter({ reminder: !filters.reminder })}
              >
                有提醒
              </button>
              <button
                type="button"
                aria-pressed={filters.recurring}
                className={'tp-chip' + (filters.recurring ? ' is-selected' : '')}
                onClick={() => setFilter({ recurring: !filters.recurring })}
              >
                重复任务
              </button>
            </div>
            <label className="tp-filter-label">
              关联笔记
              <select
                className="tp-field"
                value={filters.note}
                onChange={(event) => setFilter({ note: event.target.value })}
              >
                <option value="">不限</option>
                {notesState.loading && notes.length === 0 && (
                  <option value="__loading" disabled>
                    正在读取笔记…
                  </option>
                )}
                {filters.note && !notes.some((note) => note.id === filters.note) && (
                  <option value={filters.note}>已关联笔记（当前不可用）</option>
                )}
                {notes.map((note) => (
                  <option key={note.id} value={note.id}>
                    {note.title}
                  </option>
                ))}
              </select>
            </label>
            {notesState.error && (
              <div className="tp-field-help">
                笔记读取失败：{notesState.error}{' '}
                <button
                  type="button"
                  className="tp-text-link"
                  onClick={() => void notesState.refresh()}
                >
                  重试
                </button>
              </div>
            )}
            <fieldset className="tp-adv-fieldset">
              <legend className="tp-adv-legend">日期范围 · 优先安排日期</legend>
              <div className="tp-filter-date-grid">
                <label className="tp-filter-label">
                  起始
                  <input
                    type="date"
                    className="tp-field"
                    value={filters.from}
                    onChange={(event) => setFilter({ from: event.target.value })}
                  />
                </label>
                <label className="tp-filter-label">
                  结束
                  <input
                    type="date"
                    className="tp-field"
                    value={filters.to}
                    onChange={(event) => setFilter({ to: event.target.value })}
                  />
                </label>
              </div>
              {filters.from && filters.to && filters.to < filters.from && (
                <p role="alert" className="tp-inline-error">
                  结束日期不能早于起始日期。
                </p>
              )}
            </fieldset>
            <div className="tp-filter-actions">
              <label className="tp-filter-label tp-filter-sort">
                排序
                <select
                  className="tp-field"
                  value={filters.sort}
                  onChange={(event) => setFilter({ sort: event.target.value as SortField })}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                aria-pressed={filters.desc}
                className="tp-chip"
                onClick={() => setFilter({ desc: !filters.desc })}
              >
                {filters.desc ? '↓ 降序' : '↑ 升序'}
              </button>
            </div>
          </section>
        )}

        {search && filterTags.length > 0 && (
          <div aria-label="当前筛选" className="tp-filter-tags">
            {filterTags.map((tag) => (
              <button
                key={tag.label}
                type="button"
                className="tp-chip tp-filter-tag"
                onClick={() => setFilter(tag.reset)}
              >
                {tag.label} <span aria-hidden="true">×</span>
              </button>
            ))}
            <button
              type="button"
              className="tp-chip tp-filter-tag"
              onClick={() => setFilters(DEFAULT_FILTERS)}
            >
              清除全部
            </button>
          </div>
        )}

        <section
          aria-labelledby="tp-list-title"
          className={'tp-list-section' + (calendar ? ' is-below-calendar' : '')}
        >
          <div className="tp-list-head">
            <h2 id="tp-list-title" tabIndex={-1} className="tp-list-title">
              {title}
            </h2>
            <span className="tp-list-count">
              {statsReady ? results.length + ' 项' : '…'}
            </span>
          </div>
          {!calendar && (
            <p className="tp-list-hint">
              {search
                ? '搜索未删除的待办。'
                : view === 'inbox'
                  ? '先记下来，之后再安排日期。'
                  : '可恢复误删的待办，或确认后彻底删除。'}
            </p>
          )}
          {results.length > 0 ? (
            <div className="tp-groups">
              {groups.map(
                (group) =>
                  group.items.length > 0 && (
                    <div key={group.label || 'all'}>
                      {group.label && (
                        <h3
                          className={
                            'tp-group-title' + (group.tone === 'danger' ? ' is-danger' : '')
                          }
                        >
                          {group.label}
                        </h3>
                      )}
                      <ul className="tp-list">
                        {group.items.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            tasks={tasks}
                            now={now}
                            context={search || Boolean(smart)}
                            onToggle={() => void toggle(task)}
                            onEdit={() => openEditorForTask(task)}
                            onRestore={() => void restore(task)}
                            onDestroy={() => setDestroy(task)}
                          />
                        ))}
                      </ul>
                    </div>
                  )
              )}
            </div>
          ) : loaded && !loadError ? (
            <div className="tp-empty">
              <span className="tp-empty__icon">
                <Mark
                  name={
                    search
                      ? 'search'
                      : view === 'trash'
                        ? 'trash'
                        : view === 'inbox'
                          ? 'inbox'
                          : 'calendar'
                  }
                />
              </span>
              <p className="tp-empty__title">{emptyTitle}</p>
              <p className="tp-empty__desc">{emptyDesc}</p>
            </div>
          ) : null}
        </section>
      </div>

      <footer className="tp-footer">
        {notice && (
          <div className="tp-notice">
            <span role="status">{notice.text}</span>
            {notice.undoId && (
              <button type="button" onClick={() => void undoRemove()}>
                撤销
              </button>
            )}
          </div>
        )}
        <div className="tp-footer-row">
          <button
            type="button"
            className={'tp-status tp-status--' + statusTone}
            title="MCP 连接详情"
            aria-label={statusText + '，打开连接详情'}
            onClick={onOpenStatus}
          >
            <i aria-hidden="true" className="tp-status-dot" />
            <span>{statusText}</span>
          </button>
          {(view !== 'trash' || search) && (
            <button id="tp-new" type="button" onClick={create} className="tp-create-btn">
              <Mark name="plus" size={17} />
              新建待办
            </button>
          )}
        </div>
      </footer>

      {destroy && (
        <TaskDialog
          title="彻底删除待办？"
          onClose={() => setDestroy(null)}
          onOpenChange={onModalOpenChange}
        >
          <p className="tp-confirm-text">「{destroy.title}」删除后无法恢复。</p>
          <div className="tp-dialog-actions tp-dialog-actions--confirm">
            <button
              type="button"
              data-dialog-focus
              className="tp-secondary-btn"
              onClick={() => setDestroy(null)}
            >
              取消
            </button>
            <button
              type="button"
              className="tp-danger-btn"
              onClick={() => void destroyTask()}
            >
              彻底删除
            </button>
          </div>
        </TaskDialog>
      )}
    </section>
  )
}
