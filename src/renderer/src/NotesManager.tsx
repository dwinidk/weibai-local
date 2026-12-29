import {
  Suspense,
  lazy,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent
} from 'react'
import dayjs from 'dayjs'
import type {
  ExternalDocRecord,
  MarkdownDefaultState,
  NoteConnections,
  NoteFolderNode,
  NoteGraphPayload,
  NoteHistoryEntry,
  NoteRecord,
  NoteSearchHit,
  NoteTrashItem,
  NotesManagerRequest
} from '../../shared/notes'
import type { Theme } from '../../shared/types'
import { DEFAULT_NOTE_FOLDER } from '../../shared/notes'
import {
  fromExternalEditorMarkdown,
  toExternalEditorMarkdown
} from '../../shared/external-links'
import { resolveWikilink } from '../../shared/note-links'
import {
  BrandMark,
  CloseIcon,
  FolderIcon,
  HistoryIcon,
  MaximizeIcon,
  MinimizeIcon,
  MoonIcon,
  PlusIcon,
  RestoreIcon,
  SourceModeIcon,
  SunIcon,
  TrashIcon
} from './icons'
import { useNotes } from './useNotes'
import { useStableHandlers } from './useStableHandlers'
import { SyncIcon } from './SyncIcon'
import { syncButtonLabel, useSyncState } from './useSyncState'
import NoteInspector, { type InspectorTab } from './NoteInspector'
import NoteGraph from './NoteGraph'
import { NoteOutline, type OutlineItemView } from './NoteOutline'
import {
  computeOutlineScrollTop,
  findActiveOutlineId,
  flashOutlineTarget,
  readLiveOutline,
  resolveOutlineHeading,
  toOutlineItemView
} from './note-outline'
import NoteExplorer, { ExplorerIcon } from './NoteExplorer'
import { NoteLayoutToggle } from './NoteLayoutToggle'
import { MarkdownQuickReference } from './MarkdownQuickReference'
import { resolveEditorMode, toggleSourceNoteId } from './editor-mode'
import {
  LAYOUT_MOTION,
  NOTE_LAYOUTS,
  clampLayoutShift,
  cycleLayout,
  readLayoutPreference,
  saveLayoutPreference,
  type NoteLayout
} from './note-layout'
import {
  ALL_FOLDERS,
  resolveNewNoteFolder
} from './note-workspace'
import './notes-knowledge.css'
import './notes-reading.css'
import './notes-explorer.css'
import './notes-markdown-reference.css'

const NoteEditor = lazy(() => import('./NoteEditor'))
const AUTOSAVE_DELAY = 700
const NOTE_SEARCH_PAGE_SIZE = 30

// 同一窗口内，相同（笔记、库版本）的关联读取共用一次进行中的主进程请求；请求结束即释放，不跨版本缓存。
const connectionsInFlight = new Map<string, Promise<NoteConnections | null>>()
function getConnectionsCoalesced(noteId: string, revision: number): Promise<NoteConnections | null> {
  const key = `${noteId}:${revision}`
  const existing = connectionsInFlight.get(key)
  if (existing) return existing
  const request = window.api
    .getNoteConnections(noteId)
    .finally(() => {
      if (connectionsInFlight.get(key) === request) connectionsInFlight.delete(key)
    })
  connectionsInFlight.set(key, request)
  return request
}
const OUTLINE_LINE = 84

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'conflict' | 'error'
type ListMode = 'notes' | 'trash'

interface FlatFolder {
  path: string
  name: string
  depth: number
}


interface ContentPosition {
  element: HTMLElement
  left: number
}

type ReadingAnchor =
  | { kind: 'dom'; scroller: HTMLElement; element: HTMLElement; top: number }
  | { kind: 'ratio'; scroller: HTMLElement; ratio: number }

interface PendingLayoutMotion {
  from: NoteLayout
  content: ContentPosition[]
}

const CONTENT_POSITION_SELECTOR = [
  '.nm-doc-head__inner',
  '.nm-doc-foot__inner',
  '.note-editor__content',
  '.note-editor__lite-bar',
  '.note-editor__lite-input'
].join(', ')

/** 记录正文列在切换前的横向位置，只跟随仍然存活的同一 DOM 节点。 */
function collectContentPositions(root: HTMLElement | null): ContentPosition[] {
  if (!root) return []
  return Array.from(root.querySelectorAll<HTMLElement>(CONTENT_POSITION_SELECTOR)).map((element) => ({
    element,
    left: element.getBoundingClientRect().left
  }))
}

/**
 * 记录正文阅读锚点：富文本取当前滚动容器顶部第一个可见内容块；
 * 轻量 textarea 无法按元素定位，用相对滚动比例近似。宽窄列切换引起重新换行后，
 * 在播放任何过渡之前先把同一内容块滚回原来的纵向位置。
 */
function captureReadingAnchor(root: HTMLElement | null): ReadingAnchor | null {
  if (!root) return null
  const surface = root.querySelector<HTMLElement>('.note-editor__surface')
  if (surface) {
    const content = surface.querySelector<HTMLElement>('.note-editor__content')
    if (!content) return null
    const surfaceRect = surface.getBoundingClientRect()
    const readingLine = surfaceRect.top + 16
    const blocks = content.querySelectorAll<HTMLElement>(
      'h1, h2, h3, p, li, blockquote, pre, table, aside'
    )
    for (const block of blocks) {
      const rect = block.getBoundingClientRect()
      if (rect.height <= 0) continue
      if (rect.bottom > readingLine && rect.top < surfaceRect.bottom) {
        return { kind: 'dom', scroller: surface, element: block, top: rect.top }
      }
    }
    return null
  }
  const textarea = root.querySelector<HTMLTextAreaElement>('.note-editor__lite-input')
  if (textarea) {
    const max = textarea.scrollHeight - textarea.clientHeight
    if (max <= 0) return null
    return { kind: 'ratio', scroller: textarea, ratio: textarea.scrollTop / max }
  }
  return null
}

function restoreReadingAnchor(anchor: ReadingAnchor): void {
  if (anchor.kind === 'dom') {
    if (!anchor.element.isConnected) return
    const delta = anchor.element.getBoundingClientRect().top - anchor.top
    if (Math.abs(delta) > 0.5) {
      anchor.scroller.scrollTop = Math.max(0, anchor.scroller.scrollTop + delta)
    }
    return
  }
  const max = Math.max(0, anchor.scroller.scrollHeight - anchor.scroller.clientHeight)
  anchor.scroller.scrollTop = Math.max(0, Math.min(max, anchor.ratio * max))
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function NotesManager({
  initialRequest = null
}: {
  initialRequest?: NotesManagerRequest | null
}) {
  const { data, loading, error, refresh } = useNotes(true)
  const [mode, setMode] = useState<ListMode>('notes')
  const [defaultFolder, setDefaultFolder] = useState(DEFAULT_NOTE_FOLDER)
  const [autoFolder, setAutoFolder] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('weibai.notes.defaultFolderAuto') === '1'
    } catch {
      return false
    }
  })
  const [theme, setTheme] = useState<Theme>(() => window.api.initialTheme)
  const [externalTopic, setExternalTopic] = useState<{ name: string; token: number } | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsAutoDraft, setSettingsAutoDraft] = useState(false)
  const [settingsFolderDraft, setSettingsFolderDraft] = useState(() => data?.defaultFolder ?? DEFAULT_NOTE_FOLDER)
  const [query, setQuery] = useState('')
  const [searchHits, setSearchHits] = useState<NoteSearchHit[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchTotal, setSearchTotal] = useState<number | null>(null)
  const [searchHasMore, setSearchHasMore] = useState(false)
  const [searchNextOffset, setSearchNextOffset] = useState<number | null>(null)
  const [searchLoadingMore, setSearchLoadingMore] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchRetryToken, setSearchRetryToken] = useState(0)
  const [selected, setSelected] = useState<NoteRecord | null>(null)
  const [connections, setConnections] = useState<NoteConnections | null>(null)
  const [connectionsLoading, setConnectionsLoading] = useState(false)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('links')
  const [history, setHistory] = useState<NoteHistoryEntry[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [graphOpen, setGraphOpen] = useState(false)
  const [graph, setGraph] = useState<NoteGraphPayload | null>(null)
  const [graphLoading, setGraphLoading] = useState(false)
  const [externalDoc, setExternalDoc] = useState<ExternalDocRecord | null>(null)
  const [externalChanged, setExternalChanged] = useState(false)
  const [mdDefault, setMdDefault] = useState<MarkdownDefaultState | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [dirty, setDirty] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState('')
  const [trash, setTrash] = useState<NoteTrashItem[]>([])
  const [editorEpoch, setEditorEpoch] = useState(0)
  const [editorReadyEpoch, setEditorReadyEpoch] = useState(0)
  const [sourceModeNoteId, setSourceModeNoteId] = useState<string | null>(null)
  const editorMode = resolveEditorMode(selected?.id ?? null, sourceModeNoteId)
  const sourceModeActive = editorMode === 'source'
  const [vaultError, setVaultError] = useState('')
  const [toast, setToast] = useState('')
  const [windowMaximized, setWindowMaximized] = useState(false)
  const syncState = useSyncState()
  const syncLabel = syncButtonLabel(syncState)

  const selectedRef = useRef<NoteRecord | null>(null)
  const externalRef = useRef<ExternalDocRecord | null>(null)
  const titleRef = useRef('')
  const contentRef = useRef('')
  const dirtyRef = useRef(false)
  const baseUpdatedAtRef = useRef(0)
  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve())
  const saveNowRef = useRef<() => Promise<boolean>>(() => Promise.resolve(true))
  const handledInitialRef = useRef(false)
  const focusTitleRef = useRef(false)
  const requestHandlerRef = useRef<(request: NotesManagerRequest) => void>(() => undefined)
  const titleInputRef = useRef<HTMLTextAreaElement | null>(null)
  const topbarMaximizedRef = useRef(false)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const outlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollAnimRef = useRef<number | null>(null)
  // 递增后只有最后一次选择 / 打开请求可以改写编辑器，防止快速切换时较慢的旧响应反超。
  const navigationSeqRef = useRef(0)
  const defaultFolderSeqRef = useRef(0)
  const searchSeqRef = useRef(0)
  const searchRevisionRef = useRef<number | null>(null)
  const mdStateSeqRef = useRef(0)

  const [layout, setLayout] = useState<NoteLayout>(() =>
    typeof window === 'undefined'
      ? 'inspect'
      : readLayoutPreference(window.localStorage, window.innerWidth)
  )
  const [outline, setOutline] = useState<OutlineItemView[]>([])
  const [activeHeading, setActiveHeading] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const layoutRef = useRef<NoteLayout>(layout)
  layoutRef.current = layout
  const renderedLayoutRef = useRef<NoteLayout>(layout)
  const previousNonFocusLayoutRef = useRef<Exclude<NoteLayout, 'focus'>>(
    layout === 'focus' ? 'inspect' : layout
  )
  const pendingReadingAnchorRef = useRef<ReadingAnchor | null>(null)
  const layoutMotionRef = useRef<PendingLayoutMotion | null>(null)
  const layoutAnimationsRef = useRef<Animation[]>([])
  const layoutIconRef = useRef<HTMLSpanElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const settingsDialogRef = useRef<HTMLDialogElement | null>(null)
  const settingsSelectRef = useRef<HTMLSelectElement | null>(null)
  const focusMode = layout === 'focus'
  const inspectorVisible = layout === 'inspect' && !graphOpen
  const connectionsVisible = inspectorVisible && inspectorTab === 'links' && Boolean(selected) && !externalDoc
  const historyVisible = inspectorVisible && inspectorTab === 'history' && Boolean(selected) && !externalDoc
  const outlineVisible = layout === 'focus' || (layout === 'inspect' && inspectorTab === 'outline')

  const notes = data?.notes ?? []
  const folders = data?.folders ?? []
  const flatFolders = useMemo(() => flattenFolders(folders), [folders])

  // 搜索输入保持即时响应；先本地展示，再以防抖调用 NoteVault 全文/操作符检索。
  const deferredQuery = useDeferredValue(query)
  const searchingQuery = deferredQuery.trim()


  useEffect(() => {
    const seq = ++searchSeqRef.current
    setSearchLoadingMore(false)
    setSearchError(null)
    if (!searchingQuery) {
      setSearchHits(null)
      setSearching(false)
      setSearchTotal(null)
      setSearchHasMore(false)
      setSearchNextOffset(null)
      searchRevisionRef.current = null
      return
    }
    setSearching(true)
    setSearchHits(null)
    setSearchTotal(null)
    setSearchHasMore(false)
    setSearchNextOffset(null)
    searchRevisionRef.current = null
    const timer = setTimeout(() => {
      void window.api
        .searchNotes(searchingQuery, { limit: NOTE_SEARCH_PAGE_SIZE, offset: 0 })
        .then((payload) => {
          if (seq !== searchSeqRef.current) return
          const total = typeof payload.total === 'number' ? payload.total : payload.hits.length
          const nextOffset =
            typeof payload.nextOffset === 'number' || payload.nextOffset === null
              ? payload.nextOffset
              : payload.hits.length < total
                ? payload.hits.length
                : null
          setSearchHits(payload.hits)
          setSearchTotal(total)
          setSearchNextOffset(nextOffset)
          setSearchHasMore(
            typeof payload.hasMore === 'boolean' ? payload.hasMore : nextOffset !== null
          )
          setSearching(false)
          searchRevisionRef.current =
            typeof payload.revision === 'number' ? payload.revision : (data?.revision ?? null)
        })
        .catch((err) => {
          if (seq !== searchSeqRef.current) return
          // 失败不能伪装成“0 条命中”：保留可重试的错误态。
          setSearchHits(null)
          setSearchError(err instanceof Error ? err.message : '搜索失败，请重试')
          setSearching(false)
        })
    }, 160)
    return () => {
      clearTimeout(timer)
    }
  }, [searchingQuery, data?.revision, searchRetryToken])

  async function loadMoreSearch(): Promise<void> {
    const queryAtRequest = searchingQuery
    const offset = searchNextOffset
    if (!queryAtRequest || offset === null || searching || searchLoadingMore) return
    const seq = searchSeqRef.current
    const expectedRevision = searchRevisionRef.current
    setSearchLoadingMore(true)
    setSearchError(null)
    try {
      const payload = await window.api.searchNotes(queryAtRequest, {
        limit: NOTE_SEARCH_PAGE_SIZE,
        offset
      })
      if (seq !== searchSeqRef.current) return
      if (typeof payload.query === 'string' && payload.query !== queryAtRequest) return
      if (
        expectedRevision !== null &&
        typeof payload.revision === 'number' &&
        payload.revision !== expectedRevision
      ) {
        // 翻页期间库版本已变化：丢弃旧页并拉取最新列表，让搜索效应按新 revision 从第一页重来。
        void refresh()
        return
      }
      setSearchHits((previous) => {
        const merged = previous ? [...previous] : []
        const seen = new Set(merged.map((hit) => hit.note.id))
        for (const hit of payload.hits) {
          if (seen.has(hit.note.id)) continue
          seen.add(hit.note.id)
          merged.push(hit)
        }
        return merged
      })
      setSearchTotal((previous) =>
        typeof payload.total === 'number' ? payload.total : (previous ?? payload.hits.length)
      )
      const nextOffset =
        typeof payload.nextOffset === 'number' || payload.nextOffset === null
          ? payload.nextOffset
          : payload.hasMore
            ? offset + payload.hits.length
            : null
      setSearchNextOffset(nextOffset)
      setSearchHasMore(
        typeof payload.hasMore === 'boolean' ? payload.hasMore : nextOffset !== null
      )
      if (typeof payload.revision === 'number') searchRevisionRef.current = payload.revision
    } catch (err) {
      if (seq === searchSeqRef.current) {
        setSearchError(err instanceof Error ? err.message : '加载更多失败，请重试')
      }
    } finally {
      if (seq === searchSeqRef.current) setSearchLoadingMore(false)
    }
  }

  useEffect(() => {
    // 关联计算只在右侧知识面板的“链接”页真正可见时请求；浏览、专注、历史等布局不抢算。
    if (!connectionsVisible || !selected) {
      setConnections(null)
      setConnectionsLoading(false)
      return
    }
    let cancelled = false
    const revision = data?.revision ?? 0
    setConnections(null)
    setConnectionsLoading(true)
    void getConnectionsCoalesced(selected.id, revision)
      .then((result) => {
        if (cancelled) return
        setConnections(result)
        setConnectionsLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setConnections(null)
        setConnectionsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [connectionsVisible, selected?.id, data?.revision])

  useEffect(() => {
    if (!historyVisible || !selected) {
      setHistoryLoading(false)
      return
    }
    let cancelled = false
    setHistory([])
    setHistoryLoading(true)
    void window.api
      .listNoteHistory(selected.id)
      .then((items) => {
        if (cancelled) return
        setHistory(items)
        setHistoryLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setHistory([])
        setHistoryLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [historyVisible, selected?.id, data?.revision])

  useEffect(() => {
    if (!graphOpen) return
    let cancelled = false
    setGraphLoading(true)
    void window.api
      .getNoteGraph()
      .then((payload) => {
        if (cancelled) return
        setGraph(payload)
        setGraphLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setGraphLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [graphOpen, data?.revision])

  function showToast(message: string): void {
    setToast(message)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(''), 2600)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let active = true
    void window.api
      .getNotesWindowState()
      .then((state) => {
        if (active) setWindowMaximized(state.maximized)
      })
      .catch(() => undefined)
    const offState = window.api.onNotesWindowState((state) => {
      setWindowMaximized(state.maximized)
    })
    return () => {
      active = false
      offState()
    }
  }, [])

  useEffect(() => {
    // 默认应用状态只在设置面板打开时才展示；普通阅读来回切窗不启动 reg.exe。
    if (!settingsOpen) return
    let active = true
    const refreshDefaultState = (): void => {
      const seq = ++mdStateSeqRef.current
      void window.api
        .getMarkdownDefaultState()
        .then((state) => {
          if (active && seq === mdStateSeqRef.current) setMdDefault(state)
        })
        .catch(() => undefined)
    }
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') refreshDefaultState()
    }
    refreshDefaultState()
    // 用户会从系统「默认应用」设置返回未白，设置面板仍打开时重新读取真实状态。
    window.addEventListener('focus', refreshDefaultState)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      mdStateSeqRef.current += 1
      window.removeEventListener('focus', refreshDefaultState)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [settingsOpen])

  useEffect(() => {
    return window.api.onExternalDocChanged((event) => {
      const current = externalRef.current
      if (!current || current.id !== event.id) return
      if (Math.abs(event.updatedAt - baseUpdatedAtRef.current) <= 0.5) return
      setExternalChanged(true)
    })
  }, [])

  useEffect(() => {
    document.title = '未白 — 笔记'
    void window.api
      .getPrefs()
      .then((prefs) => {
        document.documentElement.dataset.skin = prefs.skin
      })
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    if (data) setDefaultFolder(data.defaultFolder ?? DEFAULT_NOTE_FOLDER)
  }, [data])

  function applySelected(
    note: NoteRecord | null,
    bumpEditor: boolean,
    external: ExternalDocRecord | null = null
  ): void {
    setGraphOpen(false)
    externalRef.current = external
    setExternalDoc(external)
    setExternalChanged(false)
    selectedRef.current = note
    setSelected(note)
    if (!note) {
      titleRef.current = ''
      contentRef.current = ''
      setDraftTitle('')
      setDraftContent('')
      dirtyRef.current = false
      setDirty(false)
      setSaveState('idle')
      setSaveError('')
      return
    }
    titleRef.current = note.title
    contentRef.current = note.content
    baseUpdatedAtRef.current = note.updatedAt
    setDraftTitle(note.title)
    setDraftContent(note.content)
    dirtyRef.current = false
    setDirty(false)
    setSaveState('saved')
    setSaveError('')
    if (bumpEditor) setEditorEpoch((value) => value + 1)
  }

  function markDirty(nextTitle: string, nextContent: string): void {
    titleRef.current = nextTitle
    contentRef.current = nextContent
    setDraftTitle(nextTitle)
    setDraftContent(nextContent)
    if (!dirtyRef.current) {
      dirtyRef.current = true
      setDirty(true)
    }
    setSaveState('dirty')
  }

  async function performSave(): Promise<boolean> {
    const current = selectedRef.current
    if (!current || !dirtyRef.current) return true
    const external = externalRef.current
    const title = titleRef.current
    const content = contentRef.current
    if (external ? content === current.content : title === current.title && content === current.content) {
      dirtyRef.current = false
      setDirty(false)
      setSaveState('saved')
      return true
    }
    setSaveState('saving')
    setSaveError('')
    try {
      if (external) {
        const updated = await window.api.saveExternalDoc({
          id: external.id,
          content,
          baseUpdatedAt: baseUpdatedAtRef.current
        })
        baseUpdatedAtRef.current = updated.updatedAt
        externalRef.current = updated
        setExternalDoc(updated)
        setExternalChanged(false)
        titleRef.current = updated.title
        setDraftTitle(updated.title)
        const next = externalToNoteRecord(updated)
        selectedRef.current = next
        setSelected((prev) => (prev && prev.id === updated.id ? next : prev))
        if (contentRef.current === content) {
          dirtyRef.current = false
          setDirty(false)
          setSaveState('saved')
        } else {
          setSaveState('dirty')
        }
        return true
      }
      const updated = await window.api.updateNote({
        id: current.id,
        title,
        content,
        baseUpdatedAt: baseUpdatedAtRef.current
      })
      baseUpdatedAtRef.current = updated.updatedAt
      selectedRef.current = updated
      setSelected((prev) => (prev && prev.id === updated.id ? updated : prev))
      if (titleRef.current === title && contentRef.current === content) {
        // 服务端会裁剪标题并把正文换行规范为 LF；没有并发编辑时把界面同步到落盘值。
        titleRef.current = updated.title
        contentRef.current = updated.content
        setDraftTitle(updated.title)
        setDraftContent(updated.content)
        dirtyRef.current = false
        setDirty(false)
        setSaveState('saved')
      } else {
        setSaveState('dirty')
      }
      void refresh()
      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : '保存失败'
      setSaveError(message)
      setSaveState(message.includes('外部修改') ? 'conflict' : 'error')
      return false
    }
  }

  function saveNow(): Promise<boolean> {
    const run = saveChainRef.current
      .then(() => performSave())
      .catch((err: unknown) => {
        setSaveError(err instanceof Error ? err.message : '保存失败')
        setSaveState('error')
        return false
      })
    saveChainRef.current = run
    return run
  }

  saveNowRef.current = saveNow

  async function settleBeforeLeave(): Promise<boolean> {
    const saved = await saveNow()
    if (!saved || dirtyRef.current) {
      showToast('当前笔记尚未保存，请先处理保存问题')
      return false
    }
    return true
  }

  async function selectNote(id: string): Promise<void> {
    const seq = ++navigationSeqRef.current
    if (selectedRef.current?.id === id && mode === 'notes') return
    if (!(await settleBeforeLeave()) || seq !== navigationSeqRef.current) return
    try {
      const note = await window.api.getNote(id)
      if (seq !== navigationSeqRef.current) return
      if (!note) {
        showToast('笔记不存在或已被删除')
        void refresh()
        return
      }
      setMode('notes')
      applySelected(note, true)
    } catch (err) {
      if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '读取笔记失败')
    }
  }

  async function openExternalDoc(docId: string): Promise<void> {
    const seq = ++navigationSeqRef.current
    if (!(await settleBeforeLeave()) || seq !== navigationSeqRef.current) return
    try {
      const doc = await window.api.getExternalDoc(docId)
      if (seq !== navigationSeqRef.current) return
      if (!doc) {
        showToast('外部文档不可用或已被移动')
        return
      }
      setMode('notes')
      applySelected(externalToNoteRecord(doc), true, doc)
    } catch (err) {
      if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '读取外部文档失败')
    }
  }

  async function createNote(targetFolder?: string): Promise<void> {
    const seq = ++navigationSeqRef.current
    if (!(await settleBeforeLeave()) || seq !== navigationSeqRef.current) return
    const target = targetFolder ?? resolveNewNoteFolder(ALL_FOLDERS, defaultFolder)
    try {
      const note = await window.api.createNote({
        title: '未命名笔记',
        content: '',
        folder: target
      })
      // 新建必发 notes:changed；已订阅的 useNotes 只走通知刷新一次，避免显式 refresh 造成双读。
      if (seq !== navigationSeqRef.current) return
      setMode('notes')
      applySelected(note, true)
      focusTitleRef.current = true
    } catch (err) {
      if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '新建笔记失败')
    }
  }

  /** 目录树 / 拖拽 / 右键移动共用入口；返回错误文案（成功为 null），供浮层就地提示。 */
  async function moveNoteToFolder(noteId: string, folder: string): Promise<string | null> {
    const selectedNow = selectedRef.current
    const isSelected = selectedNow?.id === noteId && !externalRef.current
    if (isSelected && !(await settleBeforeLeave())) {
      const message = '当前笔记尚未保存，请先处理保存问题'
      showToast(message)
      return message
    }
    if (!isSelected) {
      const listed = notes.find((item) => item.id === noteId)
      if (!listed) return '笔记不存在'
      if (listed.folder === folder) return null
    } else if (selectedRef.current?.folder === folder) {
      return null
    }
    try {
      const updated = await window.api.moveNote(noteId, folder)
      void refresh()
      // 请求期间用户若已切到别的笔记，只移动原笔记录盘元数据，不把界面选择改回旧笔记。
      if (selectedRef.current?.id === updated.id && !externalRef.current) {
        baseUpdatedAtRef.current = updated.updatedAt
        selectedRef.current = updated
        setSelected(updated)
      }
      showToast('已移动到「' + (folder || '未分类') + '」')
      return null
    } catch (err) {
      const message = err instanceof Error ? err.message : '移动笔记失败'
      showToast(message)
      return message
    }
  }

  async function moveSelected(folder: string): Promise<void> {
    if (externalRef.current) return
    const current = selectedRef.current
    if (!current || folder === current.folder) return
    await moveNoteToFolder(current.id, folder)
  }

  /** 右键“改名”入口：当前打开的笔记走草稿保存链，其余笔记按标题原子更新。 */
  async function renameNoteById(noteId: string, rawTitle: string): Promise<string | null> {
    const title = rawTitle.replace(/[\r\n]+/g, ' ').trim()
    if (!title) {
      showToast('笔记标题不能为空')
      return '笔记标题不能为空'
    }
    const current = selectedRef.current
    if (current?.id === noteId && !externalRef.current) {
      if (titleRef.current !== title) markDirty(title, contentRef.current)
      if (dirtyRef.current) {
        const saved = await saveNow()
        if (!saved) {
          const message = '改名未能保存，请检查当前笔记的保存状态'
          showToast(message)
          return message
        }
      }
      return null
    }
    try {
      const listed = notes.find((item) => item.id === noteId)
      if (!listed) return '笔记不存在'
      if (listed.title === title) return null
      await window.api.updateNote({ id: noteId, title, baseUpdatedAt: listed.updatedAt })
      void refresh()
      return null
    } catch (err) {
      const message = err instanceof Error ? err.message : '改名失败'
      showToast(message)
      return message
    }
  }

  /** 目录树右键“删除”入口：任意笔记均可移入回收站；当前笔记先落盘草稿，避免静默丢稿。 */
  async function deleteNoteById(noteId: string): Promise<void> {
    const selectedNow = selectedRef.current
    const isSelected = selectedNow?.id === noteId
    if (isSelected && externalRef.current) return
    const seq = isSelected ? ++navigationSeqRef.current : navigationSeqRef.current
    // 先保存并确认成功再删除；保存失败 / 冲突时绝不能把未落盘的草稿一起移进回收站。
    if (isSelected && (!(await settleBeforeLeave()) || seq !== navigationSeqRef.current)) return
    const current = selectedRef.current?.id === noteId ? selectedRef.current : null
    const listed = notes.find((item) => item.id === noteId)
    const title = current?.title || listed?.title || '未命名笔记'
    if (!window.confirm('把《' + title + '》移到回收站？')) return
    try {
      const deleted = await window.api.deleteNote(noteId)
      if (!deleted) {
        showToast('笔记已不存在')
        void refresh()
        return
      }
      if (selectedRef.current?.id === noteId) applySelected(null, false)
      void refresh()
      showToast('已移到回收站')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除笔记失败')
    }
  }

  async function deleteSelected(): Promise<void> {
    if (externalRef.current) return
    const current = selectedRef.current
    if (!current) return
    await deleteNoteById(current.id)
  }

  async function createFolderPath(path: string): Promise<string | null> {
    const folder = path
      .trim()
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '')
      .split('/')
      .filter((part) => part && part !== '.')
      .join('/')
    if (!folder) return '文件夹名称不能为空'
    try {
      await window.api.createNoteFolder(folder)
      void refresh()
      return null
    } catch (err) {
      return err instanceof Error ? err.message : '新建文件夹失败'
    }
  }

  async function restoreHistoryFile(fileName: string): Promise<void> {
    const current = selectedRef.current
    if (!current || externalRef.current) return
    const targetId = current.id
    if (!window.confirm('恢复这个历史版本？当前内容会先保存到历史，可再次回退。')) return
    // 确认文案承诺先保存当前内容：必须先落盘未保存草稿，否则恢复会用旧历史覆盖它。
    if (!(await settleBeforeLeave())) return
    if (selectedRef.current?.id !== targetId || externalRef.current) return
    try {
      const updated = await window.api.restoreNoteHistory(targetId, fileName)
      void refresh()
      if (selectedRef.current?.id === targetId && !externalRef.current) {
        applySelected(updated, true)
      }
      showToast('已恢复历史版本，当前版本已保留到历史')
    } catch (err) {
      if (selectedRef.current?.id === targetId) showToast(err instanceof Error ? err.message : '恢复历史版本失败')
    }
  }

  async function openGraph(): Promise<void> {
    if (!(await saveNow())) {
      showToast('当前笔记尚未保存，请先处理保存问题')
      return
    }
    setGraphOpen(true)
  }

  async function openGraphNote(id: string): Promise<void> {
    setGraphOpen(false)
    if (selectedRef.current?.id === id && !externalRef.current) return
    await selectNote(id)
  }

  function openHistoryPanel(): void {
    if (externalRef.current) {
      showToast('外部文件不参与笔记库历史；可在原文件旁由系统恢复历史')
      return
    }
    transitionToLayout('inspect')
    setInspectorTab('history')
    setGraphOpen(false)
  }

  function chooseTag(tag: string): void {
    setExternalTopic({ name: tag, token: Date.now() })
    setMode('notes')
    setGraphOpen(false)
  }

  async function openWikilinkTarget(rawTarget: string): Promise<void> {
    const cleanTarget = rawTarget.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '')
    if (!cleanTarget) {
      showToast('这是指向本文标题的锚点')
      return
    }
    const seq = ++navigationSeqRef.current
    const current = selectedRef.current
    const hit = resolveWikilink(
      cleanTarget,
      data?.notes ?? [],
      current ? { id: current.id, folder: current.folder } : undefined
    )
    if (hit) {
      if (hit.id === current?.id) {
        showToast(`已在《${hit.title}》中`)
        return
      }
      await selectNote(hit.id)
      return
    }
    if (!(await settleBeforeLeave()) || seq !== navigationSeqRef.current) return
    const withoutExt = cleanTarget.replace(/\.md$/i, '')
    const parts = withoutExt.split('/').filter(Boolean)
    const title = parts.pop() ?? ''
    if (!title) {
      showToast('链接目标为空，无法创建笔记')
      return
    }
    const folder = parts.length > 0 ? parts.join('/') : current ? current.folder : defaultFolder
    try {
      const created = await window.api.createNote({ title, content: '', folder })
      if (seq !== navigationSeqRef.current) return
      applySelected(created, true)
      showToast(`已创建并打开《${created.title}》`)
    } catch (err) {
      if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '创建链接目标失败')
    }
  }

  async function changeVault(): Promise<void> {
    if (externalRef.current) {
      showToast('外部文档打开时不能切换笔记库')
      return
    }
    if (!(await settleBeforeLeave())) return
    try {
      const next = await window.api.chooseNoteVault()
      if (!next) return
      setVaultError(next.error ?? '')
      if (!next.error) {
        applySelected(null, false)
        void refresh()
      }
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : '更改笔记位置失败')
    }
  }

  async function changeDefaultFolder(folder: string): Promise<void> {
    const seq = ++defaultFolderSeqRef.current
    const previous = defaultFolder
    setDefaultFolder(folder)
    try {
      const saved = await window.api.setDefaultNoteFolder(folder)
      if (seq !== defaultFolderSeqRef.current) return
      setDefaultFolder(saved)
      void refresh()
    } catch (err) {
      if (seq !== defaultFolderSeqRef.current) return
      setDefaultFolder(previous)
      showToast(err instanceof Error ? err.message : '更改默认文件夹失败')
    }
  }

  async function loadTrash(): Promise<void> {
    try {
      setTrash(await window.api.listNoteTrash())
    } catch (err) {
      showToast(err instanceof Error ? err.message : '读取回收站失败')
    }
  }

  async function openTrash(): Promise<void> {
    if (!(await settleBeforeLeave())) return
    applySelected(null, false)
    setMode('trash')
    await loadTrash()
  }

  async function restoreTrash(id: string): Promise<void> {
    try {
      await window.api.restoreNote(id)
      await loadTrash()
      void refresh()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '恢复笔记失败')
    }
  }

  async function purgeTrash(item: NoteTrashItem): Promise<void> {
    if (!window.confirm(`彻底删除《${item.title}》？此操作不可撤销。`)) return
    try {
      await window.api.purgeNote(item.id)
      await loadTrash()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '彻底删除失败')
    }
  }

  async function reloadSelected(): Promise<void> {
    const external = externalRef.current
    const targetId = external?.id ?? selectedRef.current?.id
    if (!targetId) return
    const seq = ++navigationSeqRef.current
    if (external) {
      try {
        const doc = await window.api.getExternalDoc(external.id)
        if (seq !== navigationSeqRef.current) return
        if (!doc) {
          showToast('外部文件已不存在')
          return
        }
        applySelected(externalToNoteRecord(doc), true, doc)
      } catch (err) {
        if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '重新加载外部文档失败')
      }
      return
    }
    const current = selectedRef.current
    if (!current || current.id !== targetId) return
    try {
      const note = await window.api.getNote(targetId)
      if (seq !== navigationSeqRef.current) return
      if (!note) {
        applySelected(null, false)
        showToast('笔记已不存在')
        return
      }
      applySelected(note, true)
    } catch (err) {
      if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '重新加载笔记失败')
    }
  }

  async function importExternalToVault(): Promise<void> {
    const external = externalRef.current
    if (!external) return
    const seq = ++navigationSeqRef.current
    const title = (titleRef.current || external.title || '未命名文档').replace(/\s+/g, ' ').trim()
    const content = contentRef.current
    try {
      const note = await window.api.createNote({
        title: `${title}（来自外部文件）`,
        content,
        folder: defaultFolder,
        fromExternalDocId: external.id
      })
      // 导入请求期间若用户继续改了外部草稿，副本已保存但不要强行切走而丢掉后续修改。
      if (seq !== navigationSeqRef.current || contentRef.current !== content) {
        showToast('已导入到笔记库，原文件仍保留')
        return
      }
      applySelected(note, true)
      showToast('已导入到笔记库，原文件仍保留')
    } catch (err) {
      if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '导入笔记库失败')
    }
  }

  async function saveCopy(): Promise<void> {
    if (externalRef.current) {
      await importExternalToVault()
      return
    }
    const current = selectedRef.current
    if (!current) return
    const seq = ++navigationSeqRef.current
    const title = titleRef.current.trim() || '未命名笔记'
    const sentTitle = titleRef.current
    const sentContent = contentRef.current
    try {
      const copy = await window.api.createNote({
        title: `${title}（副本）`,
        content: sentContent,
        folder: current.folder,
        copyAssetsFrom: current.id
      })
      if (
        seq !== navigationSeqRef.current ||
        titleRef.current !== sentTitle ||
        contentRef.current !== sentContent
      ) {
        showToast('已另存为副本')
        return
      }
      applySelected(copy, true)
      showToast('已另存为副本')
    } catch (err) {
      if (seq === navigationSeqRef.current) showToast(err instanceof Error ? err.message : '另存副本失败')
    }
  }

  async function closeWindow(): Promise<void> {
    const saved = await saveNow()
    if (!saved || dirtyRef.current) {
      const discard = window.confirm('当前笔记尚未保存。仍要关闭并放弃更改吗？')
      if (!discard) return
    }
    window.api.closeNotesManager()
  }

  async function toggleWindowMaximize(): Promise<void> {
    try {
      const state = await window.api.toggleMaximizeNotesWindow()
      setWindowMaximized(state.maximized)
    } catch {
      // 窗口已关闭或切换瞬间忽略，状态事件会继续同步。
    }
  }
  async function revealCurrentInFolder(): Promise<void> {
    const external = externalRef.current
    const current = selectedRef.current
    if (!external && !current) return
    try {
      const opened = external
        ? await window.api.revealExternalDocInFolder(external.id)
        : await window.api.revealNoteInFolder(current!.id)
      if (!opened) {
        showToast(external ? '外部文件不存在或已被移动' : '笔记文件不存在，可能已被移动')
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '无法打开文件所在目录')
    }
  }

  async function openVaultFolder(): Promise<void> {
    try {
      const opened = await window.api.openNoteVaultFolder()
      if (!opened) showToast('无法打开笔记库文件夹')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '无法打开笔记库文件夹')
    }
  }

  async function handleTopbarPointerDown(event: ReactPointerEvent<HTMLElement>): Promise<void> {
    if (event.button !== 0) return
    const target = event.target as HTMLElement | null
    if (target?.closest('button, input, select, textarea, a, [role="button"]')) return
    try {
      topbarMaximizedRef.current = (await window.api.getNotesWindowState()).maximized
    } catch {
      // 窗口切换瞬间忽略。
    }
  }

  async function handleTopbarDoubleClick(event: ReactMouseEvent<HTMLElement>): Promise<void> {
    if (event.button !== 0) return
    const target = event.target as HTMLElement | null
    if (target?.closest('button, input, select, textarea, a, [role="button"]')) return
    try {
      const current = await window.api.getNotesWindowState()
      // 原生标题栏若已经处理了这次双击（状态相对按下时已变化），不再重复切换。
      if (current.maximized !== topbarMaximizedRef.current) return
      const state = await window.api.toggleMaximizeNotesWindow()
      setWindowMaximized(state.maximized)
    } catch {
      // 窗口已关闭或切换瞬间忽略，状态事件会继续同步。
    }
  }

  const handleEditorReady = useCallback(() => {
    setEditorReadyEpoch((value) => value + 1)
  }, [])

  /** 标题改为自动增高的 textarea：长中英混排标题自然换行，不横向滚动、不省略。 */
  const resizeTitleInput = useCallback(() => {
    const element = titleInputRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }, [])

  useLayoutEffect(() => {
    resizeTitleInput()
  }, [draftTitle, selected?.id, editorEpoch, layout, resizeTitleInput])

  useEffect(() => {
    const onResize = (): void => resizeTitleInput()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [resizeTitleInput])

  const collectOutline = useCallback(() => {
    const surface = mainRef.current?.querySelector<HTMLElement>('.note-editor__surface') ?? null
    setOutline(toOutlineItemView(readLiveOutline(surface, titleRef.current)))
  }, [])

  /**
   * 三态布局的唯一入口：先记录阅读锚点与正文横向位置，再一次性提交新列宽。
   * 切点动画由 useLayoutEffect 用 WAAPI 播放，快速连点时先取消上一段，不排队。
   */
  const transitionToLayout = useCallback(
    (next: NoteLayout) => {
      const current = layoutRef.current
      if (next === current) return
      for (const animation of layoutAnimationsRef.current) animation.cancel()
      layoutAnimationsRef.current = []
      if (next === 'focus' && current !== 'focus') previousNonFocusLayoutRef.current = current
      if (next !== 'focus') previousNonFocusLayoutRef.current = next
      if (next === 'focus') {
        setGraphOpen(false)
        collectOutline()
      }
      pendingReadingAnchorRef.current = captureReadingAnchor(mainRef.current)
      const reduceMotion = typeof window !== 'undefined' && prefersReducedMotion()
      layoutMotionRef.current = reduceMotion
        ? null
        : { from: renderedLayoutRef.current, content: collectContentPositions(mainRef.current) }
      layoutRef.current = next
      setLayout(next)
      saveLayoutPreference(typeof window === 'undefined' ? null : window.localStorage, next)
      setAnnouncement(NOTE_LAYOUTS[next].announcement)
    },
    [collectOutline]
  )

  const cycleNoteLayout = useCallback(() => {
    transitionToLayout(cycleLayout(layoutRef.current))
  }, [transitionToLayout])

  /** Ctrl+\ 保留专注阅读快捷键：进入两栏，再按一次回到进入前的三/四栏布局。 */
  const toggleFocusShortcut = useCallback(() => {
    const current = layoutRef.current
    transitionToLayout(current === 'focus' ? previousNonFocusLayoutRef.current : 'focus')
  }, [transitionToLayout])

  useLayoutEffect(() => {
    const anchor = pendingReadingAnchorRef.current
    pendingReadingAnchorRef.current = null
    if (anchor) restoreReadingAnchor(anchor)
    const motion = layoutMotionRef.current
    layoutMotionRef.current = null
    const previousRendered = renderedLayoutRef.current
    renderedLayoutRef.current = layout
    if (!motion || previousRendered === layout) return
    const animations: Animation[] = []
    const animate = (element: HTMLElement | null, frames: Keyframe[], duration: number): void => {
      if (!element || typeof element.animate !== 'function') return
      animations.push(element.animate(frames, { duration, easing: LAYOUT_MOTION.easing }))
    }
    // 正文：列宽已一次到位；若内容列左边界变化，从差值平移到 0（限制 ±42px）。
    for (const item of motion.content) {
      if (!item.element.isConnected) continue
      const shift = clampLayoutShift(item.left, item.element.getBoundingClientRect().left)
      if (shift === null) continue
      animate(
        item.element,
        [{ transform: `translateX(${shift}px)` }, { transform: 'translateX(0)' }],
        LAYOUT_MOTION.contentMs
      )
    }
    // 侧栏：右侧栏出现或内容切换时从右侧停靠边展开 12px；左侧栏只在离开专注态重新出现时展开。
    const rails = bodyRef.current?.querySelectorAll<HTMLElement>('[data-layout-rail]:not([hidden])') ?? []
    for (const rail of rails) {
      const right = rail.dataset.layoutRail === 'right'
      if (!right && motion.from !== 'focus') continue
      const reveal = LAYOUT_MOTION.railRevealPx
      const inset = right ? `inset(0 0 0 ${reveal}px)` : `inset(0 ${reveal}px 0 0)`
      animate(
        rail,
        [
          { opacity: LAYOUT_MOTION.railFromOpacity, clipPath: inset },
          { opacity: 1, clipPath: 'inset(0)' }
        ],
        LAYOUT_MOTION.railMs
      )
    }
    // 图标：直接替换成新图形后，只对内部图形做缩放与淡入，按钮外框与尺寸不动。
    animate(
      layoutIconRef.current,
      [
        { transform: `scale(${LAYOUT_MOTION.glyphFromScale})`, opacity: LAYOUT_MOTION.glyphFromOpacity },
        { transform: 'scale(1)', opacity: 1 }
      ],
      LAYOUT_MOTION.glyphMs
    )
    layoutAnimationsRef.current = animations
  }, [layout])

  useEffect(() => {
    return () => {
      for (const animation of layoutAnimationsRef.current) animation.cancel()
      layoutAnimationsRef.current = []
    }
  }, [])

  function scrollSurfaceTo(surface: HTMLElement, top: number): void {
    if (scrollAnimRef.current !== null) {
      cancelAnimationFrame(scrollAnimRef.current)
      scrollAnimRef.current = null
    }
    if (prefersReducedMotion()) {
      surface.scrollTop = top
      return
    }
    const start = surface.scrollTop
    const delta = top - start
    if (Math.abs(delta) < 1) return
    const startedAt = performance.now()
    const duration = 220
    const step = (now: number): void => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      surface.scrollTop = start + delta * eased
      scrollAnimRef.current = progress < 1 ? requestAnimationFrame(step) : null
    }
    scrollAnimRef.current = requestAnimationFrame(step)
  }

  function handleOutlineSelect(view: OutlineItemView): void {
    const surface = mainRef.current?.querySelector<HTMLElement>('.note-editor__surface')
    if (!surface) return
    // 每次点击都从当前编辑器 DOM 现解析标题：ProseMirror 会替换标题节点，
    // 大纲状态不缓存元素引用，也不直接改标题的 class / style。
    const item = resolveOutlineHeading(surface, titleRef.current, view)
    if (!item) return
    setActiveHeading(item.id)
    scrollSurfaceTo(surface, computeOutlineScrollTop(surface, item.el))
    flashOutlineTarget(item.el, { reducedMotion: prefersReducedMotion() })
  }

  useEffect(() => {
    if (!outlineVisible || graphOpen || sourceModeActive) {
      setOutline([])
      setActiveHeading('')
      return
    }
    if (outlineTimerRef.current) clearTimeout(outlineTimerRef.current)
    outlineTimerRef.current = setTimeout(() => collectOutline(), 150)
    return () => {
      if (outlineTimerRef.current) clearTimeout(outlineTimerRef.current)
    }
  }, [outlineVisible, sourceModeActive, layout, inspectorTab, graphOpen, draftTitle, draftContent, selected?.id, editorEpoch, editorReadyEpoch, collectOutline])

  useEffect(() => {
    if (!outlineVisible || graphOpen || sourceModeActive || !selected) return
    const timers = [setTimeout(collectOutline, 120), setTimeout(collectOutline, 500)]
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [outlineVisible, sourceModeActive, graphOpen, selected?.id, editorEpoch, editorReadyEpoch, collectOutline])

  useEffect(() => {
    if (!outlineVisible || graphOpen || sourceModeActive || outline.length === 0) return
    const surface = mainRef.current?.querySelector<HTMLElement>('.note-editor__surface')
    if (!surface) return
    let frame = 0
    const update = (): void => {
      frame = 0
      // 滚动高亮同样按当前 DOM 现读，编辑器重建标题节点后也不会拿着游离节点测量。
      const live = readLiveOutline(surface, titleRef.current)
      const nextId = findActiveOutlineId(surface, live, OUTLINE_LINE)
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
  }, [outlineVisible, sourceModeActive, graphOpen, outline, selected?.id])

  useEffect(() => {
    return () => {
      if (scrollAnimRef.current !== null) cancelAnimationFrame(scrollAnimRef.current)
    }
  }, [])

  useEffect(() => {
    if (!dirty || !selected) return
    const timer = setTimeout(() => {
      void saveNow()
    }, AUTOSAVE_DELAY)
    return () => clearTimeout(timer)
  }, [dirty, draftTitle, draftContent, selected])

  // 应用重启更新前，主进程会请求把当前草稿先完整落盘；保存冲突时拒绝重启，避免丢稿。
  useEffect(() => {
    return window.api.onFlushBeforeUpdate(async () => {
      try {
        const saved = await saveNowRef.current()
        return saved && !dirtyRef.current
      } catch {
        return false
      }
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.code === 'Backslash') {
        event.preventDefault()
        toggleFocusShortcut()
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void saveNow()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleFocusShortcut])

  useEffect(() => {
    if (!selected || !focusTitleRef.current) return
    focusTitleRef.current = false
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus()
      titleInputRef.current?.select()
    })
  }, [selected])

  useEffect(() => {
    if (handledInitialRef.current) return
    if (initialRequest?.externalDocId) {
      handledInitialRef.current = true
      void openExternalDoc(initialRequest.externalDocId)
    }
  }, [initialRequest])

  useEffect(() => {
    if (!data || handledInitialRef.current) return
    handledInitialRef.current = true
    if (initialRequest?.create) {
      void createNote()
    } else if (initialRequest?.noteId) {
      void selectNote(initialRequest.noteId)
    } else if (data.notes[0]) {
      void selectNote(data.notes[0].id)
    }
  }, [data])

  useEffect(() => {
    return window.api.onNotesManagerRequest((request) => {
      requestHandlerRef.current(request)
    })
  }, [])

  useEffect(() => {
    return window.api.onNotesManagerBeforeClose(() => {
      void closeWindow()
    })
  }, [])

  useEffect(() => {
    // 所有监听器注册完成后再通知主进程派发待打开的笔记，避免冷启动打开文件时丢事件。
    const frame = window.requestAnimationFrame(() => window.api.notifyNotesReady())
    return () => window.cancelAnimationFrame(frame)
  }, [])

  requestHandlerRef.current = (request) => {
    // 显式打开请求先于笔记列表到达时，必须阻止列表加载完成后的「默认选中第一篇」
    // 覆盖掉刚打开的文档（外部文件或指定笔记）。
    if (request.externalDocId) {
      handledInitialRef.current = true
      void openExternalDoc(request.externalDocId)
    } else if (request.create) {
      handledInitialRef.current = true
      void createNote()
    } else if (request.noteId) {
      handledInitialRef.current = true
      void selectNote(request.noteId)
    }
  }

  useEffect(() => {
    if (!data || !selectedRef.current || dirtyRef.current) return
    if (externalRef.current) return
    if (!data.notes.some((note) => note.id === selectedRef.current?.id)) {
      applySelected(null, false)
    }
  }, [data])

  async function registerAsDefaultMarkdown(): Promise<void> {
    const seq = ++mdStateSeqRef.current
    try {
      const result = await window.api.registerMarkdownAssociation()
      if (seq === mdStateSeqRef.current) setMdDefault(result.state)
      if (result.state.status === 'default') {
        showToast('未白已是 .md 的默认打开方式')
      } else if (result.settingsOpened) {
        showToast('已注册。请在打开的「默认应用」里把 .md 选为未白')
      } else {
        showToast(result.state.message)
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '设置默认打开方式失败')
    }
  }

  function toggleSelectedSourceMode(): void {
    const current = selectedRef.current
    if (!current) return
    setSourceModeNoteId((value) => toggleSourceNoteId(current.id, value))
  }

  const saveText =
    saveState === 'saving'
      ? '正在保存…'
      : saveState === 'saved'
        ? '已保存'
        : saveState === 'dirty'
          ? '未保存'
          : saveState === 'conflict'
            ? '有冲突'
            : saveState === 'error'
              ? '保存失败'
              : ''
  const characterCount = draftContent.replace(/\s/g, '').length
  const markdownDefaultText =
    mdDefault === null
      ? '检查中…'
      : mdDefault.status === 'default'
        ? '未白（已是默认）'
        : mdDefault.status === 'registered'
          ? '未白（去系统设置选择）'
          : mdDefault.status === 'not-registered'
            ? '未白（点击注册）'
            : mdDefault.message

  useEffect(() => {
    if (!settingsOpen) setSettingsFolderDraft(defaultFolder)
  }, [defaultFolder, settingsOpen])

  useEffect(() => {
    const dialog = settingsDialogRef.current
    if (!dialog) return
    if (settingsOpen) {
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal()
      } else {
        dialog.setAttribute('open', '')
      }
      window.requestAnimationFrame(() => settingsSelectRef.current?.focus())
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [settingsOpen])

  function toggleNotesTheme(): void {
    const next: Theme = theme === 'day' ? 'night' : 'day'
    setTheme(next)
    document.documentElement.dataset.theme = next
    void window.api.setPrefs({ theme: next }).catch(() => undefined)
  }

  function showDirectory(): void {
    setMode('notes')
    setGraphOpen(false)
    if (layoutRef.current === 'focus') transitionToLayout('browse')
  }

  function exitTrash(): void {
    setMode('notes')
    void refresh()
  }

  function openSyncWindow(): void {
    window.api.openSyncWindow()
  }

  function openSettingsDialog(): void {
    setSettingsAutoDraft(autoFolder)
    setSettingsFolderDraft(defaultFolder)
    setMdDefault(null)
    mdStateSeqRef.current += 1
    setSettingsOpen(true)
  }

  function saveSettings(): void {
    if (settingsAutoDraft !== autoFolder) {
      setAutoFolder(settingsAutoDraft)
      try {
        window.localStorage.setItem('weibai.notes.defaultFolderAuto', settingsAutoDraft ? '1' : '0')
      } catch {
        // 存储不可写时仍在本次会话生效。
      }
    }
    if (!settingsAutoDraft && settingsFolderDraft !== defaultFolder) {
      void changeDefaultFolder(settingsFolderDraft)
    }
    setSettingsOpen(false)
  }

  // 草稿键入只改 draft*，这些面板的数据 props 不变；稳定回调让 memo 真正生效。
  const explorerHandlers = useStableHandlers({
    onSearchChange: setQuery,
    onOpenNote: (id: string) => { void selectNote(id) },
    onCreateNote: (folder: string) => { void createNote(folder) },
    onCreateFolder: createFolderPath,
    onOpenTrash: () => { void openTrash() },
    onExitTrash: exitTrash,
    onRestoreTrash: (id: string) => { void restoreTrash(id) },
    onPurgeTrash: (item: NoteTrashItem) => { void purgeTrash(item) },
    onMoveNote: moveNoteToFolder,
    onRenameNote: renameNoteById,
    onDeleteNote: deleteNoteById,
  })

  const inspectorHandlers = useStableHandlers({
    onTabChange: (tab: InspectorTab) => setInspectorTab(tab),
    onOutlineSelect: handleOutlineSelect,
    onOpenNote: (id: string) => { void selectNote(id) },
    onCreateLink: (target: string) => { void openWikilinkTarget(target) },
    onRestoreHistory: (file: string) => { void restoreHistoryFile(file) },
    onFilterTag: chooseTag,
  })

  return (
    <div
      className={`notes-manager${focusMode ? ' is-focus' : ''}${graphOpen ? ' is-graph-open' : ''}`}
      data-note-layout={layout}
    >
      <header
        className="nm-topbar"
        onPointerDown={(event) => void handleTopbarPointerDown(event)}
        onDoubleClick={(event) => void handleTopbarDoubleClick(event)}
      >
        <div className="nm-brand">
          <BrandMark variant="notes" />
          <span className="nm-brand__name">未白</span>
          <span className="nm-brand__sep" aria-hidden="true">
            —
          </span>
          <span className="nm-brand__section">笔记</span>
        </div>
        <span className="nm-topbar__status" aria-live="polite">
          {externalDoc ? '外部文件 · 直接写回原文件' : '本地保存'} · {saveText || '就绪'}
        </span>
        <div className="nm-topbar__right">

          <button
            type="button"
            className="nm-icon-btn nm-sync-narrow"
            aria-label={syncLabel}
            title={syncLabel}
            aria-haspopup="dialog"
            onClick={openSyncWindow}
          >
            <SyncIcon name="cloud" size={17} />
          </button>
          <button
            type="button"
            className={`nm-icon-btn${layout === 'inspect' && !graphOpen && inspectorTab === 'history' ? ' is-active' : ''}`}
            aria-label="查看历史版本"
            title={externalDoc ? '外部文件不参与笔记库历史' : '历史版本'}
            disabled={Boolean(externalDoc)}
            onClick={openHistoryPanel}
          >
            <HistoryIcon />
          </button>
          {selected && !graphOpen && (
            <button
              type="button"
              className={`nm-icon-btn${sourceModeActive ? ' is-active' : ''}`}
              aria-pressed={sourceModeActive}
              aria-label={sourceModeActive ? '退出 Markdown 源码模式' : '进入 Markdown 源码模式'}
              title={
                externalDoc
                  ? '外部文件保持纸面排版编辑'
                  : sourceModeActive
                    ? '退出源码模式，返回纸面排版'
                    : 'Markdown 源码模式（整篇等宽）'
              }
              disabled={Boolean(externalDoc)}
              onClick={toggleSelectedSourceMode}
            >
              <SourceModeIcon />
            </button>
          )}
          {selected && !graphOpen && (
            <NoteLayoutToggle layout={layout} onCycle={cycleNoteLayout} glyphRef={layoutIconRef} />
          )}
          <div className="nm-window-controls" role="group" aria-label="窗口控制">
            <button
              type="button"
              className="nm-icon-btn nm-window-btn"
              aria-label="最小化窗口"
              title="最小化"
              onClick={() => window.api.minimizeNotesWindow()}
            >
              <MinimizeIcon />
            </button>
            <button
              type="button"
              className="nm-icon-btn nm-window-btn"
              aria-label={windowMaximized ? '还原窗口' : '最大化窗口'}
              title={windowMaximized ? '还原' : '最大化'}
              aria-pressed={windowMaximized}
              onClick={() => void toggleWindowMaximize()}
            >
              {windowMaximized ? <RestoreIcon /> : <MaximizeIcon />}
            </button>
            <button
              type="button"
              className="nm-icon-btn nm-window-btn nm-window-btn--close"
              aria-label="关闭窗口"
              title="关闭"
              onClick={() => void closeWindow()}
            >
              <CloseIcon />
            </button>
          </div>
        </div>
      </header>

      <div className="nm-body" id="note-workspace-layout" ref={bodyRef}>
        <nav className="nm-workrail" aria-label="工作区导航">
          <div className="nm-workrail__group">
            <button
              type="button"
              className={`nm-workrail__btn${!graphOpen ? ' is-current' : ''}`}
              aria-current={!graphOpen ? 'page' : undefined}
              aria-label="笔记目录"
              title="笔记目录"
              onClick={showDirectory}
            >
              <ExplorerIcon name="panel" />
            </button>
            <button
              type="button"
              className={`nm-workrail__btn${graphOpen ? ' is-current' : ''}`}
              aria-current={graphOpen ? 'page' : undefined}
              aria-label="关系图谱"
              title="关系图谱"
              onClick={() => {
                if (!graphOpen) void openGraph()
              }}
            >
              <ExplorerIcon name="network" />
            </button>
          </div>
          <div className="nm-workrail__bottom">
            <button
              type="button"
              className="nm-workrail__btn"
              aria-label={syncLabel}
              title={syncLabel}
              aria-haspopup="dialog"
              onClick={openSyncWindow}
            >
              <SyncIcon name="cloud" size={17} />
            </button>
            <button
              type="button"
              className="nm-workrail__btn"
              aria-label={theme === 'day' ? '切换深色皮肤' : '切换浅色皮肤'}
              title={theme === 'day' ? '切换深色皮肤' : '切换浅色皮肤'}
              onClick={toggleNotesTheme}
            >
              {theme === 'day' ? <MoonIcon /> : <SunIcon />}
            </button>
            <button
              type="button"
              className="nm-workrail__btn"
              aria-label="工作区设置"
              title="工作区设置"
              aria-haspopup="dialog"
              onClick={openSettingsDialog}
            >
              <ExplorerIcon name="settings" />
            </button>
          </div>
        </nav>

        <NoteExplorer
          notes={notes}
          folderNodes={folders}
          trash={trash}
          mode={mode}
          loading={loading}
          error={error}
          hidden={focusMode || graphOpen}
          selectedId={selected?.id ?? null}
          selectedFolder={selected?.folder ?? null}
          query={query}
          searchQuery={searchingQuery}
          searching={searching}
          searchHits={searchHits}
          searchTotal={searchTotal}
          searchHasMore={searchHasMore}
          searchLoadingMore={searchLoadingMore}
          searchError={searchError}
          onLoadMoreSearch={() => void loadMoreSearch()}
          onRetrySearch={() => setSearchRetryToken((value) => value + 1)}
          defaultFolder={defaultFolder}
          autoFolder={autoFolder}
          externalTopic={externalTopic}
          {...explorerHandlers}
        />

        <main
          className="nm-main note-scrollbar-column"
          ref={mainRef}
          aria-label="笔记编辑"
          onBlurCapture={() => {
            if (dirtyRef.current) void saveNow()
          }}
        >
          {graphOpen ? (
            <NoteGraph
              graph={graph}
              loading={graphLoading}
              focusId={selected?.id ?? null}
              onOpenNote={(id) => void openGraphNote(id)}
              onClose={() => setGraphOpen(false)}
            />
          ) : selected ? (
            <>
              <div className="nm-doc-head">
                <div className="nm-doc-head__inner">
                  <textarea
                    ref={titleInputRef}
                    className="nm-title"
                    rows={1}
                    value={draftTitle}
                    readOnly={Boolean(externalDoc)}
                    title={
                      externalDoc
                        ? '外部文档标题来自文件名、正文首个标题或 frontmatter'
                        : undefined
                    }
                    aria-label="笔记标题"
                    onChange={(event) => markDirty(event.target.value, contentRef.current)}
                    onBlur={() => void saveNow()}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        event.currentTarget.blur()
                      }
                    }}
                  />
                  <div className="nm-doc-meta">
                    <span>{saveText}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTime(selected.updatedAt)}</span>
                    {!externalDoc && (
                      <>
                        <span aria-hidden="true">·</span>
                        <label className="nm-move">
                          <span>文件夹</span>
                          <select
                            value={selected.folder}
                            onChange={(event) => void moveSelected(event.target.value)}
                          >
                            <option value="">根目录</option>
                            {flatFolders.map((folder) => (
                              <option key={folder.path} value={folder.path}>
                                {`${'　'.repeat(folder.depth)}${folder.name}`}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                    <div className="nm-doc-actions" role="group" aria-label="笔记操作">
                      {!externalDoc && (
                        <button
                          type="button"
                          className="nm-delete nm-doc-action"
                          aria-label="移到回收站"
                          title="移到回收站"
                          onClick={() => void deleteSelected()}
                        >
                          <TrashIcon />
                        </button>
                      )}
                      <MarkdownQuickReference suspended={settingsOpen} />
                    </div>
                    <button
                      type="button"
                      className="nm-reveal"
                      title={
                        externalDoc
                          ? `在资源管理器中显示原文件：${externalDoc.path}`
                          : `在资源管理器中显示这篇笔记的文件：${selected.file}`
                      }
                      onClick={() => void revealCurrentInFolder()}
                    >
                      <FolderIcon />
                      在文件夹中显示
                    </button>
                  </div>
                </div>
              </div>

              {externalDoc && (
                <div className="nm-banner nm-banner--external" role="note">
                  <span className="nm-banner__path" title={externalDoc.path}>
                    外部文件 · {externalDoc.path}
                  </span>
                  <span className="nm-banner__actions">
                    <button type="button" onClick={() => void revealCurrentInFolder()}>
                      在文件夹中显示
                    </button>
                    <button type="button" onClick={() => void importExternalToVault()}>
                      导入到笔记库
                    </button>
                  </span>
                </div>
              )}

              {externalDoc && externalChanged && saveState !== 'conflict' && (
                <div className="nm-banner nm-banner--conflict" role="alert">
                  <span>外部文件已在未白之外被修改，当前编辑区尚未同步。</span>
                  <span className="nm-banner__actions">
                    <button type="button" onClick={() => void reloadSelected()}>
                      重新加载
                    </button>
                  </span>
                </div>
              )}

              {(saveState === 'conflict' || saveState === 'error') && (
                <div className={`nm-banner nm-banner--${saveState}`} role="alert">
                  <span>
                    {saveState === 'conflict'
                      ? externalDoc
                        ? '这份外部文档已在未白之外被修改，当前内容尚未保存。'
                        : '这篇笔记已在外部被修改，当前内容尚未保存。'
                      : saveError || '保存失败，请重试。'}
                  </span>
                  <span className="nm-banner__actions">
                    {saveState === 'conflict' && (
                      <button type="button" onClick={() => void reloadSelected()}>
                        重新加载
                      </button>
                    )}
                    <button type="button" onClick={() => void saveCopy()}>
                      {externalDoc ? '导入到笔记库' : '另存副本'}
                    </button>
                    {saveState === 'error' && (
                      <button type="button" onClick={() => void saveNow()}>
                        重试
                      </button>
                    )}
                  </span>
                </div>
              )}

              {sourceModeActive ? (
                <div className="note-editor note-editor--lite">
                  <div className="note-editor__lite-bar">
                    <span>
                      <b>Markdown 源码模式</b> · 整篇使用等宽字体；退出后回到纸面排版
                    </span>
                    <button
                      type="button"
                      className="note-editor__lite-switch"
                      onClick={toggleSelectedSourceMode}
                    >
                      返回纸面排版
                    </button>
                  </div>
                  <textarea
                    className="note-editor__lite-input note-scrollbar note-scrollbar--body"
                    aria-label="Markdown 源码"
                    spellCheck
                    value={draftContent}
                    onChange={(event) => markDirty(titleRef.current, event.target.value)}
                  />
                </div>
              ) : (
                <Suspense fallback={<div className="note-editor note-editor--loading" aria-hidden="true" />}>
                  <NoteEditor
                    noteId={selected.id}
                    noteTitle={draftTitle}
                    syncToken={`${selected.id}:${editorEpoch}`}
                    initialMarkdown={
                      externalDoc
                        ? toExternalEditorMarkdown(selected.content, selected.id)
                        : toEditorMarkdown(draftContent, selected)
                    }
                    onChange={(markdown) => {
                      const current = selectedRef.current
                      if (!current) return
                      const external = externalRef.current
                      const stored = external
                        ? fromExternalEditorMarkdown(markdown, external.id)
                        : toStorageMarkdown(markdown, current)
                      markDirty(titleRef.current, stored)
                    }}
                    onError={(message) => showToast(message)}
                    onReady={handleEditorReady}
                    onOpenWikilink={(target) => void openWikilinkTarget(target)}
                  />
                </Suspense>
              )}

              <footer className="nm-doc-foot">
                <div className="nm-doc-foot__inner">
                  <span>{characterCount} 字</span>
                  <button
                    type="button"
                    className="nm-doc-foot__path"
                    title={`在资源管理器中显示：${externalDoc ? externalDoc.path : selected.file}`}
                    onClick={() => void revealCurrentInFolder()}
                  >
                    <FolderIcon />
                    <span>{externalDoc ? externalDoc.path : selected.file}</span>
                  </button>
                </div>
              </footer>
            </>
          ) : (
            <div className="nm-empty">
              <p className="nm-empty__title">
                {mode === 'trash' ? '回收站' : '选择一篇笔记'}
              </p>
              <p className="nm-empty__hint">
                {mode === 'trash'
                  ? '在左侧列表中选择恢复或彻底删除。'
                  : '笔记以 Markdown 文件保存在本机，文件名跟随笔记标题，可直接用文本编辑器打开。'}
              </p>
              {mode === 'notes' && (
                <button type="button" className="nm-empty__action" onClick={() => void createNote()}>
                  <PlusIcon />
                  新建笔记
                </button>
              )}
            </div>
          )}
        </main>

        <aside
          className={`nm-outline note-scrollbar-column${layout === 'inspect' ? ' nm-inspector-shell' : ''}`}
          id="note-outline"
          data-layout-rail="right"
          hidden={graphOpen || layout === 'browse'}
        >
          {focusMode ? (
            <div className="nm-outline__inner">
              <NoteOutline
                items={outline}
                activeId={activeHeading}
                onSelect={inspectorHandlers.onOutlineSelect}
                scopeKey={selected?.id ?? ''}
              />
            </div>
          ) : selected ? (
            <NoteInspector
              note={selected}
              connections={connections}
              connectionsLoading={connectionsLoading}
              tab={inspectorTab}
              onTabChange={inspectorHandlers.onTabChange}
              outline={outline}
              activeHeading={activeHeading}
              onOutlineSelect={inspectorHandlers.onOutlineSelect}
              history={history}
              historyLoading={historyLoading}
              onOpenNote={inspectorHandlers.onOpenNote}
              onCreateLink={inspectorHandlers.onCreateLink}
              onRestoreHistory={inspectorHandlers.onRestoreHistory}
              onFilterTag={inspectorHandlers.onFilterTag}
            />
          ) : (
            <div className="nm-inspector__inner nm-inspector__placeholder">
              <div className="nm-inspector__head">
                <span className="nm-inspector__eyebrow">知识面板</span>
                <span className="nm-inspector__caption">INSPECTOR</span>
              </div>
              <p className="nm-inspector__placeholder-text">
                选择一篇笔记后，在这里查看出链、反向链接、属性与历史版本。
              </p>
            </div>
          )}
        </aside>
      </div>

      <dialog
        ref={settingsDialogRef}
        className="nm-settings-dialog"
        aria-labelledby="nm-settings-title"
        onCancel={(event) => {
          event.preventDefault()
          setSettingsOpen(false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setSettingsOpen(false)
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSettingsOpen(false)
        }}
      >
        <form
          className="nm-settings-dialog__form"
          onSubmit={(event) => {
            event.preventDefault()
            saveSettings()
          }}
        >
          <div className="nm-settings-dialog__head">
            <div>
              <p className="nm-settings-dialog__eyebrow">倾听 · NOTES</p>
              <h2 id="nm-settings-title" className="nm-settings-dialog__title">工作区设置</h2>
            </div>
            <button type="button" className="nm-icon-btn" aria-label="关闭设置" title="关闭" onClick={() => setSettingsOpen(false)}>
              <CloseIcon />
            </button>
          </div>
          <div className="nm-settings-dialog__field">
            <span>新建笔记的默认位置</span>
            <div className="nm-settings-dialog__modes" role="group" aria-label="默认位置模式">
              <button
                type="button"
                className={`nm-settings-dialog__mode${settingsAutoDraft ? ' is-active' : ''}`}
                aria-pressed={settingsAutoDraft}
                onClick={() => setSettingsAutoDraft(true)}
              >
                自动 · 沿用当前笔记目录
              </button>
              <button
                type="button"
                className={`nm-settings-dialog__mode${!settingsAutoDraft ? ' is-active' : ''}`}
                aria-pressed={!settingsAutoDraft}
                onClick={() => {
                  setSettingsAutoDraft(false)
                  settingsSelectRef.current?.focus()
                }}
              >
                指定目录 / 未分类
              </button>
            </div>
            <select
              ref={settingsSelectRef}
              className="nm-settings-dialog__select nm-default-folder__select"
              aria-label="新建笔记的默认文件夹"
              disabled={settingsAutoDraft}
              value={settingsFolderDraft}
              onChange={(event) => {
                const next = event.target.value
                setSettingsFolderDraft(next)
                setSettingsAutoDraft(false)
                // 设置对话框未打开时（例如宿主或测试直接驱动控件）立即持久化，保持旧控件语义。
                if (!settingsOpen) void changeDefaultFolder(next)
              }}
            >
              <option value="">未分类（根目录）</option>
              {settingsFolderDraft !== '' && !flatFolders.some((folder) => folder.path === settingsFolderDraft) && (
                <option value={settingsFolderDraft}>{settingsFolderDraft}</option>
              )}
              {flatFolders.map((folder) => (
                <option key={folder.path} value={folder.path}>{folder.path}</option>
              ))}
            </select>
            <p className="nm-settings-dialog__hint">
              自动：目录栏新建沿用当前笔记所在目录；磁贴入口沿用其原有默认位置。指定目录同时作用于目录栏和磁贴的新建操作，不会移动旧笔记，也不影响新建文件夹的位置。这里只设置笔记库内部目录。
            </p>
          </div>
          <div className="nm-settings-dialog__field nm-settings-dialog__field--secondary">
            <span>笔记库位置</span>
            <p className="nm-settings-dialog__path" title={data?.vaultPath ?? ''}>{data?.vaultPath ?? '读取中…'}</p>
            <div className="nm-settings-dialog__links">
              <button type="button" className="nm-settings-dialog__mode" onClick={() => void openVaultFolder()}>打开笔记库文件夹</button>
              <button type="button" className="nm-settings-dialog__mode" onClick={() => void changeVault()}>更改位置…</button>
              <button
                type="button"
                className="nm-settings-dialog__mode"
                title={mdDefault?.message ?? '把未白注册为 .md 的打开方式'}
                onClick={() => void registerAsDefaultMarkdown()}
              >
                默认打开 .md：{markdownDefaultText}
              </button>
            </div>
            {vaultError && <p className="nm-settings-dialog__error" role="alert">{vaultError}</p>}
          </div>
          <div className="nm-settings-dialog__actions">
            <button type="button" className="nm-settings-dialog__btn" onClick={() => setSettingsOpen(false)}>取消</button>
            <button type="submit" className="nm-settings-dialog__btn nm-settings-dialog__btn--save">保存设置</button>
          </div>
        </form>
      </dialog>

      <span className="nm-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      {toast && (
        <div className="nm-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}

function flattenFolders(nodes: NoteFolderNode[], depth = 0): FlatFolder[] {
  const result: FlatFolder[] = []
  for (const node of nodes) {
    result.push({ path: node.path, name: node.name, depth })
    result.push(...flattenFolders(node.children, depth + 1))
  }
  return result
}

function formatTime(value: number): string {
  const date = dayjs(value)
  const now = dayjs()
  if (date.isSame(now, 'day')) return date.format('HH:mm')
  if (date.isSame(now.subtract(1, 'day'), 'day')) return `昨天 ${date.format('HH:mm')}`
  if (date.isSame(now, 'year')) return date.format('M月D日 HH:mm')
  return date.format('YYYY年M月D日')
}

function externalToNoteRecord(doc: ExternalDocRecord): NoteRecord {
  return {
    id: doc.id,
    title: doc.title,
    folder: '',
    file: doc.path,
    excerpt: '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    hasImage: false,
    thumbnailUrl: null,
    tags: [],
    aliases: [],
    properties: {},
    content: doc.content
  }
}
function toEditorMarkdown(markdown: string, note: NoteRecord): string {
  return markdown.replace(
    /!\[([^\]]*)\]\((\.\/[^)]*?\.assets\/([^)]+?))(\s+"[^"]*")?\)/g,
    (_match, alt: string, _path: string, file: string, titlePart = '') => {
      const encoded = file
        .split('/')
        .map((part) => encodeURIComponent(part))
        .join('/')
      return `![${alt}](weibai-note://note/${encodeURIComponent(note.id)}/${encoded}${titlePart})`
    }
  )
}

function toStorageMarkdown(markdown: string, note: NoteRecord): string {
  const file = note.file.split('/').pop() ?? `${note.id}.md`
  const base = file.replace(/\.md$/i, '')
  return markdown.replace(
    /!\[([^\]]*)\]\((weibai-note:\/\/note\/[^/]+\/([^)]+?))(\s+"[^"]*")?\)/g,
    (_match, alt: string, _url: string, path: string, titlePart = '') => {
      const decoded = path
        .split('/')
        .map((part) => {
          try {
            return decodeURIComponent(part)
          } catch {
            // 非法百分号编码按原样保留，不能让一次按键把整个保存流程打断。
            return part
          }
        })
        .join('/')
      return `![${alt}](./${base}.assets/${decoded}${titlePart})`
    }
  )
}














