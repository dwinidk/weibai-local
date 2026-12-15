import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import dayjs from 'dayjs'
import type { CreateTodoInput, Todo } from '../../shared/todo'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon } from './icons'
import './todo-composer.css'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const MINUTE_CHOICES = [0, 15, 30, 45]
const LAST_MINUTE = 23 * 60 + 59

interface Clock {
  hour: number
  minute: number
}

interface TodoComposerProps {
  initialDate: string
  onCancel: () => void
  onCreated: (todo: Todo) => void
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatClock(clock: Clock): string {
  return `${pad2(clock.hour)}:${pad2(clock.minute)}`
}

function todayKey(): string {
  return dayjs().format('YYYY-MM-DD')
}

function nextQuarter(fromNow: boolean): Clock {
  if (!fromNow) return { hour: 9, minute: 0 }
  const now = dayjs()
  const total = now.hour() * 60 + now.minute()
  const next = Math.min(LAST_MINUTE, Math.ceil((total + 1) / 15) * 15)
  return { hour: Math.floor(next / 60), minute: next % 60 }
}

function defaultTaskClock(date: string): Clock {
  return date === todayKey() ? nextQuarter(true) : { hour: 20, minute: 0 }
}

function defaultEventStart(date: string): Clock {
  if (date !== todayKey()) return { hour: 9, minute: 0 }
  const slot = nextQuarter(true)
  const total = Math.min(23 * 60 + 30, slot.hour * 60 + slot.minute)
  return { hour: Math.floor(total / 60), minute: total % 60 }
}

function plusOneHour(clock: Clock): Clock {
  const total = Math.min(LAST_MINUTE, clock.hour * 60 + clock.minute + 60)
  return { hour: Math.floor(total / 60), minute: total % 60 }
}

function atDate(date: string, clock: Clock): number {
  return dayjs(date).hour(clock.hour).minute(clock.minute).second(0).millisecond(0).valueOf()
}

export default function TodoComposer({
  initialDate,
  onCancel,
  onCreated
}: TodoComposerProps) {
  const [kind, setKind] = useState<'task' | 'event'>('task')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(initialDate)
  const [taskClock, setTaskClock] = useState<Clock>(() => defaultTaskClock(initialDate))
  const [eventStart, setEventStart] = useState<Clock>(() => defaultEventStart(initialDate))
  const [eventEnd, setEventEnd] = useState<Clock>(() => plusOneHour(defaultEventStart(initialDate)))
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const day = dayjs(date)
  const today = todayKey()
  const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD')
  const dayAfter = dayjs().add(2, 'day').format('YYYY-MM-DD')
  const startAt = atDate(date, eventStart)
  const endAt = atDate(date, eventEnd)
  const eventInvalid = kind === 'event' && endAt <= startAt
  const titleInvalid = attempted && title.trim() === ''

  function requestClose(): void {
    if (!submitting) onCancel()
  }

  function shiftDate(offset: number): void {
    setDate((current) => dayjs(current).add(offset, 'day').format('YYYY-MM-DD'))
  }

  function eventError(): string | null {
    return eventInvalid ? '结束时间需要晚于开始时间' : null
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setAttempted(true)
    if (submitting || title.trim() === '' || eventInvalid) return

    setSubmitting(true)
    setError(null)
    const trimmedDescription = description.trim()
    const base = {
      title: title.trim(),
      ...(trimmedDescription ? { description: trimmedDescription } : {})
    }

    let input: CreateTodoInput
    if (kind === 'task') {
      input = { kind: 'task', dueAt: atDate(date, taskClock), ...base }
    } else {
      input = { kind: 'event', startAt, endAt, ...base }
    }

    try {
      const todo = await window.api.createTodo(input)
      onCreated(todo)
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建失败，请重试')
      setSubmitting(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>): void {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    requestClose()
  }

  return (
    <div className="composer-layer">
      <button
        type="button"
        className="composer-backdrop"
        aria-label="关闭新建待办"
        tabIndex={-1}
        onClick={requestClose}
      />
      <form
        className="composer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="todo-composer-title"
        onSubmit={(event) => void handleSubmit(event)}
        onKeyDown={handleKeyDown}
      >
        <header className="composer__head">
          <div>
            <span className="composer__eyebrow">NEW ENTRY</span>
            <h2 className="composer__title" id="todo-composer-title">
              新建待办
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn composer__close"
            aria-label="关闭新建待办"
            onClick={requestClose}
          >
            <CloseIcon />
          </button>
        </header>

        <div className="composer__body">
          <div className="composer__field" role="radiogroup" aria-label="待办类型">
            <span className="composer__label">类型</span>
            <div className="composer__type">
              <button
                type="button"
                role="radio"
                aria-checked={kind === 'task'}
                className={`composer-type${kind === 'task' ? ' is-active' : ''}`}
                onClick={() => setKind('task')}
              >
                <span className="composer-type__dot" aria-hidden="true" />
                <span className="composer-type__copy">
                  <strong>任务</strong>
                  <small>设定一个截止时间</small>
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={kind === 'event'}
                className={`composer-type${kind === 'event' ? ' is-active' : ''}`}
                onClick={() => setKind('event')}
              >
                <span className="composer-type__dot" aria-hidden="true" />
                <span className="composer-type__copy">
                  <strong>事件</strong>
                  <small>占用一段时间</small>
                </span>
              </button>
            </div>
          </div>

          <label className="composer__field">
            <span className="composer__label">
              名称
              <i>必填</i>
            </span>
            <input
              ref={titleRef}
              className={`composer__input${titleInvalid ? ' is-invalid' : ''}`}
              type="text"
              value={title}
              maxLength={200}
              placeholder="要做什么？"
              aria-invalid={titleInvalid}
              onChange={(event) => setTitle(event.target.value)}
            />
            {titleInvalid && <span className="composer__error">请输入待办名称</span>}
          </label>

          <div className="composer__field">
            <span className="composer__label">日期</span>
            <div className="composer__date">
              <button
                type="button"
                className="composer-step"
                aria-label="前一天"
                title="前一天"
                onClick={() => shiftDate(-1)}
              >
                <ChevronLeftIcon />
              </button>
              <div className="composer__date-display">
                <CalendarIcon />
                <span className="composer__date-copy">
                  <strong>
                    {day.format('M月D日')} {WEEKDAYS[day.day()] ?? ''}
                  </strong>
                  <span>
                    {day.format('YYYY')} / {day.format('MM')} / {day.format('DD')}
                  </span>
                </span>
              </div>
              <button
                type="button"
                className="composer-step"
                aria-label="后一天"
                title="后一天"
                onClick={() => shiftDate(1)}
              >
                <ChevronRightIcon />
              </button>
            </div>
            <div className="composer__quick">
              {[
                { label: '今天', value: today },
                { label: '明天', value: tomorrow },
                { label: '后天', value: dayAfter }
              ].map((quick) => (
                <button
                  key={quick.value}
                  type="button"
                  className={`composer-quick${date === quick.value ? ' is-active' : ''}`}
                  aria-pressed={date === quick.value}
                  onClick={() => setDate(quick.value)}
                >
                  {quick.label}
                </button>
              ))}
            </div>
          </div>

          <div className="composer__field">
            <span className="composer__label">时间</span>
            {kind === 'task' ? (
              <ClockControl
                idPrefix="task-due"
                label="截止时间"
                value={taskClock}
                onChange={setTaskClock}
              />
            ) : (
              <>
                <ClockControl
                  idPrefix="event-start"
                  label="开始时间"
                  value={eventStart}
                  onChange={setEventStart}
                />
                <ClockControl
                  idPrefix="event-end"
                  label="结束时间"
                  value={eventEnd}
                  onChange={setEventEnd}
                />
                {eventError() && <span className="composer__error">{eventError()}</span>}
              </>
            )}
          </div>

          <label className="composer__field">
            <span className="composer__label">
              描述
              <i>可选</i>
            </span>
            <textarea
              className="composer__textarea"
              value={description}
              maxLength={5000}
              rows={3}
              placeholder="补充一些细节…"
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>

          {error && (
            <p className="composer__alert" role="alert">
              {error}
            </p>
          )}
        </div>

        <footer className="composer__actions">
          <button type="button" className="composer-btn" onClick={requestClose}>
            取消
          </button>
          <button
            type="submit"
            className="composer-btn composer-btn--primary"
            disabled={submitting || eventInvalid}
          >
            {submitting ? '创建中…' : '创建'}
          </button>
        </footer>
      </form>
    </div>
  )
}

interface ClockControlProps {
  idPrefix: string
  label: string
  value: Clock
  onChange: (next: Clock) => void
}

function ClockControl({ idPrefix, label, value, onChange }: ClockControlProps) {
  function shiftHour(delta: number): void {
    const hour = Math.min(23, Math.max(0, value.hour + delta))
    onChange({ ...value, hour })
  }

  return (
    <div className="composer-clock">
      <div className="composer-clock__head">
        <span id={`${idPrefix}-label`}>{label}</span>
        <span>24 HOUR</span>
      </div>
      <div className="composer-clock__row">
        <button
          type="button"
          className="composer-clock__step"
          aria-label={`${label}减一小时`}
          onClick={() => shiftHour(-1)}
        >
          −
        </button>
        <output
          className="composer-clock__value"
          aria-labelledby={`${idPrefix}-label`}
          aria-live="polite"
        >
          {formatClock(value)}
        </output>
        <button
          type="button"
          className="composer-clock__step"
          aria-label={`${label}加一小时`}
          onClick={() => shiftHour(1)}
        >
          +
        </button>
      </div>
      <div className="composer-clock__minutes">
        {MINUTE_CHOICES.map((minute) => (
          <button
            key={minute}
            type="button"
            className={`composer-clock__minute${value.minute === minute ? ' is-active' : ''}`}
            aria-label={`${label}设为 ${pad2(value.hour)}:${pad2(minute)}`}
            aria-pressed={value.minute === minute}
            onClick={() => onChange({ ...value, minute })}
          >
            :{pad2(minute)}
          </button>
        ))}
      </div>
    </div>
  )
}