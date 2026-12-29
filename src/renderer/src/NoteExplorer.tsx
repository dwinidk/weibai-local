import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentPropsWithRef,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode
} from 'react'
import dayjs from 'dayjs'
import type { NoteMeta, NoteSearchHit, NoteTrashItem } from '../../shared/notes'
import {
  UNCATEGORIZED,
  buildFolderTree,
  buildMoveDestinations,
  clampFloatingPosition,
  collectFolderPaths,
  dateBasisLabels,
  displayFolderPath,
  explorerFolderPath,
  folderAncestors,
  folderKey,
  formatDayRange,
  isUncategorizedPath,
  localDay,
  matchesDateFilter,
  matchesLocalSearch,
  matchesTopicFilter,
  noDateFilter,
  noteKey,
  parseLocalDay,
  quickDayRange,
  quickRangeLabels,
  realFolderForTarget,
  sortNames,
  type ExplorerDateBasis,
  type ExplorerDateFilter,
  type ExplorerFolder,
  type MoveDestination
} from './note-explorer-model'

const glyphs = {
  write: 'M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3M9 11l.6-2.6 5.8-5.8 2 2-5.8 5.8L9 11Z',
  folder: 'M2.5 6a1.5 1.5 0 0 1 1.5-1.5h4l2 2h6A1.5 1.5 0 0 1 17.5 8v6a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 14ZM10 9v4m-2-2h4',
  collapse: 'm6 4 4 3 4-3m-8 12 4-3 4 3M4 10h12',
  filter: 'M3 5h14M5.5 10h9M8 15h4',
  more: 'M4 10h.1m5.9 0h.1m5.9 0h.1',
  search: 'M13.5 8.5a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-1.4 3.6 4.4 4.4',
  close: 'm5 5 10 10M15 5 5 15',
  chevron: 'm8 5 4.5 5L8 15',
  left: 'm12 5-4.5 5 4.5 5',
  date: 'M4 5h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm2-2v4m8-4v4M3 9h14',
  check: 'm4.5 10 3.5 3.5 7.5-7.5',
  file: 'M6 2.5h6l3 3v12H5v-15h1Zm6 0V6h3M8 10h4m-4 3h4',
  sun: 'M13.5 10a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM10 2v2m0 12v2M2 10h2m12 0h2M4.3 4.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4m-8.6 8.6-1.4 1.4',
  moon: 'M16.5 12.8A7 7 0 0 1 7.2 3.5a7 7 0 1 0 9.3 9.3Z',
  panel: 'M3 4h14v12H3zM8 4v12m3-8h3m-3 4h3',
  network: 'M5.5 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm9 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-8 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7.3 6.3l5.4 2.4m-5 4.6 5.5-2.7m-7.5-3.1.6 5',
  settings: 'M3 5h7m4 0h3M3 10h3m4 0h7M3 15h9m4 0h1M10 3v4m-4 1v4m6 1v4',
  move: 'M2.5 6a1.5 1.5 0 0 1 1.5-1.5h4l2 2h6A1.5 1.5 0 0 1 17.5 8v6a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 14ZM7.5 11h5m-2-2 2 2-2 2',
  rename: 'M4 15.8 4.8 12.7 13.7 3.8l2.6 2.6L7.4 15.3ZM12.3 5.2l2.6 2.6M4 15.8l3.5-.4',
  trash: 'M4 6.2h12M8.2 6.2V4.5h3.6v1.7M5.5 6.2l.8 9.3h7.4l.8-9.3M8.4 9v3.8m3.2-3.8v3.8'
} as const

export type ExplorerGlyph = keyof typeof glyphs

export function ExplorerIcon({ name }: { name: ExplorerGlyph }): ReactNode {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={glyphs[name]} />
    </svg>
  )
}

function CollapseToggleIcon({ expand }: { expand: boolean }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`nm-x-collapse-glyph${expand ? ' is-expand' : ''}`}
    >
      <g className="nm-x-collapse-glyph__chevron nm-x-collapse-glyph__chevron--top"><path d="m6 4 4 3 4-3" /></g>
      <g className="nm-x-collapse-glyph__chevron nm-x-collapse-glyph__chevron--bottom"><path d="m6 16 4-3 4 3" /></g>
      <path className="nm-x-collapse-glyph__line" d="M4 10h12" />
    </svg>
  )
}

function Action({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>): ReactNode {
  return <button type="button" {...props} className={`nm-x-control ${className}`} />
}

function Field({ className = '', ...props }: ComponentPropsWithRef<'input'>): ReactNode {
  return <input {...props} className={`nm-x-field ${className}`} />
}

export function ExplorerTool({ icon, label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: ExplorerGlyph; label: string }): ReactNode {
  return (
    <Action {...props} aria-label={label} title={label} className={`nm-x-tool ${className}`}>
      <ExplorerIcon name={icon} />
    </Action>
  )
}

type Panel = 'topics' | 'date' | 'more' | 'folder'
type Topic = { name: string; count: number }
type NoteMenuState = { noteId: string; left: number; top: number }
type MoveTargetState = { noteId: string; title: string; folder: string; left: number; top: number }

const NOTE_MENU_WIDTH = 172
const NOTE_MENU_HEIGHT = 132
const MOVE_PANEL_WIDTH = 284
const MOVE_PANEL_HEIGHT = 408
const ROOT_DROP_KEY = 'move-root'

function Calendar({ value, onApply, onClose }: { value: ExplorerDateFilter; onApply: (value: ExplorerDateFilter) => void; onClose: () => void }): ReactNode {
  const [basis, setBasis] = useState<ExplorerDateBasis>(value.basis)
  const [custom, setCustom] = useState(false)
  const [start, setStart] = useState(value.range?.start ?? '')
  const [end, setEnd] = useState(value.range?.end ?? '')
  const [month, setMonth] = useState(() => parseLocalDay(value.range?.start ?? localDay()))
  const today = localDay()
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const length = new Date(year, monthIndex + 1, 0).getDate()

  function pick(day: string): void {
    if (!start || end) {
      setStart(day)
      setEnd('')
      return
    }
    if (day < start) {
      setStart(day)
      setEnd(start)
    } else {
      setEnd(day)
    }
  }

  return (
    <>
      <div className="nm-x-segment" role="group" aria-label="日期口径">
        {(['created', 'updated'] as const).map((item) => (
          <Action key={item} aria-pressed={basis === item} className={`nm-x-segment__item${basis === item ? ' is-active' : ''}`} onClick={() => setBasis(item)}>
            {dateBasisLabels[item]}
          </Action>
        ))}
      </div>
      {!custom ? (
        <div className="nm-x-menu">
          {quickRangeLabels.map((label) => (
            <Action key={label} className="nm-x-menu__item" onClick={() => onApply({ basis, range: quickDayRange(label) })}>
              {label}
              {value.range?.label === label && value.basis === basis && <ExplorerIcon name="check" />}
            </Action>
          ))}
          <Action className="nm-x-menu__item" onClick={() => setCustom(true)}>
            自定义范围
            <ExplorerIcon name="chevron" />
          </Action>
          <Action className="nm-x-menu__item is-muted" onClick={() => onApply({ basis, range: null })}>不限</Action>
        </div>
      ) : (
        <div className="nm-x-calendar">
          <div className="nm-x-calendar__head">
            <ExplorerTool icon="left" label="上个月" onClick={() => setMonth(new Date(year, monthIndex - 1, 1))} />
            <span aria-live="polite" className="nm-x-calendar__month">{year} 年 {monthIndex + 1} 月</span>
            <ExplorerTool icon="chevron" label="下个月" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))} />
          </div>
          <div className="nm-x-calendar__grid">
            {['一', '二', '三', '四', '五', '六', '日'].map((day) => (
              <span key={day} className="nm-x-calendar__weekday">{day}</span>
            ))}
            {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} />)}
            {Array.from({ length }, (_, index) => {
              const day = localDay(new Date(year, monthIndex, index + 1))
              const endpoint = day === start || day === end
              const inRange = Boolean(end) && day > start && day < end
              return (
                <Action
                  key={day}
                  aria-label={`${day}${endpoint ? '，范围端点' : ''}`}
                  aria-pressed={endpoint || inRange}
                  aria-current={day === today ? 'date' : undefined}
                  className={`nm-x-calendar__day${endpoint ? ' is-endpoint' : inRange ? ' is-in-range' : day === today ? ' is-today' : ''}`}
                  onClick={() => pick(day)}
                >
                  {index + 1}
                </Action>
              )
            })}
          </div>
          <p className="nm-x-calendar__hint" aria-live="polite">
            {start ? (end ? formatDayRange(start, end) : `${start} · 请选择结束日期`) : '请选择开始日期'}
          </p>
          <div className="nm-x-popover__actions">
            <Action className="nm-x-btn" onClick={onClose}>取消</Action>
            <Action className="nm-x-btn nm-x-btn--primary" disabled={!start || !end} onClick={() => onApply({ basis, range: { start, end, label: formatDayRange(start, end) } })}>应用</Action>
          </div>
        </div>
      )}
    </>
  )
}

export interface NoteExplorerProps {
  notes: NoteMeta[]
  folderNodes: NoteFolderNodeLike[]
  trash: NoteTrashItem[]
  mode: 'notes' | 'trash'
  loading: boolean
  error: string | null
  selectedId: string | null
  selectedFolder: string | null
  query: string
  searchQuery: string
  searching: boolean
  searchHits: NoteSearchHit[] | null
  /** 后端全文命中的完整总数；null 表示当前不可用。 */
  searchTotal?: number | null
  /** 是否还有未取回的全文命中页。 */
  searchHasMore?: boolean
  searchLoadingMore?: boolean
  searchError?: string | null
  onLoadMoreSearch?: () => void
  onRetrySearch?: () => void
  defaultFolder: string
  autoFolder: boolean
  externalTopic: { name: string; token: number } | null
  hidden?: boolean
  onSearchChange: (value: string) => void
  onOpenNote: (id: string) => void
  onCreateNote: (folder: string) => void
  onCreateFolder: (path: string) => Promise<string | null>
  onOpenTrash: () => void
  onExitTrash: () => void
  onRestoreTrash: (id: string) => void
  onPurgeTrash: (item: NoteTrashItem) => void
  /** 把指定笔记移动到真实目录路径（空字符串表示根目录/未分类）。返回非空字符串表示失败原因。 */
  onMoveNote?: (id: string, folder: string) => Promise<string | null | void> | string | null | void
  /** 修改指定笔记标题。返回非空字符串表示失败原因。 */
  onRenameNote?: (id: string, title: string) => Promise<string | null | void> | string | null | void
  /** 删除笔记（移到回收站）；确认与错误提示由上层负责。 */
  onDeleteNote?: (id: string) => void | Promise<void>
}

type NoteFolderNodeLike = import('../../shared/notes').NoteFolderNode

function NoteExplorerView({
  notes,
  folderNodes,
  trash,
  mode,
  loading,
  error,
  selectedId,
  selectedFolder,
  query,
  searchQuery,
  searching,
  searchHits,
  searchTotal = null,
  searchHasMore = false,
  searchLoadingMore = false,
  searchError = null,
  onLoadMoreSearch,
  onRetrySearch,
  defaultFolder,
  autoFolder,
  externalTopic,
  hidden = false,
  onSearchChange,
  onOpenNote,
  onCreateNote,
  onCreateFolder,
  onOpenTrash,
  onExitTrash,
  onRestoreTrash,
  onPurgeTrash,
  onMoveNote,
  onRenameNote,
  onDeleteNote
}: NoteExplorerProps): ReactNode {
  const [topics, setTopics] = useState<string[]>([])
  const [anyTopic, setAnyTopic] = useState(false)
  const [date, setDate] = useState<ExplorerDateFilter>(noDateFilter)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [filteredClosed, setFilteredClosed] = useState<Set<string>>(new Set())
  const [panel, setPanel] = useState<Panel | null>(null)
  const [topicSearch, setTopicSearch] = useState('')
  const [folderName, setFolderName] = useState('')
  const [folderError, setFolderError] = useState('')
  const [optimisticFolders, setOptimisticFolders] = useState<string[]>([])
  const [rover, setRover] = useState('')
  const [focusTitle, setFocusTitle] = useState('')
  const [noteMenu, setNoteMenu] = useState<NoteMenuState | null>(null)
  const [moveTarget, setMoveTarget] = useState<MoveTargetState | null>(null)
  const [moveQuery, setMoveQuery] = useState('')
  const [moveError, setMoveError] = useState('')
  const [moveBusy, setMoveBusy] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState('')
  const [renamePending, setRenamePending] = useState(false)
  const [draggingNoteId, setDraggingNoteId] = useState<string | null>(null)
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const noteMenuRef = useRef<HTMLDivElement>(null)
  const movePanelRef = useRef<HTMLDivElement>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)
  const draggingNoteRef = useRef<{ id: string; folder: string } | null>(null)
  const renameLockRef = useRef(false)
  const trigger = useRef<HTMLElement | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const treeRef = useRef<HTMLDivElement>(null)
  const expandedInitialized = useRef(false)
  const trashMode = mode === 'trash'
  const keyword = query.trim()
  const active = !trashMode && Boolean(keyword || topics.length || date.range)
  const filterCount = topics.length + Number(Boolean(date.range))

  const baseFolderPaths = useMemo(() => collectFolderPaths(folderNodes), [folderNodes])
  const visibleFolderPaths = useMemo(() => [...new Set([...baseFolderPaths, ...optimisticFolders])], [baseFolderPaths, optimisticFolders])
  const fullTree = useMemo(() => buildFolderTree(notes, visibleFolderPaths), [notes, visibleFolderPaths])
  const topLevelPaths = useMemo(() => fullTree.map((folder) => folder.path), [fullTree])
  const moveDestinations = useMemo(() => buildMoveDestinations(fullTree), [fullTree])
  const filteredMoveDestinations = useMemo(() => {
    const needle = moveQuery.trim().toLocaleLowerCase()
    if (!needle) return moveDestinations
    return moveDestinations.filter((dest) =>
      dest.pathLabel.toLocaleLowerCase().includes(needle) || dest.name.toLocaleLowerCase().includes(needle)
    )
  }, [moveDestinations, moveQuery])
  const moveNote = useMemo(
    () => (moveTarget ? notes.find((note) => note.id === moveTarget.noteId) ?? null : null),
    [notes, moveTarget]
  )

  const topicList = useMemo((): Topic[] => {
    const counts = new Map<string, { name: string; count: number }>()
    for (const note of notes) {
      const seen = new Set<string>()
      for (const rawTag of note.tags) {
        const tag = rawTag.trim()
        if (!tag) continue
        const key = tag.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        const existing = counts.get(key)
        if (existing) existing.count += 1
        else counts.set(key, { name: tag, count: 1 })
      }
    }
    return [...counts.values()].sort((a, b) => b.count - a.count || sortNames(a.name, b.name))
  }, [notes])
  const countByTopic = useMemo(() => new Map(topicList.map((topic) => [topic.name.toLowerCase(), topic.count])), [topicList])

  const searchIds = useMemo(() => new Set((searchHits ?? []).map((hit) => hit.note.id)), [searchHits])
  const backendSettled = !searching && keyword.length > 0 && keyword === searchQuery && searchHits !== null
  // 后端搜索失败时不能用本地粗筛冒充完整结果，也不能显示成 0 条命中。
  const searchSettledError =
    !trashMode &&
    keyword.length > 0 &&
    keyword === searchQuery &&
    !searching &&
    Boolean(searchError) &&
    searchHits === null

  const matches = useMemo(() => {
    if (trashMode) return []
    return notes.filter((note) => {
      if (keyword) {
        if (searchSettledError) return false
        if (backendSettled) {
          if (!searchIds.has(note.id)) return false
        } else if (!matchesLocalSearch(note, keyword)) {
          return false
        }
      }
      if (!matchesTopicFilter(note, topics, anyTopic)) return false
      if (!matchesDateFilter(note, date)) return false
      return true
    })
  }, [notes, trashMode, keyword, backendSettled, searchSettledError, searchIds, topics, anyTopic, date])

  const branches = useMemo(
    () => (trashMode ? [] : buildFolderTree(matches, active ? [] : visibleFolderPaths)),
    [trashMode, matches, active, visibleFolderPaths]
  )

  const isOpen = (path: string): boolean => (active ? !filteredClosed.has(path) : expanded.has(path))
  const canToggleFolders = !trashMode && branches.length > 0
  const allCollapsed = canToggleFolders && branches.every((folder) => !isOpen(folder.path))

  const orderedTopics = useMemo(() => {
    const pinned = topics.map((name) => ({ name, count: countByTopic.get(name.toLowerCase()) ?? 0 }))
    const rest = topicList.filter((topic) => !topics.some((name) => name.toLowerCase() === topic.name.toLowerCase()))
    return [...pinned, ...rest]
  }, [topics, topicList, countByTopic])
  const pinnedOverflow = topics.length > 4
  const shownTopics = orderedTopics.slice(0, 5)
  const moreCount = orderedTopics.filter((topic) => !(pinnedOverflow ? topics.some((name) => name.toLowerCase() === topic.name.toLowerCase()) : shownTopics.some((shown) => shown.name === topic.name))).length
  const conditions = [
    topics.length ? topics.map((tag) => `#${tag}`).join(anyTopic ? ' / ' : ' + ') : '',
    date.range ? `${dateBasisLabels[date.basis]} ${date.range.label}` : '',
    keyword ? `「${keyword}」` : ''
  ].filter(Boolean).join(' · ')

  useEffect(() => {
    if (!externalTopic) return
    setTopics([externalTopic.name])
    setAnyTopic(false)
    setFiltersOpen(true)
    setFilteredClosed(new Set())
  }, [externalTopic])

  useLayoutEffect(() => {
    if (expandedInitialized.current || trashMode) return
    if (!notes.length && !visibleFolderPaths.length) return
    expandedInitialized.current = true
    setExpanded((previous) => new Set([...previous, ...topLevelPaths]))
  }, [notes.length, visibleFolderPaths.length, topLevelPaths, trashMode])

  useLayoutEffect(() => {
    if (trashMode || !selectedId) return
    const ancestors = folderAncestors(selectedFolder)
    if (!ancestors.length) return
    setExpanded((previous) => {
      if (ancestors.every((path) => previous.has(path))) return previous
      return new Set([...previous, ...ancestors])
    })
    setRover(noteKey(selectedId))
  }, [selectedId, selectedFolder, trashMode])

  useEffect(() => {
    setPanel(null)
    setNoteMenu(null)
    setMoveTarget(null)
    setMoveBusy(false)
    setMoveError('')
    setMoveQuery('')
    setRenamingId(null)
    setRenameError('')
    setRenamePending(false)
    renameLockRef.current = false
    draggingNoteRef.current = null
    setDraggingNoteId(null)
    setDropTargetKey(null)
    if (mode !== 'trash') return
    setTopics([])
    setAnyTopic(false)
    setDate(noDateFilter)
    setFilteredClosed(new Set())
    onSearchChange('')
  }, [mode])

  useEffect(() => {
    if (!hidden) return
    setNoteMenu(null)
    setMoveTarget(null)
    setRenamingId(null)
    setRenameError('')
    renameLockRef.current = false
    draggingNoteRef.current = null
    setDraggingNoteId(null)
    setDropTargetKey(null)
  }, [hidden])

  useEffect(() => {
    if (!renamingId) return
    if (notes.some((note) => note.id === renamingId)) return
    renameLockRef.current = false
    setRenamingId(null)
    setRenamePending(false)
    setRenameError('')
  }, [notes, renamingId])

  useEffect(() => {
    if (!moveTarget) return
    if (notes.some((note) => note.id === moveTarget.noteId)) return
    setMoveTarget(null)
    setMoveBusy(false)
    setMoveError('')
    setMoveQuery('')
  }, [notes, moveTarget])

  useLayoutEffect(() => {
    if (!panel) return
    const target = panelRef.current?.querySelector<HTMLElement>('[data-initial-focus]') ?? panelRef.current?.querySelector<HTMLElement>('button')
    target?.focus()
  }, [panel])

  useLayoutEffect(() => {
    if (!noteMenu) return
    noteMenuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true })
  }, [noteMenu])

  useLayoutEffect(() => {
    if (!renamingId) return
    renameInputRef.current?.focus()
    renameInputRef.current?.select()
  }, [renamingId])

  useLayoutEffect(() => {
    if (!moveTarget) return
    const target = movePanelRef.current?.querySelector<HTMLElement>('[data-initial-focus]')
    target?.focus({ preventScroll: true })
  }, [moveTarget])

  useEffect(() => {
    if (!panel) return
    function outside(event: PointerEvent): void {
      const target = event.target as Node
      if (!panelRef.current?.contains(target) && !trigger.current?.contains(target)) closePanel()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [panel])

  useEffect(() => {
    if (!noteMenu && !moveTarget) return
    function dismissFloating(): void {
      setNoteMenu(null)
      setMoveTarget(null)
      setMoveBusy(false)
      setMoveError('')
      setMoveQuery('')
    }
    function outside(event: PointerEvent): void {
      const target = event.target as Node
      if (noteMenu && !noteMenuRef.current?.contains(target)) setNoteMenu(null)
      if (moveTarget && !movePanelRef.current?.contains(target)) {
        setMoveTarget(null)
        setMoveBusy(false)
        setMoveError('')
        setMoveQuery('')
      }
    }
    function keydown(event: globalThis.KeyboardEvent): void {
      if (event.key !== 'Escape') return
      if (moveTarget) {
        event.preventDefault()
        const id = moveTarget.noteId
        setMoveTarget(null)
        setMoveBusy(false)
        setMoveError('')
        setMoveQuery('')
        requestAnimationFrame(() => focusKey(noteKey(id)))
      } else if (noteMenu) {
        event.preventDefault()
        const id = noteMenu.noteId
        setNoteMenu(null)
        requestAnimationFrame(() => focusKey(noteKey(id)))
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', keydown)
    window.addEventListener('resize', dismissFloating)
    window.addEventListener('blur', dismissFloating)
    const tree = treeRef.current
    tree?.addEventListener('scroll', dismissFloating, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', keydown)
      window.removeEventListener('resize', dismissFloating)
      window.removeEventListener('blur', dismissFloating)
      tree?.removeEventListener('scroll', dismissFloating)
    }
  }, [noteMenu, moveTarget])

  function closePanel(restore = true): void {
    setPanel(null)
    if (restore) trigger.current?.focus({ preventScroll: true })
  }

  function togglePanel(next: Panel, source: HTMLElement): void {
    trigger.current = source
    if (panel === next) {
      closePanel()
      return
    }
    if (next === 'topics') setTopicSearch('')
    if (next === 'folder') {
      setFolderName('')
      setFolderError('')
    }
    setPanel(next)
  }

  function changeFilters(): void {
    setFilteredClosed(new Set())
    if (treeRef.current) treeRef.current.scrollTop = 0
  }

  function clearFilters(): void {
    onSearchChange('')
    setTopics([])
    setAnyTopic(false)
    setDate(noDateFilter)
    changeFilters()
  }

  function toggleTopic(name: string): void {
    setTopics((value) => {
      const exists = value.some((item) => item.toLowerCase() === name.toLowerCase())
      return exists ? value.filter((item) => item.toLowerCase() !== name.toLowerCase()) : [...value, name]
    })
    if (topics.length === 2 && topics.some((item) => item.toLowerCase() === name.toLowerCase())) setAnyTopic(false)
    changeFilters()
  }

  function togglePath(path: string): void {
    const setter = active ? setFilteredClosed : setExpanded
    setter((previous) => {
      const next = new Set(previous)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  function collectFolderPathsFromTree(folders: ExplorerFolder[]): string[] {
    return folders.flatMap((folder) => [folder.path, ...collectFolderPathsFromTree(folder.folders)])
  }

  function toggleCollapseAll(): void {
    if (!canToggleFolders) return
    const visiblePaths = collectFolderPathsFromTree(branches)
    if (!active) {
      setExpanded(allCollapsed ? new Set(visiblePaths) : new Set())
      return
    }
    setFilteredClosed(allCollapsed ? new Set() : new Set(visiblePaths))
  }

  function createNote(): void {
    if (trashMode) {
      onExitTrash()
    }
    clearFilters()
    const folder = autoFolder ? realFolderForTarget(selectedFolder) : defaultFolder
    onCreateNote(folder)
  }

  async function createFolder(): Promise<void> {
    const name = folderName.trim()
    if (!name || /[\\/]/.test(name) || name === '.' || name === '..' || name === '未分类') {
      setFolderError('请输入有效文件夹名：不含斜线，不能为「未分类」、. 或 ..。')
      return
    }
    const parent = realFolderForTarget(selectedFolder)
    const path = parent ? `${parent}/${name}` : name
    const existing = new Set([
      ...visibleFolderPaths.map((item) => item.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')),
      ...notes.map((note) => note.folder)
    ])
    if ([...existing].some((item) => item === path || item.startsWith(`${path}/`))) {
      setFolderError('此位置已有同名文件夹。')
      return
    }
    setFolderError('')
    const errorMessage = await onCreateFolder(path)
    if (errorMessage) {
      setFolderError(errorMessage)
      return
    }
    setOptimisticFolders((value) => (value.includes(path) ? value : [...value, path]))
    setExpanded((value) => new Set([...value, ...parent.split('/').filter(Boolean).map((_, index, parts) => parts.slice(0, index + 1).join('/')), path]))
    clearFilters()
    setRover(folderKey(path))
    closePanel(false)
  }

  function closeNoteMenu(restoreFocus = false): void {
    const id = noteMenu?.noteId
    setNoteMenu(null)
    if (restoreFocus && id) requestAnimationFrame(() => focusKey(noteKey(id)))
  }

  function showNoteMenu(note: NoteMeta, x: number, y: number): void {
    setPanel(null)
    setMoveTarget(null)
    setMoveBusy(false)
    setMoveError('')
    const position = clampFloatingPosition(
      x,
      y,
      window.innerWidth,
      window.innerHeight,
      NOTE_MENU_WIDTH,
      NOTE_MENU_HEIGHT
    )
    setNoteMenu({ noteId: note.id, ...position })
  }

  function openNoteMenu(event: ReactMouseEvent<HTMLDivElement>, note: NoteMeta): void {
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX > 0 ? event.clientX : rect.left + 16
    const y = event.clientY > 0 ? event.clientY : Math.min(rect.bottom + 2, window.innerHeight - 8)
    showNoteMenu(note, x, y)
  }

  function openNoteMenuFromKeyboard(note: NoteMeta, element: HTMLElement): void {
    const rect = element.getBoundingClientRect()
    showNoteMenu(note, rect.left + 20, rect.bottom + 2)
  }

  function onNoteMenuKey(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeNoteMenu(true)
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    const items = Array.from(noteMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    if (!items.length) return
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    let next = index
    if (event.key === 'ArrowDown') next = (index + 1 + items.length) % items.length
    else if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else next = items.length - 1
    items[next]?.focus()
  }

  function beginMoveFromMenu(): void {
    if (!noteMenu) return
    const note = notes.find((item) => item.id === noteMenu.noteId)
    const anchor = noteMenu
    setNoteMenu(null)
    if (!note) return
    const position = clampFloatingPosition(
      anchor.left,
      anchor.top,
      window.innerWidth,
      window.innerHeight,
      MOVE_PANEL_WIDTH,
      MOVE_PANEL_HEIGHT
    )
    setMoveQuery('')
    setMoveError('')
    setMoveBusy(false)
    setMoveTarget({ noteId: note.id, title: note.title, folder: note.folder, ...position })
  }

  function closeMovePanel(restoreFocus = true): void {
    const id = moveTarget?.noteId
    setMoveTarget(null)
    setMoveBusy(false)
    setMoveError('')
    setMoveQuery('')
    if (restoreFocus && id) requestAnimationFrame(() => focusKey(noteKey(id)))
  }

  async function moveNoteTo(noteId: string, folder: string): Promise<string | null> {
    try {
      const result = await onMoveNote?.(noteId, folder)
      return typeof result === 'string' ? result : null
    } catch (err) {
      return err instanceof Error ? err.message : '移动笔记失败'
    }
  }

  async function submitMove(destination: MoveDestination): Promise<void> {
    if (!moveTarget || moveBusy) return
    const currentFolder = realFolderForTarget((moveNote ?? moveTarget).folder)
    if (currentFolder === destination.path) return
    setMoveError('')
    setMoveBusy(true)
    const error = await moveNoteTo(moveTarget.noteId, destination.path)
    if (error) {
      setMoveError(error)
      setMoveBusy(false)
      return
    }
    closeMovePanel(true)
  }

  function onMoveListKey(event: KeyboardEvent<HTMLDivElement>): void {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const items = Array.from(
      movePanelRef.current?.querySelectorAll<HTMLButtonElement>('.nm-x-move-panel__item:not(:disabled)') ?? []
    )
    if (!items.length) return
    event.preventDefault()
    event.stopPropagation()
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    let next = index
    if (event.key === 'ArrowDown') next = (index + 1 + items.length) % items.length
    else if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else next = items.length - 1
    items[next]?.focus()
  }

  function beginRenameFromMenu(): void {
    if (!noteMenu) return
    const note = notes.find((item) => item.id === noteMenu.noteId)
    setNoteMenu(null)
    if (!note) return
    renameLockRef.current = false
    setRenameError('')
    setRenamePending(false)
    setRenameValue(note.title || '')
    setRenamingId(note.id)
  }

  function cancelRename(noteId?: string): void {
    renameLockRef.current = true
    const restoredId = noteId ?? renamingId
    setRenamingId(null)
    setRenamePending(false)
    setRenameError('')
    requestAnimationFrame(() => {
      renameLockRef.current = false
      if (restoredId) focusKey(noteKey(restoredId))
    })
  }

  async function commitRename(noteId: string, rawValue: string, fromBlur: boolean): Promise<void> {
    if (renameLockRef.current) return
    const note = notes.find((item) => item.id === noteId)
    if (!note) {
      cancelRename(noteId)
      return
    }
    const title = rawValue.replace(/[\r\n]+/g, ' ').trim()
    if (!title) {
      if (fromBlur) {
        cancelRename(noteId)
        return
      }
      setRenameError('笔记名称不能为空')
      requestAnimationFrame(() => {
        renameInputRef.current?.focus()
        renameInputRef.current?.select()
      })
      return
    }
    if (title === (note.title || '')) {
      cancelRename(noteId)
      return
    }
    renameLockRef.current = true
    setRenamePending(true)
    setRenameError('')
    let error: string | null = null
    try {
      const result = await onRenameNote?.(noteId, title)
      if (typeof result === 'string') error = result
    } catch (err) {
      error = err instanceof Error ? err.message : '改名失败'
    }
    if (error) {
      renameLockRef.current = false
      setRenamePending(false)
      setRenameError(error)
      if (!fromBlur) {
        requestAnimationFrame(() => {
          renameInputRef.current?.focus()
          renameInputRef.current?.select()
        })
      }
      return
    }
    setRenamePending(false)
    setRenameError('')
    setRenamingId(null)
    setRover(noteKey(noteId))
    requestAnimationFrame(() => {
      renameLockRef.current = false
      focusKey(noteKey(noteId))
    })
  }

  function deleteFromMenu(): void {
    if (!noteMenu) return
    const id = noteMenu.noteId
    setNoteMenu(null)
    requestAnimationFrame(() => focusKey(noteKey(id)))
    void onDeleteNote?.(id)
  }

  function endDrag(): void {
    draggingNoteRef.current = null
    setDraggingNoteId(null)
    setDropTargetKey(null)
  }

  function startNoteDrag(event: ReactDragEvent<HTMLDivElement>, note: NoteMeta): void {
    if (trashMode || renamingId === note.id) {
      event.preventDefault()
      return
    }
    draggingNoteRef.current = { id: note.id, folder: note.folder }
    setDraggingNoteId(note.id)
    setDropTargetKey(null)
    setNoteMenu(null)
    setMoveTarget(null)
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', note.id)
      try {
        event.dataTransfer.setData('application/x-weibai-note', note.id)
      } catch {
        // 某些测试环境只提供最小 DataTransfer 实现。
      }
    }
  }

  function dragOverFolder(event: ReactDragEvent<HTMLDivElement>, folder: ExplorerFolder): void {
    const drag = draggingNoteRef.current
    if (!drag) return
    const destination = realFolderForTarget(folder.path)
    if (realFolderForTarget(drag.folder) === destination) {
      if (dropTargetKey) setDropTargetKey(null)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    const key = folderKey(folder.path)
    if (dropTargetKey !== key) setDropTargetKey(key)
  }

  function dragLeaveFolder(event: ReactDragEvent<HTMLDivElement>, key: string): void {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    if (dropTargetKey === key) setDropTargetKey(null)
  }

  function dropOnFolder(event: ReactDragEvent<HTMLDivElement>, folder: ExplorerFolder): void {
    const drag = draggingNoteRef.current
    if (!drag) return
    event.preventDefault()
    event.stopPropagation()
    const destination = realFolderForTarget(folder.path)
    endDrag()
    if (realFolderForTarget(drag.folder) === destination) return
    void moveNoteTo(drag.id, destination)
  }

  function dragOverRoot(event: ReactDragEvent<HTMLDivElement>): void {
    const drag = draggingNoteRef.current
    if (!drag) return
    if (realFolderForTarget(drag.folder) === '') {
      if (dropTargetKey) setDropTargetKey(null)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    if (dropTargetKey !== ROOT_DROP_KEY) setDropTargetKey(ROOT_DROP_KEY)
  }

  function dragLeaveRoot(event: ReactDragEvent<HTMLDivElement>): void {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    if (dropTargetKey === ROOT_DROP_KEY) setDropTargetKey(null)
  }

  function dropOnRoot(event: ReactDragEvent<HTMLDivElement>): void {
    const drag = draggingNoteRef.current
    if (!drag) return
    event.preventDefault()
    event.stopPropagation()
    endDrag()
    if (realFolderForTarget(drag.folder) === '') return
    void moveNoteTo(drag.id, '')
  }

  function visibleKeys(folders: ExplorerFolder[]): string[] {
    return folders.flatMap((folder) => [
      folderKey(folder.path),
      ...(isOpen(folder.path) ? [...visibleKeys(folder.folders), ...folder.notes.map((note) => noteKey(note.id))] : [])
    ])
  }
  const keys = visibleKeys(branches)
  const tabStop = keys.includes(rover) ? rover : keys[0]

  function focusKey(id?: string): void {
    if (!id) return
    Array.from(treeRef.current?.querySelectorAll<HTMLElement>('[data-tree-key]') ?? [])
      .find((element) => element.dataset.treeKey === id)
      ?.focus()
  }

  function onTreeKey(event: KeyboardEvent<HTMLDivElement>, id: string, parent: string, folder?: ExplorerFolder): void {
    if (event.target !== event.currentTarget) return
    const index = keys.indexOf(id)
    let action: (() => void) | undefined
    switch (event.key) {
      case 'ArrowDown': action = () => focusKey(keys[index + 1]); break
      case 'ArrowUp': action = () => focusKey(keys[index - 1]); break
      case 'Home': action = () => focusKey(keys[0]); break
      case 'End': action = () => focusKey(keys.at(-1)); break
      case 'ArrowRight':
        if (folder) {
          action = () => isOpen(folder.path)
            ? focusKey(folder.folders.length ? folderKey(folder.folders[0]!.path) : folder.notes.length ? noteKey(folder.notes[0]!.id) : undefined)
            : togglePath(folder.path)
        }
        break
      case 'ArrowLeft':
        action = () => (folder && isOpen(folder.path) ? togglePath(folder.path) : focusKey(parent))
        break
      case 'Enter':
      case ' ':
        action = () => (folder ? togglePath(folder.path) : onOpenNote(id.slice(5)))
        break
      default:
        break
    }
    if (action) {
      event.preventDefault()
      event.stopPropagation()
      action()
    }
  }

  function leaf(note: NoteMeta, parent: string, level: number): ReactNode {
    const id = noteKey(note.id)
    const currentNote = selectedId === note.id
    const renaming = renamingId === note.id
    const dragging = draggingNoteId === note.id
    return (
      <div
        key={id}
        data-tree-key={id}
        role="treeitem"
        aria-level={level}
        aria-current={currentNote ? 'true' : undefined}
        aria-label={note.title}
        aria-selected={currentNote}
        tabIndex={tabStop === id ? 0 : -1}
        title={renaming ? undefined : note.title}
        draggable={!trashMode && !renaming}
        className={`nm-note nm-x-leaf${currentNote ? ' is-current' : ''}${renaming ? ' is-renaming' : ''}${dragging ? ' is-dragging' : ''}`}
        onFocus={(event) => {
          if (event.target === event.currentTarget) {
            setRover(id)
            setFocusTitle(event.currentTarget.matches(':focus-visible') ? note.title : '')
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            event.stopPropagation()
            openNoteMenuFromKeyboard(note, event.currentTarget)
            return
          }
          onTreeKey(event, id, parent)
        }}
        onContextMenu={(event) => openNoteMenu(event, note)}
        onDragStart={(event) => startNoteDrag(event, note)}
        onDragEnd={endDrag}
        onClick={(event) => {
          if (renaming) return
          event.currentTarget.focus({ preventScroll: true })
          onOpenNote(note.id)
        }}
      >
        <span aria-hidden="true" className="nm-x-chevron-space" />
        {renaming ? (
          <input
            ref={renameInputRef}
            className={`nm-x-rename-input${renameError ? ' is-invalid' : ''}`}
            aria-label="笔记新名称"
            aria-invalid={renameError ? true : undefined}
            title={renameError || '回车确认，Esc 取消'}
            value={renameValue}
            disabled={renamePending}
            spellCheck={false}
            onChange={(event) => {
              setRenameValue(event.target.value)
              if (renameError) setRenameError('')
            }}
            onClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onBlur={(event) => void commitRename(note.id, event.currentTarget.value, true)}
            onKeyDown={(event) => {
              event.stopPropagation()
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Enter') {
                event.preventDefault()
                void commitRename(note.id, event.currentTarget.value, false)
              } else if (event.key === 'Escape') {
                event.preventDefault()
                cancelRename(note.id)
              }
            }}
          />
        ) : (
          <span className="nm-x-leaf__title">{note.title || '无标题'}</span>
        )}
      </div>
    )
  }

  function branch(folder: ExplorerFolder, parent = '', level = 1): ReactNode {
    const id = folderKey(folder.path)
    const open = isOpen(folder.path)
    const dropTarget = dropTargetKey === id
    return (
      <div
        key={id}
        data-tree-key={id}
        role="treeitem"
        aria-label={`${folder.name}，${folder.count} 篇`}
        aria-level={level}
        aria-expanded={open}
        tabIndex={tabStop === id ? 0 : -1}
        className="nm-x-branch"
        onFocus={(event) => {
          if (event.target === event.currentTarget) {
            setRover(id)
            setFocusTitle('')
          }
        }}
        onKeyDown={(event) => onTreeKey(event, id, parent, folder)}
      >
        <div
          className={`nm-x-row nm-x-folder-row${isUncategorizedPath(folder.path) ? ' is-uncategorized' : ''}${dropTarget ? ' is-drop-target' : ''}`}
          title={dropTarget ? `移动到 ${folder.name}` : folder.name}
          onDragOver={(event) => dragOverFolder(event, folder)}
          onDragLeave={(event) => dragLeaveFolder(event, id)}
          onDrop={(event) => dropOnFolder(event, folder)}
          onClick={(event) => {
            event.currentTarget.parentElement?.focus({ preventScroll: true })
            togglePath(folder.path)
          }}
        >
          <span className={`nm-x-chevron${open ? ' is-open' : ''}`}><ExplorerIcon name="chevron" /></span>
          <span className="nm-x-folder-row__name">{folder.name}</span>
          <span className="nm-x-folder-row__count">{folder.count}</span>
        </div>
        {open && (folder.folders.length > 0 || folder.notes.length > 0) && (
          <div role="group" className="nm-x-group">
            {folder.folders.map((child) => branch(child, id, level + 1))}
            {folder.notes.map((note) => leaf(note, id, level + 1))}
          </div>
        )}
      </div>
    )
  }

  function topicChip(topic: Topic, wide = false): ReactNode {
    const selected = topics.some((name) => name.toLowerCase() === topic.name.toLowerCase())
    return (
      <Action
        key={topic.name}
        aria-pressed={selected}
        aria-label={`话题 ${topic.name}，${topic.count} 篇`}
        title={`#${topic.name} · ${topic.count} 篇`}
        onClick={() => toggleTopic(topic.name)}
        className={`nm-x-topic${wide ? ' is-wide' : ''}${selected ? ' is-selected' : ''}`}
      >
        <span className="nm-x-topic__name">#{topic.name}</span>
        <span className="nm-x-topic__count">{topic.count}</span>
        {selected && wide && <ExplorerIcon name="check" />}
      </Action>
    )
  }

  function popover(name: Panel, label: string, children: ReactNode): ReactNode {
    return panel === name ? (
      <div
        ref={panelRef}
        role="dialog"
        aria-label={label}
        id={`nm-explorer-${name}`}
        className="nm-x-popover note-scrollbar"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            closePanel()
          }
        }}
      >
        {children}
      </div>
    ) : null
  }

  const trashLabel = (value: number): string => dayjs(value).format('M月D日 HH:mm')
  const isEmptyLibrary = !loading && !error && notes.length === 0
  const showNoMatches = !trashMode && !loading && !error && matches.length === 0 && (active || notes.length > 0)
  const showInitialEmpty = !trashMode && isEmptyLibrary && !active

  return (
    <div className="nm-explorer" hidden={hidden}>
      <div className="nm-explorer__top">
        <div className="nm-explorer__toolbar">
          <div className="nm-explorer__brand">
            <span aria-hidden="true" className="nm-explorer__brand-dot" />
            <span>倾听</span>
            <span className="nm-explorer__brand-muted">· NOTES</span>
          </div>
          <div className="nm-explorer__tools">
            <ExplorerTool icon="write" label={trashMode ? '新建笔记（返回笔记库）' : '新建笔记'} onClick={createNote} className="nm-new nm-x-tool--primary" />
            <Action
              aria-label={`${filtersOpen ? '隐藏筛选' : '显示筛选'}${filterCount ? `，${filterCount} 项条件已启用` : ''}`}
              title={filtersOpen ? '隐藏筛选' : '显示筛选'}
              aria-expanded={filtersOpen}
              aria-controls="nm-explorer-filters"
              onClick={() => {
                setFiltersOpen(!filtersOpen)
                if (panel === 'topics' || panel === 'date') closePanel(false)
              }}
              className={`nm-x-tool nm-x-tool--filter${filtersOpen ? ' is-active' : ''}`}
            >
              <ExplorerIcon name="filter" />
              {filterCount > 0 && <span aria-hidden="true" className="nm-x-tool__badge">{filterCount}</span>}
            </Action>
            <Action
              aria-label={allCollapsed ? '展开全部' : '折叠全部'}
              title={allCollapsed ? '展开全部' : '折叠全部'}
              disabled={!canToggleFolders}
              onClick={toggleCollapseAll}
              className={`nm-x-tool nm-x-tool--collapse${allCollapsed ? ' is-expand' : ''}`}
            >
              <CollapseToggleIcon expand={allCollapsed} />
            </Action>
            <ExplorerTool
              icon="more"
              label="更多操作"
              aria-haspopup="dialog"
              aria-expanded={panel === 'more'}
              onClick={(event) => togglePanel('more', event.currentTarget)}
              className="nm-x-tool--more"
            />
          </div>
          {popover('more', '更多操作', (
            <div className="nm-x-menu">
              <Action data-initial-focus className="nm-x-menu__item" onClick={() => { closePanel(false); if (trashMode) onExitTrash(); else onOpenTrash() }}>
                {trashMode ? '返回笔记库' : '回收站'}
              </Action>
              <Action disabled className="nm-x-menu__item nm-x-menu__item--disabled">导入笔记 <span className="nm-x-mono">即将推出</span></Action>
            </div>
          ))}
        </div>

        {!trashMode && (
          <div className="nm-explorer__search">
            <span className="nm-explorer__search-icon"><ExplorerIcon name="search" /></span>
            <Field
              ref={searchInput}
              type="search"
              aria-label="搜索笔记"
              placeholder="搜索笔记…"
              value={query}
              onChange={(event) => {
                onSearchChange(event.target.value)
                changeFilters()
              }}
              className="nm-explorer__search-input"
            />
            {query && (
              <ExplorerTool
                icon="close"
                label="清除搜索"
                onClick={() => {
                  onSearchChange('')
                  changeFilters()
                  searchInput.current?.focus()
                }}
                className="nm-explorer__search-clear"
              />
            )}
          </div>
        )}

        {!trashMode && (
          <div id="nm-explorer-filters" className="nm-explorer__filters" hidden={!filtersOpen}>
            <div className="nm-x-filter-grid">
              <span className="nm-x-filter-label">话题</span>
              <div className="nm-x-filter-values">
                {pinnedOverflow ? (
                  <div className="nm-x-pinned note-scrollbar" aria-label="已选话题">
                    {topics.map((name) => topicChip({ name, count: countByTopic.get(name.toLowerCase()) ?? 0 }))}
                  </div>
                ) : (
                  <div className="nm-x-topic-grid">
                    {shownTopics.map((topic) => topicChip(topic))}
                    {moreCount > 0 && (
                      <Action
                        className="nm-x-topic-more"
                        aria-haspopup="dialog"
                        aria-expanded={panel === 'topics'}
                        onClick={(event) => togglePanel('topics', event.currentTarget)}
                      >
                        更多 <span className="nm-x-mono">+{moreCount}</span>
                      </Action>
                    )}
                  </div>
                )}
                {pinnedOverflow && moreCount > 0 && (
                  <Action className="nm-x-topic-more" aria-haspopup="dialog" aria-expanded={panel === 'topics'} onClick={(event) => togglePanel('topics', event.currentTarget)}>
                    更多 <span className="nm-x-mono">+{moreCount}</span>
                  </Action>
                )}
                {!orderedTopics.length && <span className="nm-x-filter-empty">没有话题</span>}
                {topics.length >= 2 && (
                  <div className="nm-x-logic" role="group" aria-label="话题匹配规则">
                    {[false, true].map((any) => (
                      <Action
                        key={String(any)}
                        aria-pressed={anyTopic === any}
                        className={`nm-x-logic__item${anyTopic === any ? ' is-active' : ''}`}
                        onClick={() => { setAnyTopic(any); changeFilters() }}
                      >
                        {any ? '任一话题' : '全部话题'}
                      </Action>
                    ))}
                  </div>
                )}
              </div>

              <span className="nm-x-filter-label">日期</span>
              <div className="nm-x-date-row">
                <Action
                  aria-haspopup="dialog"
                  aria-expanded={panel === 'date'}
                  onClick={(event) => togglePanel('date', event.currentTarget)}
                  className={`nm-x-date-trigger${date.range ? ' is-active' : ''}`}
                >
                  <span className="nm-x-date-trigger__icon"><ExplorerIcon name="date" /></span>
                  <span>{date.range ? `${date.basis === 'created' ? '创建' : '更新'} · ${date.range.label}` : '全部日期'}</span>
                </Action>
                {date.range && (
                  <ExplorerTool icon="close" label="清除日期" className="nm-x-date-clear" onClick={() => { setDate({ ...date, range: null }); changeFilters() }} />
                )}
              </div>
            </div>

            {popover('topics', '全部话题', (
              <>
                <p className="nm-x-popover__title">全部话题 <span className="nm-x-mono nm-x-popover__count">{topicList.length} 项</span></p>
                <Field
                  data-initial-focus
                  aria-label="搜索话题"
                  value={topicSearch}
                  onChange={(event) => setTopicSearch(event.target.value)}
                  className="nm-x-popover__search"
                  placeholder="搜索话题…"
                />
                <div className="nm-x-topic-list note-scrollbar">
                  {orderedTopics
                    .filter((topic) => topic.name.toLowerCase().includes(topicSearch.trim().toLowerCase()))
                    .map((topic) => topicChip(topic, true))}
                  {topicSearch.trim() && !orderedTopics.some((topic) => topic.name.toLowerCase().includes(topicSearch.trim().toLowerCase())) && (
                    <p className="nm-x-popover__empty">没有匹配的话题</p>
                  )}
                </div>
                <div className="nm-x-popover__footer">
                  <Action className="nm-x-btn" onClick={() => closePanel()}>完成</Action>
                </div>
              </>
            ))}
            {popover('date', '日期筛选', (
              <Calendar value={date} onClose={() => closePanel()} onApply={(value) => { setDate(value); changeFilters(); closePanel() }} />
            ))}
          </div>
        )}
      </div>

      {active && !searchSettledError && (
        <div className="nm-explorer__resultbar">
          <span aria-live="polite" className="nm-x-mono">
            {keyword && backendSettled && searchHasMore
              ? `筛选结果 · 已加载页内 ${matches.length} 篇 · 全文命中 ${searchTotal ?? 0} 篇（已取 ${searchHits?.length ?? 0} 篇）`
              : `筛选结果 · ${matches.length} 篇`}
          </span>
          <Action onClick={clearFilters} className="nm-explorer__clear">清除全部</Action>
        </div>
      )}

      <div className="nm-explorer__titlebar">
        <span className="nm-explorer__title-label">{trashMode ? '回收站' : '目录'}</span>
        <div className="nm-explorer__title-actions">
          <span className="nm-x-mono">
            {active
              ? searchSettledError
                ? '搜索失败'
                : keyword && backendSettled && searchHasMore
                  ? `已取 ${searchHits?.length ?? 0} / 全文 ${searchTotal ?? 0}`
                  : '命中计数'
              : trashMode
                ? `${trash.length} 项`
                : `${notes.length} 篇笔记`}
          </span>
          {!trashMode && (
            <ExplorerTool
              icon="folder"
              label="新建文件夹"
              aria-haspopup="dialog"
              aria-expanded={panel === 'folder'}
              onClick={(event) => togglePanel('folder', event.currentTarget)}
              className="nm-explorer__new-folder"
            />
          )}
        </div>
        {!trashMode && popover('folder', '新建文件夹', (
          <form className="nm-x-folder-form" onSubmit={(event) => { event.preventDefault(); void createFolder() }}>
            <p className="nm-x-popover__title">新建文件夹</p>
            <p className="nm-x-popover__hint">位置：{displayFolderPath(realFolderForTarget(selectedFolder)) || '笔记库根目录'}</p>
            <Field
              data-initial-focus
              aria-label="文件夹名称"
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
              className="nm-x-popover__search"
              placeholder="文件夹名称"
            />
            {folderError && <p className="nm-x-form-error" role="alert">{folderError}</p>}
            <div className="nm-x-popover__actions">
              <Action className="nm-x-btn" onClick={() => closePanel()}>取消</Action>
              <Action type="submit" className="nm-x-btn nm-x-btn--primary">创建</Action>
            </div>
          </form>
        ))}
      </div>

      <div
        ref={treeRef}
        className="nm-explorer__tree note-scrollbar note-scrollbar--list"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusTitle('')
        }}
      >
        {trashMode ? (
          trash.length === 0 ? (
            <div className="nm-explorer__empty">
              <span className="nm-explorer__empty-icon"><ExplorerIcon name="file" /></span>
              <p>回收站为空</p>
            </div>
          ) : (
            <ul className="nm-x-trash-list">
              {trash.map((item) => (
                <li key={item.file} className="nm-x-trash-item">
                  <span className="nm-x-trash-item__title">{item.title}</span>
                  <span className="nm-x-trash-item__meta">{displayFolderPath(item.folder) || '根目录'} · {trashLabel(item.deletedAt)}</span>
                  <span className="nm-x-trash-item__actions">
                    <Action className="nm-x-trash-btn" onClick={() => onRestoreTrash(item.id)}>恢复</Action>
                    <Action className="nm-x-trash-btn is-danger" onClick={() => onPurgeTrash(item)}>彻底删除</Action>
                  </span>
                </li>
              ))}
            </ul>
          )
        ) : error ? (
          <div className="nm-explorer__empty"><p>{error}</p></div>
        ) : loading && notes.length === 0 ? (
          <div className="nm-explorer__empty"><p>正在读取…</p></div>
        ) : searchSettledError ? (
          <div className="nm-explorer__empty nm-explorer__search-error" role="alert">
            <span className="nm-explorer__empty-icon"><ExplorerIcon name="search" /></span>
            <p className="nm-explorer__empty-title">搜索失败</p>
            <p className="nm-explorer__empty-desc">{searchError}</p>
            {onRetrySearch && (
              <Action className="nm-explorer__empty-clear" onClick={onRetrySearch}>重试搜索</Action>
            )}
          </div>
        ) : branches.length > 0 ? (
          <div role="tree" aria-label="笔记目录" className="nm-x-tree">
            {draggingNoteId && (
              <div
                className={`nm-x-root-drop${dropTargetKey === ROOT_DROP_KEY ? ' is-drop-target' : ''}`}
                aria-hidden="true"
                onDragOver={dragOverRoot}
                onDragLeave={dragLeaveRoot}
                onDrop={dropOnRoot}
              >
                移到未分类（根目录）
              </div>
            )}
            {branches.map((folder) => branch(folder))}
          </div>
        ) : (active || showNoMatches) && keyword && (searching || searchHits === null) && !loading ? (
          <div className="nm-explorer__empty"><p>正在搜索…</p></div>
        ) : showNoMatches && active ? (
          <div className="nm-explorer__empty">
            <span className="nm-explorer__empty-icon"><ExplorerIcon name="search" /></span>
            <p className="nm-explorer__empty-title">
              {searchHasMore
                ? '已加载的结果里没有同时满足这些条件的笔记'
                : '没有同时满足这些条件的笔记'}
            </p>
            <p className="nm-explorer__empty-desc">{conditions}</p>
            <Action className="nm-explorer__empty-clear" onClick={clearFilters}>清除全部</Action>
          </div>
        ) : showNoMatches && !active ? (
          <div className="nm-explorer__empty"><p>没有匹配的笔记</p></div>
        ) : showInitialEmpty ? (
          <div className="nm-explorer__empty">
            <span className="nm-explorer__empty-icon"><ExplorerIcon name="file" /></span>
            <p className="nm-explorer__empty-title">还没有笔记</p>
            <Action className="nm-x-btn nm-x-btn--primary" onClick={createNote}>写一条</Action>
          </div>
        ) : null}
        {!trashMode && keyword && backendSettled && searchHasMore && (
          <div className="nm-explorer__search-foot">
            <span className="nm-x-mono" aria-live="polite">
              {searchError
                ? `加载更多失败：${searchError}`
                : `已显示 ${searchHits?.length ?? 0} / 共 ${searchTotal ?? 0} 篇`}
            </span>
            <Action
              className="nm-explorer__search-more"
              disabled={searchLoadingMore}
              onClick={() => onLoadMoreSearch?.()}
            >
              {searchLoadingMore ? '正在加载…' : searchError ? '重试加载更多' : '加载更多'}
            </Action>
          </div>
        )}
      </div>

      <div className="nm-explorer__foot" title={focusTitle || undefined}>
        {focusTitle ? (
          <span className="nm-explorer__foot-title">{focusTitle}</span>
        ) : (
          <span>{trashMode ? '回收站内计数' : '笔记库计数'}<span className="nm-explorer__foot-sep">·</span>{active ? '目录显示命中数' : '目录递归计数'}</span>
        )}
      </div>

      {noteMenu && (
        <div
          ref={noteMenuRef}
          role="menu"
          aria-label="笔记操作"
          className="nm-x-note-menu"
          style={{ left: noteMenu.left, top: noteMenu.top }}
          onKeyDown={onNoteMenuKey}
          onContextMenu={(event) => event.preventDefault()}
        >
          <Action role="menuitem" className="nm-x-note-menu__item" onClick={beginMoveFromMenu}>
            <span className="nm-x-note-menu__icon"><ExplorerIcon name="move" /></span>
            <span>移动</span>
          </Action>
          <Action role="menuitem" className="nm-x-note-menu__item" onClick={beginRenameFromMenu}>
            <span className="nm-x-note-menu__icon"><ExplorerIcon name="rename" /></span>
            <span>改名</span>
          </Action>
          <Action role="menuitem" className="nm-x-note-menu__item is-danger" onClick={deleteFromMenu}>
            <span className="nm-x-note-menu__icon"><ExplorerIcon name="trash" /></span>
            <span>删除</span>
          </Action>
        </div>
      )}

      {moveTarget && (
        <div
          ref={movePanelRef}
          role="dialog"
          aria-label="移动笔记"
          className="nm-x-move-panel"
          style={{ left: moveTarget.left, top: moveTarget.top }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            event.stopPropagation()
            closeMovePanel(true)
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          <div className="nm-x-move-panel__head">
            <div className="nm-x-move-panel__heading">
              <p className="nm-x-move-panel__eyebrow">移动笔记</p>
              <p className="nm-x-move-panel__note" title={moveNote?.title || moveTarget.title}>
                {moveNote?.title || moveTarget.title || '无标题'}
              </p>
            </div>
            <ExplorerTool icon="close" label="关闭移动" onClick={() => closeMovePanel(true)} />
          </div>
          <Field
            data-initial-focus
            type="search"
            aria-label="筛选目标目录"
            placeholder="筛选目录…"
            value={moveQuery}
            onChange={(event) => setMoveQuery(event.target.value)}
            onContextMenu={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowDown') return
              event.preventDefault()
              event.stopPropagation()
              movePanelRef.current?.querySelector<HTMLButtonElement>('.nm-x-move-panel__item:not(:disabled)')?.focus()
            }}
            className="nm-x-move-panel__search"
          />
          <div
            className="nm-x-move-panel__list note-scrollbar"
            role="group"
            aria-label="目标目录"
            onKeyDown={onMoveListKey}
          >
            {filteredMoveDestinations.map((dest) => {
              const currentFolder = realFolderForTarget((moveNote ?? moveTarget).folder)
              const current = currentFolder === dest.path
              return (
                <button
                  key={dest.path || '__root__'}
                  type="button"
                  data-move-path={dest.path || '__root__'}
                  className={`nm-x-move-panel__item${current ? ' is-current' : ''}`}
                  disabled={current || moveBusy}
                  aria-current={current ? 'true' : undefined}
                  title={dest.pathLabel}
                  onClick={() => void submitMove(dest)}
                >
                  <span className="nm-x-move-panel__icon"><ExplorerIcon name={current ? 'check' : 'folder'} /></span>
                  <span
                    className="nm-x-move-panel__name"
                    style={dest.depth ? { paddingLeft: `${dest.depth * 12}px` } : undefined}
                  >
                    {dest.name}
                  </span>
                  {dest.isRoot && !current && <span className="nm-x-move-panel__badge">根目录</span>}
                  {current && <span className="nm-x-move-panel__badge">当前位置</span>}
                </button>
              )
            })}
            {!filteredMoveDestinations.length && (
              <p className="nm-x-move-panel__empty">没有匹配的目录</p>
            )}
          </div>
          {moveError && <p className="nm-x-move-panel__error" role="alert">{moveError}</p>}
          <div className="nm-x-move-panel__foot">
            <span className="nm-x-move-panel__hint">选择目录后立即移动</span>
            <Action className="nm-x-btn" disabled={moveBusy} onClick={() => closeMovePanel(true)}>取消</Action>
          </div>
        </div>
      )}
    </div>
  )
}

export default memo(NoteExplorerView)

// 供外部类型对齐，避免重复声明文件夹节点类型。
export type { NoteFolderNode } from '../../shared/notes'
// 保留给样式/调试使用的常量引用，确保模型改动不会误删未分类语义。
export const localExplorerConstants = { UNCATEGORIZED, explorerFolderPath }


