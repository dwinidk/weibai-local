import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { api } from './client-api'
import { readFocusPref, writeFocusPref } from './focus-pref'
import {
  BackIcon,
  BrandMark,
  CheckIcon,
  CloseIcon,
  CorePulseIcon,
  FocusLayoutIcon,
  MoonIcon,
  NoteIcon,
  PaletteIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  SunIcon,
  TodoIcon
} from './icons'
import { FocusWorkbench } from './focus-workbench'
import WeibaiMilkdownEditor from './milkdown-editor'
import { clearSavedNoteDraft, noteSavePayload, readSavedNoteDraft, reconcileSavedNoteDraft, writeSavedNoteDraft } from './note-draft'
import { WEIBAI_CSS } from './styles'
import { TodoTimebar } from './todo-timebar'
import {
  countTodosByDay,
  filterTodosByDay,
  formatDayHeading,
  formatTodayLabel,
  relativeDayLabel,
  shiftDayKey,
  todoCreatePayload,
  todayKey,
  type TodoDayCounts,
  type TodoTimeScope
} from './todo-time'

type WbTab = 'todos' | 'notes' | 'focus'
type WbTheme = 'light' | 'dark'
type WbSkin = 'paper' | 'mist' | 'fluorite'
type TodoStatus = 'pending' | 'done' | 'cancelled'

interface WeibaiTodo {
  id: string
  kind: 'event' | 'task'
  title: string
  description: string
  status: TodoStatus
  priority?: 0 | 1 | 2 | 3
  version?: number
  scheduledFor?: number
  scheduledAllDay?: boolean
  dueAt?: number
  dueAllDay?: boolean
  startAt?: number
  endAt?: number
  remindAt?: number
  completedAt?: number
  parentId?: string
  noteId?: string
}

interface WeibaiNoteMeta {
  id: string
  title: string
  folder: string
  file?: string
  excerpt: string
  updatedAt: number
  hasImage: boolean
}

interface WeibaiNote extends WeibaiNoteMeta {
  content: string
  file: string
  createdAt: number
}

interface Overview {
  dataDir: string
  appearance?: { skin: WbSkin; theme: 'system' | 'day' | 'night' }
  todos: WeibaiTodo[]
  notes: WeibaiNoteMeta[]
}

interface ClientContext {
  effect?: (callback: () => void | (() => void)) => void
  sidebarRight?: { enterFullscreen?(): void; exitFullscreen?(): void; isFullscreen?(): boolean }
  sidebarRightTabs: { register(definition: Record<string, unknown>): () => void }
  slots: {
    inject(name: string, callback: () => () => void): () => void
    register(options: Record<string, unknown>, component: (props: unknown) => ReactElement): () => void
  }
}

interface WeibaiPanelProps {
  enterFullscreen?: () => void
  /** Uncontrolled starting view; the host never passes these. Useful for previews and SSR tests. */
  defaultTab?: WbTab
  defaultFocusMode?: boolean
}

interface OutlineItem {
  id: string
  level: 1 | 2 | 3
  text: string
  el: HTMLElement
}

const TAB_ID = 'weibai-dsh-plugin'
const TAB_KIND = 'weibai'
const PANEL_ID = 'weibai'
const PANEL_LABEL = '未白本地版'
const OUTLINE_LINE = 84
const EMPTY_TODOS: WeibaiTodo[] = []
const EMPTY_NOTES: WeibaiNoteMeta[] = []

const SKIN_OPTIONS: ReadonlyArray<{ id: WbSkin; label: string; en: string }> = [
  { id: 'paper', label: '纸张', en: 'Paper' },
  { id: 'mist', label: '雾蓝', en: 'Mist' },
  { id: 'fluorite', label: '荧石', en: 'Fluorite' }
]

function initialTheme(): WbTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function colorLuminance(color: string): number | null {
  const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color)
  if (!match) return null
  const r = Number(match[1])
  const g = Number(match[2])
  const b = Number(match[3])
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

function formatClock(value: number): string {
  const date = new Date(value)
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')
}

function formatTime(value: number | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return '今天 ' + formatClock(value)
  return String(date.getMonth() + 1).padStart(2, '0') + '/' + String(date.getDate()).padStart(2, '0') + ' ' + formatClock(value)
}

function formatDateOnly(value: number): string {
  const date = new Date(value)
  return String(date.getMonth() + 1).padStart(2, '0') + '/' + String(date.getDate()).padStart(2, '0')
}

function todoTime(todo: WeibaiTodo): string {
  if (todo.kind === 'event') {
    const start = formatTime(todo.startAt)
    const end = formatTime(todo.endAt)
    if (start && end && start.includes(' ') && end.includes(' ')) {
      const startDay = start.slice(0, start.lastIndexOf(' '))
      const endDay = end.slice(0, end.lastIndexOf(' '))
      if (startDay === endDay) return start + ' - ' + end.slice(end.lastIndexOf(' ') + 1)
    }
    return start + ' - ' + end
  }
  if (todo.scheduledFor !== undefined) {
    const planned = todo.scheduledAllDay ? formatDateOnly(todo.scheduledFor) : formatTime(todo.scheduledFor)
    const deadline =
      todo.dueAt !== undefined
        ? ' · 截止 ' + (todo.dueAllDay ? formatDateOnly(todo.dueAt) : formatTime(todo.dueAt))
        : ''
    return '计划 ' + planned + deadline
  }
  if (todo.dueAt !== undefined) {
    return '截止 ' + (todo.dueAllDay ? formatDateOnly(todo.dueAt) : formatTime(todo.dueAt))
  }
  return '收集箱 · 未安排'
}

function todoBadges(todo: WeibaiTodo): string {
  const badges: string[] = []
  if (todo.priority === 3) badges.push('高优先级')
  else if (todo.priority === 2) badges.push('中优先级')
  else if (todo.priority === 1) badges.push('低优先级')
  if (todo.parentId) badges.push('子任务')
  if (todo.noteId) badges.push('关联笔记')
  if (todo.remindAt !== undefined) badges.push('有提醒')
  return badges.length > 0 ? ' · ' + badges.join(' · ') : ''
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function characterCount(content: string): number {
  return content.replace(/\s/g, '').length
}

/* Memoized panes: typing in the editor must not reconcile the note list or folders. */

const FoldersPane = memo(function FoldersPane({
  dataDir,
  notesCount,
  folderCounts,
  folderFilter,
  onSelectFolder
}: {
  dataDir: string
  notesCount: number
  folderCounts: ReadonlyArray<[string, number]>
  folderFilter: string
  onSelectFolder: (folder: string) => void
}): ReactElement {
  return (
    <aside className="wb-folders" aria-label="笔记文件夹">
      <div className="wb-folders-head"><span>笔记库</span></div>
      <nav className="wb-folder-list" aria-label="按文件夹筛选">
        <button
          type="button"
          className={'wb-folder' + (folderFilter === '' ? ' is-active' : '')}
          aria-current={folderFilter === '' ? 'true' : undefined}
          onClick={() => onSelectFolder('')}
        >
          <span className="wb-folder-name">全部笔记</span>
          <span className="wb-folder-count">{notesCount}</span>
        </button>
        {folderCounts.map(([folder, count]) => (
          <button
            type="button"
            key={folder}
            className={'wb-folder' + (folderFilter === folder ? ' is-active' : '')}
            aria-current={folderFilter === folder ? 'true' : undefined}
            title={folder}
            onClick={() => onSelectFolder(folder)}
          >
            <span className="wb-folder-name">{folder}</span>
            <span className="wb-folder-count">{count}</span>
          </button>
        ))}
      </nav>
      <div className="wb-folders-foot">
        <div className="wb-vault" title={dataDir}>
          <span>数据目录</span>
          <strong>{dataDir || '读取中…'}</strong>
        </div>
      </div>
    </aside>
  )
})

const NotesIndex = memo(function NotesIndex({
  title,
  query,
  onQueryChange,
  folderFilter,
  folderCounts,
  onFolderFilterChange,
  notes,
  hasOverview,
  busy,
  selectedId,
  onOpenNote,
  onCreate
}: {
  title: string
  query: string
  onQueryChange: (value: string) => void
  folderFilter: string
  folderCounts: ReadonlyArray<[string, number]>
  onFolderFilterChange: (value: string) => void
  notes: readonly WeibaiNoteMeta[]
  hasOverview: boolean
  busy: boolean
  selectedId: string | null
  onOpenNote: (id: string) => void
  onCreate: () => void
}): ReactElement {
  const hasFilter = query.trim().length > 0 || folderFilter.length > 0
  return (
    <section className="wb-index" aria-label="笔记列表">
      <div className="wb-index-head">
        <div className="wb-list-title" title={title}>{title}</div>
        <button type="button" className="wb-new-btn" disabled={busy} onClick={onCreate} title="新建笔记">
          <PlusIcon className="wb-new-icon" />
          <span>新建</span>
        </button>
      </div>
      <label className="wb-folder-select-wrap">
        <span>文件夹</span>
        <select value={folderFilter} onChange={(event) => onFolderFilterChange(event.target.value)} aria-label="按文件夹筛选">
          <option value="">全部笔记</option>
          {folderCounts.map(([folder, count]) => (
            <option key={folder} value={folder}>{folder}（{count}）</option>
          ))}
        </select>
      </label>
      <div className="wb-search-wrap">
        <label className="wb-search">
          <SearchIcon className="wb-search-icon" />
          <input
            className="wb-search-input"
            type="search"
            value={query}
            placeholder="搜索笔记"
            aria-label="搜索笔记"
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </label>
      </div>
      <div className="wb-note-list">
        {!hasOverview ? (
          <div className="wb-index-empty">正在读取…</div>
        ) : notes.length === 0 ? (
          <div className="wb-index-empty">{hasFilter ? '没有匹配的笔记。' : '还没有笔记，点击\u201c新建\u201d开始。'}</div>
        ) : (
          <ul className="wb-notes-ul">
            {notes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  className={'wb-note-card' + (selectedId === note.id ? ' is-active' : '')}
                  aria-current={selectedId === note.id ? 'true' : undefined}
                  onClick={() => onOpenNote(note.id)}
                >
                  <span className="wb-note-card-title">{note.title}</span>
                  <span className="wb-note-card-excerpt">{note.excerpt || '空白笔记'}</span>
                  <span className="wb-note-card-meta">
                    <i className="wb-note-folder">{note.folder || '根目录'}</i>
                    <span aria-hidden="true">·</span>
                    <time>{formatTime(note.updatedAt)}</time>
                    {note.hasImage ? <><span aria-hidden="true">·</span><span>含图片</span></> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
})

function TodoCard({
  todo,
  busy,
  onToggle,
  onRemove
}: {
  todo: WeibaiTodo
  busy: boolean
  onToggle: (todo: WeibaiTodo) => void
  onRemove: (todo: WeibaiTodo) => void
}): ReactElement {
  const done = todo.status === 'done'
  return (
    <div className={'wb-todo-card' + (done ? ' is-done' : '') + (todo.status === 'cancelled' ? ' is-cancelled' : '')}>
      <button
        type="button"
        className={'wb-todo-check' + (done ? ' is-checked' : '')}
        role="checkbox"
        aria-checked={done}
        aria-label={(done ? '标记为未完成：' : '标记为已完成：') + todo.title}
        disabled={busy}
        onClick={() => onToggle(todo)}
      >
        <CheckIcon className="wb-check-glyph" />
      </button>
      <div className="wb-todo-content">
        <div className="wb-todo-title">{todo.title}</div>
        {todo.description ? <div className="wb-todo-desc">{todo.description}</div> : null}
        <div className="wb-todo-time">{todoTime(todo)}{todoBadges(todo)}{todo.status === 'cancelled' ? ' · 已取消' : ''}</div>
      </div>
      <button type="button" className="wb-todo-delete" title="删除待办" aria-label={'删除待办：' + todo.title} onClick={() => onRemove(todo)}>
        <CloseIcon className="wb-icon" />
      </button>
    </div>
  )
}

const TodoView = memo(function TodoView({
  scope,
  selectedDay,
  todayDay,
  countsByDay,
  pendingTodos,
  historyTodos,
  pendingCount,
  doneCount,
  cancelledCount,
  percent,
  notesCount,
  folderCount,
  newTodo,
  onNewTodoChange,
  onAddTodo,
  onToggleTodo,
  onRemoveTodo,
  onSelectScope,
  onSelectDay,
  onShiftDay,
  onToday,
  busy,
  loading,
  hasOverview,
  dateLabel
}: {
  scope: TodoTimeScope
  selectedDay: string
  todayDay: string
  countsByDay: ReadonlyMap<string, TodoDayCounts>
  pendingTodos: readonly WeibaiTodo[]
  historyTodos: readonly WeibaiTodo[]
  pendingCount: number
  doneCount: number
  cancelledCount: number
  percent: number
  notesCount: number
  folderCount: number
  newTodo: string
  onNewTodoChange: (value: string) => void
  onAddTodo: () => void
  onToggleTodo: (todo: WeibaiTodo) => void
  onRemoveTodo: (todo: WeibaiTodo) => void
  onSelectScope: (scope: TodoTimeScope) => void
  onSelectDay: (day: string) => void
  onShiftDay: (delta: number) => void
  onToday: () => void
  busy: boolean
  loading: boolean
  hasOverview: boolean
  dateLabel: string
}): ReactElement {
  const isDayScope = scope === 'day'
  const dayHeading = useMemo(() => formatDayHeading(selectedDay), [selectedDay])
  const relative = isDayScope ? relativeDayLabel(selectedDay, todayDay) : ''
  const dayPrefix = relative || `${dayHeading.monthDay} ${dayHeading.weekday}`
  const scopedTotal = pendingTodos.length + historyTodos.length
  const subtitle = isDayScope
    ? pendingCount > 0
      ? `${dayPrefix} · 还有 ${pendingCount} 项待处理`
      : scopedTotal > 0
        ? `${dayPrefix} · 待处理事项已清空`
        : `${dayPrefix} · 还没有待办`
    : pendingCount > 0
      ? `还有 ${pendingCount} 项待处理`
      : '当前没有待处理的待办'
  const placeholder = isDayScope
    ? `为 ${dayHeading.monthDay} 写下一条待办，按 Enter 保存`
    : '写下一条待办，按 Enter 保存'
  const dayEmpty = isDayScope && scopedTotal === 0
  const summaryScope = isDayScope ? `${dayHeading.monthDay} · ${dayHeading.weekday}` : '全部待办'

  return (
    <div className="wb-todos-view">
      <div className="wb-todos-inner">
        <div className="wb-todos-head">
          <div>
            <div className="wb-kicker">Personal Todos</div>
            <h1 className="wb-todos-title">待办</h1>
            <div className="wb-todos-head-sub">{subtitle}</div>
          </div>
          <div className="wb-kicker wb-todos-date">{dateLabel}</div>
        </div>

        <TodoTimebar
          scope={scope}
          selectedDay={selectedDay}
          todayDay={todayDay}
          countsByDay={countsByDay}
          onSelectScope={onSelectScope}
          onSelectDay={onSelectDay}
          onShiftDay={onShiftDay}
          onToday={onToday}
        />

        <div className="wb-todos-body">
          <div className="wb-todos-main">
            <form className="wb-todo-form" onSubmit={(event) => { event.preventDefault(); onAddTodo() }}>
              <input
                className="wb-todo-input"
                value={newTodo}
                onChange={(event) => onNewTodoChange(event.target.value)}
                placeholder={placeholder}
                aria-label={isDayScope ? `为 ${dayHeading.monthDay} 添加待办标题` : '新待办标题'}
              />
              <button type="submit" className="wb-btn-primary" disabled={busy || !newTodo.trim()}>添加待办</button>
            </form>
            {loading && !hasOverview ? (
              <div className="wb-empty">正在读取本机未白数据…</div>
            ) : dayEmpty ? (
              <div className="wb-todo-empty">
                <p className="wb-todo-empty-title">{relative === '今天' ? '今天还没有待办' : '这一天没有待办'}</p>
                <p className="wb-todo-empty-hint">在上方为这一天写一条，或切换到其他日期。</p>
                <button type="button" className="wb-empty-action" onClick={() => onSelectScope('all')}>查看全部待办</button>
              </div>
            ) : (
              <>
                <section className="wb-todos-section" aria-label="待处理">
                  <div className="wb-todos-section-head"><span>待处理 · {pendingTodos.length}</span></div>
                  {pendingTodos.length === 0
                    ? <div className="wb-empty">{isDayScope ? '这一天的待处理事项已清空' : '没有待处理的待办'}</div>
                    : pendingTodos.map((todo) => <TodoCard key={todo.id} todo={todo} busy={busy} onToggle={onToggleTodo} onRemove={onRemoveTodo} />)}
                </section>
                {historyTodos.length > 0 && (
                  <section className="wb-todos-section" aria-label="已完成与已取消">
                    <div className="wb-todos-section-head"><span>已完成与已取消 · {historyTodos.length}</span></div>
                    {historyTodos.map((todo) => <TodoCard key={todo.id} todo={todo} busy={busy} onToggle={onToggleTodo} onRemove={onRemoveTodo} />)}
                  </section>
                )}
              </>
            )}
          </div>
          <aside className="wb-todo-side" aria-label="待办概览">
            <div className="wb-summary-card">
              <div className="wb-summary-title">完成进度</div>
              <div className="wb-summary-scope">{summaryScope}</div>
              <div className="wb-progress-head"><span>已完成 / 全部</span><span className="wb-progress-percent">{percent}%</span></div>
              <div className="wb-progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={summaryScope + '待办完成进度'}>
                <div className="wb-progress-fill" style={{ width: percent + '%' }} />
              </div>
              <div className="wb-stat-row"><span>待处理</span><strong>{pendingCount}</strong></div>
              <div className="wb-stat-row"><span>已完成</span><strong>{doneCount}</strong></div>
              <div className="wb-stat-row"><span>已取消</span><strong>{cancelledCount}</strong></div>
            </div>
            <div className="wb-summary-card">
              <div className="wb-summary-title">未白笔记</div>
              <div className="wb-stat-row"><span>全部笔记</span><strong>{notesCount}</strong></div>
              <div className="wb-stat-row"><span>文件夹</span><strong>{folderCount}</strong></div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
})
export function WeibaiPanel(props: WeibaiPanelProps): ReactElement {
  const [tab, setTab] = useState<WbTab>(props.defaultTab ?? 'todos')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [newTodo, setNewTodo] = useState('')
  const [todoScope, setTodoScope] = useState<TodoTimeScope>('all')
  const [selectedDay, setSelectedDay] = useState(() => todayKey())
  const [todayDay, setTodayDay] = useState(() => todayKey())
  const previousTodayRef = useRef(todayDay)
  const [query, setQuery] = useState('')
  const [folderFilter, setFolderFilter] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState('')
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [autoTheme, setAutoTheme] = useState<WbTheme>(initialTheme)
  const [themeOverride, setThemeOverride] = useState<WbTheme | null>(null)
  const [skinOverride, setSkinOverride] = useState<WbSkin | null>(null)
  const [localThemeMode, setLocalThemeMode] = useState<'system' | 'day' | 'night'>('system')
  const [skinMenuOpen, setSkinMenuOpen] = useState(false)
  const [focusMode, setFocusMode] = useState<boolean>(() => props.defaultFocusMode ?? readFocusPref())
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const [activeHeading, setActiveHeading] = useState('')
  const [editorReadyEpoch, setEditorReadyEpoch] = useState(0)
  const [announcement, setAnnouncement] = useState('')

  const rootRef = useRef<HTMLDivElement | null>(null)
  const fullscreenRequestedRef = useRef(false)
  const draftRestoredRef = useRef(false)
  // 打开/新建/保存时的服务端 updatedAt；保存必须带它，避免跨窗口旧稿覆盖新稿。
  const baseUpdatedAtRef = useRef<number | null>(null)
  const noticeTimerRef = useRef<number | null>(null)
  const refreshSeqRef = useRef(0)
  const skinBtnRef = useRef<HTMLButtonElement | null>(null)
  const skinMenuRef = useRef<HTMLDivElement | null>(null)
  const editorHostRef = useRef<HTMLDivElement | null>(null)
  const editorScrollRef = useRef<HTMLDivElement | null>(null)
  const titleInputRef = useRef<HTMLInputElement | null>(null)
  const outlineCollectTimerRef = useRef<number | null>(null)
  const scrollLockRef = useRef<{ id: string; until: number } | null>(null)
  const focusModeRef = useRef(focusMode)
  focusModeRef.current = focusMode
  const lastContentTabRef = useRef<'todos' | 'notes'>(props.defaultTab === 'notes' ? 'notes' : 'todos')
  const liveDraftRef = useRef({ dirty: false, noteId: null as string | null, title: '', content: '' })
  liveDraftRef.current = { dirty, noteId: selectedId, title: draftTitle, content: draftContent }
  const actionsRef = useRef<{
    tab: WbTab
    selectedId: string | null
    toggleFocusMode: () => void
    saveNote: () => Promise<void>
  }>({ tab: 'todos', selectedId: null, toggleFocusMode: () => undefined, saveNote: async () => undefined })

  const skin: WbSkin = skinOverride ?? (overview && overview.appearance && overview.appearance.skin) ?? 'paper'
  const localTheme = localThemeMode === 'day' ? 'light' : localThemeMode === 'night' ? 'dark' : autoTheme
  const theme: WbTheme = themeOverride ?? localTheme
  const isFocusLayout = tab === 'notes' && focusMode

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;color:var(--dsw-alias-label-primary)'
    el.appendChild(probe)
    const lum = colorLuminance(getComputedStyle(probe).color)
    probe.remove()
    if (lum !== null) setAutoTheme(lum > 0.55 ? 'dark' : 'light')
  }, [])

  useEffect(() => {
    if (!props.enterFullscreen || fullscreenRequestedRef.current) return
    fullscreenRequestedRef.current = true
    const timer = window.setTimeout(() => props.enterFullscreen && props.enterFullscreen(), 60)
    return () => window.clearTimeout(timer)
  }, [props.enterFullscreen])

  const showNotice = useCallback((text: string): void => {
    setNotice(text)
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null
      setNotice('')
    }, 1800)
  }, [])

  useEffect(() => () => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current)
  }, [])

  const refresh = useCallback(async (): Promise<void> => {
    const seq = ++refreshSeqRef.current
    setLoading(true)
    setError('')
    try {
      const data = await api<Overview>('/overview')
      if (seq !== refreshSeqRef.current) return
      setOverview(data)
      if (data.appearance && data.appearance.theme) setLocalThemeMode(data.appearance.theme)
    } catch (err) {
      if (seq === refreshSeqRef.current) setError(errorText(err))
    } finally {
      if (seq === refreshSeqRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  // Keep today accurate when the harness stays open across midnight.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = todayKey()
      setTodayDay((current) => (current === next ? current : next))
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (previousTodayRef.current === todayDay) return
    const previous = previousTodayRef.current
    previousTodayRef.current = todayDay
    if (todoScope === 'all') {
      setSelectedDay((day) => (day === previous ? todayDay : day))
    }
  }, [todayDay, todoScope])

  // `main` panels unmount when another global panel is selected. Keep an unsaved
  // note draft in this browser tab so returning restores the editor. Writes are
  // debounced and flushed from the live ref on unmount, not on every keystroke.
  useEffect(() => {
    if (!overview || draftRestoredRef.current) return
    draftRestoredRef.current = true
    const savedDraft = readSavedNoteDraft()
    if (!savedDraft) return
    const meta = overview.notes.find((note) => note.id === savedDraft.noteId)
    if (!meta) {
      clearSavedNoteDraft()
      return
    }
    setTab('notes')
    setSelectedId(meta.id)
    setSelectedFile(meta.file ?? '')
    setDraftTitle(savedDraft.title)
    setDraftContent(savedDraft.content)
    baseUpdatedAtRef.current = savedDraft.baseUpdatedAt ?? meta.updatedAt
    setDirty(true)
    showNotice('已恢复未保存的草稿')
  }, [overview, showNotice])

  useEffect(() => {
    if (!dirty || !selectedId) return
    const timer = window.setTimeout(() => {
      const current = liveDraftRef.current
      if (!current.dirty || current.noteId !== selectedId) return
      writeSavedNoteDraft({
        noteId: selectedId,
        title: current.title,
        content: current.content,
        baseUpdatedAt: baseUpdatedAtRef.current ?? undefined
      })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [dirty, selectedId, draftTitle, draftContent])

  useEffect(() => () => {
    const current = liveDraftRef.current
    if (current.dirty && current.noteId) {
      writeSavedNoteDraft({
        noteId: current.noteId,
        title: current.title,
        content: current.content,
        baseUpdatedAt: baseUpdatedAtRef.current ?? undefined
      })
    }
  }, [])

  useEffect(() => {
    if (!skinMenuOpen) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node | null
      if (!target) return
      if (skinMenuRef.current && skinMenuRef.current.contains(target)) return
      if (skinBtnRef.current && skinBtnRef.current.contains(target)) return
      setSkinMenuOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      setSkinMenuOpen(false)
      if (skinBtnRef.current) skinBtnRef.current.focus()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [skinMenuOpen])

  const toggleFocusMode = useCallback((): void => {
    const next = !focusModeRef.current
    focusModeRef.current = next
    setFocusMode(next)
    writeFocusPref(next)
    setAnnouncement(next
      ? '已进入专注写作模式，文件夹与笔记列表已收起，文档目录已展开。'
      : '已退出专注写作模式，文件夹与笔记列表已恢复。')
  }, [])

  const notes = useMemo(() => overview?.notes ?? EMPTY_NOTES, [overview])
  const allTodos = useMemo(() => overview?.todos ?? EMPTY_TODOS, [overview])
  const notesCount = notes.length
  const countsByDay = useMemo(() => countTodosByDay(allTodos), [allTodos])
  const scopedTodos = useMemo(
    () => (todoScope === 'all' ? allTodos : filterTodosByDay(allTodos, selectedDay)),
    [allTodos, todoScope, selectedDay]
  )
  const pendingTodos = useMemo(
    () => scopedTodos.filter((todo) => todo.status === 'pending').sort((a, b) => (a.scheduledFor ?? a.dueAt ?? a.startAt ?? Number.MAX_SAFE_INTEGER) - (b.scheduledFor ?? b.dueAt ?? b.startAt ?? Number.MAX_SAFE_INTEGER)),
    [scopedTodos]
  )
  const historyTodos = useMemo(
    () => scopedTodos.filter((todo) => todo.status !== 'pending').sort((a, b) => (b.completedAt ?? b.dueAt ?? b.startAt ?? 0) - (a.completedAt ?? a.dueAt ?? a.startAt ?? 0)),
    [scopedTodos]
  )
  const pendingCount = pendingTodos.length
  const doneCount = scopedTodos.filter((todo) => todo.status === 'done').length
  const cancelledCount = scopedTodos.filter((todo) => todo.status === 'cancelled').length
  const totalTodos = scopedTodos.length
  const percent = totalTodos > 0 ? Math.round((doneCount / totalTodos) * 100) : 0
  const allPendingCount = useMemo(() => allTodos.filter((todo) => todo.status === 'pending').length, [allTodos])

  const folderCounts = useMemo((): Array<[string, number]> => {
    const counts = new Map<string, number>()
    for (const note of notes) counts.set(note.folder, (counts.get(note.folder) ?? 0) + 1)
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'))
  }, [notes])

  const filteredNotes = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return notes.filter((note) => {
      if (folderFilter && note.folder !== folderFilter && !note.folder.startsWith(folderFilter + '/')) return false
      if (!keyword) return true
      return (note.title + '\n' + note.folder + '\n' + note.excerpt).toLowerCase().includes(keyword)
    })
  }, [notes, query, folderFilter])

  const selectedNoteMeta = useMemo(() => notes.find((note) => note.id === selectedId), [notes, selectedId])
  const dateLabel = useMemo(() => formatTodayLabel(todayDay), [todayDay])
  const saveText = noteLoading ? '读取中…' : busy && dirty ? '正在保存…' : dirty ? '未保存' : '已同步'
  const topbarStatus = tab === 'notes' ? '本地保存 · ' + saveText : tab === 'focus' ? '工位练习' : loading ? '读取中…' : '本机数据 · 已同步'

  const addTodo = useCallback(async (): Promise<void> => {
    const title = newTodo.trim()
    if (!title || busy) return
    setBusy(true)
    setError('')
    try {
      await api('/todos', todoCreatePayload(title, todoScope, selectedDay))
      setNewTodo('')
      await refresh()
      showNotice(todoScope === 'day' ? '已添加到 ' + formatDayHeading(selectedDay).monthDay : '已添加待办')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }, [newTodo, busy, todoScope, selectedDay, refresh, showNotice])

  const toggleTodo = useCallback(async (todo: WeibaiTodo): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api('/todos/' + encodeURIComponent(todo.id) + '/status', { status: todo.status === 'done' ? 'pending' : 'done', ...(todo.version ? { expectedVersion: todo.version } : {}) })
      await refresh()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }, [busy, refresh])

  const removeTodo = useCallback(async (todo: WeibaiTodo): Promise<void> => {
    if (busy || !window.confirm('删除待办「' + todo.title + '」？')) return
    setBusy(true)
    setError('')
    try {
      await api('/todos/' + encodeURIComponent(todo.id) + '/delete', {})
      await refresh()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }, [busy, refresh])

  const selectTodoScope = useCallback((next: TodoTimeScope): void => {
    setTodoScope(next)
  }, [])

  const selectTodoDay = useCallback((day: string): void => {
    setSelectedDay(day)
    setTodoScope('day')
  }, [])

  const shiftTodoDay = useCallback((delta: number): void => {
    setSelectedDay((current) => shiftDayKey(current, delta))
    setTodoScope('day')
  }, [])

  const goTodoToday = useCallback((): void => {
    setSelectedDay(todayDay)
    setTodoScope('day')
  }, [todayDay])

  const confirmDiscard = useCallback((): boolean => !dirty || window.confirm('放弃未保存的修改？'), [dirty])

  const openNote = useCallback(async (id: string): Promise<void> => {
    if (id === selectedId || noteLoading) return
    if (!confirmDiscard()) return
    setNoteLoading(true)
    setError('')
    try {
      const result = await api<{ note: WeibaiNote }>('/notes/' + encodeURIComponent(id))
      clearSavedNoteDraft()
      liveDraftRef.current = { dirty: false, noteId: result.note.id, title: result.note.title, content: result.note.content }
      baseUpdatedAtRef.current = result.note.updatedAt
      setSelectedId(result.note.id)
      setSelectedFile(result.note.file ?? '')
      setDraftTitle(result.note.title)
      setDraftContent(result.note.content)
      setDirty(false)
      setOutline([])
      setActiveHeading('')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setNoteLoading(false)
    }
  }, [selectedId, noteLoading, confirmDiscard])

  const handleOpenNote = useCallback((id: string): void => { void openNote(id) }, [openNote])

  const closeNote = useCallback((): void => {
    if (!confirmDiscard()) return
    clearSavedNoteDraft()
    liveDraftRef.current = { dirty: false, noteId: null, title: '', content: '' }
    baseUpdatedAtRef.current = null
    setSelectedId(null)
    setSelectedFile('')
    setDirty(false)
    setOutline([])
    setActiveHeading('')
  }, [confirmDiscard])

  const createNote = useCallback(async (): Promise<void> => {
    if (busy || !confirmDiscard()) return
    setBusy(true)
    setError('')
    try {
      const result = await api<{ note: WeibaiNote }>('/notes', { title: '未命名笔记', folder: folderFilter || undefined })
      clearSavedNoteDraft()
      liveDraftRef.current = { dirty: false, noteId: result.note.id, title: result.note.title, content: result.note.content }
      baseUpdatedAtRef.current = result.note.updatedAt
      setSelectedId(result.note.id)
      setSelectedFile(result.note.file ?? '')
      setDraftTitle(result.note.title)
      setDraftContent(result.note.content)
      setDirty(false)
      setOutline([])
      setActiveHeading('')
      await refresh()
      showNotice('已新建笔记')
      window.setTimeout(() => {
        if (!titleInputRef.current) return
        titleInputRef.current.focus()
        titleInputRef.current.select()
      }, 0)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }, [busy, confirmDiscard, folderFilter, refresh, showNotice])

  const handleCreateNote = useCallback((): void => { void createNote() }, [createNote])

  const saveNote = useCallback(async (): Promise<void> => {
    if (!selectedId || busy) return
    const noteId = selectedId
    const title = draftTitle.trim()
    if (!title) { setError('标题不能为空'); return }
    const sentContent = draftContent
    setBusy(true)
    setError('')
    try {
      const payload = noteSavePayload(title, sentContent, baseUpdatedAtRef.current)
      const result = await api<{ note: WeibaiNote }>('/notes/' + encodeURIComponent(noteId), payload)
      const current = liveDraftRef.current
      // 保存期间可能切到了别的笔记：旧请求的响应不能覆盖当前编辑器或版本号。
      if (current.noteId === noteId) {
        baseUpdatedAtRef.current = result.note.updatedAt
        const reconciled = reconcileSavedNoteDraft(
          { title: current.title, content: current.content },
          { title, content: sentContent },
          { title: result.note.title, content: result.note.content }
        )
        if (reconciled.applySaved) {
          clearSavedNoteDraft()
          liveDraftRef.current = { dirty: false, noteId: result.note.id, title: reconciled.title, content: reconciled.content }
          setDraftTitle(reconciled.title)
          setDraftContent(reconciled.content)
          setSelectedFile(result.note.file ?? selectedFile)
          setDirty(false)
        } else {
          // 用户在保存请求在途时继续输入：保留新草稿与未保存状态，仅把基线推进到已落盘的版本。
          setDirty(true)
        }
        await refresh()
        showNotice(reconciled.applySaved ? '已保存' : '旧版本已保存，仍有未保存的修改')
      } else {
        await refresh()
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }, [selectedId, busy, draftTitle, draftContent, selectedFile, refresh, showNotice])

  const toggleTodoAction = useCallback((todo: WeibaiTodo): void => { void toggleTodo(todo) }, [toggleTodo])
  const removeTodoAction = useCallback((todo: WeibaiTodo): void => { void removeTodo(todo) }, [removeTodo])
  const addTodoAction = useCallback((): void => { void addTodo() }, [addTodo])

  actionsRef.current = { tab, selectedId, toggleFocusMode, saveNote }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat || event.altKey || !(event.ctrlKey || event.metaKey)) return
      const current = actionsRef.current
      if (event.code === 'Backslash') {
        if (current.tab !== 'notes') return
        event.preventDefault()
        current.toggleFocusMode()
        return
      }
      if (event.key.toLowerCase() === 's') {
        if (current.tab !== 'notes') return
        event.preventDefault()
        if (current.selectedId) void current.saveNote()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const collectOutline = useCallback((): void => {
    const host = editorHostRef.current
    if (!host) {
      setOutline([])
      return
    }
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('.weibai-milkdown__content h1, .weibai-milkdown__content h2, .weibai-milkdown__content h3'))
    const items: OutlineItem[] = []
    for (const el of nodes) {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (!text) continue
      const level: 1 | 2 | 3 = el.tagName === 'H1' ? 1 : el.tagName === 'H2' ? 2 : 3
      items.push({ id: 'wb-outline-' + items.length, level, text, el })
    }
    setOutline(items)
    setActiveHeading((prev) => (prev && items.some((item) => item.id === prev) ? prev : ''))
  }, [])

  const handleEditorReady = useCallback((): void => {
    setEditorReadyEpoch((value) => value + 1)
  }, [])

  useEffect(() => {
    if (!isFocusLayout || !selectedId) {
      setOutline([])
      setActiveHeading('')
      return
    }
    if (outlineCollectTimerRef.current !== null) window.clearTimeout(outlineCollectTimerRef.current)
    outlineCollectTimerRef.current = window.setTimeout(() => {
      outlineCollectTimerRef.current = null
      collectOutline()
    }, 180)
    return () => {
      if (outlineCollectTimerRef.current !== null) {
        window.clearTimeout(outlineCollectTimerRef.current)
        outlineCollectTimerRef.current = null
      }
    }
  }, [isFocusLayout, selectedId, draftContent, collectOutline])

  useEffect(() => {
    if (!isFocusLayout || !selectedId) return
    const timers = [window.setTimeout(collectOutline, 80), window.setTimeout(collectOutline, 360)]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [isFocusLayout, selectedId, editorReadyEpoch, collectOutline])

  useEffect(() => {
    if (!isFocusLayout || outline.length === 0) return
    const surface = editorScrollRef.current
    if (!surface) return
    let frame = 0
    const update = (): void => {
      frame = 0
      const lock = scrollLockRef.current
      if (lock && Date.now() < lock.until) {
        setActiveHeading((prev) => (prev === lock.id ? prev : lock.id))
        return
      }
      const surfaceTop = surface.getBoundingClientRect().top
      const atTop = surface.scrollTop <= 2
      const atBottom = surface.scrollTop + surface.clientHeight >= surface.scrollHeight - 2
      let current: OutlineItem | undefined = outline[0]
      if (!atTop) {
        for (const item of outline) {
          if (item.el.getBoundingClientRect().top - surfaceTop <= OUTLINE_LINE) current = item
          else break
        }
        if (atBottom) current = outline[outline.length - 1] ?? current
      }
      const nextId = current?.id ?? ''
      setActiveHeading((prev) => (prev === nextId ? prev : nextId))
    }
    const onScroll = (): void => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    surface.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => {
      surface.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [isFocusLayout, outline])

  const handleOutlineSelect = useCallback((item: OutlineItem): void => {
    const surface = editorScrollRef.current
    if (!surface) return
    const offset = item.el.getBoundingClientRect().top - surface.getBoundingClientRect().top + surface.scrollTop - 24
    const max = Math.max(0, surface.scrollHeight - surface.clientHeight)
    const top = Math.max(0, Math.min(offset, max))
    scrollLockRef.current = { id: item.id, until: Date.now() + 650 }
    setActiveHeading(item.id)
    if (prefersReducedMotion()) surface.scrollTop = top
    else surface.scrollTo({ top, behavior: 'smooth' })
    item.el.classList.remove('is-outline-target')
    void item.el.offsetWidth
    item.el.classList.add('is-outline-target')
    window.setTimeout(() => item.el.classList.remove('is-outline-target'), 720)
  }, [])

  const onTitleChange = useCallback((value: string): void => {
    liveDraftRef.current = { ...liveDraftRef.current, dirty: true, title: value }
    setDraftTitle(value)
    setDirty(true)
  }, [])

  const onEditorChange = useCallback((markdown: string): void => {
    liveDraftRef.current = { ...liveDraftRef.current, dirty: true, content: markdown }
    setDraftContent(markdown)
    setDirty(true)
  }, [])

  const onEditorError = useCallback((message: string): void => {
    setError(message)
  }, [])

  return (
    <div className="wb-app" data-wb-theme={theme} data-wb-skin={skin} data-wb-tab={tab} ref={rootRef}>
      <style>{WEIBAI_CSS}</style>
      <header className="wb-topbar">
        <div className="wb-brand">
          <BrandMark variant={tab === 'notes' ? 'notes' : tab === 'focus' ? 'focus' : 'todo'} className="wb-brand-mark" />
          <span className="wb-brand-name">未白</span>
          <span className="wb-brand-sep" aria-hidden="true">—</span>
          <span className="wb-brand-section">{tab === 'notes' ? '笔记' : tab === 'focus' ? '锻炼' : '待办'}</span>
        </div>
        <nav className="wb-switch" aria-label="切换未白模块">
          <button
            type="button"
            className={'wb-switch-tab' + (tab === 'todos' ? ' is-active' : '')}
            aria-current={tab === 'todos' ? 'page' : undefined}
            onClick={() => { lastContentTabRef.current = 'todos'; setTab('todos'); setSkinMenuOpen(false) }}
          >
            <TodoIcon className="wb-switch-icon" />
            <span>待办</span>
            <span className="wb-switch-count">{allPendingCount}</span>
          </button>
          <button
            type="button"
            className={'wb-switch-tab' + (tab === 'notes' ? ' is-active' : '')}
            aria-current={tab === 'notes' ? 'page' : undefined}
            onClick={() => { lastContentTabRef.current = 'notes'; setTab('notes'); setSkinMenuOpen(false) }}
          >
            <NoteIcon className="wb-switch-icon" />
            <span>笔记</span>
            <span className="wb-switch-count">{notesCount}</span>
          </button>
          <button
            type="button"
            className={'wb-switch-tab wb-switch-tab--stealth' + (tab === 'focus' ? ' is-active' : '')}
            aria-label="锻炼 · 工位练习 EP.06：打开节拍小游戏"
            aria-current={tab === 'focus' ? 'page' : undefined}
            title="锻炼 · 工位练习 EP.06"
            onClick={() => { setTab('focus'); setSkinMenuOpen(false); setAnnouncement('已切换到锻炼') }}
          >
            <CorePulseIcon className="wb-switch-stealth-icon" />
            <span className="wb-sr-only">锻炼</span>
          </button>
        </nav>
        <div className="wb-topbar-right">
          <span className={'wb-topbar-status' + (tab === 'notes' && dirty ? ' is-dirty' : '')} aria-live="polite">{topbarStatus}</span>
          {tab === 'notes' ? (
            <button
              type="button"
              className={'wb-icon-btn wb-focus-btn' + (isFocusLayout ? ' is-active' : '')}
              aria-pressed={isFocusLayout}
              aria-label={isFocusLayout ? '退出专注写作模式' : '进入专注写作模式'}
              aria-controls="wb-note-outline"
              title={(isFocusLayout ? '退出专注' : '专注写作') + '  Ctrl+\\'}
              onClick={toggleFocusMode}
            >
              <FocusLayoutIcon className="wb-focus-icon" />
            </button>
          ) : null}
          <button
            ref={skinBtnRef}
            type="button"
            className={'wb-icon-btn' + (skinMenuOpen ? ' is-active' : '')}
            aria-label="切换皮肤与查看数据目录"
            aria-haspopup="menu"
            aria-expanded={skinMenuOpen}
            title="皮肤与数据目录"
            onClick={() => setSkinMenuOpen((value) => !value)}
          >
            <PaletteIcon className="wb-icon" />
          </button>
          <button
            type="button"
            className="wb-icon-btn"
            aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
            title={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
            onClick={() => setThemeOverride(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <SunIcon className="wb-icon" /> : <MoonIcon className="wb-icon" />}
          </button>
          <button
            type="button"
            className={'wb-icon-btn wb-refresh-btn' + (loading ? ' is-spinning' : '')}
            aria-label="刷新数据"
            title="刷新数据"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshIcon className="wb-icon" />
          </button>
        </div>
        <div className="wb-skin-menu" role="menu" aria-label="皮肤与数据目录" hidden={!skinMenuOpen} ref={skinMenuRef}>
          <div className="wb-menu-label">皮肤 · Skin</div>
          {SKIN_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={skin === option.id}
              className={'wb-skin-btn' + (skin === option.id ? ' is-active' : '')}
              onClick={() => { setSkinOverride(option.id); setSkinMenuOpen(false) }}
            >
              <span className={'wb-skin-dot wb-skin-dot--' + option.id} aria-hidden="true" />
              <span className="wb-skin-name">{option.label}</span>
              <span className="wb-skin-en">{option.en}</span>
              {skin === option.id ? <CheckIcon className="wb-skin-check" /> : null}
            </button>
          ))}
          <div className="wb-menu-rule" aria-hidden="true" />
          <div className="wb-menu-label">数据目录 · Data</div>
          <div className="wb-menu-path" title={overview?.dataDir}>{overview?.dataDir ?? '读取中…'}</div>
        </div>
      </header>

      <span className="wb-sr-only" role="status" aria-live="polite">{announcement}</span>

      {error ? (
        <div className="wb-error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="wb-banner-close" aria-label="关闭错误提示" onClick={() => setError('')}>
            <CloseIcon className="wb-icon" />
          </button>
        </div>
      ) : null}

      <main className="wb-main">
        {tab === 'todos' ? (
          <TodoView
            scope={todoScope}
            selectedDay={selectedDay}
            todayDay={todayDay}
            countsByDay={countsByDay}
            pendingTodos={pendingTodos}
            historyTodos={historyTodos}
            pendingCount={pendingCount}
            doneCount={doneCount}
            cancelledCount={cancelledCount}
            percent={percent}
            notesCount={notesCount}
            folderCount={folderCounts.length}
            newTodo={newTodo}
            onNewTodoChange={setNewTodo}
            onAddTodo={addTodoAction}
            onToggleTodo={toggleTodoAction}
            onRemoveTodo={removeTodoAction}
            onSelectScope={selectTodoScope}
            onSelectDay={selectTodoDay}
            onShiftDay={shiftTodoDay}
            onToday={goTodoToday}
            busy={busy}
            loading={loading}
            hasOverview={overview !== null}
            dateLabel={dateLabel}
          />
        ) : tab === 'notes' ? (
          <div className={'wb-notes-layout' + (isFocusLayout ? ' is-focus' : '') + (selectedId ? ' has-note' : '')}>
            <FoldersPane
              dataDir={overview?.dataDir ?? ''}
              notesCount={notesCount}
              folderCounts={folderCounts}
              folderFilter={folderFilter}
              onSelectFolder={setFolderFilter}
            />
            <NotesIndex
              title={folderFilter || '全部笔记'}
              query={query}
              onQueryChange={setQuery}
              folderFilter={folderFilter}
              folderCounts={folderCounts}
              onFolderFilterChange={setFolderFilter}
              notes={filteredNotes}
              hasOverview={overview !== null}
              busy={busy}
              selectedId={selectedId}
              onOpenNote={handleOpenNote}
              onCreate={handleCreateNote}
            />
            <section className="wb-editor-pane" aria-label="笔记编辑">
              {selectedId ? (
                <>
                  <div className="wb-doc-head">
                    <div className="wb-doc-head-inner">
                      <input
                        ref={titleInputRef}
                        className="wb-title-input"
                        value={draftTitle}
                        placeholder="无标题笔记"
                        aria-label="笔记标题"
                        spellCheck={false}
                        onChange={(event) => onTitleChange(event.target.value)}
                      />
                      <div className="wb-doc-meta">
                        <button type="button" className="wb-back-link" onClick={closeNote}>
                          <BackIcon className="wb-back-icon" />
                          <span>列表</span>
                        </button>
                        <span className={'wb-save-state' + (dirty ? ' is-dirty' : '')}>{saveText}</span>
                        <span className="wb-meta-dot" aria-hidden="true">·</span>
                        <span>{selectedNoteMeta ? formatTime(selectedNoteMeta.updatedAt) : '刚刚'}</span>
                        <span className="wb-meta-dot" aria-hidden="true">·</span>
                        <span className="wb-meta-folder">{selectedNoteMeta?.folder || '根目录'}</span>
                        <button
                          type="button"
                          className={'wb-save-btn' + (dirty ? ' is-dirty' : '')}
                          disabled={busy || noteLoading || !dirty}
                          title="保存笔记  Ctrl+S"
                          onClick={() => void saveNote()}
                        >
                          保存
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="wb-editor-scroll" ref={editorScrollRef}>
                    <div className="wb-editor-host" ref={editorHostRef}>
                      <WeibaiMilkdownEditor
                        key={selectedId}
                        noteId={selectedId}
                        initialMarkdown={draftContent}
                        onChange={onEditorChange}
                        onError={onEditorError}
                        onReady={handleEditorReady}
                      />
                    </div>
                  </div>
                  <footer className="wb-doc-foot">
                    <div className="wb-doc-foot-inner">
                      <span>{characterCount(draftContent)} 字</span>
                      <span>{selectedFile || selectedNoteMeta?.file || ''}</span>
                    </div>
                  </footer>
                </>
              ) : (
                <div className="wb-editor-empty">
                  <p className="wb-editor-empty-title">选择一篇笔记</p>
                  <p className="wb-editor-empty-hint">笔记以 Markdown 文件保存在本机，可直接用文本编辑器打开。</p>
                  <button type="button" className="wb-empty-action" disabled={busy} onClick={handleCreateNote}>
                    <PlusIcon className="wb-empty-action-icon" />
                    <span>新建笔记</span>
                  </button>
                </div>
              )}
            </section>
            <aside className="wb-outline" id="wb-note-outline" aria-label="本文目录" aria-hidden={!isFocusLayout}>
              <div className="wb-outline-inner">
                <div className="wb-outline-head">
                  <span>本文目录</span>
                  {outline.length > 0 ? <span className="wb-outline-count">{outline.length}</span> : null}
                </div>
                {outline.length === 0 ? (
                  <div className="wb-outline-empty">
                    <p className="wb-outline-empty-title">还没有目录</p>
                    <p className="wb-outline-empty-hint">添加标题后，<br />目录会自动出现在这里。</p>
                  </div>
                ) : (
                  <nav className="wb-outline-list" aria-label="本文目录">
                    {outline.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={'wb-outline-item is-h' + item.level + (activeHeading === item.id ? ' is-active' : '')}
                        aria-current={activeHeading === item.id ? 'location' : undefined}
                        title={item.text}
                        tabIndex={isFocusLayout ? 0 : -1}
                        onClick={() => handleOutlineSelect(item)}
                      >
                        {item.text}
                      </button>
                    ))}
                  </nav>
                )}
              </div>
            </aside>
          </div>
        ) : (
          <div className="wb-focus-view">
            <FocusWorkbench
              onExit={() => {
                setSkinMenuOpen(false)
                setTab(lastContentTabRef.current)
                setAnnouncement('已收起锻炼')
              }}
            />
          </div>
        )}
      </main>

      {notice ? <div className="wb-toast" role="status" aria-live="polite">{notice}</div> : null}
    </div>
  )
}

const tabDefinition = {
  id: TAB_ID,
  kind: TAB_KIND,
  priority: 'extension',
  title: () => '未白',
  guide: [
    { id: 'open', order: 80, title: () => '未白', description: () => '本机未白的待办与笔记' }
  ]
}

export const inject = ['slots', 'sidebarRightTabs', 'sidebarRight']

export function apply(ctx: ClientContext): void {
  const registerTab = () => ctx.sidebarRightTabs.register(tabDefinition)
  const registerPanel = () =>
    ctx.slots.inject('sidebar.right.pane.tab', () =>
      ctx.slots.register(
        {
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
          inject: () => ({ enterFullscreen: () => { if (ctx.sidebarRight && ctx.sidebarRight.enterFullscreen) ctx.sidebarRight.enterFullscreen() } })
        },
        WeibaiPanel as unknown as (props: unknown) => ReactElement
      )
    )
  const registerMainPanel = () =>
    ctx.slots.inject('main', () =>
      ctx.slots.register(
        {
          name: 'main',
          key: PANEL_ID
        },
        WeibaiPanel as unknown as (props: unknown) => ReactElement
      )
    )
  const registerSidebarEntry = () =>
    ctx.slots.inject('sidebar.panellist', () =>
      ctx.slots.register(
        {
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          label: () => PANEL_LABEL
        },
        WeibaiNavIcon as unknown as (props: unknown) => ReactElement
      )
    )
  if (typeof ctx.effect === 'function') {
    ctx.effect(registerTab)
    ctx.effect(registerPanel)
    ctx.effect(registerMainPanel)
    ctx.effect(registerSidebarEntry)
  } else {
    registerTab()
    registerPanel()
    registerMainPanel()
    registerSidebarEntry()
  }
}

/** Direct 16px glyph for the global DSH sidebar row; the host owns the row and its label. */
function WeibaiNavIcon({ size = 16 }: { size?: number }): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', flex: 'none' }}
    >
      <path d="M6.2 2.25H2.75v3.5M9.8 2.25h3.45v3.5M6.2 13.75H2.75v-3.5M9.8 13.75h3.45v-3.5" />
      <path d="M8 5.35 10.65 8 8 10.65 5.35 8 8 5.35Z" />
    </svg>
  )
}
