import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import {
  anchorTime,
  displayStateLabels,
  getDisplayState,
  type DayGroups
} from '../../shared/derive'
import type { Attachment, Todo, TodoStatus } from '../../shared/todo'
import { ClockIcon, MoreIcon } from './icons'

// 展开时长与 styles.css 中 .row__detail-wrapper 的过渡时长保持一致。
const DETAIL_OPEN_MS = 300
const SWITCH_STAGGER_MS = 60
const SWITCH_SETTLE_MS = 320

function taskTimeLabel(value: number, allDay: boolean | undefined, role: 'plan' | 'due'): string {
  if (allDay) return role === 'due' ? '全天截止' : '全天'
  return dayjs(value).format('HH:mm') + (role === 'due' ? ' 截止' : '')
}

function timeText(todo: Todo): string {
  if (todo.kind === 'event') {
    return dayjs(todo.startAt).format('HH:mm') + ' — ' + dayjs(todo.endAt).format('HH:mm')
  }
  if (todo.scheduledFor !== undefined) {
    return taskTimeLabel(todo.scheduledFor, todo.scheduledAllDay, 'plan')
  }
  if (todo.dueAt !== undefined) return taskTimeLabel(todo.dueAt, todo.dueAllDay, 'due')
  return '未安排'
}

function detailTimeText(todo: Todo): string {
  if (todo.kind === 'event') {
    return dayjs(todo.startAt).format('YYYY年M月D日') + '，' + dayjs(todo.startAt).format('HH:mm') +
      '–' + dayjs(todo.endAt).format('HH:mm')
  }
  const parts: string[] = []
  if (todo.scheduledFor !== undefined) {
    parts.push(
      todo.scheduledAllDay
        ? '计划：' + dayjs(todo.scheduledFor).format('YYYY年M月D日') + ' 全天'
        : '计划：' + dayjs(todo.scheduledFor).format('YYYY年M月D日 HH:mm')
    )
  }
  if (todo.dueAt !== undefined) {
    parts.push(
      todo.dueAllDay
        ? '截止：' + dayjs(todo.dueAt).format('YYYY年M月D日') + ' 全天'
        : '截止：' + dayjs(todo.dueAt).format('YYYY年M月D日 HH:mm')
    )
  }
  return parts.length > 0 ? parts.join('　') : '收集箱 · 未安排时间'
}

function priorityLabel(priority: number): string {
  if (priority === 3) return '高'
  if (priority === 2) return '中'
  if (priority === 1) return '低'
  return ''
}

function attachmentUrl(file: string): string {
  const path = file
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')
  return `weibai-asset://local/${path}`
}

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (): void => setReduce(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return reduce
}

type ActiveGroup = 'overdue' | 'ongoing' | 'upcoming'
interface HeldDone {
  todoId: string
  group: ActiveGroup
}

interface RowProps {
  todo: Todo
  now: number
  tone?: 'overdue' | 'ongoing'
  archived?: boolean
  expanded: boolean
  menuOpen: boolean
  confirmingDelete: boolean
  failed: ReadonlySet<string>
  onToggleExpanded(todo: Todo): void
  onOpenMenu(todo: Todo): void
  onCloseMenu(): void
  onRequestDelete(todo: Todo): void
  onConfirmDelete(todo: Todo): void
  onCancelDelete(): void
  onChangeStatus(todo: Todo, status: TodoStatus): void
  onEdit(todo: Todo): void
  onOpenImage(todo: Todo, index: number): void
  onAttachmentError(id: string): void
}

function TodoRow({
  todo,
  now,
  tone,
  archived = false,
  expanded,
  menuOpen,
  confirmingDelete,
  failed,
  onToggleExpanded,
  onOpenMenu,
  onCloseMenu,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
  onChangeStatus,
  onEdit,
  onOpenImage,
  onAttachmentError
}: RowProps) {
  const classes = ['row', `row--${todo.kind}`]
  if (tone) classes.push(`row--${tone}`)
  if (archived) classes.push('row--archived')
  if (todo.parentId) classes.push('row--subtask')
  if (todo.status === 'cancelled') classes.push('row--cancelled')

  const checkClasses = ['check']
  if (todo.kind === 'event') checkClasses.push('check--square')
  if (todo.status === 'done') checkClasses.push('check--done')
  if (todo.status === 'cancelled') checkClasses.push('check--cancelled')
  if (tone === 'overdue') checkClasses.push('check--red')

  const done = todo.status === 'done'
  const state = getDisplayState(todo, now)
  const statusTone =
    state === 'overdue'
      ? ' row__status-value--overdue'
      : state === 'ongoing'
        ? ' row__status-value--ongoing'
        : ''

  const attachmentIdsRef = useRef<ReadonlySet<string>>(
    new Set(todo.attachments.map((attachment) => attachment.id))
  )
  const firstAttachmentsRef = useRef(true)
  const [freshAttachmentIds, setFreshAttachmentIds] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    const nextIds = new Set(todo.attachments.map((attachment) => attachment.id))
    const previous = attachmentIdsRef.current
    attachmentIdsRef.current = nextIds
    if (firstAttachmentsRef.current) {
      firstAttachmentsRef.current = false
      return
    }
    const added = [...nextIds].filter((id) => !previous.has(id))
    if (added.length === 0) return
    setFreshAttachmentIds(new Set(added))
    const timer = window.setTimeout(() => setFreshAttachmentIds(new Set()), 240)
    return () => window.clearTimeout(timer)
  }, [todo.attachments])

  return (
    <li
      className={classes.join(' ')}
      data-expanded={expanded}
      data-row-id={todo.id}
    >
      <div className="row__main">
        <button
          type="button"
          className={checkClasses.join(' ')}
          aria-label={done ? `将“${todo.title}”重新设为待办` : `完成“${todo.title}”`}
          title={done ? '重新打开' : '标记完成'}
          onClick={() => onChangeStatus(todo, todo.status === 'pending' ? 'done' : 'pending')}
        />
        <button
          type="button"
          className="row__body"
          aria-expanded={expanded}
          aria-controls={`todo-detail-${todo.id}`}
          onClick={() => onToggleExpanded(todo)}
        >
          <span className="row__time">{timeText(todo)}</span>
          <span className="row__title" title={todo.title}>
            {todo.title}
          </span>
          {todo.priority > 0 && (
            <span className={`row__priority row__priority--${todo.priority}`} title={`优先级：${priorityLabel(todo.priority)}`}>
              {priorityLabel(todo.priority)}
            </span>
          )}
          {todo.parentId && <span className="row__subtask-badge">子任务</span>}
          {tone === 'overdue' && <span className="row__status row__status--red">已过期</span>}
          {tone === 'ongoing' && (
            <span className="row__status">
              <i className="status-dot" aria-hidden="true" />
              进行中
            </span>
          )}
          {archived && (
            <span className="row__status">
              {todo.status === 'cancelled' ? '已取消' : '已完成'}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`row__more${menuOpen ? ' is-open' : ''}`}
          aria-label={`更多操作：${todo.title}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="更多操作"
          onClick={() => onOpenMenu(todo)}
        >
          <MoreIcon />
        </button>
      </div>

      {todo.attachments.length > 0 && (
        <div className="row__thumbs" aria-label={`附件 ${todo.attachments.length} 张`}>
          {todo.attachments.slice(0, 3).map((attachment, index) =>
            failed.has(attachment.id) ? (
              <span
                key={attachment.id}
                className="row__thumb row__thumb--failed"
                aria-label="附件无法加载"
              >
                !
              </span>
            ) : (
              <button
                key={attachment.id}
                type="button"
                className="row__thumb"
                aria-label={`查看附件 ${index + 1}，共 ${todo.attachments.length} 张`}
                onClick={() => onOpenImage(todo, index)}
              >
                <img
                  src={attachmentUrl(attachment.file)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onError={() => onAttachmentError(attachment.id)}
                />
              </button>
            )
          )}
          {todo.attachments.length > 3 && (
            <button
              type="button"
              className="row__thumb row__thumb--more"
              aria-label={`查看其余 ${todo.attachments.length - 3} 张附件`}
              onClick={() => onOpenImage(todo, 3)}
            >
              +{todo.attachments.length - 3}
            </button>
          )}
        </div>
      )}

      {menuOpen && (
        <div className="row__menu" role="menu" aria-label={`${todo.title}的操作`}>
          {confirmingDelete ? (
            <div className="row__confirm">
              <span>删除这条待办？</span>
              <div className="row__confirm-actions">
                <button type="button" onClick={onCancelDelete}>
                  取消
                </button>
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => onConfirmDelete(todo)}
                >
                  确认删除
                </button>
              </div>
            </div>
          ) : (
            <>
              {todo.status === 'pending' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu()
                    onChangeStatus(todo, 'cancelled')
                  }}
                >
                  取消待办
                </button>
              )}
              {todo.status === 'pending' && todo.kind === 'event' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu()
                    onChangeStatus(todo, 'done')
                  }}
                >
                  提前结束
                </button>
              )}
              {todo.status !== 'pending' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu()
                    onChangeStatus(todo, 'pending')
                  }}
                >
                  重新打开
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onCloseMenu()
                  onEdit(todo)
                }}
              >
                编辑
              </button>
              <button
                type="button"
                role="menuitem"
                className="is-danger"
                onClick={() => onRequestDelete(todo)}
              >
                删除…
              </button>
            </>
          )}
        </div>
      )}

      <div
        id={`todo-detail-${todo.id}`}
        className="row__detail-wrapper"
        role="region"
        aria-label={`${todo.title}的详情`}
        aria-hidden={!expanded}
        inert={!expanded}
        data-open={expanded}
      >
        <div className="row__detail-inner">
          <div className="row__detail">
            <span className="row__divider" aria-hidden="true" />
            {todo.description && (
              <div className="row__group row__group--description">
                <p className="row__description">{todo.description}</p>
              </div>
            )}
            <div className="row__group row__group--meta">
              <p className="row__meta">
                <ClockIcon />
                <span>{detailTimeText(todo)}</span>
              </p>
              <p className="row__statusline">
                <span className="row__status-label">状态</span>
                <span className={`row__status-value${statusTone}`}>
                  {displayStateLabels[state]}
                </span>
              </p>
              {todo.priority > 0 && (
                <p className="row__statusline">
                  <span className="row__status-label">优先级</span>
                  <span className="row__status-value">{priorityLabel(todo.priority)}</span>
                </p>
              )}
              {todo.remindAt !== undefined && (
                <p className="row__statusline">
                  <span className="row__status-label">提醒</span>
                  <span className="row__status-value">{dayjs(todo.remindAt).format('M月D日 HH:mm')}</span>
                </p>
              )}
              {todo.parentId && (
                <p className="row__statusline">
                  <span className="row__status-label">类型</span>
                  <span className="row__status-value">子任务</span>
                </p>
              )}
              {todo.noteId && (
                <p className="row__statusline">
                  <span className="row__status-label">上下文</span>
                  <span className="row__status-value">关联笔记</span>
                </p>
              )}
              {todo.completedAt !== undefined && (
                <p className="row__statusline">
                  <span className="row__status-label">完成于</span>
                  <span className="row__status-value">{dayjs(todo.completedAt).format('M月D日 HH:mm')}</span>
                </p>
              )}
            </div>
            {todo.attachments.length > 0 && (
              <div className="row__group row__group--attachments">
                <p className="row__attachments-title">
                  <span>附件</span>
                  <span>{todo.attachments.length}</span>
                </p>
                <div className="row__attachments">
                  {todo.attachments.map((attachment, index) => (
                    <AttachmentThumb
                      key={attachment.id}
                      attachment={attachment}
                      index={index}
                      total={todo.attachments.length}
                      failed={failed.has(attachment.id)}
                      fresh={freshAttachmentIds.has(attachment.id)}
                      onOpen={() => onOpenImage(todo, index)}
                      onError={() => onAttachmentError(attachment.id)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}

interface ThumbProps {
  attachment: Attachment
  index: number
  total: number
  failed: boolean
  fresh: boolean
  onOpen(): void
  onError(): void
}

function AttachmentThumb({ attachment, index, total, failed, fresh, onOpen, onError }: ThumbProps) {
  if (failed) {
    return (
      <span className="attachment-thumb attachment-thumb--failed">
        <span className="attachment-thumb__fallback">无法加载</span>
      </span>
    )
  }
  return (
    <button
      type="button"
      className={`attachment-thumb${fresh ? ' is-new' : ''}`}
      aria-label={`查看附件 ${index + 1}，共 ${total} 张`}
      onClick={onOpen}
    >
      <img
        src={attachmentUrl(attachment.file)}
        alt={`附件 ${index + 1}`}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={onError}
      />
    </button>
  )
}

function NowLine({ now }: { now: number }) {
  return (
    <li className="now-line" aria-label={`现在 ${dayjs(now).format('HH:mm')}`}>
      <span className="now-line__label">现在 {dayjs(now).format('HH:mm')}</span>
      <span className="now-line__rule" aria-hidden="true" />
    </li>
  )
}

interface DayListProps {
  day: string
  groups: DayGroups
  now: number
  today: boolean
  complete: boolean
  /** 新建、菜单、接入页或日历浮层打开时，Esc 应优先关闭浮层而不是条目详情。 */
  escapeSuspended?: boolean
  onChangeStatus(todo: Todo, status: TodoStatus): void
  onDelete(todo: Todo): void
  onEdit(todo: Todo): void
}

function DayList({
  day,
  groups,
  now,
  today,
  complete,
  escapeSuspended = false,
  onChangeStatus,
  onDelete,
  onEdit
}: DayListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
  const [heldDone, setHeldDone] = useState<ReadonlyMap<string, HeldDone>>(() => new Map())
  const listRef = useRef<HTMLDivElement>(null)
  const holdTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const transitionTimersRef = useRef(new Set<number>())
  const openTimerRef = useRef<number | null>(null)
  const reduceMotion = useReducedMotion()

  const allTodos = useMemo(
    () => [...groups.overdue, ...groups.ongoing, ...groups.upcoming, ...groups.archived],
    [groups]
  )
  const allIds = useMemo(() => new Set(allTodos.map((todo) => todo.id)), [allTodos])

  const activeCount = groups.overdue.length + groups.ongoing.length + groups.upcoming.length
  const heldRows = useMemo(() => [...heldDone.values()], [heldDone])
  const hasActive = activeCount > 0 || heldRows.length > 0

  const heldById = useMemo(() => {
    const map = new Map<string, Todo>()
    for (const row of heldRows) {
      const todo = allTodos.find((item) => item.id === row.todoId)
      if (todo && todo.status === 'done') map.set(todo.id, todo)
    }
    return map
  }, [heldRows, allTodos])
  const heldIds = useMemo(() => new Set(heldById.keys()), [heldById])
  const archivedTodos = useMemo(
    () => groups.archived.filter((todo) => !heldIds.has(todo.id)),
    [groups.archived, heldIds]
  )

  function heldInGroup(group: ActiveGroup): Todo[] {
    return heldRows
      .filter((row) => row.group === group)
      .map((row) => heldById.get(row.todoId))
      .filter((todo): todo is Todo => todo !== undefined)
  }

  const heldOverdue = heldInGroup('overdue')
  const heldOngoing = heldInGroup('ongoing')
  const heldUpcoming = heldInGroup('upcoming')
  const displayOverdue = [
    ...groups.overdue.filter((todo) => !heldIds.has(todo.id)),
    ...heldOverdue
  ]
  const displayOngoing = [
    ...groups.ongoing.filter((todo) => !heldIds.has(todo.id)),
    ...heldOngoing
  ]
  const displayUpcoming = [
    ...groups.upcoming.filter((todo) => !heldIds.has(todo.id)),
    ...heldUpcoming
  ].sort(
    (a, b) =>
      (anchorTime(a) ?? Number.MAX_SAFE_INTEGER) - (anchorTime(b) ?? Number.MAX_SAFE_INTEGER) ||
      a.createdAt - b.createdAt ||
      a.id.localeCompare(b.id)
  )
  const upcomingInsert = today
    ? displayUpcoming.findIndex((todo) => (anchorTime(todo) ?? Number.MAX_SAFE_INTEGER) > now)
    : -1
  const timelineIndex = upcomingInsert === -1 ? displayUpcoming.length : upcomingInsert

  const releaseHeld = useCallback((id: string) => {
    const timer = holdTimersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      holdTimersRef.current.delete(id)
    }
    setHeldDone((current) => {
      if (!current.has(id)) return current
      const next = new Map(current)
      next.delete(id)
      return next
    })
  }, [])

  const clearTransitionTimers = useCallback(() => {
    for (const timer of transitionTimersRef.current) window.clearTimeout(timer)
    transitionTimersRef.current.clear()
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
  }, [])

  const schedule = useCallback((task: () => void, delay: number) => {
    const timer = window.setTimeout(() => {
      transitionTimersRef.current.delete(timer)
      task()
    }, delay)
    transitionTimersRef.current.add(timer)
    return timer
  }, [])

  useEffect(() => {
    const timers = holdTimersRef.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  useEffect(() => {
    return () => {
      clearTransitionTimers()
    }
  }, [clearTransitionTimers])

  const ensureDetailVisible = useCallback(
    (rowId: string, delay: number) => {
      schedule(() => {
        const row = listRef.current?.querySelector<HTMLElement>(`[data-row-id="${rowId}"]`)
        const detail = row?.querySelector<HTMLElement>('.row__detail-wrapper')
        const scroller = row?.closest<HTMLElement>('.panel__body')
        if (!row || !detail || !scroller) return
        const overlap = detail.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom
        if (overlap <= 0) return
        scroller.scrollBy({
          top: overlap + 12,
          behavior: reduceMotion ? 'auto' : 'smooth'
        })
      }, delay)
    },
    [reduceMotion, schedule]
  )

  const pinRow = useCallback(
    (rowId: string, duration: number) => {
      if (reduceMotion) return
      const row = listRef.current?.querySelector<HTMLElement>(`[data-row-id="${rowId}"]`)
      const scroller = row?.closest<HTMLElement>('.panel__body')
      if (!row || !scroller) return
      const startTop = row.getBoundingClientRect().top
      const startedAt = performance.now()
      let frame = 0
      let active = true
      const stop = (): void => {
        active = false
        cancelAnimationFrame(frame)
        window.removeEventListener('wheel', stop)
        window.removeEventListener('pointerdown', stop, true)
      }
      window.addEventListener('wheel', stop, { passive: true })
      window.addEventListener('pointerdown', stop, true)
      const tick = (time: number): void => {
        if (!active) return
        if (!row.isConnected) {
          stop()
          return
        }
        const delta = row.getBoundingClientRect().top - startTop
        if (Math.abs(delta) >= 0.5) scroller.scrollTop += delta
        if (time - startedAt < duration) frame = requestAnimationFrame(tick)
        else stop()
      }
      frame = requestAnimationFrame(tick)
    },
    [reduceMotion]
  )

  function toggleExpanded(todo: Todo): void {
    const id = todo.id
    clearTransitionTimers()

    // 收起由 CSS 过渡完成；再次点击同一行时直接重新展开，过渡会从当前高度平滑折返。
    if (expandedId === id) {
      setExpandedId(null)
      return
    }

    if (expandedId) {
      // 切换行：先让上一行收起，下一行错开一帧节奏展开，同时固定列表视口位置。
      setExpandedId(null)
      pinRow(id, SWITCH_SETTLE_MS)
      openTimerRef.current = window.setTimeout(() => {
        openTimerRef.current = null
        setExpandedId(id)
      }, SWITCH_STAGGER_MS)
      ensureDetailVisible(id, SWITCH_STAGGER_MS + DETAIL_OPEN_MS + 20)
      return
    }

    setExpandedId(id)
    ensureDetailVisible(id, DETAIL_OPEN_MS + 20)
  }

  function changeStatus(todo: Todo, status: TodoStatus): void {
    if (todo.status === 'pending' && status === 'done') {
      const group: ActiveGroup = groups.overdue.some((item) => item.id === todo.id)
        ? 'overdue'
        : groups.ongoing.some((item) => item.id === todo.id)
          ? 'ongoing'
          : 'upcoming'
      setHeldDone((current) => {
        const next = new Map(current)
        next.set(todo.id, { todoId: todo.id, group })
        return next
      })
      const existing = holdTimersRef.current.get(todo.id)
      if (existing) clearTimeout(existing)
      holdTimersRef.current.set(
        todo.id,
        setTimeout(() => releaseHeld(todo.id), 750)
      )
    } else {
      releaseHeld(todo.id)
    }
    onChangeStatus(todo, status)
  }

  function openRowMenu(todo: Todo): void {
    setMenuId((current) => (current === todo.id ? null : todo.id))
    setConfirmDeleteId(null)
  }

  function closeRowMenu(): void {
    setMenuId(null)
    setConfirmDeleteId(null)
  }

  function confirmDelete(todo: Todo): void {
    closeRowMenu()
    onDelete(todo)
  }

  function editRow(todo: Todo): void {
    closeRowMenu()
    onEdit(todo)
  }

  useEffect(() => {
    setExpandedId(null)
    setMenuId(null)
    setConfirmDeleteId(null)
    clearTransitionTimers()
    setHeldDone(new Map())
    for (const timer of holdTimersRef.current.values()) clearTimeout(timer)
    holdTimersRef.current.clear()
  }, [clearTransitionTimers, day])

  useEffect(() => {
    if (expandedId && !allIds.has(expandedId)) setExpandedId(null)
    if (menuId && !allIds.has(menuId)) {
      setMenuId(null)
      setConfirmDeleteId(null)
    }
  }, [allIds, expandedId, menuId])

  const openImage = useCallback((todo: Todo, index: number) => {
    window.api.openImageViewer({
      images: todo.attachments.map((attachment) => attachmentUrl(attachment.file)),
      index,
      title: todo.title
    })
  }, [])

  const markFailed = useCallback((id: string) => {
    setFailed((current) => {
      if (current.has(id)) return current
      const next = new Set(current)
      next.add(id)
      return next
    })
  }, [])

  useEffect(() => {
    if (!menuId && (escapeSuspended || !expandedId)) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (menuId) {
        event.preventDefault()
        event.stopPropagation()
        setMenuId(null)
        setConfirmDeleteId(null)
        return
      }
      if (escapeSuspended || !expandedId) return
      event.preventDefault()
      event.stopPropagation()
      clearTransitionTimers()
      setExpandedId(null)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [clearTransitionTimers, escapeSuspended, expandedId, menuId])

  useEffect(() => {
    if (!menuId) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (target instanceof Element && target.closest('.row__menu, .row__more')) return
      setMenuId(null)
      setConfirmDeleteId(null)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [menuId])

  function renderRow(todo: Todo, options: { tone?: 'overdue' | 'ongoing'; archived?: boolean } = {}) {
    return (
      <TodoRow
        key={todo.id}
        todo={todo}
        now={now}
        tone={options.tone}
        archived={options.archived}
        expanded={expandedId === todo.id}
        menuOpen={menuId === todo.id}
        confirmingDelete={confirmDeleteId === todo.id}
        failed={failed}
        onToggleExpanded={toggleExpanded}
        onOpenMenu={openRowMenu}
        onCloseMenu={closeRowMenu}
        onRequestDelete={(item) => setConfirmDeleteId(item.id)}
        onConfirmDelete={confirmDelete}
        onCancelDelete={() => setConfirmDeleteId(null)}
        onChangeStatus={changeStatus}
        onEdit={editRow}
        onOpenImage={openImage}
        onAttachmentError={markFailed}
      />
    )
  }

  return (
    <div className="day-list" ref={listRef}>
      <div className="day-list__head">
        <span>{today ? '今日安排' : '当日安排'}</span>
        <span>{activeCount} 项待办</span>
      </div>

      {hasActive && (
        <ul className="rows">
          {displayOverdue.map((todo) =>
            renderRow(todo, {
              tone: heldIds.has(todo.id) ? undefined : 'overdue',
              archived: heldIds.has(todo.id)
            })
          )}
          {displayOngoing.map((todo) =>
            renderRow(todo, {
              tone: heldIds.has(todo.id) ? undefined : 'ongoing',
              archived: heldIds.has(todo.id)
            })
          )}
          {displayUpcoming.map((todo, index) => (
            <Fragment key={todo.id}>
              {today && index === timelineIndex && <NowLine now={now} />}
              {renderRow(todo, { archived: heldIds.has(todo.id) })}
            </Fragment>
          ))}
          {today && timelineIndex === displayUpcoming.length && <NowLine now={now} />}
        </ul>
      )}

      {archivedTodos.length > 0 && (
        <details className="archive">
          <summary className="archive__summary">
            <span className="archive__label">已完成与已取消</span>
            <span className="archive__count">{archivedTodos.length}</span>
            <span className="archive__chevron" aria-hidden="true">
              ⌄
            </span>
          </summary>
          <ul className="rows rows--archived">
            {archivedTodos.map((todo) => renderRow(todo, { archived: true }))}
          </ul>
        </details>
      )}

      {complete && (
        <p className="day-complete">{today ? '今天的安排都完成了' : '这一天的安排都完成了'}</p>
      )}
    </div>
  )
}

export default memo(DayList)