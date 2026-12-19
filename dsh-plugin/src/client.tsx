import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { api } from './client-api'
import WeibaiMilkdownEditor from './milkdown-editor'
import { WEIBAI_CSS } from './styles'

type WbTab = 'todos' | 'notes'
type WbTheme = 'light' | 'dark'
type WbSkin = 'paper' | 'mist' | 'fluorite'
type TodoStatus = 'pending' | 'done' | 'cancelled'

interface WeibaiTodo {
  id: string
  kind: 'event' | 'task'
  title: string
  description: string
  status: TodoStatus
  dueAt?: number
  startAt?: number
  endAt?: number
}

interface WeibaiNoteMeta {
  id: string
  title: string
  folder: string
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

interface WeibaiPanelProps { enterFullscreen?: () => void }

const TAB_ID = 'weibai-dsh-plugin'
const TAB_KIND = 'weibai'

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

function formatTime(value: number | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  const now = new Date()
  const hm = String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')
  if (date.toDateString() === now.toDateString()) return '今天 ' + hm
  return String(date.getMonth() + 1).padStart(2, '0') + '/' + String(date.getDate()).padStart(2, '0') + ' ' + hm
}

function todoTime(todo: WeibaiTodo): string {
  if (todo.kind === 'event') return formatTime(todo.startAt) + ' - ' + formatTime(todo.endAt)
  return formatTime(todo.dueAt)
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function BrandMark({ variant, className }: { variant: 'todo' | 'notes'; className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.75" y="2.75" width="26.5" height="26.5" rx="1.5" />
      {variant === 'notes' ? (
        <>
          <path d="M10.5 8.5H18l3.5 3.5v11h-11z" />
          <path d="M18 8.5V12h3.5" />
          <path d="M13.5 15.5h5M13.5 18.5h5" />
        </>
      ) : (
        <>
          <path d="M14 7H7v7h7v-4h-4v1.5" />
          <path d="M18 7h7v7h-7v-4h4v1.5" />
          <path d="M14 25H7v-7h7v4h-4v-1.5" />
          <path d="M18 25h7v-7h-7v4h4v-1.5" />
          <path d="m16 12.5 3.5 3.5-3.5 3.5-3.5-3.5 3.5-3.5Z" fill="currentColor" fillOpacity="0.16" />
        </>
      )}
    </svg>
  )
}

function TodoIcon(): ReactElement {
  return (
    <svg className="wb-nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
      <path d="m5.2 8 1.9 1.9 3.7-4" />
    </svg>
  )
}

function NoteIcon(): ReactElement {
  return (
    <svg className="wb-nav-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 2.5h5l3 3v8H4z" />
      <path d="M9 2.5v3h3M6 8h4M6 10.5h3" />
    </svg>
  )
}

export function WeibaiPanel(props: WeibaiPanelProps): ReactElement {
  const [tab, setTab] = useState<WbTab>('todos')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [newTodo, setNewTodo] = useState('')
  const [query, setQuery] = useState('')
  const [folderFilter, setFolderFilter] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [autoTheme, setAutoTheme] = useState<WbTheme>(initialTheme)
  const [themeOverride, setThemeOverride] = useState<WbTheme | null>(null)
  const [skinOverride, setSkinOverride] = useState<WbSkin | null>(null)
  const [localThemeMode, setLocalThemeMode] = useState<'system' | 'day' | 'night'>('system')
  const rootRef = useRef<HTMLDivElement | null>(null)
  const fullscreenRequestedRef = useRef(false)
  const skin: WbSkin = skinOverride ?? (overview && overview.appearance && overview.appearance.skin) ?? 'paper'
  const localTheme = localThemeMode === 'day' ? 'light' : localThemeMode === 'night' ? 'dark' : autoTheme
  const theme: WbTheme = themeOverride ?? localTheme

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;color:var(--dsw-alias-label-primary,#26312e)'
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

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api<Overview>('/overview')
      setOverview(data)
      if (data.appearance && data.appearance.theme) setLocalThemeMode(data.appearance.theme)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const showNotice = (text: string): void => {
    setNotice(text)
    window.setTimeout(() => setNotice((current) => (current === text ? '' : current)), 1800)
  }

  const notes = overview?.notes ?? []
  const notesCount = notes.length
  const pendingTodos = useMemo(() => (overview?.todos ?? []).filter((todo) => todo.status === 'pending').sort((a, b) => (a.dueAt ?? a.startAt ?? 0) - (b.dueAt ?? b.startAt ?? 0)), [overview])
  const historyTodos = useMemo(() => (overview?.todos ?? []).filter((todo) => todo.status !== 'pending').sort((a, b) => (b.dueAt ?? b.startAt ?? 0) - (a.dueAt ?? a.startAt ?? 0)), [overview])
  const pendingCount = pendingTodos.length
  const doneCount = (overview?.todos ?? []).filter((todo) => todo.status === 'done').length
  const cancelledCount = (overview?.todos ?? []).filter((todo) => todo.status === 'cancelled').length
  const totalTodos = overview?.todos.length ?? 0
  const percent = totalTodos > 0 ? Math.round((doneCount / totalTodos) * 100) : 0

  const folderCounts = useMemo(() => {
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

  const selectedNoteMeta = notes.find((note) => note.id === selectedId)

  const addTodo = async (): Promise<void> => {
    const title = newTodo.trim()
    if (!title || busy) return
    setBusy(true)
    setError('')
    try {
      await api('/todos', { title })
      setNewTodo('')
      await refresh()
      showNotice('已添加待办')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const toggleTodo = async (todo: WeibaiTodo): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api('/todos/' + encodeURIComponent(todo.id) + '/status', { status: todo.status === 'done' ? 'pending' : 'done' })
      await refresh()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const removeTodo = async (todo: WeibaiTodo): Promise<void> => {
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
  }

  const confirmDiscard = (): boolean => !dirty || window.confirm('放弃未保存的修改？')

  const openNote = async (id: string): Promise<void> => {
    if (id === selectedId) return
    if (!confirmDiscard()) return
    setNoteLoading(true)
    setError('')
    try {
      const result = await api<{ note: WeibaiNote }>('/notes/' + encodeURIComponent(id))
      setSelectedId(result.note.id)
      setDraftTitle(result.note.title)
      setDraftContent(result.note.content)
      setDirty(false)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setNoteLoading(false)
    }
  }

  const closeNote = (): void => {
    if (!confirmDiscard()) return
    setSelectedId(null)
    setDirty(false)
  }

  const createNote = async (): Promise<void> => {
    if (busy || !confirmDiscard()) return
    setBusy(true)
    setError('')
    try {
      const result = await api<{ note: WeibaiNote }>('/notes', { title: '未命名笔记', folder: folderFilter || undefined })
      setSelectedId(result.note.id)
      setDraftTitle(result.note.title)
      setDraftContent(result.note.content)
      setDirty(false)
      await refresh()
      showNotice('已新建笔记')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const saveNote = async (): Promise<void> => {
    if (!selectedId || busy) return
    const title = draftTitle.trim()
    if (!title) { setError('标题不能为空'); return }
    setBusy(true)
    setError('')
    try {
      const result = await api<{ note: WeibaiNote }>('/notes/' + encodeURIComponent(selectedId), { title, content: draftContent })
      setDraftTitle(result.note.title)
      setDraftContent(result.note.content)
      setDirty(false)
      await refresh()
      showNotice('已保存')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const renderTodoCard = (todo: WeibaiTodo): ReactElement => (
    <div key={todo.id} className={'wb-todo-card' + (todo.status === 'done' ? ' is-done' : '') + (todo.status === 'cancelled' ? ' is-cancelled' : '')}>
      <input type="checkbox" className="wb-todo-check" checked={todo.status === 'done'} disabled={busy} onChange={() => void toggleTodo(todo)} aria-label="切换待办状态" />
      <div className="wb-todo-content">
        <div className="wb-todo-title">{todo.title}</div>
        {todo.description ? <div className="wb-todo-desc">{todo.description}</div> : null}
        <div className="wb-todo-time">{todoTime(todo)}{todo.status === 'cancelled' ? ' · 已取消' : ''}</div>
      </div>
      <button type="button" className="wb-todo-delete" title="删除待办" onClick={() => void removeTodo(todo)}>×</button>
    </div>
  )

  return (
    <div className="wb-app" data-wb-theme={theme} data-wb-skin={skin} ref={rootRef}>
      <style>{WEIBAI_CSS}</style>
      <aside className="wb-rail">
        <div className="wb-brand">
          <BrandMark variant={tab === 'notes' ? 'notes' : 'todo'} className="wb-brand-mark" />
          <div className="wb-brand-copy">
            <div className="wb-brand-name">未白</div>
            <div className="wb-brand-sub">{tab === 'notes' ? 'Notes · 笔记' : 'Todos · 待办'}</div>
          </div>
        </div>
        <nav className="wb-nav" aria-label="未白导航">
          <button type="button" className={'wb-nav-item' + (tab === 'todos' ? ' is-active' : '')} onClick={() => setTab('todos')}>
            <TodoIcon /><span>待办</span><span className="wb-nav-count">{pendingCount}</span>
          </button>
          <button type="button" className={'wb-nav-item' + (tab === 'notes' ? ' is-active' : '')} onClick={() => setTab('notes')}>
            <NoteIcon /><span>笔记</span><span className="wb-nav-count">{notesCount}</span>
          </button>
        </nav>
        {tab === 'notes' && (
          <div className="wb-rail-section">
            <div className="wb-rail-label">Folders · 文件夹</div>
            <button type="button" className={'wb-folder-item' + (folderFilter === '' ? ' is-active' : '')} onClick={() => setFolderFilter('')}>
              <span className="wb-folder-name">全部笔记</span><span className="wb-folder-count">{notesCount}</span>
            </button>
            {folderCounts.map(([folder, count]) => (
              <button type="button" key={folder} className={'wb-folder-item' + (folderFilter === folder ? ' is-active' : '')} onClick={() => setFolderFilter(folder)}>
                <span className="wb-folder-name">{folder}</span><span className="wb-folder-count">{count}</span>
              </button>
            ))}
          </div>
        )}
        <div className="wb-rail-footer">
          <div className="wb-rail-label">Data Dir</div>
          <div className="wb-rail-path" title={overview?.dataDir}>{overview?.dataDir ?? '读取中…'}</div>
          <div className="wb-rail-label">Skin · 皮肤</div>
          <div className="wb-skin-row" role="group" aria-label="未白皮肤">
            <button type="button" className={'wb-skin-btn' + (skin === 'paper' ? ' is-active' : '')} aria-pressed={skin === 'paper'} title="未白皮肤：纸张" onClick={() => setSkinOverride('paper')}><span className="wb-skin-dot" style={{ background: '#d8cfb8' }} />纸张</button>
            <button type="button" className={'wb-skin-btn' + (skin === 'mist' ? ' is-active' : '')} aria-pressed={skin === 'mist'} title="未白皮肤：雾蓝" onClick={() => setSkinOverride('mist')}><span className="wb-skin-dot" style={{ background: '#8bb3bf' }} />雾蓝</button>
            <button type="button" className={'wb-skin-btn' + (skin === 'fluorite' ? ' is-active' : '')} aria-pressed={skin === 'fluorite'} title="未白皮肤：荧石" onClick={() => setSkinOverride('fluorite')}><span className="wb-skin-dot" style={{ background: '#dceb45' }} />荧石</button>
          </div>
          <div className="wb-rail-actions">
            <button type="button" className="wb-chip-btn" disabled={loading} onClick={() => void refresh()}>{loading ? '刷新中' : '刷新'}</button>
            <button type="button" className="wb-chip-btn" onClick={() => setThemeOverride(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '浅色模式' : '深色模式'}</button>
          </div>
        </div>
      </aside>
      <main className="wb-main">
        {error ? <div className="wb-error-banner">{error}</div> : null}
        {tab === 'todos' ? (
          <div className="wb-todos-view">
            <div className="wb-todos-inner">
              <div className="wb-todos-head">
                <div>
                  <div className="wb-kicker">Personal Todos</div>
                  <h1 className="wb-serif-title">待办</h1>
                  <div className="wb-todos-head-sub">{pendingCount > 0 ? '还有 ' + pendingCount + ' 项待处理' : '当前没有待处理的待办'}</div>
                </div>
                <div className="wb-kicker">{new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}</div>
              </div>
              <div className="wb-todos-body">
                <div className="wb-todos-main">
                  <form className="wb-todo-form" onSubmit={(event) => { event.preventDefault(); void addTodo() }}>
                    <input className="wb-todo-input" value={newTodo} onChange={(event) => setNewTodo(event.target.value)} placeholder="写下一条待办，按 Enter 保存" aria-label="新待办标题" />
                    <button type="submit" className="wb-btn wb-btn-primary" disabled={busy || !newTodo.trim()}>添加待办</button>
                  </form>
                  {loading && !overview ? (
                    <div className="wb-empty">正在读取本机未白数据…</div>
                  ) : (
                    <>
                      <div className="wb-todos-section">
                        <div className="wb-todos-section-head">待处理 · {pendingTodos.length}</div>
                        {pendingTodos.length === 0 ? <div className="wb-empty">没有待处理的待办</div> : pendingTodos.map(renderTodoCard)}
                      </div>
                      {historyTodos.length > 0 && (
                        <div className="wb-todos-section">
                          <div className="wb-todos-section-head">已完成与已取消 · {historyTodos.length}</div>
                          {historyTodos.map(renderTodoCard)}
                        </div>
                      )}
                    </>
                  )}
                </div>
                <aside className="wb-todo-side">
                  <div className="wb-summary-card">
                    <div className="wb-summary-title">完成进度</div>
                    <div className="wb-progress-head"><span>已完成 / 全部</span><span className="wb-progress-percent">{percent}%</span></div>
                    <div className="wb-progress-track"><div className="wb-progress-fill" style={{ width: percent + '%' }} /></div>
                    <div className="wb-stat-row"><span>待处理</span><strong>{pendingCount}</strong></div>
                    <div className="wb-stat-row"><span>已完成</span><strong>{doneCount}</strong></div>
                    <div className="wb-stat-row"><span>已取消</span><strong>{cancelledCount}</strong></div>
                  </div>
                  <div className="wb-summary-card">
                    <div className="wb-summary-title">未白笔记</div>
                    <div className="wb-stat-row" style={{ borderTop: 'none' }}><span>全部笔记</span><strong>{notesCount}</strong></div>
                    <div className="wb-stat-row"><span>文件夹</span><strong>{folderCounts.length}</strong></div>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        ) : (
          <div className="wb-notes-layout">
            <section className="wb-index" aria-label="笔记列表">
              <div className="wb-index-head">
                <div>
                  <div className="wb-kicker">Personal Notes</div>
                  <h1 className="wb-serif-title">笔记</h1>
                  <div className="wb-index-sub">{folderFilter ? '文件夹 · ' + folderFilter : '共 ' + notesCount + ' 篇'}</div>
                </div>
                <button type="button" className="wb-btn wb-btn-primary" disabled={busy} onClick={() => void createNote()}>新建</button>
              </div>
              <div className="wb-search-wrap">
                <input className="wb-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、文件夹或摘要" aria-label="筛选笔记" />
              </div>
              <div className="wb-note-list">
                {loading && !overview ? (
                  <div className="wb-empty">正在读取笔记…</div>
                ) : filteredNotes.length === 0 ? (
                  <div className="wb-empty">{query.trim() || folderFilter ? '没有匹配的笔记' : '还没有笔记'}</div>
                ) : (
                  filteredNotes.map((note) => (
                    <button type="button" key={note.id} className={'wb-note-card' + (selectedId === note.id ? ' is-active' : '')} onClick={() => void openNote(note.id)}>
                      <div className="wb-note-card-title">{note.title}</div>
                      <div className="wb-note-card-meta">
                        <span className="wb-note-folder">{note.folder}</span><span>·</span><span>{formatTime(note.updatedAt)}</span>
                        {note.hasImage ? <><span>·</span><span>含图片</span></> : null}
                      </div>
                      {note.excerpt ? <div className="wb-note-card-excerpt">{note.excerpt}</div> : null}
                    </button>
                  ))
                )}
              </div>
            </section>
            <section className="wb-editor-pane" aria-label="笔记编辑">
              {selectedId ? (
                <>
                  <div className="wb-editor-bar">
                    <button type="button" className="wb-btn wb-btn-ghost" onClick={closeNote}>← 全部笔记</button>
                    <span className={'wb-save-state' + (dirty ? ' is-dirty' : '')}>{noteLoading ? '读取中…' : dirty ? '● 有未保存修改' : '○ 已同步'}</span>
                    <span className="wb-spacer" />
                    <button type="button" className="wb-btn wb-btn-primary" disabled={busy || noteLoading} onClick={() => void saveNote()}>保存笔记</button>
                  </div>
                  <div className="wb-editor-scroll">
                    <div className="wb-editor-sheet">
                      <input className="wb-title-input" value={draftTitle} onChange={(event) => { setDraftTitle(event.target.value); setDirty(true) }} placeholder="无标题笔记" aria-label="笔记标题" />
                      <div className="wb-editor-meta">
                        <span>未白笔记</span><span>·</span><span>Markdown</span><span>·</span>
                        <span>{selectedNoteMeta ? selectedNoteMeta.folder + ' · ' + formatTime(selectedNoteMeta.updatedAt) : '本地笔记'}</span>
                      </div>
                      <WeibaiMilkdownEditor key={selectedId} noteId={selectedId} initialMarkdown={draftContent} onChange={(markdown) => { setDraftContent(markdown); setDirty(true) }} onError={(message) => setError(message)} />
                    </div>
                  </div>
                </>
              ) : (
                <div className="wb-editor-empty">
                  <BrandMark variant="notes" className="wb-empty-mark" />
                  <div className="wb-serif-title">选择一篇笔记开始阅读</div>
                  <p>从左侧列表打开笔记，或者新建一篇 Markdown 笔记。</p>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      {notice ? <div className="wb-toast">{notice}</div> : null}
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
  if (typeof ctx.effect === 'function') {
    ctx.effect(registerTab)
    ctx.effect(registerPanel)
  } else {
    registerTab()
    registerPanel()
  }
}
