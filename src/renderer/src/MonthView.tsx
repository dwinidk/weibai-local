import { useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { monthLoad, type MonthDayLoad } from '../../shared/derive'
import type { Todo } from '../../shared/todo'
import { ChevronLeftIcon, ChevronRightIcon } from './icons'

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日']

interface MonthViewProps {
  month: string
  selectedDay: string
  todayDay: string
  todos: Todo[]
  loaded: boolean
  error: string | null
  onShiftMonth(delta: number): void
  onSelectDay(day: string): void
}

function dayLabel(date: dayjs.Dayjs, load: MonthDayLoad | undefined): string {
  const base = date.format('M月D日')
  if (!load || load.total === 0) return `${base}，无待办`
  if (load.isClosedLoop) return `${base}，${load.total}项待办，已全部完成`
  return `${base}，${load.total}项待办，${load.remaining}项未完成`
}

function closedTitle(total: number): string {
  return total > 1 ? `${total} 项待办已全部完成` : '当日待办已全部完成'
}

function ClosedLoopMark({ on, fresh }: { on: boolean; fresh: boolean }) {
  const classes = ['month-day__closed']
  if (on) classes.push('is-on')
  if (on && fresh) classes.push('is-new')
  return (
    <span className={classes.join(' ')} aria-hidden="true">
      <svg className="month-day__closed-ring" viewBox="0 0 12 12" focusable="false">
        <path d="M6.1 1.9c2.25-.08 4.04 1.65 4.02 4 0 2.42-1.84 4.24-4.2 4.2-2.36-.04-4.1-1.86-4.04-4.24.05-2.36 1.84-3.94 4.22-3.96Z" />
      </svg>
      {on && fresh && <i className="month-day__closed-ripple" />}
    </span>
  )
}

export default function MonthView({
  month,
  selectedDay,
  todayDay,
  todos,
  loaded,
  error,
  onShiftMonth,
  onSelectDay
}: MonthViewProps) {
  const anchor = dayjs(`${month}-01`)
  const offset = (anchor.day() + 6) % 7
  const daysInMonth = anchor.daysInMonth()
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7
  const gridStart = anchor.subtract(offset, 'day')

  const loads = useMemo(() => {
    const [yearText, monthText] = month.split('-')
    return monthLoad(todos, Number(yearText), Number(monthText))
  }, [todos, month])

  const [freshDays, setFreshDays] = useState<ReadonlySet<string>>(() => new Set())
  const baselineRef = useRef<{ month: string; closed: Set<string>; seen: Set<string> } | null>(null)
  const freshTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    if (!loaded) return
    const closed = new Set<string>()
    const seen = new Set<string>()
    for (const [key, load] of Object.entries(loads)) {
      if (load.total > 0) seen.add(key)
      if (load.isClosedLoop) closed.add(key)
    }

    const baseline = baselineRef.current
    if (!baseline || baseline.month !== month) {
      baselineRef.current = { month, closed, seen }
      setFreshDays((current) => (current.size === 0 ? current : new Set()))
      return
    }

    const next = new Set<string>()
    for (const key of closed) {
      if (!baseline.closed.has(key) && baseline.seen.has(key)) next.add(key)
    }
    baselineRef.current = { month, closed, seen }
    if (next.size === 0) return

    setFreshDays((current) => new Set([...current, ...next]))
    for (const key of next) {
      const existing = freshTimersRef.current.get(key)
      if (existing) clearTimeout(existing)
      freshTimersRef.current.set(
        key,
        setTimeout(() => {
          freshTimersRef.current.delete(key)
          setFreshDays((current) => {
            if (!current.has(key)) return current
            const copy = new Set(current)
            copy.delete(key)
            return copy
          })
        }, 480)
      )
    }
  }, [loaded, loads, month])

  useEffect(() => {
    const timers = freshTimersRef.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  return (
    <div className="month-view">
      <div className="month-view__head">
        <button
          type="button"
          className="month-view__nav"
          aria-label="上个月"
          title="上个月"
          onClick={() => onShiftMonth(-1)}
        >
          <ChevronLeftIcon />
        </button>
        <span className="month-view__title">{anchor.format('YYYY年M月')}</span>
        <button
          type="button"
          className="month-view__nav"
          aria-label="下个月"
          title="下个月"
          onClick={() => onShiftMonth(1)}
        >
          <ChevronRightIcon />
        </button>
      </div>

      <div className="month-grid">
        <div className="month-grid__weekdays" aria-hidden="true">
          {WEEKDAY_LABELS.map((label) => (
            <span key={label} className="month-grid__weekday">
              {label}
            </span>
          ))}
        </div>
        <div className="month-grid__days">
          {Array.from({ length: cellCount }, (_, index) => {
            const date = gridStart.add(index, 'day')
            const key = date.format('YYYY-MM-DD')
            const load = loads[key]
            const closed = load?.isClosedLoop ?? false
            const dotCount = load && load.total > 0 ? Math.min(load.total, 3) : 0
            const classes = ['month-day']
            if (date.month() !== anchor.month()) classes.push('is-outside')
            if (key === todayDay) classes.push('is-today')
            if (key === selectedDay) classes.push('is-selected')
            return (
              <button
                key={key}
                type="button"
                className={classes.join(' ')}
                aria-pressed={key === selectedDay}
                aria-label={dayLabel(date, load)}
                title={closed ? closedTitle(load?.total ?? 0) : undefined}
                onClick={() => onSelectDay(key)}
              >
                <span className="month-day__num">{date.format('D')}</span>
                <span className="month-day__mark" aria-hidden="true">
                  {dotCount > 0 && (
                    <span className="month-day__dots" data-faded={closed}>
                      {Array.from({ length: dotCount }, (_, dotIndex) => (
                        <i
                          key={dotIndex}
                          className={`month-day__dot${
                            dotCount === 3 && dotIndex === dotCount - 1
                              ? ' month-day__dot--dense'
                              : ''
                          }`}
                        />
                      ))}
                    </span>
                  )}
                  {dotCount > 0 && (
                    <ClosedLoopMark on={closed} fresh={freshDays.has(key)} />
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="month-view__legend" aria-hidden="true">
        <span className="month-view__legend-mark" />
        <span>当日闭环</span>
      </div>

      {error ? <p className="month-view__hint">{error}</p> : !loaded && <p className="month-view__hint">正在读取数据…</p>}
    </div>
  )
}