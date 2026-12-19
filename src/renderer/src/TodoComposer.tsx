import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent
} from 'react'
import dayjs from 'dayjs'
import type { TodoAttachmentUpload } from '../../shared/api'
import type { Attachment, CreateTodoInput, Todo, UpdateTodoPatch } from '../../shared/todo'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, PlusIcon } from './icons'
import './todo-composer.css'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const MINUTE_CHOICES = [0, 15, 30, 45]
const LAST_MINUTE = 23 * 60 + 59
const MAX_ATTACHMENTS = 10
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
const ALLOWED_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif'])
const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif'
}
const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif'
}
let pendingId = 0

interface Clock {
  hour: number
  minute: number
}

interface PendingImage {
  id: string
  name: string
  data: Uint8Array
  previewUrl: string
}

interface TodoComposerProps {
  initialDate: string
  editingTodo?: Todo | null
  onCancel: () => void
  onSaved: (todo: Todo, mode: 'create' | 'edit') => void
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

function clockFromTimestamp(timestamp: number): Clock {
  const date = dayjs(timestamp)
  return { hour: date.hour(), minute: date.minute() }
}

function attachmentUrl(file: string): string {
  const path = file
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/')
  return `weibai-asset://local/${path}`
}

function imageExtension(file: File): string | null {
  const fromName = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (ALLOWED_EXTENSIONS.has(fromName)) return fromName
  return EXT_BY_MIME[file.type] ?? null
}

function nextPendingId(): string {
  pendingId += 1
  return `pending-${Date.now()}-${pendingId}`
}

function preserveEditingTime(original: number | null, candidate: number): number {
  if (original === null) return candidate
  return dayjs(original).format('YYYY-MM-DD HH:mm') ===
    dayjs(candidate).format('YYYY-MM-DD HH:mm')
    ? original
    : candidate
}

export default function TodoComposer({
  initialDate,
  editingTodo = null,
  onCancel,
  onSaved
}: TodoComposerProps) {
  const isEditing = editingTodo !== null
  const anchor = editingTodo
    ? editingTodo.kind === 'event'
      ? editingTodo.startAt
      : editingTodo.dueAt
    : null
  const [kind, setKind] = useState<'task' | 'event'>(() => editingTodo?.kind ?? 'task')
  const [title, setTitle] = useState(() => editingTodo?.title ?? '')
  const [description, setDescription] = useState(() => editingTodo?.description ?? '')
  const [date, setDate] = useState(() =>
    anchor !== null ? dayjs(anchor).format('YYYY-MM-DD') : initialDate
  )
  const [taskClock, setTaskClock] = useState<Clock>(() =>
    editingTodo?.kind === 'task'
      ? clockFromTimestamp(editingTodo.dueAt)
      : defaultTaskClock(initialDate)
  )
  const [eventStart, setEventStart] = useState<Clock>(() =>
    editingTodo?.kind === 'event'
      ? clockFromTimestamp(editingTodo.startAt)
      : defaultEventStart(initialDate)
  )
  const [eventEnd, setEventEnd] = useState<Clock>(() =>
    editingTodo?.kind === 'event'
      ? clockFromTimestamp(editingTodo.endAt)
      : plusOneHour(defaultEventStart(initialDate))
  )
  const [existingAttachments, setExistingAttachments] = useState<Attachment[]>(
    () => editingTodo?.attachments ?? []
  )
  const [pendingFiles, setPendingFiles] = useState<PendingImage[]>([])
  const [dragActive, setDragActive] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const pendingFilesRef = useRef<PendingImage[]>([])
  pendingFilesRef.current = pendingFiles
  const taskClockTouched = useRef(isEditing)
  const eventClockTouched = useRef(isEditing)

  useEffect(() => {
    titleRef.current?.focus()
    if (isEditing) titleRef.current?.select()
  }, [])

  useEffect(() => {
    return () => {
      for (const item of pendingFilesRef.current) URL.revokeObjectURL(item.previewUrl)
    }
  }, [])

  const day = dayjs(date)
  const today = todayKey()
  const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD')
  const dayAfter = dayjs().add(2, 'day').format('YYYY-MM-DD')
  const startAt = preserveEditingTime(
    editingTodo?.kind === 'event' ? editingTodo.startAt : null,
    atDate(date, eventStart)
  )
  const endAt = preserveEditingTime(
    editingTodo?.kind === 'event' ? editingTodo.endAt : null,
    atDate(date, eventEnd)
  )
  const taskDueAt = preserveEditingTime(
    editingTodo?.kind === 'task' ? editingTodo.dueAt : null,
    atDate(date, taskClock)
  )
  const eventInvalid = kind === 'event' && endAt <= startAt
  const titleInvalid = attempted && title.trim() === ''
  const attachmentCount = existingAttachments.length + pendingFiles.length

  function requestClose(): void {
    if (!submitting) onCancel()
  }

  function changeDate(nextDate: string): void {
    if (nextDate === date) return
    // 用户没有手动改过时间时，跨日期切换后重新按目标日期给出合理默认值，
    // 避免从明天切回今天仍保留 20:00 导致新任务立即过期。
    if (!taskClockTouched.current) setTaskClock(defaultTaskClock(nextDate))
    if (!eventClockTouched.current) {
      const start = defaultEventStart(nextDate)
      setEventStart(start)
      setEventEnd(plusOneHour(start))
    }
    setDate(nextDate)
  }

  function shiftDate(offset: number): void {
    changeDate(dayjs(date).add(offset, 'day').format('YYYY-MM-DD'))
  }

  function updateTaskClock(next: Clock): void {
    taskClockTouched.current = true
    setTaskClock(next)
  }

  function updateEventStart(next: Clock): void {
    eventClockTouched.current = true
    setEventStart(next)
  }

  function updateEventEnd(next: Clock): void {
    eventClockTouched.current = true
    setEventEnd(next)
  }

  async function addImageFiles(files: File[]): Promise<void> {
    if (files.length === 0) return
    let remaining = MAX_ATTACHMENTS - attachmentCount
    if (remaining <= 0) {
      setError(`最多添加 ${MAX_ATTACHMENTS} 张图片`)
      return
    }
    const accepted: PendingImage[] = []
    let message: string | null = null
    for (const file of files) {
      if (remaining <= 0) {
        message = `最多添加 ${MAX_ATTACHMENTS} 张图片`
        break
      }
      const ext = imageExtension(file)
      if (!ext) {
        message = '仅支持 PNG/JPG/WEBP/GIF 图片'
        continue
      }
      if (file.size === 0) {
        message = '图片为空'
        continue
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        message = '单张图片不能超过 20MB'
        continue
      }
      try {
        const data = new Uint8Array(await file.arrayBuffer())
        if (data.byteLength === 0) {
          message = '图片为空'
          continue
        }
        const blob = file.type ? file : new Blob([data], { type: MIME_BY_EXT[ext] })
        const baseName = (file.name || '').replace(/\.[^./\\]+$/, '') || 'image'
        accepted.push({
          id: nextPendingId(),
          name: `${baseName}.${ext}`,
          data,
          previewUrl: URL.createObjectURL(blob)
        })
        remaining -= 1
      } catch {
        message = '读取图片失败，请重试'
      }
    }
    if (accepted.length > 0) {
      setPendingFiles((current) => [...current, ...accepted])
      setError(null)
    }
    if (message) setError(message)
  }

  function removePendingImage(id: string): void {
    const target = pendingFiles.find((item) => item.id === id)
    if (target) URL.revokeObjectURL(target.previewUrl)
    setPendingFiles((current) => current.filter((item) => item.id !== id))
  }

  function removeExistingAttachment(id: string): void {
    setExistingAttachments((current) => current.filter((item) => item.id !== id))
  }

  function handlePaste(event: ClipboardEvent<HTMLFormElement>): void {
    const files = Array.from(event.clipboardData.files).filter(
      (file) => file.type.startsWith('image/') || imageExtension(file) !== null
    )
    if (files.length === 0) return
    event.preventDefault()
    void addImageFiles(files)
  }

  function handleDragOver(event: DragEvent<HTMLFormElement>): void {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    if (!dragActive) setDragActive(true)
  }

  function handleDragLeave(event: DragEvent<HTMLFormElement>): void {
    const next = event.relatedTarget as Node | null
    if (!next || !event.currentTarget.contains(next)) setDragActive(false)
  }

  function handleDrop(event: DragEvent<HTMLFormElement>): void {
    if (event.dataTransfer.files.length === 0) return
    event.preventDefault()
    setDragActive(false)
    void addImageFiles(Array.from(event.dataTransfer.files))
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
      description: trimmedDescription
    }
    const uploads: TodoAttachmentUpload[] = pendingFiles.map((item) => ({
      name: item.name,
      data: item.data
    }))

    try {
      let todo: Todo
      if (editingTodo) {
        const patch: UpdateTodoPatch =
          kind === 'task'
            ? {
                ...base,
                dueAt: taskDueAt,
                attachments: existingAttachments
              }
            : {
                ...base,
                startAt,
                endAt,
                attachments: existingAttachments
              }
        todo = await window.api.updateTodo(editingTodo.id, patch, uploads)
      } else {
        const input: CreateTodoInput =
          kind === 'task'
            ? { kind: 'task', dueAt: taskDueAt, ...base }
            : { kind: 'event', startAt, endAt, ...base }
        todo = await window.api.createTodo(input, uploads)
      }
      onSaved(todo, editingTodo ? 'edit' : 'create')
    } catch (err) {
      setError(err instanceof Error ? err.message : editingTodo ? '保存失败，请重试' : '创建失败，请重试')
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
        aria-label={isEditing ? '关闭编辑待办' : '关闭新建待办'}
        tabIndex={-1}
        onClick={requestClose}
      />
      <form
        className={`composer${dragActive ? ' is-dragging-files' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="todo-composer-title"
        onSubmit={(event) => void handleSubmit(event)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <header className="composer__head">
          <div>
            <span className="composer__eyebrow">{isEditing ? 'EDIT ENTRY' : 'NEW ENTRY'}</span>
            <h2 className="composer__title" id="todo-composer-title">
              {isEditing ? '编辑待办' : '新建待办'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn composer__close"
            aria-label={isEditing ? '关闭编辑待办' : '关闭新建待办'}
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
                disabled={isEditing}
                title={isEditing ? '编辑时不能更改待办类型' : undefined}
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
                disabled={isEditing}
                title={isEditing ? '编辑时不能更改待办类型' : undefined}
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
                  onClick={() => changeDate(quick.value)}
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
                onChange={updateTaskClock}
              />
            ) : (
              <>
                <ClockControl
                  idPrefix="event-start"
                  label="开始时间"
                  value={eventStart}
                  onChange={updateEventStart}
                />
                <ClockControl
                  idPrefix="event-end"
                  label="结束时间"
                  value={eventEnd}
                  onChange={updateEventEnd}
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

          <div className={`composer__field composer__attachments${dragActive ? ' is-dragging' : ''}`}>
            <span className="composer__label">
              图片
              <i>可选</i>
            </span>
            <div className="composer__images">
              {existingAttachments.map((attachment, index) => (
                <ComposerImage
                  key={attachment.id}
                  src={attachmentUrl(attachment.file)}
                  label={`已有图片 ${index + 1}`}
                  onRemove={() => removeExistingAttachment(attachment.id)}
                />
              ))}
              {pendingFiles.map((item, index) => (
                <ComposerImage
                  key={item.id}
                  src={item.previewUrl}
                  label={`待上传图片 ${index + 1}`}
                  onRemove={() => removePendingImage(item.id)}
                />
              ))}
              {attachmentCount < MAX_ATTACHMENTS && (
                <button
                  type="button"
                  className="composer__image-add"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <PlusIcon />
                  <span>添加图片</span>
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              className="composer__file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              onChange={(event) => {
                const files = Array.from(event.target.files ?? [])
                event.target.value = ''
                void addImageFiles(files)
              }}
            />
            <p className="composer__hint">
              可拖入或粘贴图片 · PNG/JPG/WEBP/GIF · 单张 ≤ 20MB · {attachmentCount}/
              {MAX_ATTACHMENTS}
            </p>
          </div>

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
            {submitting ? (isEditing ? '保存中…' : '创建中…') : isEditing ? '保存' : '创建'}
          </button>
        </footer>
      </form>
    </div>
  )
}


function ComposerImage({
  src,
  label,
  onRemove
}: {
  src: string
  label: string
  onRemove: () => void
}) {
  return (
    <div className="composer__image">
      <img src={src} alt={label} draggable={false} />
      <button type="button" aria-label={`移除${label}`} title="移除" onClick={onRemove}>
        <CloseIcon />
      </button>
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