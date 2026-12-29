import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement
} from 'react'
import { calcProgress, groupDayTodos } from '../../shared/derive'
import { FocusGame, type FocusMode } from '../../shared/focus-game-ui'
import type { FocusStealthSignal } from '../../shared/focus-stealth'
import { mcpStatusText } from '../../shared/mcp-presentation'
import {
  WORKSPACE_MODULE_LABELS,
  nextWorkspaceModule,
  type WorkspaceModule
} from '../../shared/module-cycle'
import type { Todo, TodoStatus } from '../../shared/todo'
import type { HomeView, ShellState, Skin } from '../../shared/types'
import { presentUpdateState } from '../../shared/update'
import AppMenu from './AppMenu'
import DayEmpty from './DayEmpty'
import DayList from './DayList'
import McpOverlay, { type McpView } from './McpOverlay'
import MiniCalendar from './MiniCalendar'
import MonthView from './MonthView'
import NotesView from './NotesView'
import SearchPanel from './SearchPanel'
import SimpleTodoList from './SimpleTodoList'
import TodoComposer from './TodoComposer'
import TodoPanel from './TodoPanel'
import ViewToolbar from './ViewToolbar'
import WeekStrip from './WeekStrip'
import {
  BrandMark,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MinimizeIcon,
  MoonIcon,
  MoreIcon,
  PlusIcon,
  SunIcon,
  UpdateIcon
} from './icons'
import { useDayTodos } from './useDayTodos'
import { useMcpState } from './useMcpState'
import { useMonthTodos } from './useMonthTodos'
import { useTheme } from './useTheme'
import { useTileDrag } from './useTileDrag'
import { useUpdateState } from './useUpdateState'
import { useViewTodos } from './useViewTodos'
import UpdateOverlay from './UpdateOverlay'
import { FocusStealthMark } from './FocusStealthMark'
import { SyncIcon } from './SyncIcon'
import { syncButtonLabel, useSyncState } from './useSyncState'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const DEFAULT_SHELL: ShellState = { mode: 'collapsed', edge: 'right', offsetRatio: 0.35 }
const EXPAND_ANIMATION_MS = 440
const PANEL_DRAG_LIMIT = 220
const PANEL_DISMISS_OFFSET = 100
const BRAND_CLICK_SLOP = 4

interface FlashMessage {
  text: string
  tone: 'ready' | 'error'
}

/** 收起磁贴与拖动悬浮磁贴共用的一面：常态是日期 + 进度条，锻炼收起时进度条换成三点隐晦提示。 */
function StripFace({
  dateLabel,
  countLabel,
  percent,
  stealth
}: {
  dateLabel: string
  countLabel: string
  percent: number
  stealth: FocusStealthSignal | null
}): ReactElement {
  return (
    <>
      <span className="strip__today">TODAY</span>
      <span className="strip__date">{dateLabel}</span>
      <span className="strip__gauge">
        {stealth ? (
          <FocusStealthMark signal={stealth} />
        ) : (
          <span className="strip__meter" aria-hidden="true">
            <span className="strip__meter-fill" style={{ height: `${percent}%` }} />
          </span>
        )}
      </span>
      <span className="strip__count">{countLabel}</span>
    </>
  )
}

export default function App({ initialShell = null }: { initialShell?: ShellState | null }) {
  const [shell, setShell] = useState<ShellState>(() => initialShell ?? DEFAULT_SHELL)
  const [collapsing, setCollapsing] = useState(false)
  const [settling, setSettling] = useState(false)
  const [entering, setEntering] = useState(false)
  const [panelDragging, setPanelDragging] = useState(false)
  const [now, setNow] = useState(() => dayjs())
  const [selectedDay, setSelectedDay] = useState(() => dayjs().format('YYYY-MM-DD'))
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [updateOpen, setUpdateOpen] = useState(false)
  const [mcpView, setMcpView] = useState<McpView | null>(null)
  const [mcpEntry, setMcpEntry] = useState<'menu' | 'status'>('status')
  const [flash, setFlash] = useState<FlashMessage | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [view, setView] = useState<HomeView>('day')
  const [viewMonth, setViewMonth] = useState(() => dayjs().format('YYYY-MM'))
  const [searchOpen, setSearchOpen] = useState(false)
  const [focusGameOpen, setFocusGameOpen] = useState(false)
  const [focusSession, setFocusSession] = useState<FocusMode>('idle')
  const [stealth, setStealth] = useState<FocusStealthSignal | null>(null)
  const [composerOpen, setComposerOpen] = useState(false)
  const [todoModalOpen, setTodoModalOpen] = useState(false)
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null)
  const [parentOptions, setParentOptions] = useState<Todo[]>([])
  const [noteOptions, setNoteOptions] = useState<Array<{ id: string; title: string }>>([])
  const { theme, skin, toggleTheme, setSkin } = useTheme()
  const mcp = useMcpState()
  const updates = useUpdateState()
  const syncState = useSyncState()
  const tile = useTileDrag({
    edge: shell.edge,
    expanded: shell.mode === 'expanded',
    onDocked: (state, edge) => {
      setShell(state)
      announce(edge === 'left' ? '已吸附到屏幕左侧' : '已吸附到屏幕右侧')
    },
    onCancelled: (state) => {
      setShell(state)
    }
  })
  const panelGesture = useRef<number | null>(null)
  const panelDragStart = useRef<number | null>(null)
  const panelDragOffset = useRef(0)
  const panelDragFrame = useRef<number | null>(null)
  const panelGestureEdge = useRef<'left' | 'right'>('right')
  const dockRef = useRef<HTMLDivElement | null>(null)
  const brandGesture = useRef(false)
  const lastTodoView = useRef<HomeView>('day')
  const stripRef = useRef<HTMLButtonElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const moreRef = useRef<HTMLButtonElement | null>(null)
  const statusRef = useRef<HTMLButtonElement | null>(null)
  const searchButtonRef = useRef<HTMLButtonElement | null>(null)
  const dateTitleRef = useRef<HTMLButtonElement | null>(null)
  const createButtonRef = useRef<HTMLButtonElement | null>(null)
  const focusPanelOnOpen = useRef(false)
  const wasExpandedRef = useRef((initialShell ?? DEFAULT_SHELL).mode === 'expanded')
  const prevExpandedRef = useRef((initialShell ?? DEFAULT_SHELL).mode === 'expanded')
  const skipInitialExpandRef = useRef((initialShell ?? DEFAULT_SHELL).mode === 'expanded')
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function clearPanelDragFrame(): void {
    if (panelDragFrame.current !== null) {
      window.cancelAnimationFrame(panelDragFrame.current)
      panelDragFrame.current = null
    }
  }

  function paintPanelDrag(offset: number): void {
    const clamped = Math.min(PANEL_DRAG_LIMIT, Math.max(0, offset))
    panelDragOffset.current = clamped
    const dock = dockRef.current
    if (!dock) return
    if (clamped <= 0) {
      dock.style.removeProperty('transform')
      return
    }
    const signed = panelGestureEdge.current === 'right' ? clamped : -clamped
    dock.style.transform = `translate3d(${signed}px, 0, 0)`
  }

  function resetPanelDragVisual(): void {
    clearPanelDragFrame()
    panelDragOffset.current = 0
    dockRef.current?.style.removeProperty('transform')
  }

  function settlePanelDragVisual(): void {
    clearPanelDragFrame()
    panelDragOffset.current = 0
    // 等 React 先撤掉 is-panel-dragging 恢复过渡，再清掉内联偏移，面板会平滑回弹而不是瞬移。
    panelDragFrame.current = window.requestAnimationFrame(() => {
      panelDragFrame.current = null
      dockRef.current?.style.removeProperty('transform')
    })
  }

  useEffect(() => {
    return () => {
      if (flashTimer.current) clearTimeout(flashTimer.current)
      if (panelDragFrame.current !== null) window.cancelAnimationFrame(panelDragFrame.current)
    }
  }, [])

  useEffect(() => {
    document.title = '未白'
    const first = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.api.notifyShellLayoutReady())
    })
    return () => window.cancelAnimationFrame(first)
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setNow(dayjs()), 30_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    void window.api
      .getPrefs()
      .then((prefs) => {
        if (!active) return
        if (prefs.view !== 'notes') lastTodoView.current = prefs.view
        setView(prefs.view)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    void window.api.getShellState().then((state) => {
      if (!active) return
      wasExpandedRef.current = state.mode === 'expanded'
      setShell(state)
    })
    const offMode = window.api.onShellMode((state) => {
      const wasExpanded = wasExpandedRef.current
      wasExpandedRef.current = state.mode === 'expanded'
      setShell(state)
      setCollapsing(false)
      resetPanelDragVisual()
      setPanelDragging(false)
      if (!wasExpanded && state.mode === 'expanded') {
        // 展开布局完成一帧绘制后，通知主进程恢复窗口显示，避免跳变时闪旧画面。
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => window.api.notifyShellLayoutReady())
        })
      }
      if (wasExpanded && state.mode === 'collapsed') {
        window.requestAnimationFrame(() => stripRef.current?.focus({ preventScroll: true }))
      }
    })
    const offCollapse = window.api.onShellCollapseStart(() => {
      setCollapsing(true)
    })
    return () => {
      active = false
      offMode()
      offCollapse()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (todoModalOpen) return
      if (tile.phase === 'lifting' || tile.phase === 'dragging' || tile.phase === 'snapping' || tile.phase === 'docking') {
        tile.cancel()
        return
      }
      if (focusGameOpen) {
        if (shell.mode === 'expanded') {
          // 运行中按 Esc 是老板键：收起整张卡片，计时与判定留在后台继续。
          if (focusSession === 'running') minimizeFocusGame()
          else closeFocusGame()
        } else if (focusSession !== 'running') {
          closeFocusGame()
        }
        return
      }
      if (composerOpen) {
        closeComposer(true)
        return
      }
      if (searchOpen) {
        closeSearch(true)
        return
      }
      if (mcpView) {
        closeMcpView()
        return
      }
      if (updateOpen) {
        closeUpdates()
        return
      }
      if (menuOpen) {
        closeMenu(true)
        return
      }
      if (calendarOpen) {
        setCalendarOpen(false)
        return
      }
      window.api.collapseShell()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [calendarOpen, composerOpen, focusGameOpen, focusSession, menuOpen, mcpView, mcpEntry, todoModalOpen, updateOpen, searchOpen, tile.phase, tile.cancel])

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [selectedDay, view, searchOpen, viewMonth])

  const expanded = shell.mode === 'expanded'
  const open = expanded && !collapsing
  // 展开时磁贴保持日常日期 + 进度条；卡片收起（或正在滑出）时才切换成三点隐晦提示。
  const tileStealth = open ? null : stealth
  const notesView = view === 'notes'
  const activeModule: WorkspaceModule = focusGameOpen ? 'focus' : notesView ? 'notes' : 'todos'
  const nextModule = nextWorkspaceModule(activeModule)
  const currentModuleLabel = WORKSPACE_MODULE_LABELS[activeModule]
  const nextModuleLabel = WORKSPACE_MODULE_LABELS[nextModule]
  const todoHome = !notesView && !focusGameOpen
  const todayDay = now.format('YYYY-MM-DD')
  const selectedDate = dayjs(selectedDay)
  const isToday = selectedDay === todayDay
  const { todos, loaded, error, refresh } = useDayTodos(selectedDay, expanded)
  const { todos: todayTodos, refresh: refreshToday } = useDayTodos(todayDay, true)
  const monthTodos = useMonthTodos(viewMonth, expanded && view === 'month')
  const simpleView = !todoHome && (view === 'inbox' || view === 'trash') ? view : null
  const viewTodos = useViewTodos(simpleView ?? 'inbox', expanded && simpleView !== null)
  const calendarHome = todoHome && (view === 'day' || view === 'month')
  const bodyLoaded = simpleView ? viewTodos.loaded : view === 'month' ? monthTodos.loaded : loaded
  const nowMs = now.valueOf()
  const progress = useMemo(() => calcProgress(todos), [todos])
  const todayProgress = useMemo(() => calcProgress(todayTodos), [todayTodos])
  const monthProgress = useMemo(() => calcProgress(monthTodos.todos), [monthTodos.todos])
  const groups = useMemo(() => groupDayTodos(todos, nowMs), [todos, nowMs])
  const complete = progress.total > 0 && progress.done === progress.total
  const monthComplete = monthProgress.total > 0 && monthProgress.done === monthProgress.total
  const shownProgress = view === 'month' ? monthProgress : progress
  const shownComplete = view === 'month' ? monthComplete : complete
  const mcpState = mcp.state
  const updateState = updates.state
  const updatePresentation = presentUpdateState(updateState)
  const updateAttention = updatePresentation.attention
  const statusText = flash?.text ?? (
    mcpState ? mcpStatusText(mcpState.status, mcpState.lastSyncAt, now.valueOf()) : 'MCP 正在读取状态…'
  )
  const statusTone = flash?.tone ?? mcpState?.status ?? 'waiting'

  useEffect(() => {
    if (!expanded) {
      // 还没开始的小游戏在收起时直接退回待办；进行中 / 已结算的会话保留，
      // 磁贴接着显示隐晦提示，重新展开即可回到原来的进度或成绩。
      if (focusSession === 'idle' && !stealth) setFocusGameOpen(false)
      setCalendarOpen(false)
      setMenuOpen(false)
      setUpdateOpen(false)
      setMcpView(null)
      setComposerOpen(false)
      setEditingTodo(null)
    }
  }, [expanded, focusSession, stealth])

  useEffect(() => {
    if (focusGameOpen) return
    setFocusSession('idle')
    setStealth(null)
  }, [focusGameOpen])

  useEffect(() => {
    const was = prevExpandedRef.current
    prevExpandedRef.current = expanded
    if (skipInitialExpandRef.current) {
      skipInitialExpandRef.current = false
      return
    }
    if (!expanded || collapsing) {
      setSettling(false)
      setEntering(false)
      return
    }
    // 展开中：面板先不可交互；只有从收起态进入才播放内容分层淡入，反向重开不再重播。
    setSettling(true)
    if (!was) setEntering(true)
    const timer = setTimeout(() => {
      setSettling(false)
      setEntering(false)
      if (focusPanelOnOpen.current) {
        focusPanelOnOpen.current = false
        dateTitleRef.current?.focus({ preventScroll: true })
      }
    }, EXPAND_ANIMATION_MS)
    return () => clearTimeout(timer)
  }, [expanded, collapsing])

  function announce(text: string): void {
    setAnnouncement('')
    window.requestAnimationFrame(() => setAnnouncement(text))
  }

  function onStripKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (shell.mode === 'expanded') {
        window.api.collapseShell()
      } else {
        focusPanelOnOpen.current = true
        window.api.expandShell()
      }
      return
    }
    if (!event.shiftKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const edge = event.key === 'ArrowLeft' ? 'left' : 'right'
      void window.api.setTileEdge(edge).then(setShell)
      return
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      const delta = event.key === 'ArrowUp' ? -1 : 1
      void window.api.nudgeTileVertical(delta).then(setShell)
    }
  }

  function shiftDay(offset: number): void {
    const next = dayjs(selectedDay).add(offset, 'day')
    setSelectedDay(next.format('YYYY-MM-DD'))
    if (view === 'month') setViewMonth(next.format('YYYY-MM'))
  }

  function selectDay(day: string): void {
    setSelectedDay(day)
    setCalendarOpen(false)
    if (view === 'month') setViewMonth(day.slice(0, 7))
  }

  function persistView(next: HomeView): void {
    void window.api.setPrefs({ view: next }).catch(() => undefined)
  }

  function selectView(next: HomeView): void {
    setFocusGameOpen(false)
    setSearchOpen(false)
    setCalendarOpen(false)
    setMenuOpen(false)
    setComposerOpen(false)
    if (next !== 'notes' && next !== 'trash') lastTodoView.current = next
    setView(next)
    if (next === 'month') setViewMonth(selectedDay.slice(0, 7))
    persistView(next)
  }

  function openFocusGame(): void {
    setSearchOpen(false)
    setCalendarOpen(false)
    setMenuOpen(false)
    setComposerOpen(false)
    setEditingTodo(null)
    setFocusSession('idle')
    setStealth(null)
    setFocusGameOpen(true)
  }

  function closeFocusGame(): void {
    setFocusGameOpen(false)
    setFocusSession('idle')
    setStealth(null)
    announce('已收起锻炼')
  }

  function minimizeFocusGame(): void {
    if (shell.mode !== 'expanded') return
    announce('已收起，节拍在磁贴里继续')
    window.api.collapseShell()
  }

  function collapseFocusPanel(): void {
    if (focusSession === 'running') {
      minimizeFocusGame()
      return
    }
    announce('已收起锻炼')
    window.api.collapseShell()
  }

  function toggleDomain(): void {
    const from: WorkspaceModule = focusGameOpen ? 'focus' : view === 'notes' ? 'notes' : 'todos'
    const next = nextWorkspaceModule(from)
    if (next === 'focus') {
      openFocusGame()
      announce('已切换到锻炼')
      return
    }
    selectView(next === 'notes' ? 'notes' : lastTodoView.current)
    announce(`已切换到${WORKSPACE_MODULE_LABELS[next]}`)
  }

  function onBrandKeyDown(event: ReactKeyboardEvent<HTMLSpanElement>): void {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    toggleDomain()
  }

  function shiftMonth(delta: number): void {
    setViewMonth((month) => dayjs(`${month}-01`).add(delta, 'month').format('YYYY-MM'))
  }

  function openDayFromView(day: string): void {
    setSelectedDay(day)
    lastTodoView.current = 'day'
    setView('day')
    setSearchOpen(false)
    setCalendarOpen(false)
    persistView('day')
  }

  function openSearchResult(day: string | null): void {
    if (day === null) {
      setSearchOpen(false)
      lastTodoView.current = 'inbox'
      setView('inbox')
      persistView('inbox')
      return
    }
    openDayFromView(day)
  }

  function toggleSearch(): void {
    setCalendarOpen(false)
    setMenuOpen(false)
    setSearchOpen((value) => !value)
  }

  function closeSearch(focusTrigger: boolean): void {
    setSearchOpen(false)
    if (focusTrigger) {
      window.requestAnimationFrame(() => searchButtonRef.current?.focus())
    }
  }

  const showFlash = useCallback((message: FlashMessage): void => {
    if (flashTimer.current) clearTimeout(flashTimer.current)
    setFlash(message)
    flashTimer.current = setTimeout(() => setFlash(null), 2000)
  }, [])

  const changeTodoStatus = useCallback(
    (todo: Todo, status: TodoStatus): void => {
      void window.api.setTodoStatus(todo.id, status, todo.version).catch((err: unknown) => {
        showFlash({
          text: err instanceof Error ? err.message : '更新状态失败，请重试',
          tone: 'error'
        })
      })
    },
    [showFlash]
  )

  const deleteTodo = useCallback(
    (todo: Todo): void => {
      void window.api
        .deleteTodo(todo.id)
        .then(() => showFlash({ text: '已移入回收站，可随时恢复', tone: 'ready' }))
        .catch((err: unknown) => {
          showFlash({
            text: err instanceof Error ? err.message : '删除失败，请重试',
            tone: 'error'
          })
        })
    },
    [showFlash]
  )

  const restoreTodo = useCallback(
    (todo: Todo): void => {
      void window.api
        .restoreTodo(todo.id)
        .then(() => showFlash({ text: '已从回收站恢复', tone: 'ready' }))
        .catch((err: unknown) => {
          showFlash({
            text: err instanceof Error ? err.message : '恢复失败，请重试',
            tone: 'error'
          })
        })
    },
    [showFlash]
  )

  const purgeTodo = useCallback(
    (todo: Todo): void => {
      void window.api
        .purgeTodo(todo.id)
        .then(() => showFlash({ text: '已彻底删除', tone: 'ready' }))
        .catch((err: unknown) => {
          showFlash({
            text: err instanceof Error ? err.message : '删除失败，请重试',
            tone: 'error'
          })
        })
    },
    [showFlash]
  )

  function loadComposerOptions(): void {
    void window.api
      .queryTodos({ view: 'all', limit: 200 })
      .then((result) => setParentOptions(result.todos))
      .catch(() => undefined)
    void window.api
      .getNotes()
      .then((result) => setNoteOptions(result.notes.map((note) => ({ id: note.id, title: note.title }))))
      .catch(() => undefined)
  }

  function openComposer(): void {
    setCalendarOpen(false)
    setMenuOpen(false)
    loadComposerOptions()
    setEditingTodo(null)
    setComposerOpen(true)
  }

  const openEditComposer = useCallback((todo: Todo): void => {
    setCalendarOpen(false)
    setMenuOpen(false)
    loadComposerOptions()
    setEditingTodo(todo)
    setComposerOpen(true)
  }, [])

  function closeComposer(focusTrigger: boolean): void {
    setComposerOpen(false)
    setEditingTodo(null)
    if (focusTrigger) {
      window.requestAnimationFrame(() => createButtonRef.current?.focus())
    }
  }

  function handleTodoSaved(todo: Todo, mode: 'create' | 'edit'): void {
    const anchor = todo.kind === 'event' ? todo.startAt : todo.scheduledFor ?? todo.dueAt ?? null
    setComposerOpen(false)
    setEditingTodo(null)
    setSearchOpen(false)
    setCalendarOpen(false)
    setMenuOpen(false)
    if (anchor === null) {
      lastTodoView.current = 'inbox'
      setView('inbox')
      persistView('inbox')
    } else {
      const anchorDay = dayjs(anchor).format('YYYY-MM-DD')
      setSelectedDay(anchorDay)
      setViewMonth(anchorDay.slice(0, 7))
      lastTodoView.current = 'day'
      setView('day')
      persistView('day')
    }
    showFlash({ text: mode === 'edit' ? '已保存待办' : '已创建待办', tone: 'ready' })
    window.requestAnimationFrame(() => createButtonRef.current?.focus())
  }

  function closeMenu(focusTrigger: boolean): void {
    setMenuOpen(false)
    if (focusTrigger) moreRef.current?.focus()
  }

  function selectSkin(next: Skin): void {
    if (next === skin) {
      closeMenu(true)
      return
    }
    setSkin(next)
    window.setTimeout(() => closeMenu(true), 120)
  }

  function openSyncWindow(): void {
    setMenuOpen(false)
    setCalendarOpen(false)
    setSearchOpen(false)
    setComposerOpen(false)
    window.api.openSyncWindow()
  }

  function openUpdates(): void {
    setMenuOpen(false)
    setCalendarOpen(false)
    setSearchOpen(false)
    setComposerOpen(false)
    setUpdateOpen(true)
    if (updates.state?.status === 'idle') {
      void updates.check().catch(() => undefined)
    }
  }

  function closeUpdates(): void {
    setUpdateOpen(false)
    window.requestAnimationFrame(() => moreRef.current?.focus())
  }

  function closeMcpView(): void {
    const entry = mcpEntry
    setMcpView(null)
    window.requestAnimationFrame(() => {
      if (entry === 'menu') {
        moreRef.current?.focus()
      } else {
        statusRef.current?.focus()
      }
    })
  }

  function openGuide(): void {
    setMenuOpen(false)
    setCalendarOpen(false)
    setMcpEntry('menu')
    setMcpView('guide')
  }

  function openDetails(): void {
    setMenuOpen(false)
    setCalendarOpen(false)
    setMcpEntry('status')
    setMcpView('detail')
  }

  async function refreshData(): Promise<void> {
    closeMenu(false)
    const tasks = [refresh(), refreshToday()]
    if (view === 'month') tasks.push(monthTodos.refresh())
    if (simpleView) tasks.push(viewTodos.refresh())
    const results = await Promise.all(tasks)
    const ok = results.every(Boolean)
    showFlash(
      ok
        ? { text: '数据已刷新 · 刚刚', tone: 'ready' }
        : { text: '刷新失败，请重试', tone: 'error' }
    )
  }

  function quitApp(): void {
    closeMenu(false)
    window.api.quitApp()
  }

  function onPanelHandlePointerDown(event: ReactPointerEvent<HTMLElement>): void {
    if (event.button !== 0) return
    const target = event.target as HTMLElement
    const onBrand = Boolean(target.closest('.brand--toggle'))
    brandGesture.current = onBrand
    if (target.closest('button, .icon-btn')) return
    clearPanelDragFrame()
    panelGesture.current = event.pointerId
    panelGestureEdge.current = shell.edge
    panelDragStart.current = event.screenX
    panelDragOffset.current = 0
    dockRef.current?.style.removeProperty('transform')
    setPanelDragging(true)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // 合成指针事件没有活动指针，捕获失败不影响拖动。
    }
  }

  function onPanelHandlePointerMove(event: ReactPointerEvent<HTMLElement>): void {
    if (panelGesture.current !== event.pointerId || panelDragStart.current === null) return
    const delta =
      panelGestureEdge.current === 'right'
        ? event.screenX - panelDragStart.current
        : panelDragStart.current - event.screenX
    panelDragOffset.current = Math.min(PANEL_DRAG_LIMIT, Math.max(0, delta))
    if (panelDragFrame.current !== null) return
    // 指针频率可能高于刷新率：一帧只直接改一次 dock 的 transform，不触发整棵 App 重渲染。
    panelDragFrame.current = window.requestAnimationFrame(() => {
      panelDragFrame.current = null
      if (panelGesture.current !== null) paintPanelDrag(panelDragOffset.current)
    })
  }

  function onPanelHandlePointerUp(event: ReactPointerEvent<HTMLElement>): void {
    if (panelGesture.current !== event.pointerId) return
    panelGesture.current = null
    const startX = panelDragStart.current
    panelDragStart.current = null
    const wasBrand = brandGesture.current
    brandGesture.current = false
    setPanelDragging(false)
    settlePanelDragVisual()
    const delta =
      startX === null
        ? 0
        : panelGestureEdge.current === 'right'
          ? event.screenX - startX
          : startX - event.screenX
    const dismiss = delta >= PANEL_DISMISS_OFFSET
    if (wasBrand && delta < BRAND_CLICK_SLOP) {
      toggleDomain()
      return
    }
    if (dismiss) window.api.collapseShell()
  }

  function onPanelHandlePointerCancel(event: ReactPointerEvent<HTMLElement>): void {
    if (panelGesture.current !== event.pointerId) return
    panelGesture.current = null
    panelDragStart.current = null
    brandGesture.current = false
    setPanelDragging(false)
    settlePanelDragVisual()
  }

  const tileActive = tile.phase !== 'idle' && tile.phase !== 'pressing'
  const railsVisible = tile.phase === 'dragging' || tile.phase === 'snapping'
  // 窗口撑满虚拟桌面后坐标才可用，之前不画悬浮磁贴，避免先按旧坐标闪一帧。
  const floatingVisible =
    tile.phase === 'dragging' || tile.phase === 'snapping' || tile.phase === 'docking'

  return (
    <div
      className={`shell shell--${shell.edge} ${expanded ? 'is-expanded' : 'is-collapsed'} ${
        open ? 'is-open' : ''
      } ${settling ? 'is-opening' : ''} ${entering ? 'is-entering' : ''} ${
        panelDragging ? 'is-panel-dragging' : ''
      } ${tileActive ? 'is-tile-dragging' : ''}`}
      style={{ '--offset-ratio': shell.offsetRatio } as CSSProperties}
    >
      <button
        type="button"
        className="panel-scrim"
        aria-label="收起待办面板"
        tabIndex={-1}
        onClick={() => window.api.collapseShell()}
      />

      <div className="dock" ref={dockRef}>
        <div className="panel-shadow" aria-hidden="true" />
        <button
          type="button"
          ref={stripRef}
          className={`strip${tileStealth ? ' is-stealth' : ''}`}
          aria-label={
            tileStealth
              ? '未白锻炼进行中，点击展开；拖动可切换吸附边'
              : `点击展开未白待办；拖动可选择吸附边缘${updatePresentation.attention ? `；${updatePresentation.label}` : ''}`
          }
          aria-expanded={expanded}
          aria-controls="main-dock-panel"
          title={
            updatePresentation.attention && !tileStealth
              ? `${updatePresentation.label}：${updatePresentation.detail} 点击展开，拖动可切换吸附边`
              : '点击展开，拖动可切换吸附边'
          }
          onPointerDown={tile.onPointerDown}
          onKeyDown={onStripKeyDown}
        >
          <StripFace
            dateLabel={`${now.format('MM')} · ${now.format('DD')}`}
            countLabel={`${todayProgress.done}/${todayProgress.total}`}
            percent={todayProgress.percent}
            stealth={tileStealth}
          />
          {updatePresentation.attention && !tileStealth && (
            <span
              className={`strip__update-dot strip__update-dot--${updatePresentation.tone}`}
              aria-hidden="true"
            />
          )}
        </button>

      <section
        id="main-dock-panel"
        className={`panel${focusGameOpen ? ' panel--focus' : ''}${todoHome ? ' panel--todo' : ''}`}
        aria-label={activeModule === 'focus' ? '未白锻炼面板' : activeModule === 'notes' ? '未白笔记面板' : '未白待办面板'}
        aria-hidden={!expanded || collapsing}
      >
        <div
          className="panel__view"
          inert={mcpView !== null || composerOpen || updateOpen}
          aria-hidden={mcpView !== null || composerOpen || updateOpen ? true : undefined}
        >
          <header
            className="panel__brand"
            onPointerDown={onPanelHandlePointerDown}
            onPointerMove={onPanelHandlePointerMove}
            onPointerUp={onPanelHandlePointerUp}
            onPointerCancel={onPanelHandlePointerCancel}
          >
            <span
              className="brand brand--toggle"
              role="button"
              tabIndex={0}
              aria-label={`切换到${nextModuleLabel}`}
              title={`切换到${nextModuleLabel}`}
              onKeyDown={onBrandKeyDown}
            >
              <BrandMark variant={activeModule === 'focus' ? 'focus' : activeModule === 'notes' ? 'notes' : 'todo'} />
              <span className="brand-copy">
                <strong className="brand-name">未白</strong>
                <span className="brand-separator" aria-hidden="true">
                  —
                </span>
                <span className="brand-section">{currentModuleLabel}</span>
              </span>
            </span>
            <span className="brand__tools">
              <button
                type="button"
                className="icon-btn sync-cloud-btn"
                aria-label={syncButtonLabel(syncState)}
                aria-haspopup="dialog"
                title={syncButtonLabel(syncState)}
                onClick={openSyncWindow}
              >
                <SyncIcon name="cloud" size={17} />
              </button>
              {updatePresentation.attention && !focusGameOpen && (
                <button
                  type="button"
                  className={`update-pill update-pill--${updatePresentation.tone}`}
                  aria-label={`${updatePresentation.label}：${updatePresentation.detail}`}
                  title={updatePresentation.detail}
                  onClick={openUpdates}
                >
                  <span className="update-pill__icon" aria-hidden="true">
                    {updatePresentation.tone === 'progress' ? (
                      <span className="update-pill__spinner" />
                    ) : updatePresentation.tone === 'ready' ? (
                      <CheckIcon />
                    ) : updatePresentation.tone === 'error' ? (
                      <span className="update-pill__bang">!</span>
                    ) : (
                      <UpdateIcon />
                    )}
                  </span>
                  <span className="update-pill__label">{updatePresentation.label}</span>
                </button>
              )}
              <button
                type="button"
                className="icon-btn theme-toggle"
                aria-label={theme === 'day' ? '切换到夜间' : '切换到白天'}
                title={theme === 'day' ? '切换到夜间' : '切换到白天'}
                onClick={toggleTheme}
              >
                {theme === 'day' ? <MoonIcon /> : <SunIcon />}
              </button>
              <button
                type="button"
                ref={moreRef}
                className={`icon-btn more-toggle${menuOpen ? ' is-open' : ''}`}
                aria-label={
                  updateAttention
                    ? updatePresentation.tone === 'error'
                      ? '更多操作，更新需要处理'
                      : '更多操作，有可用更新'
                    : '更多操作'
                }
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                title={
                  updateAttention
                    ? updatePresentation.tone === 'error'
                      ? '更多 · 更新需要处理'
                      : '更多 · 有可用更新'
                    : '更多'
                }
                onClick={() => {
                  setCalendarOpen(false)
                  setMenuOpen((value) => !value)
                }}
              >
                <MoreIcon />
                {updateAttention && (
                  <span
                    className={`more-toggle__dot${updatePresentation.tone === 'ready' ? ' is-ready' : updatePresentation.tone === 'error' ? ' is-error' : ''}`}
                    aria-hidden="true"
                  />
                )}
              </button>
              {focusGameOpen ? (
                <button
                  type="button"
                  className="icon-btn focus-collapse-btn"
                  aria-label="收起卡片"
                  title="收起卡片"
                  onClick={collapseFocusPanel}
                >
                  <MinimizeIcon />
                </button>
              ) : null}
            </span>
          </header>

        <div className="todo-panel-slot" hidden={!todoHome}>
          <TodoPanel
            active={expanded && todoHome}
            statusText={statusText}
            statusTone={statusTone}
            onOpenStatus={openDetails}
            onModalOpenChange={setTodoModalOpen}
          />
        </div>

        {!todoHome && (
          <>
        {calendarOpen && (
          <div className="popover-backdrop" onPointerDown={() => setCalendarOpen(false)} />
        )}

        {calendarHome && (
          <div className="panel__date-wrap">
            <div className="panel__date">
              <button
                type="button"
                ref={dateTitleRef}
                className="date-title"
                aria-haspopup="dialog"
                aria-expanded={calendarOpen}
                aria-label={`${selectedDate.format('YYYY年M月D日')}，打开日历`}
                onClick={() => setCalendarOpen((value) => !value)}
              >
                <span className="date-title__main">
                  {selectedDate.format('M月D日')}
                  <ChevronDownIcon />
                </span>
                <span className="date-title__sub">
                  {WEEKDAYS[selectedDate.day()] ?? ''} · {selectedDate.format('YYYY')}
                </span>
              </button>
              <div className="date-nav">
                <button
                  type="button"
                  className="date-nav__btn date-nav__btn--prev"
                  aria-label="前一天"
                  title="前一天"
                  onClick={() => shiftDay(-1)}
                >
                  <ChevronLeftIcon />
                </button>
                <button
                  type="button"
                  className="date-nav__btn date-nav__btn--today"
                  onClick={() => selectDay(todayDay)}
                >
                  今天
                </button>
                <button
                  type="button"
                  className="date-nav__btn date-nav__btn--next"
                  aria-label="后一天"
                  title="后一天"
                  onClick={() => shiftDay(1)}
                >
                  <ChevronRightIcon />
                </button>
              </div>
            </div>
            {calendarOpen && (
              <MiniCalendar
                selectedDay={selectedDay}
                todayDay={todayDay}
                onSelect={selectDay}
              />
            )}
          </div>
        )}

        {calendarHome && (
          <div className={`progress${shownComplete ? ' progress--complete' : ''}`}>
            <span className="progress__summary">
              {view === 'month' ? (
                monthComplete ? (
                  <span>全部完成 · 100%</span>
                ) : (
                  <>
                    <span>本月完成</span>
                    <strong>
                      {monthProgress.done}/{monthProgress.total}
                    </strong>
                    <i>·</i>
                    <span>{monthProgress.percent}%</span>
                  </>
                )
              ) : complete ? (
                <span>全部完成 · 100%</span>
              ) : (
                <>
                  <strong>
                    {progress.done}/{progress.total}
                  </strong>
                  <span>完成</span>
                  <i>·</i>
                  <span>{progress.percent}%</span>
                </>
              )}
            </span>
            <span className="progress__track">
              <i style={{ width: `${shownProgress.percent}%` }} />
            </span>
          </div>
        )}

        {todoHome && (
          <ViewToolbar
            view={view}
            searchOpen={searchOpen}
            searchButtonRef={searchButtonRef}
            onSelectView={selectView}
            onToggleSearch={toggleSearch}
          />
        )}

        {!focusGameOpen && view === 'day' && (
          <WeekStrip selectedDay={selectedDay} todayDay={todayDay} onSelect={selectDay} />
        )}

        <div
          ref={bodyRef}
          className={`panel__body${
            focusGameOpen || notesView || searchOpen || view === 'month'
              ? ' panel__body--fixed'
              : bodyLoaded
                ? ' panel__body--list'
                : ''
          }`}
          aria-busy={
            focusGameOpen ? false : notesView ? false : searchOpen ? false : !bodyLoaded
          }
        >
          {focusGameOpen ? (
            <FocusGame
              onExit={closeFocusGame}
              onMinimize={minimizeFocusGame}
              interactive={expanded && !collapsing}
              onSessionChange={setFocusSession}
              onStealthChange={setStealth}
            />
          ) : notesView ? (
            <NotesView
              active={expanded}
              onOpenNote={(noteId) => window.api.openNotesManager({ noteId, create: false })}
              onCreate={() => window.api.openNotesManager({ noteId: null, create: true })}
              onOpenAll={() => window.api.openNotesManager({ noteId: null, create: false })}
            />
          ) : searchOpen ? (
            <SearchPanel onClose={() => closeSearch(true)} onPick={openSearchResult} />
          ) : view === 'month' ? (
            <MonthView
              month={viewMonth}
              selectedDay={selectedDay}
              todayDay={todayDay}
              todos={monthTodos.todos}
              loaded={monthTodos.loaded}
              error={monthTodos.error}
              onShiftMonth={shiftMonth}
              onSelectDay={openDayFromView}
            />
          ) : view === 'inbox' ? (
            <SimpleTodoList
              title="收集箱"
              hint="还没有日期的待办在这里。告诉 AI 或点编辑，就可以安排计划日或截止日。"
              emptyTitle="收集箱是空的"
              emptyHint="没有日期的想法会先落在这里，不必马上决定什么时候做。"
              todos={viewTodos.todos}
              mode="inbox"
              loaded={viewTodos.loaded}
              error={viewTodos.error}
              onToggleDone={(todo) => changeTodoStatus(todo, 'done')}
              onEdit={openEditComposer}
              onDelete={deleteTodo}
            />
          ) : view === 'trash' ? (
            <SimpleTodoList
              title="回收站"
              hint="删除的待办会先留在这里，确认不需要后再彻底删除。"
              emptyTitle="回收站是空的"
              emptyHint="误删的待办可以在这里恢复。"
              todos={viewTodos.todos}
              mode="trash"
              loaded={viewTodos.loaded}
              error={viewTodos.error}
              onRestore={restoreTodo}
              onPurge={purgeTodo}
            />
          ) : error ? (
            <>
              <p className="empty__title">读取失败</p>
              <p className="empty__hint">{error}</p>
            </>
          ) : !loaded ? (
            <p className="empty__hint">正在读取数据…</p>
          ) : todos.length > 0 ? (
            <DayList
              day={selectedDay}
              groups={groups}
              now={nowMs}
              today={isToday}
              complete={complete}
              escapeSuspended={
                calendarOpen || composerOpen || menuOpen || updateOpen || mcpView !== null
              }
              onChangeStatus={changeTodoStatus}
              onDelete={deleteTodo}
              onEdit={openEditComposer}
            />
          ) : (
            <DayEmpty today={isToday} />
          )}
        </div>

        {!focusGameOpen && (
        <footer className="panel__footer">
          <button
            type="button"
            ref={statusRef}
            className={`mcp-status mcp-status--${statusTone}`}
            aria-label={`${statusText}，打开连接详情`}
            title="MCP 连接详情"
            onClick={openDetails}
          >
            <i className="mcp-status__dot" aria-hidden="true" />
            <span className="mcp-status__text">{statusText}</span>
          </button>
          <button
            type="button"
            ref={createButtonRef}
            className="create"
            title={notesView ? '在笔记管理窗口中新建' : '新建待办'}
            onClick={
              notesView
                ? () => window.api.openNotesManager({ noteId: null, create: true })
                : openComposer
            }
          >
            <PlusIcon />
            {notesView ? '新建笔记' : '新建待办'}
          </button>
        </footer>
        )}
          </>
        )}
        </div>

        {composerOpen && (
          <TodoComposer
            key={editingTodo?.id ?? 'new'}
            initialDate={selectedDay}
            editingTodo={editingTodo}
            parentOptions={parentOptions}
            noteOptions={noteOptions}
            defaultToInbox={view === 'inbox'}
            onCancel={() => closeComposer(true)}
            onSaved={handleTodoSaved}
          />
        )}

        {menuOpen && (
          <AppMenu
            hasEverConnected={mcpState?.hasEverConnected ?? false}
            skin={skin}
            updateState={updateState}
            syncState={syncState}
            onOpenSync={openSyncWindow}
            onClose={closeMenu}
            onSelectSkin={selectSkin}
            onOpenGuide={openGuide}
            onOpenUpdates={openUpdates}
            onRefresh={() => void refreshData()}
            onQuit={quitApp}
          />
        )}

        {mcpView && (
          <McpOverlay
            view={mcpView}
            state={mcpState}
            now={now.valueOf()}
            onClose={closeMcpView}
            onRetry={mcp.retry}
            onReset={mcp.reset}
            onBeginWaiting={mcp.beginWaiting}
          />
        )}

        {updateOpen && (
          <UpdateOverlay
            state={updates.state}
            onClose={closeUpdates}
            onCheck={updates.check}
            onRetryDownload={updates.retryDownload}
            onRestart={updates.restart}
          />
        )}
      </section>
      </div>

      <div className="tile-announcement" aria-live="polite">
        {announcement}
      </div>

      {tileActive && (
        <div className="tile-drag-layer" aria-hidden="true">
          {railsVisible && (
            <>
              <span
                className={`edge-drop-zone edge-drop-zone--left${
                  tile.targetSide === 'left' ? ' is-active' : ''
                }`}
              >
                <i className="edge-drop-zone__line" />
              </span>
              <span
                className={`edge-drop-zone edge-drop-zone--right${
                  tile.targetSide === 'right' ? ' is-active' : ''
                }`}
              >
                <i className="edge-drop-zone__line" />
              </span>
            </>
          )}
          {floatingVisible && (
            <div
              ref={tile.floatingRef}
              className="tile-floating"
              data-phase={tile.phase}
              data-side={tile.targetSide}
            >
              <span className={`tile-floating__summary${tileStealth ? ' is-stealth' : ''}`}>
                <StripFace
                  dateLabel={`${now.format('MM')} · ${now.format('DD')}`}
                  countLabel={`${todayProgress.done}/${todayProgress.total}`}
                  percent={todayProgress.percent}
                  stealth={tileStealth}
                />
              </span>
              <span className="tile-floating__grip">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}