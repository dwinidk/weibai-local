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
import type { Todo, UpdateTodoPatch } from '../../shared/todo'
import {
  buildDatePatch,
  matchesQuery,
  newTaskInput,
  toPanelTodo,
  type PanelTodo
} from './todo-panel-model'
import './todo-panel.css'

type View = 'day' | 'month' | 'inbox' | 'trash'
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
const shortDate = (key: string): string => {
  const date = localDate(key)
  return date.getMonth() + 1 + '月' + date.getDate() + '日'
}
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

interface EditorState {
  id: string | null
  raw: Todo | null
  title: string
  date: string
  notes: string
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
  context,
  onToggle,
  onEdit,
  onRestore,
  onDestroy
}: {
  task: PanelTodo
  context: boolean
  onToggle: () => void
  onEdit: () => void
  onRestore: () => void
  onDestroy: () => void
}) {
  return (
    <li className="tp-task-row">
      {!task.trashed && (
        <button
          id={'tp-toggle-' + task.id}
          type="button"
          aria-label={(task.done ? '取消完成' : '完成') + '：' + task.title}
          aria-pressed={task.done}
          onClick={onToggle}
          className="tp-icon-btn tp-task-toggle"
        >
          <span className={'tp-check' + (task.done ? ' is-done' : '')}>
            {task.done && <Mark name="check" size={14} />}
          </span>
        </button>
      )}
      {task.trashed ? (
        <div className="tp-task-row__trash-body">
          <p className="tp-task-row__title">{task.title}</p>
          <p className="tp-task-row__sub">{task.date ? shortDate(task.date) : '收集箱'}</p>
        </div>
      ) : (
        <button
          id={'tp-edit-' + task.id}
          type="button"
          aria-label={'编辑：' + task.title}
          onClick={onEdit}
          className="tp-task-row__main"
        >
          <span className="tp-task-row__copy">
            <span className={'tp-task-row__title' + (task.done ? ' is-done' : '')}>
              {task.title}
            </span>
            {(context || task.detail) && (
              <span className="tp-task-row__sub">
                {context
                  ? (task.date ? shortDate(task.date) : '收集箱') +
                    (task.detail ? ' · ' + task.detail : '')
                  : task.detail}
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
  const [navigation, setNavigation] = useState<{ view: View; selected: string }>({
    view: 'day',
    selected: today
  })
  const { view, selected } = navigation
  const setSelected = (next: string): void =>
    setNavigation((previous) => ({ ...previous, selected: next }))
  const setView = (next: View): void =>
    setNavigation((previous) => ({ ...previous, view: next }))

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

  const [search, setSearch] = useState(false)
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [destroy, setDestroy] = useState<PanelTodo | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ text: string; undoId?: string } | null>(null)
  const noticeTimer = useRef<number | null>(null)
  const searchButton = useRef<HTMLButtonElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const focusedTask = useRef<string | null>(null)
  const listScroll = useRef<HTMLDivElement>(null)
  const editorTitle = useRef<HTMLInputElement>(null)
  const editorReturn = useRef<{
    trigger: string
    scrollTop: number
    view: View
    selected: string
  } | null>(null)
  const editing = editor !== null

  useEffect(() => {
    if (editing) {
      editorTitle.current?.focus({ preventScroll: true })
    } else if (editorReturn.current) {
      const {
        trigger,
        scrollTop,
        view: previousView,
        selected: previousDate
      } = editorReturn.current
      const sameView = previousView === view && previousDate === selected
      if (sameView && listScroll.current) listScroll.current.scrollTop = scrollTop
      const target =
        (sameView ? document.getElementById(trigger) : null) ??
        document.getElementById('tp-list-title')
      target?.focus({ preventScroll: sameView })
      editorReturn.current = null
    }
  }, [editing, view, selected])

  useEffect(() => {
    if (!editing) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      const current = document.activeElement
      // 焦点还在表单内时交给表单自己的 Esc 处理；焦点因按钮隐藏落到页面时在这里兜底。
      if (current instanceof HTMLElement && current.closest('.tp-editor-form')) return
      event.preventDefault()
      event.stopPropagation()
      setEditor(null)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [editing])

  useEffect(() => {
    if (search) searchField.current?.focus()
  }, [search])

  useEffect(() => {
    if (!search || editor || destroy) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setSearch(false)
      setQuery('')
      searchButton.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [search, editor, destroy])

  useEffect(() => {
    if (!focusedTask.current) return
    const element = document.getElementById('tp-toggle-' + focusedTask.current)
    if (element instanceof HTMLElement) element.focus()
    focusedTask.current = null
  }, [tasks])

  useEffect(() => {
    return () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current)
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

  const selectedDate = localDate(selected)
  const month = selected.slice(0, 7)
  const weekStart = stepDay(selectedDate, -weekday(selectedDate))
  const first = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1, 12)
  const monthStart = stepDay(first, -weekday(first))
  const monthLength = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0).getDate()
  const activeTasks = tasks.filter((task) => !task.trashed)
  const dayTasks = activeTasks.filter((task) => task.date === selected)
  const calendar = !search && (view === 'day' || view === 'month')
  const scope =
    view === 'month'
      ? activeTasks.filter((task) => task.date.startsWith(month))
      : dayTasks
  const complete = scope.filter((task) => task.done).length
  const results = search
    ? activeTasks.filter((task) => matchesQuery(task, query))
    : view === 'inbox'
      ? activeTasks.filter((task) => !task.date)
      : view === 'trash'
        ? tasks
            .filter((task) => task.trashed)
            .sort((a, b) => (b.raw.deletedAt ?? 0) - (a.raw.deletedAt ?? 0))
        : dayTasks
  const title = search
    ? '搜索待办'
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
  const isNew = editor !== null && editor.id === null
  const groups =
    view === 'trash' && !search
      ? [{ label: '', items: results }]
      : [
          { label: '待完成', items: results.filter((task) => !task.done) },
          { label: '已完成', items: results.filter((task) => task.done) }
        ]

  function selectView(next: View): void {
    setSearch(false)
    setQuery('')
    setView(next)
  }

  function closeSearch(): void {
    setSearch(false)
    setQuery('')
    searchButton.current?.focus()
  }

  function move(offset: number): void {
    if (view === 'day') {
      setSelected(dateKey(stepDay(selectedDate, offset)))
      return
    }
    const next = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + offset, 1, 12)
    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
    next.setDate(Math.min(last, selectedDate.getDate()))
    setSelected(dateKey(next))
  }

  function create(): void {
    editorReturn.current = {
      trigger: 'tp-new',
      scrollTop: listScroll.current?.scrollTop ?? 0,
      view,
      selected
    }
    setEditor({
      id: null,
      raw: null,
      title: '',
      notes: '',
      date: !search && (view === 'day' || view === 'month') ? selected : ''
    })
  }

  function edit(task: PanelTodo): void {
    editorReturn.current = {
      trigger: 'tp-edit-' + task.id,
      scrollTop: listScroll.current?.scrollTop ?? 0,
      view,
      selected
    }
    setEditor({
      id: task.id,
      raw: task.raw,
      title: task.title,
      notes: task.notes,
      date: task.date
    })
  }

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!editor || !editor.title.trim() || saving) return
    setSaving(true)
    const title = editor.title.trim()
    const notes = editor.notes.trim()
    try {
      if (isNew) {
        await window.api.createTodo(newTaskInput(title, notes, editor.date))
        if (!search) {
          if (editor.date) {
            setSelected(editor.date)
            if (view !== 'month') setView('day')
          } else {
            setView('inbox')
          }
        }
        showNotice('已添加待办')
      } else if (editor.raw && editor.id) {
        const rawDate = toPanelTodo(editor.raw).date
        const patch: UpdateTodoPatch = {
          title,
          description: notes,
          ...buildDatePatch(editor.raw, editor.date)
        }
        await window.api.updateTodo(editor.id, patch, [], editor.raw.version)
        if (!search && editor.date !== rawDate) {
          if (editor.date) {
            setSelected(editor.date)
            if (view !== 'month') setView('day')
          } else {
            setView('inbox')
          }
        }
        showNotice('已保存修改')
      }
      setEditor(null)
      await refresh()
    } catch (err) {
      if (isConflict(err)) {
        setEditor(null)
        showNotice('待办已被其他窗口或 AI 修改，已刷新，请重新编辑')
        await refresh()
      } else {
        showNotice(errorText(err))
      }
    } finally {
      setSaving(false)
    }
  }

  async function moveEditorToTrash(): Promise<void> {
    if (!editor?.id) return
    const id = editor.id
    try {
      await window.api.deleteTodo(id)
      setEditor(null)
      showNotice('已移到回收站', id)
      await refresh()
    } catch (err) {
      showNotice(errorText(err))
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
    try {
      await window.api.setTodoStatus(
        task.id,
        task.raw.status === 'pending' ? 'done' : 'pending',
        task.raw.version
      )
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
    const day = activeTasks.filter((task) => task.date === key)
    const done = day.length > 0 && day.every((task) => task.done)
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
        onClick={() => setSelected(key)}
        className={classes.join(' ')}
      >
        {!monthly && <span className="tp-cell__weekday">{weekdays[weekday(date)]}</span>}
        <span className="tp-cell__num">{date.getDate()}</span>
        <span aria-hidden="true" className="tp-cell__dot-slot">
          {day.length > 0 && (
            <i className={'tp-cell__dot' + (done ? ' is-done' : '')} />
          )}
        </span>
      </button>
    )
  }

  if (editor) {
    const isEvent = editor.raw?.kind === 'event'
    const dateHelp = isEvent
      ? '事件保留当天原有时刻，只调整日期。'
      : editor.date
        ? '保存到所选日期的日程。'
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
              setEditor(null)
            }
          }}
        >
          <div className="tp-editor-head">
            <button
              type="button"
              aria-label="返回待办列表，不保存"
              className="tp-icon-btn"
              onClick={() => setEditor(null)}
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
                  maxLength={120}
                  className="tp-field"
                  value={editor.title}
                  placeholder="写下要做的事"
                  onChange={(event) =>
                    setEditor({ ...editor, title: event.target.value })
                  }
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
                  onChange={(event) =>
                    setEditor({ ...editor, date: event.target.value })
                  }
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
                      onClick={() => setEditor({ ...editor, date: '' })}
                    >
                      移除日期
                    </button>
                  )}
                </div>
              </div>
              <label className="tp-field-group">
                备注
                <textarea
                  maxLength={600}
                  rows={3}
                  className="tp-field tp-textarea"
                  value={editor.notes}
                  placeholder="可选"
                  onChange={(event) =>
                    setEditor({ ...editor, notes: event.target.value })
                  }
                />
              </label>
            </div>
            {!isNew && (
              <button
                type="button"
                className="tp-editor-trash-btn"
                onClick={() => void moveEditorToTrash()}
              >
                <Mark name="trash" size={16} />
                移到回收站
              </button>
            )}
          </div>
          <footer className="tp-editor-footer">
            <button
              type="button"
              className="tp-editor-cancel"
              onClick={() => setEditor(null)}
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!editor.title.trim() || saving}
              className="tp-save-btn"
            >
              {saving ? '保存中…' : isNew ? '添加待办' : '保存修改'}
            </button>
          </footer>
        </form>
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
            onClick={() => (search ? closeSearch() : setSearch(true))}
            className="tp-icon-btn tp-search-btn"
          >
            <Mark name={search ? 'close' : 'search'} />
          </button>
        </div>
        {search && (
          <label className="tp-search-field">
            <span className="tp-sr-only">搜索标题或备注</span>
            <input
              ref={searchField}
              type="search"
              className="tp-field"
              placeholder="搜索标题或备注"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  event.stopPropagation()
                  closeSearch()
                }
              }}
            />
          </label>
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
                <button type="button" onClick={() => setSelected(today)} className="tp-today-btn">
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
                {view === 'month' ? '本月' : '当日'}完成{' '}
                <b>
                  {complete}/{scope.length}
                </b>
              </span>
              <div
                role="progressbar"
                aria-label={view === 'month' ? '本月完成进度' : '当日完成进度'}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  scope.length ? Math.round((complete / scope.length) * 100) : 0
                }
                className="tp-progress-track"
              >
                <div
                  className="tp-progress-fill"
                  style={{
                    width: (scope.length ? (complete / scope.length) * 100 : 0) + '%'
                  }}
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

        <section
          aria-labelledby="tp-list-title"
          className={'tp-list-section' + (calendar ? ' is-below-calendar' : '')}
        >
          <div className="tp-list-head">
            <h2 id="tp-list-title" tabIndex={-1} className="tp-list-title">
              {title}
            </h2>
            <span className="tp-list-count">{results.length} 项</span>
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
                    <div key={group.label || 'trash'}>
                      {group.label && <h3 className="tp-group-title">{group.label}</h3>}
                      <ul className="tp-list">
                        {group.items.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            context={search}
                            onToggle={() => void toggle(task)}
                            onEdit={() => edit(task)}
                            onRestore={() => void restore(task)}
                            onDestroy={() => setDestroy(task)}
                          />
                        ))}
                      </ul>
                    </div>
                  )
              )}
            </div>
          ) : loaded ? (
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
              <p className="tp-empty__title">
                {search
                  ? '没找到相关待办'
                  : view === 'trash'
                    ? '回收站是空的'
                    : view === 'inbox'
                      ? '收集箱是空的'
                      : '这天没有待办'}
              </p>
              <p className="tp-empty__desc">
                {search
                  ? '试试其他关键词。'
                  : view === 'trash'
                    ? '移除的待办会先出现在这里。'
                    : view === 'inbox'
                      ? '没设置日期的待办会出现在这里。'
                      : '可以为这一天添加一件小事。'}
              </p>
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
