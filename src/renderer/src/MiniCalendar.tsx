import { useState } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import { ChevronLeftIcon, ChevronRightIcon } from './icons'

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日']

interface MiniCalendarProps {
  selectedDay: string
  todayDay: string
  onSelect(day: string): void
}

export default function MiniCalendar({ selectedDay, todayDay, onSelect }: MiniCalendarProps) {
  const [cursor, setCursor] = useState<Dayjs>(() => dayjs(selectedDay).startOf('month'))
  const leading = (cursor.startOf('month').day() + 6) % 7
  const daysInMonth = cursor.daysInMonth()
  const cells = Array.from({ length: 42 }, (_, index) => {
    const dayOfMonth = index - leading + 1
    return dayOfMonth >= 1 && dayOfMonth <= daysInMonth ? dayOfMonth : null
  })

  return (
    <div className="mini-calendar" role="dialog" aria-label="选择日期">
      <div className="mini-calendar__head">
        <button
          type="button"
          className="mini-calendar__nav"
          aria-label="上个月"
          onClick={() => setCursor(cursor.subtract(1, 'month'))}
        >
          <ChevronLeftIcon />
        </button>
        <span className="mini-calendar__title">
          {cursor.format('YYYY')}年 {cursor.format('M')}月
        </span>
        <button
          type="button"
          className="mini-calendar__nav"
          aria-label="下个月"
          onClick={() => setCursor(cursor.add(1, 'month'))}
        >
          <ChevronRightIcon />
        </button>
      </div>

      <div className="mini-calendar__grid">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="mini-calendar__weekday">
            {label}
          </span>
        ))}
        {cells.map((dayOfMonth, index) => {
          if (dayOfMonth === null) {
            return <span key={`blank-${index}`} className="mini-calendar__blank" />
          }
          const date = cursor.date(dayOfMonth)
          const key = date.format('YYYY-MM-DD')
          const selected = key === selectedDay
          const today = key === todayDay
          return (
            <button
              key={key}
              type="button"
              className={`mini-calendar__day${selected ? ' is-selected' : ''}${
                today ? ' is-today' : ''
              }`}
              aria-pressed={selected}
              aria-label={date.format('M月D日')}
              onClick={() => onSelect(key)}
            >
              {dayOfMonth}
            </button>
          )
        })}
      </div>
    </div>
  )
}