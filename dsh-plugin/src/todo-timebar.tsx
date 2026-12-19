import { useEffect, useRef, useState, type ReactElement } from 'react'
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from './icons'
import {
  WEEKDAY_SHORT,
  formatDayHeading,
  formatMonthTitle,
  monthGridKeys,
  monthOfDay,
  parseDayKey,
  relativeDayLabel,
  shiftMonth,
  weekDayKeys,
  type CalendarMonth,
  type TodoDayCounts,
  type TodoTimeScope
} from './todo-time'

export interface WeekStripProps {
  /** The date whose natural week is rendered. */
  selectedDay: string
  /** The filtered day, or empty string while the whole list is shown. */
  activeDay: string
  todayDay: string
  countsByDay: ReadonlyMap<string, TodoDayCounts>
  onSelectDay: (day: string) => void
}

function countSummary(counts: TodoDayCounts | undefined): string {
  if (!counts || counts.total === 0) return ''
  const history = counts.done + counts.cancelled
  const parts: string[] = []
  if (counts.pending > 0) parts.push(`${counts.pending} 项待处理`)
  if (history > 0) parts.push(`${history} 项已完成或已取消`)
  return parts.join('，')
}

export function WeekStrip({
  selectedDay,
  activeDay,
  todayDay,
  countsByDay,
  onSelectDay
}: WeekStripProps): ReactElement {
  const keys = weekDayKeys(selectedDay)
  return (
    <div className="wb-week-strip" role="group" aria-label="本周日期">
      {keys.map((key, index) => {
        const date = parseDayKey(key)
        if (!date) return null
        const counts = countsByDay.get(key)
        const pending = counts?.pending ?? 0
        const history = (counts?.done ?? 0) + (counts?.cancelled ?? 0)
        const selected = key === activeDay
        const today = key === todayDay
        const weekday = WEEKDAY_SHORT[index] ?? ''
        const label = `${date.getMonth() + 1}月${date.getDate()}日 周${weekday}`
        const summary = countSummary(counts)
        const classes = ['wb-week-day']
        if (selected) classes.push('is-selected')
        if (today) classes.push('is-today')
        if (pending > 0) classes.push('has-pending')
        else if (history > 0) classes.push('has-history')
        return (
          <button
            key={key}
            type="button"
            className={classes.join(' ')}
            data-date={key}
            aria-pressed={selected}
            aria-current={today ? 'date' : undefined}
            aria-label={summary ? `${label}，${summary}` : label}
            title={summary ? `${label} · ${summary}` : label}
            onClick={() => onSelectDay(key)}
          >
            <span className="wb-week-day__weekday">{weekday}</span>
            <span className="wb-week-day__date">{date.getDate()}</span>
            <span className="wb-week-day__dot" aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}

export interface MiniCalendarProps {
  selectedDay: string
  todayDay: string
  cursor: CalendarMonth
  countsByDay: ReadonlyMap<string, TodoDayCounts>
  onSelectDay: (day: string) => void
  onShiftMonth: (delta: number) => void
}

export function MiniCalendar({
  selectedDay,
  todayDay,
  cursor,
  countsByDay,
  onSelectDay,
  onShiftMonth
}: MiniCalendarProps): ReactElement {
  const cells = monthGridKeys(cursor.year, cursor.monthIndex)
  return (
    <div className="wb-mini-calendar" role="dialog" aria-label="选择日期">
      <div className="wb-mini-calendar__head">
        <button
          type="button"
          className="wb-mini-calendar__nav"
          aria-label="上个月"
          title="上个月"
          onClick={() => onShiftMonth(-1)}
        >
          <ChevronLeftIcon className="wb-icon" />
        </button>
        <span className="wb-mini-calendar__title">{formatMonthTitle(cursor)}</span>
        <button
          type="button"
          className="wb-mini-calendar__nav"
          aria-label="下个月"
          title="下个月"
          onClick={() => onShiftMonth(1)}
        >
          <ChevronRightIcon className="wb-icon" />
        </button>
      </div>
      <div className="wb-mini-calendar__grid">
        {WEEKDAY_SHORT.map((label) => (
          <span key={label} className="wb-mini-calendar__weekday" aria-hidden="true">{label}</span>
        ))}
        {cells.map((key, index) => {
          if (!key) {
            return <span key={`blank-${index}`} className="wb-mini-calendar__blank" aria-hidden="true" />
          }
          const date = parseDayKey(key)
          if (!date) return <span key={`blank-${index}`} className="wb-mini-calendar__blank" aria-hidden="true" />
          const counts = countsByDay.get(key)
          const pending = counts?.pending ?? 0
          const history = (counts?.done ?? 0) + (counts?.cancelled ?? 0)
          const selected = key === selectedDay
          const today = key === todayDay
          const heading = formatDayHeading(key)
          const summary = countSummary(counts)
          const classes = ['wb-mini-calendar__day']
          if (selected) classes.push('is-selected')
          if (today) classes.push('is-today')
          return (
            <button
              key={key}
              type="button"
              className={classes.join(' ')}
              data-date={key}
              aria-pressed={selected}
              aria-current={today ? 'date' : undefined}
              aria-label={summary ? `${heading.full}，${summary}` : `${heading.full}，无待办`}
              title={summary ? `${heading.full} · ${summary}` : `${heading.full} · 无待办`}
              onClick={() => onSelectDay(key)}
            >
              <span className="wb-mini-calendar__num">{date.getDate()}</span>
              {pending + history > 0 ? (
                <span
                  className={'wb-mini-calendar__dot' + (pending === 0 ? ' is-history' : '')}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export interface TodoTimebarProps {
  scope: TodoTimeScope
  selectedDay: string
  todayDay: string
  countsByDay: ReadonlyMap<string, TodoDayCounts>
  onSelectScope: (scope: TodoTimeScope) => void
  onSelectDay: (day: string) => void
  onShiftDay: (delta: number) => void
  onToday: () => void
}

export function TodoTimebar({
  scope,
  selectedDay,
  todayDay,
  countsByDay,
  onSelectScope,
  onSelectDay,
  onShiftDay,
  onToday
}: TodoTimebarProps): ReactElement {
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [cursor, setCursor] = useState<CalendarMonth>(() => monthOfDay(selectedDay))
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const heading = formatDayHeading(selectedDay)
  const relative = scope === 'day' ? relativeDayLabel(selectedDay, todayDay) : ''

  useEffect(() => {
    if (!calendarOpen) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node | null
      if (!target) return
      if (popoverRef.current && popoverRef.current.contains(target)) return
      if (triggerRef.current && triggerRef.current.contains(target)) return
      setCalendarOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setCalendarOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [calendarOpen])

  const chooseDay = (day: string): void => {
    setCalendarOpen(false)
    onSelectDay(day)
  }

  const chooseDayFromCalendar = (day: string): void => {
    setCalendarOpen(false)
    onSelectDay(day)
    window.requestAnimationFrame(() => triggerRef.current?.focus())
  }

  const toggleCalendar = (): void => {
    if (!calendarOpen) setCursor(monthOfDay(selectedDay))
    setCalendarOpen((open) => !open)
  }

  const selectScope = (next: TodoTimeScope): void => {
    setCalendarOpen(false)
    onSelectScope(next)
  }

  const shiftDay = (delta: number): void => {
    setCalendarOpen(false)
    onShiftDay(delta)
  }

  const selectToday = (): void => {
    setCalendarOpen(false)
    onToday()
  }

  return (
    <div className="wb-todo-timebar" role="group" aria-label="待办时间切换">
      <div className="wb-time-tabs" role="group" aria-label="待办时间范围">
        <button
          type="button"
          className={'wb-switch-tab' + (scope === 'all' ? ' is-active' : '')}
          aria-pressed={scope === 'all'}
          onClick={() => selectScope('all')}
        >
          全部
        </button>
        <button
          type="button"
          className={'wb-switch-tab' + (scope === 'day' ? ' is-active' : '')}
          aria-pressed={scope === 'day'}
          onClick={() => selectScope('day')}
        >
          按日
        </button>
      </div>

      <WeekStrip
        selectedDay={selectedDay}
        activeDay={scope === 'day' ? selectedDay : ''}
        todayDay={todayDay}
        countsByDay={countsByDay}
        onSelectDay={chooseDay}
      />

      <div className="wb-date-nav">
        <button
          type="button"
          className="wb-date-nav__btn"
          aria-label="前一天"
          title="前一天"
          onClick={() => shiftDay(-1)}
        >
          <ChevronLeftIcon className="wb-icon" />
        </button>
        <button
          ref={triggerRef}
          type="button"
          className={'wb-date-title' + (calendarOpen ? ' is-open' : '')}
          aria-haspopup="dialog"
          aria-expanded={calendarOpen}
          aria-label={`${heading.full}，打开日历`}
          title="选择日期查看当日待办"
          onClick={toggleCalendar}
        >
          <span className="wb-date-title__main">
            {heading.monthDay}
            {relative ? <em className="wb-date-title__relative">{relative}</em> : null}
            <ChevronDownIcon className="wb-date-chevron" />
          </span>
          <span className="wb-date-title__sub">{heading.sub}</span>
        </button>

        {calendarOpen ? (
          <div className="wb-date-popover" ref={popoverRef}>
            <MiniCalendar
              selectedDay={selectedDay}
              todayDay={todayDay}
              cursor={cursor}
              countsByDay={countsByDay}
              onSelectDay={chooseDayFromCalendar}
              onShiftMonth={(delta) => setCursor((current) => shiftMonth(current.year, current.monthIndex, delta))}
            />
          </div>
        ) : null}

        <button
          type="button"
          className="wb-date-nav__btn"
          aria-label="后一天"
          title="后一天"
          onClick={() => shiftDay(1)}
        >
          <ChevronRightIcon className="wb-icon" />
        </button>
        <button
          type="button"
          className={'wb-date-nav__btn wb-date-nav__btn--today' + (scope === 'day' && selectedDay === todayDay ? ' is-current' : '')}
          aria-label="查看今天的待办"
          title="查看今天"
          onClick={selectToday}
        >
          今天
        </button>
      </div>
    </div>
  )
}
