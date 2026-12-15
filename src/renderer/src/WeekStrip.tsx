import dayjs, { type Dayjs } from 'dayjs'

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日']

function startOfNaturalWeek(day: string): Dayjs {
  const date = dayjs(day)
  return date.subtract((date.day() + 6) % 7, 'day')
}

interface WeekStripProps {
  selectedDay: string
  todayDay: string
  onSelect(day: string): void
}

export default function WeekStrip({ selectedDay, todayDay, onSelect }: WeekStripProps) {
  const start = startOfNaturalWeek(selectedDay)
  const days = Array.from({ length: 7 }, (_, index) => start.add(index, 'day'))

  return (
    <div className="week-strip" role="group" aria-label="本周日期">
      {days.map((date, index) => {
        const key = date.format('YYYY-MM-DD')
        const selected = key === selectedDay
        const today = key === todayDay
        const label = WEEKDAY_LABELS[index] ?? ''
        return (
          <button
            key={key}
            type="button"
            className={`week-strip__day${selected ? ' is-selected' : ''}${
              today ? ' is-today' : ''
            }`}
            data-date={key}
            aria-pressed={selected}
            aria-label={`${date.format('M月D日')} 周${label}`}
            onClick={() => onSelect(key)}
          >
            <span className="week-strip__weekday">{label}</span>
            <span className="week-strip__date">{date.format('D')}</span>
            <span className="week-strip__dot" aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}