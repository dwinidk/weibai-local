import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import {
  anchorTime,
  displayStateLabels,
  getDisplayState,
  type DayGroups
} from '../../shared/derive'
import type { Attachment, Todo } from '../../shared/todo'
import { ClockIcon } from './icons'

const DETAIL_OPEN_MS = 300
const DETAIL_CLOSE_DELAY_MS = 30
const DETAIL_CLOSE_MS = 220
const DETAIL_REFLOW_MS = 180
const CLOSING_STATE_MS = 320
const SWITCH_STAGGER_MS = 60

function timeText(todo: Todo): string {
  if (todo.kind === 'event') {
    return `${dayjs(todo.startAt).format('HH:mm')} — ${dayjs(todo.endAt).format('HH:mm')}`
  }
  return dayjs(todo.dueAt).format('HH:mm')
}

function detailTimeText(todo: Todo): string {
  if (todo.kind === 'event') {
    return `${dayjs(todo.startAt).format('YYYY年M月D日')}，${dayjs(todo.startAt).format(
      'HH:mm'
    )}–${dayjs(todo.endAt).format('HH:mm')}`
  }
  return `${dayjs(todo.dueAt).format('YYYY年M月D日')}，${dayjs(todo.dueAt).format('HH:mm')} 截止`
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
  closing: boolean
  failed: ReadonlySet<string>
  onToggleExpanded(todo: Todo): void
  onToggleStatus(todo: Todo): void
  onOpenImage(todo: Todo, index: number): void
  onAttachmentError(id: string): void
}

function TodoRow({
  todo,
  now,
  tone,
  archived = false,
  expanded,
  closing,
  failed,
  onToggleExpanded,
  onToggleStatus,
  onOpenImage,
  onAttachmentError
}: RowProps) {
  const classes = ['row', `row--${todo.kind}`]
  if (tone) classes.push(`row--${tone}`)
  if (archived) classes.push('row--archived')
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

  const reduceMotion = useReducedMotion()
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const heightAnimRef = useRef<Animation | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const attachmentIdsRef = useRef<ReadonlySet<string>>(
    new Set(todo.attachments.map((attachment) => attachment.id))
  )
  const firstAttachmentsRef = useRef(true)
  const [freshAttachmentIds, setFreshAttachmentIds] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return

    const currentHeight = outer.getBoundingClientRect().height
    heightAnimRef.current?.cancel()
    heightAnimRef.current = null
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    outer.style.height = `${currentHeight}px`

    if (!expanded) {
      if (!closing) {
        outer.style.height = '0px'
        outer.style.visibility = 'hidden'
        return
      }
      outer.style.visibility = 'visible'
      if (reduceMotion) {
        outer.style.height = '0px'
        outer.style.visibility = 'hidden'
        return
      }
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null
        const from = outer.getBoundingClientRect().height
        outer.style.height = `${from}px`
        const animation = outer.animate(
          [
            { height: `${from}px` },
            { height: '0px' }
          ],
          {
            duration: DETAIL_CLOSE_MS,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'forwards'
          }
        )
        heightAnimRef.current = animation
        animation.onfinish = () => {
          if (heightAnimRef.current !== animation) return
          heightAnimRef.current = null
          outer.style.height = '0px'
          outer.style.visibility = 'hidden'
        }
      }, DETAIL_CLOSE_DELAY_MS)
      return
    }

    outer.style.visibility = 'visible'
    const target = inner.scrollHeight
    if (reduceMotion) {
      outer.style.height = 'auto'
      return
    }
    const from = outer.getBoundingClientRect().height
    if (Math.abs(target - from) < 1) {
      outer.style.height = 'auto'
      return
    }
    const animation = outer.animate(
      [
        { height: `${from}px` },
        { height: `${target}px` }
      ],
      {
        duration: DETAIL_OPEN_MS,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards'
      }
    )
    heightAnimRef.current = animation
    animation.onfinish = () => {
      if (heightAnimRef.current !== animation) return
      heightAnimRef.current = null
      const next = inner.scrollHeight
      const settled = outer.getBoundingClientRect().height
      if (Math.abs(next - settled) < 1) {
        outer.style.height = 'auto'
        return
      }
      outer.style.height = `${settled}px`
      const adjust = outer.animate(
        [
          { height: `${settled}px` },
          { height: `${next}px` }
        ],
        {
          duration: DETAIL_REFLOW_MS,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards'
        }
      )
      heightAnimRef.current = adjust
      adjust.onfinish = () => {
        if (heightAnimRef.current !== adjust) return
        heightAnimRef.current = null
        outer.style.height = 'auto'
      }
    }
  }, [closing, expanded, reduceMotion])

  useEffect(() => {
    if (!expanded || closing) return
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return
    let frame = 0
    const observer = new ResizeObserver(() => {
      if (heightAnimRef.current) return
      const target = inner.scrollHeight
      const current = outer.getBoundingClientRect().height
      if (Math.abs(target - current) < 1) return
      if (reduceMotion) {
        outer.style.height = 'auto'
        return
      }
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (heightAnimRef.current) return
        const from = outer.getBoundingClientRect().height
        const to = inner.scrollHeight
        if (Math.abs(to - from) < 1) return
        outer.style.height = `${from}px`
        const animation = outer.animate(
          [
            { height: `${from}px` },
            { height: `${to}px` }
          ],
          {
            duration: DETAIL_REFLOW_MS,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards'
          }
        )
        heightAnimRef.current = animation
        animation.onfinish = () => {
          if (heightAnimRef.current !== animation) return
          heightAnimRef.current = null
          outer.style.height = 'auto'
        }
      })
    })
    observer.observe(inner)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [closing, expanded, reduceMotion])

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

  useEffect(() => {
    return () => {
      heightAnimRef.current?.cancel()
      heightAnimRef.current = null
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    }
  }, [])

  return (
    <li
      className={classes.join(' ')}
      data-expanded={expanded}
      data-closing={closing}
      data-row-id={todo.id}
    >
      <div className="row__main">
        <button
          type="button"
          className={checkClasses.join(' ')}
          aria-label={done ? `将“${todo.title}”重新设为待办` : `完成“${todo.title}”`}
          title={done ? '重新打开' : '标记完成'}
          onClick={() => onToggleStatus(todo)}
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
      </div>

      <div
        id={`todo-detail-${todo.id}`}
        ref={outerRef}
        className="row__detail-wrapper"
        role="region"
        aria-label={`${todo.title}的详情`}
        aria-hidden={!expanded}
        inert={!expanded}
        data-open={expanded}
      >
        <div className="row__detail-inner" ref={innerRef}>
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
  onToggleStatus(todo: Todo): void
}

export default function DayList({
  day,
  groups,
  now,
  today,
  complete,
  onToggleStatus
}: DayListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [closingId, setClosingId] = useState<string | null>(null)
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
  ].sort((a, b) => anchorTime(a) - anchorTime(b))
  const upcomingInsert = today
    ? displayUpcoming.findIndex((todo) => anchorTime(todo) > now)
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

    if (expandedId === id) {
      setExpandedId(null)
      setClosingId(id)
      schedule(() => setClosingId((current) => (current === id ? null : current)), CLOSING_STATE_MS)
      return
    }

    if (closingId === id) setClosingId(null)

    if (expandedId) {
      const previous = expandedId
      setExpandedId(null)
      setClosingId(previous)
      schedule(
        () => setClosingId((current) => (current === previous ? null : current)),
        CLOSING_STATE_MS
      )
      pinRow(id, CLOSING_STATE_MS)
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

  function toggleStatus(todo: Todo): void {
    if (todo.status === 'pending') {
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
    onToggleStatus(todo)
  }

  useEffect(() => {
    setExpandedId(null)
    setClosingId(null)
    clearTransitionTimers()
    setHeldDone(new Map())
    for (const timer of holdTimersRef.current.values()) clearTimeout(timer)
    holdTimersRef.current.clear()
  }, [clearTransitionTimers, day])

  useEffect(() => {
    if (expandedId && !allIds.has(expandedId)) setExpandedId(null)
    if (closingId && !allIds.has(closingId)) setClosingId(null)
  }, [allIds, closingId, expandedId])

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
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !expandedId) return
      event.preventDefault()
      event.stopPropagation()
      const todo = allTodos.find((item) => item.id === expandedId)
      if (todo) toggleExpanded(todo)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [allTodos, expandedId])

  function renderRow(todo: Todo, options: { tone?: 'overdue' | 'ongoing'; archived?: boolean } = {}) {
    return (
      <TodoRow
        key={todo.id}
        todo={todo}
        now={now}
        tone={options.tone}
        archived={options.archived}
        expanded={expandedId === todo.id}
        closing={closingId === todo.id}
        failed={failed}
        onToggleExpanded={toggleExpanded}
        onToggleStatus={toggleStatus}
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