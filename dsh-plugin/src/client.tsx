import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactElement } from 'react'

type Tab = 'todos' | 'notes'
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
  todos: WeibaiTodo[]
  notes: WeibaiNoteMeta[]
}

interface ClientContext {
  effect?: (callback: () => void | (() => void)) => void
  sidebarRightTabs: {
    register(definition: Record<string, unknown>): () => void
  }
  slots: {
    inject(name: string, callback: () => () => void): () => void
    register(options: Record<string, unknown>, component: (props: unknown) => ReactElement): () => void
  }
}

const TAB_ID = 'weibai-dsh-plugin'
const TAB_KIND = 'weibai'

async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/weibai-api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const data = (await response.json().catch(() => ({}))) as { error?: string }
  if (!response.ok) throw new Error(data.error || `请求失败（${response.status}）`)
  return data as T
}

function formatTime(value: number | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function todoTime(todo: WeibaiTodo): string {
  if (todo.kind === 'event') return `${formatTime(todo.startAt)} - ${formatTime(todo.endAt)}`
  return formatTime(todo.dueAt)
}

const palette = {
  text: 'var(--dsw-alias-label-primary, #1f2328)',
  muted: 'var(--dsw-alias-label-tertiary, #6b7280)',
  border: 'var(--dsw-alias-border-secondary, rgba(127,127,127,.24))',
  panel: 'var(--dsw-alias-bg-secondary, rgba(127,127,127,.08))',
  accent: 'var(--dsw-alias-state-business-primary, #4d6bfe)',
  danger: 'var(--dsw-alias-state-error-primary, #d14343)'
}

const styles: Record<string, CSSProperties> = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
    color: palette.text,
    fontSize: 13,
    lineHeight: 1.5
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 12px',
    borderBottom: `1px solid ${palette.border}`,
    flex: 'none'
  },
  brand: { fontWeight: 600, fontSize: 14 },
  spacer: { flex: 1 },
  button: {
    border: `1px solid ${palette.border}`,
    background: 'transparent',
    color: palette.text,
    borderRadius: 6,
    padding: '4px 9px',
    cursor: 'pointer',
    fontSize: 12,
    fontFamily: 'inherit'
  },
  primaryButton: {
    border: '1px solid transparent',
    background: palette.accent,
    color: '#fff',
    borderRadius: 6,
    padding: '5px 11px',
    cursor: 'pointer',
    fontSize: 12,
    fontFamily: 'inherit'
  },
  tabs: { display: 'flex', gap: 4, padding: '8px 12px 0', flex: 'none' },
  tab: {
    border: 'none',
    borderBottom: '2px solid transparent',
    background: 'transparent',
    color: palette.muted,
    padding: '5px 8px',
    cursor: 'pointer',
    fontSize: 13,
    fontFamily: 'inherit'
  },
  activeTab: { color: palette.text, borderBottomColor: palette.accent, fontWeight: 600 },
  body: { flex: 1, minHeight: 0, overflow: 'auto', padding: '10px 12px 16px' },
  row: { display: 'flex', alignItems: 'center', gap: 8 },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    border: `1px solid ${palette.border}`,
    borderRadius: 6,
    padding: '6px 8px',
    background: 'transparent',
    color: palette.text,
    font: 'inherit',
    outline: 'none'
  },
  card: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    padding: '7px 8px',
    border: `1px solid ${palette.border}`,
    borderRadius: 8,
    marginTop: 6,
    background: palette.panel
  },
  muted: { color: palette.muted, fontSize: 12 },
  error: { color: palette.danger, fontSize: 12, marginTop: 8, whiteSpace: 'pre-wrap' },
  empty: { color: palette.muted, padding: '24px 4px', textAlign: 'center' },
  noteItem: {
    padding: '8px',
    border: `1px solid ${palette.border}`,
    borderRadius: 8,
    marginTop: 6,
    cursor: 'pointer',
    background: palette.panel
  },
  noteTitle: { fontWeight: 600, fontSize: 13 },
  textarea: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 260,
    resize: 'vertical',
    border: `1px solid ${palette.border}`,
    borderRadius: 6,
    padding: 8,
    background: 'transparent',
    color: palette.text,
    font: 'inherit',
    lineHeight: 1.6,
    outline: 'none'
  }
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

export function WeibaiPanel(): ReactElement {
  const [tab, setTab] = useState<Tab>('todos')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [newTodo, setNewTodo] = useState('')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [dirty, setDirty] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setOverview(await api<Overview>('/overview'))
    } catch (err) {
      setError(errorText(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const showNotice = (text: string): void => {
    setNotice(text)
    window.setTimeout(() => setNotice((current) => (current === text ? '' : current)), 1800)
  }

  const sortedTodos = useMemo(() => {
    const list = overview?.todos ?? []
    const rank = (todo: WeibaiTodo): number => (todo.status === 'pending' ? 0 : todo.status === 'done' ? 1 : 2)
    return [...list].sort((a, b) => {
      const byStatus = rank(a) - rank(b)
      if (byStatus !== 0) return byStatus
      const aTime = a.dueAt ?? a.startAt ?? 0
      const bTime = b.dueAt ?? b.startAt ?? 0
      return aTime - bTime
    })
  }, [overview])

  const filteredNotes = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    const notes = overview?.notes ?? []
    if (!keyword) return notes
    return notes.filter((note) =>
      `${note.title}\n${note.folder}\n${note.excerpt}`.toLowerCase().includes(keyword)
    )
  }, [overview, query])

  const pendingCount = (overview?.todos ?? []).filter((todo) => todo.status === 'pending').length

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
      await api(`/todos/${encodeURIComponent(todo.id)}/status`, {
        status: todo.status === 'done' ? 'pending' : 'done'
      })
      await refresh()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const removeTodo = async (todo: WeibaiTodo): Promise<void> => {
    if (busy || !window.confirm(`删除待办「${todo.title}」？`)) return
    setBusy(true)
    setError('')
    try {
      await api(`/todos/${encodeURIComponent(todo.id)}/delete`, {})
      await refresh()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const confirmDiscard = (): boolean => !dirty || window.confirm('放弃未保存的修改？')

  const openNote = async (id: string): Promise<void> => {
    if (!confirmDiscard()) return
    setNoteLoading(true)
    setError('')
    try {
      const { note } = await api<{ note: WeibaiNote }>(`/notes/${encodeURIComponent(id)}`)
      setSelectedId(note.id)
      setDraftTitle(note.title)
      setDraftContent(note.content)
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
      const { note } = await api<{ note: WeibaiNote }>('/notes', { title: '未命名笔记' })
      setSelectedId(note.id)
      setDraftTitle(note.title)
      setDraftContent(note.content)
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
    if (!title) {
      setError('标题不能为空')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { note } = await api<{ note: WeibaiNote }>(
        `/notes/${encodeURIComponent(selectedId)}`,
        { title, content: draftContent }
      )
      setDraftTitle(note.title)
      setDraftContent(note.content)
      setDirty(false)
      await refresh()
      showNotice('已保存')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={styles.root}>
      <div style={styles.header}>
        <span style={styles.brand}>未白</span>
        <span style={styles.spacer} />
        {notice && <span style={styles.muted}>{notice}</span>}
        <button type="button" style={styles.button} disabled={loading} onClick={() => void refresh()}>
          {loading ? '刷新中' : '刷新'}
        </button>
      </div>
      <div style={styles.tabs}>
        <button
          type="button"
          style={{ ...styles.tab, ...(tab === 'todos' ? styles.activeTab : {}) }}
          onClick={() => setTab('todos')}
        >
          {`待办${pendingCount > 0 ? ` (${pendingCount})` : ''}`}
        </button>
        <button
          type="button"
          style={{ ...styles.tab, ...(tab === 'notes' ? styles.activeTab : {}) }}
          onClick={() => setTab('notes')}
        >
          笔记
        </button>
      </div>
      {error && (
        <div style={{ padding: '0 12px' }}>
          <div style={styles.error}>{error}</div>
        </div>
      )}
      <div style={styles.body}>
        {tab === 'todos' ? (
          <>
            <div style={styles.row}>
              <input
                value={newTodo}
                onChange={(event) => setNewTodo(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void addTodo()
                }}
                placeholder="添加待办，回车保存"
                style={styles.input}
              />
              <button
                type="button"
                style={styles.primaryButton}
                disabled={busy || !newTodo.trim()}
                onClick={() => void addTodo()}
              >
                添加
              </button>
            </div>
            {loading && !overview ? (
              <div style={styles.empty}>正在读取本机未白数据…</div>
            ) : sortedTodos.length === 0 ? (
              <div style={styles.empty}>还没有待办</div>
            ) : (
              sortedTodos.map((todo) => (
                <div key={todo.id} style={styles.card}>
                  <input
                    type="checkbox"
                    checked={todo.status === 'done'}
                    disabled={busy}
                    onChange={() => void toggleTodo(todo)}
                    style={{ marginTop: 3 }}
                    aria-label="切换待办状态"
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        textDecoration: todo.status === 'done' ? 'line-through' : 'none',
                        opacity: todo.status === 'done' ? 0.6 : 1,
                        wordBreak: 'break-word'
                      }}
                    >
                      {todo.title}
                    </div>
                    {todo.description ? <div style={styles.muted}>{todo.description}</div> : null}
                    <div style={styles.muted}>
                      {todoTime(todo)}
                      {todo.status === 'cancelled' ? ' · 已取消' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    style={{ ...styles.button, border: 'none', padding: '0 4px', color: palette.muted }}
                    title="删除待办"
                    onClick={() => void removeTodo(todo)}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </>
        ) : (
          selectedId ? (
            <>
              <div style={styles.row}>
                <button type="button" style={styles.button} onClick={closeNote}>
                  返回
                </button>
                <span style={styles.muted}>
                  {noteLoading ? '读取中…' : dirty ? '有未保存修改' : '已同步'}
                </span>
                <span style={styles.spacer} />
                <button
                  type="button"
                  style={styles.primaryButton}
                  disabled={busy || noteLoading}
                  onClick={() => void saveNote()}
                >
                  保存
                </button>
              </div>
              <div style={{ marginTop: 8 }}>
                <input
                  value={draftTitle}
                  onChange={(event) => {
                    setDraftTitle(event.target.value)
                    setDirty(true)
                  }}
                  placeholder="标题"
                  style={{ ...styles.input, fontWeight: 600, fontSize: 14 }}
                />
              </div>
              <div style={{ marginTop: 6 }}>
                <textarea
                  value={draftContent}
                  onChange={(event) => {
                    setDraftContent(event.target.value)
                    setDirty(true)
                  }}
                  placeholder="Markdown 正文"
                  style={styles.textarea}
                  spellCheck={false}
                />
              </div>
            </>
          ) : (
            <>
              <div style={styles.row}>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="筛选笔记标题、文件夹或摘要"
                  style={styles.input}
                />
                <button
                  type="button"
                  style={styles.primaryButton}
                  disabled={busy}
                  onClick={() => void createNote()}
                >
                  新建
                </button>
              </div>
              {loading && !overview ? (
                <div style={styles.empty}>正在读取笔记…</div>
              ) : filteredNotes.length === 0 ? (
                <div style={styles.empty}>{query.trim() ? '没有匹配的笔记' : '还没有笔记'}</div>
              ) : (
                filteredNotes.map((note) => (
                  <div key={note.id} style={styles.noteItem} onClick={() => void openNote(note.id)}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                      <span style={styles.noteTitle}>{note.title}</span>
                      <span style={styles.spacer} />
                      <span style={styles.muted}>{formatTime(note.updatedAt)}</span>
                    </div>
                    <div style={styles.muted}>
                      {note.folder}
                      {note.hasImage ? ' · 含图片' : ''}
                    </div>
                    {note.excerpt ? (
                      <div style={{ ...styles.muted, marginTop: 2 }}>{note.excerpt}</div>
                    ) : null}
                  </div>
                ))
              )}
            </>
          )
        )}
      </div>
      {overview?.dataDir && (
        <div
          style={{
            ...styles.muted,
            flex: 'none',
            padding: '6px 12px',
            borderTop: `1px solid ${palette.border}`,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
          title={overview.dataDir}
        >
          {`数据目录：${overview.dataDir}`}
        </div>
      )}
    </div>
  )
}

const tabDefinition = {
  id: TAB_ID,
  kind: TAB_KIND,
  priority: 'extension',
  title: () => '未白',
  guide: [
    {
      id: 'open',
      order: 80,
      title: () => '未白',
      description: () => '本机未白的待办与笔记'
    }
  ]
}

export const inject = ['slots', 'sidebarRightTabs']

export function apply(ctx: ClientContext): void {
  const registerTab = () => ctx.sidebarRightTabs.register(tabDefinition)
  const registerPanel = () =>
    ctx.slots.inject('sidebar.right.pane.tab', () =>
      ctx.slots.register(
        { name: 'sidebar.right.pane.tab', key: TAB_ID },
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
