import { useRef, useState, type ReactNode } from 'react'
import type { NoteMeta } from '../../shared/notes'
import type { RecurrenceFrequency } from '../../shared/todo'
import {
  MAX_ATTACHMENTS,
  PRIORITY_OPTIONS,
  RECURRENCE_OPTIONS,
  WEEKDAY_LABELS,
  attachmentPreviewUrl,
  draftRecurrenceError,
  parseDateTimeInput,
  priorityName,
  recurrenceLabel,
  shortDateLabel,
  type PanelTodo,
  type TodoDraft
} from './todo-panel-model'

export interface PreviewAttachment {
  name: string
  source: string
}

export function Chip({
  children,
  pressed,
  onClick,
  disabled
}: {
  children: ReactNode
  pressed?: boolean
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={'tp-chip' + (pressed ? ' is-selected' : '')}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export interface TodoDetailsProps {
  draft: TodoDraft
  tasks: readonly PanelTodo[]
  notes: readonly NoteMeta[]
  notesLoading: boolean
  notesError: string | null
  onRetryNotes: () => void
  onChange: (patch: Partial<TodoDraft>) => void
  onAddFiles: (files: File[]) => void
  onRemoveExistingAttachment: (id: string) => void
  onRemovePendingAttachment: (key: string) => void
  onPreview: (attachment: PreviewAttachment) => void
  attachmentError: string | null
}

export function TodoDetails({
  draft,
  tasks,
  notes,
  notesLoading,
  notesError,
  onRetryNotes,
  onChange,
  onAddFiles,
  onRemoveExistingAttachment,
  onRemovePendingAttachment,
  onPreview,
  attachmentError
}: TodoDetailsProps) {
  const [open, setOpen] = useState(false)
  const [parentQuery, setParentQuery] = useState('')
  const [noteQuery, setNoteQuery] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const isEvent = draft.raw?.kind === 'event'
  const children = tasks.some(
    (item) => !item.trashed && item.raw.parentId === draft.id && Boolean(draft.id)
  )
  const missingParent =
    draft.parentId !== '' && !tasks.some((item) => !item.trashed && item.raw.kind === 'task' && item.id === draft.parentId)
  const parents = tasks.filter(
    (item) =>
      !item.trashed &&
      item.raw.kind === 'task' &&
      !item.raw.parentId &&
      item.id !== draft.id &&
      (item.id === draft.parentId ||
        item.title.toLocaleLowerCase().includes(parentQuery.trim().toLocaleLowerCase()))
  )
  const normalizedNoteQuery = noteQuery.trim().toLocaleLowerCase()
  const filteredNotes = notes.filter(
    (note) =>
      note.id === draft.noteId ||
      !normalizedNoteQuery ||
      note.title.toLocaleLowerCase().includes(normalizedNoteQuery) ||
      note.folder.toLocaleLowerCase().includes(normalizedNoteQuery)
  )
  const selectedNoteMissing =
    draft.noteId !== '' && !notes.some((note) => note.id === draft.noteId)
  const attachments = [
    ...draft.existingAttachments.map((attachment, index) => ({
      key: 'saved:' + attachment.id,
      name: '已保存图片 ' + (index + 1),
      source: attachmentPreviewUrl(attachment.file),
      savedId: attachment.id as string | null,
      pendingKey: null as string | null
    })),
    ...draft.pendingAttachments.map((attachment) => ({
      key: 'pending:' + attachment.key,
      name: attachment.name,
      source: attachment.previewUrl,
      savedId: null as string | null,
      pendingKey: attachment.key as string | null
    }))
  ]
  const attachmentCount = attachments.length
  const recurrenceError = draftRecurrenceError(draft)
  const summaryParts = [
    draft.priority > 0 ? priorityName(draft.priority) + '优先级' : '',
    !isEvent && draft.dueDate
      ? '截止 ' + shortDateLabel(draft.dueDate) + (draft.dueTime ? ' ' + draft.dueTime : '')
      : '',
    !isEvent ? recurrenceLabel(draft.recurrence) : '',
    draft.remindAt ? '1 个提醒' : '',
    draft.noteId ? '关联笔记' : '',
    !isEvent && draft.parentId ? '子任务' : '',
    attachmentCount > 0 ? attachmentCount + ' 张图片' : ''
  ].filter(Boolean)

  function changeFrequency(value: string): void {
    const frequency = value as '' | RecurrenceFrequency
    if (!frequency) {
      onChange({ recurrence: { frequency: '', interval: 1, weekdays: [] } })
      return
    }
    let weekdays = draft.recurrence.weekdays
    if (frequency === 'weekly' && weekdays.length === 0) {
      const anchor = draft.date || draft.dueDate
      const day = anchor ? new Date(anchor + 'T12:00:00').getDay() : 1
      weekdays = [day === 0 ? 7 : day]
    }
    onChange({
      recurrence: {
        frequency,
        interval: draft.recurrence.interval >= 1 ? draft.recurrence.interval : 1,
        weekdays
      }
    })
  }

  return (
    <section className="tp-advanced">
      <button
        type="button"
        className="tp-advanced__toggle"
        aria-expanded={open}
        aria-controls="tp-advanced-body"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="tp-advanced__label">更多设置</span>
        <span className="tp-advanced__summary" title={summaryParts.join(' · ')}>
          {summaryParts.length > 0 ? summaryParts.join(' · ') : '截止、优先级、提醒、重复等'}
        </span>
        <span aria-hidden="true" className="tp-advanced__chevron">
          {open ? '−' : '＋'}
        </span>
      </button>
      <div id="tp-advanced-body" hidden={!open} className="tp-advanced__body">
        {!isEvent && (
          <fieldset className="tp-adv-fieldset">
            <legend className="tp-adv-legend">截止日期</legend>
            <input
              aria-label="截止日期"
              type="date"
              className="tp-field"
              value={draft.dueDate}
              onChange={(event) =>
                onChange({
                  dueDate: event.target.value,
                  dueTime: event.target.value ? draft.dueTime : ''
                })
              }
            />
            {draft.dueDate && (
              <>
                <div className="tp-adv-row">
                  <Chip
                    pressed={!draft.dueTime}
                    onClick={() => onChange({ dueTime: draft.dueTime ? '' : '18:00' })}
                  >
                    全天
                  </Chip>
                  <Chip onClick={() => onChange({ dueDate: '', dueTime: '' })}>移除截止日</Chip>
                </div>
                {draft.dueTime && (
                  <input
                    aria-label="截止时刻"
                    type="time"
                    className="tp-field"
                    value={draft.dueTime}
                    onChange={(event) => onChange({ dueTime: event.target.value })}
                  />
                )}
              </>
            )}
            {draft.date && draft.dueDate && draft.dueDate < draft.date && (
              <p className="tp-inline-warning">截止早于计划日期，可继续保存。</p>
            )}
          </fieldset>
        )}

        <fieldset className="tp-adv-fieldset">
          <legend className="tp-adv-legend">优先级</legend>
          <div className="tp-chip-row">
            {PRIORITY_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                pressed={draft.priority === option.value}
                onClick={() => onChange({ priority: option.value })}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset className="tp-adv-fieldset">
          <legend className="tp-adv-legend">提醒</legend>
          <input
            aria-label="提醒时间"
            type="datetime-local"
            className="tp-field"
            value={draft.remindAt}
            onChange={(event) => onChange({ remindAt: event.target.value })}
          />
          {draft.remindAt && (
            <div className="tp-adv-row">
              <Chip onClick={() => onChange({ remindAt: '' })}>清除提醒</Chip>
              {(() => {
                const timestamp = parseDateTimeInput(draft.remindAt)
                return timestamp !== undefined && timestamp < Date.now() ? (
                  <p className="tp-inline-warning">该时间已过，不会触发。</p>
                ) : null
              })()}
            </div>
          )}
        </fieldset>

        {!isEvent && (
          <fieldset className="tp-adv-fieldset">
            <legend className="tp-adv-legend">重复</legend>
            <select
              aria-label="重复频率"
              className="tp-field"
              disabled={!draft.date && !draft.dueDate && !draft.recurrence.frequency}
              value={draft.recurrence.frequency}
              onChange={(event) => changeFrequency(event.target.value)}
            >
              {RECURRENCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {!draft.date && !draft.dueDate && (
              <p className="tp-field-help">先设置安排日期或截止日期。</p>
            )}
            {draft.recurrence.frequency && (
              <>
                <label className="tp-adv-row tp-adv-inline-label">
                  间隔
                  <input
                    aria-label="重复间隔"
                    type="number"
                    min={1}
                    max={365}
                    required
                    className="tp-field tp-number-field"
                    value={draft.recurrence.interval === 0 ? '' : draft.recurrence.interval}
                    onChange={(event) => {
                      const next = event.target.value === '' ? 0 : Number(event.target.value)
                      onChange({ recurrence: { ...draft.recurrence, interval: next } })
                    }}
                  />
                  <span className="tp-field-help">
                    {draft.recurrence.frequency === 'daily'
                      ? '天'
                      : draft.recurrence.frequency === 'weekly'
                        ? '周'
                        : '月'}
                  </span>
                </label>
                {draft.recurrence.frequency === 'weekly' && (
                  <div className="tp-chip-row" role="group" aria-label="每周重复的星期">
                    {WEEKDAY_LABELS.map((label, index) => {
                      const day = index + 1
                      const pressed = draft.recurrence.weekdays.includes(day)
                      return (
                        <Chip
                          key={day}
                          pressed={pressed}
                          onClick={() =>
                            onChange({
                              recurrence: {
                                ...draft.recurrence,
                                weekdays: pressed
                                  ? draft.recurrence.weekdays.filter((value) => value !== day)
                                  : [...draft.recurrence.weekdays, day].sort((a, b) => a - b)
                              }
                            })
                          }
                        >
                          周{label}
                        </Chip>
                      )
                    })}
                  </div>
                )}
                {recurrenceError && (
                  <p role="alert" className="tp-inline-error">
                    {recurrenceError}
                  </p>
                )}
              </>
            )}
          </fieldset>
        )}

        {!isEvent && (
          <fieldset className="tp-adv-fieldset">
            <legend className="tp-adv-legend">父任务</legend>
            {children ? (
              <p className="tp-field-help">此任务已有子任务，不能再设为子任务。</p>
            ) : (
              <>
                <input
                  aria-label="搜索父任务"
                  placeholder="搜索父任务"
                  className="tp-field"
                  value={parentQuery}
                  onChange={(event) => setParentQuery(event.target.value)}
                />
                <select
                  aria-label="选择父任务"
                  className="tp-field"
                  value={draft.parentId}
                  onChange={(event) => onChange({ parentId: event.target.value })}
                >
                  <option value="">无父任务</option>
                  {missingParent && <option value={draft.parentId}>当前父任务不可用</option>}
                  {parents.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </>
            )}
          </fieldset>
        )}

        <fieldset className="tp-adv-fieldset">
          <legend className="tp-adv-legend">关联笔记</legend>
          <input
            aria-label="搜索笔记标题"
            placeholder="搜索笔记标题"
            className="tp-field"
            value={noteQuery}
            onChange={(event) => setNoteQuery(event.target.value)}
          />
          <select
            aria-label="选择关联笔记"
            className="tp-field"
            value={draft.noteId}
            onChange={(event) => onChange({ noteId: event.target.value })}
          >
            <option value="">不关联笔记</option>
            {notesLoading && notes.length === 0 && (
              <option value="__loading" disabled>
                正在读取笔记…
              </option>
            )}
            {selectedNoteMissing && <option value={draft.noteId}>已关联笔记（当前不可用）</option>}
            {filteredNotes.map((note) => (
              <option key={note.id} value={note.id}>
                {note.title}
                {note.folder ? ' · ' + note.folder : ''}
              </option>
            ))}
          </select>
          {notesError && (
            <div className="tp-field-help">
              笔记读取失败：{notesError}{' '}
              <button type="button" className="tp-text-link" onClick={onRetryNotes}>
                重试
              </button>
            </div>
          )}
        </fieldset>

        <fieldset className="tp-adv-fieldset">
          <legend className="tp-adv-legend">
            图片附件 · {attachmentCount}/{MAX_ATTACHMENTS}
          </legend>
          {attachments.length > 0 && (
            <ul className="tp-attachment-grid">
              {attachments.map((attachment) => (
                <li key={attachment.key} className="tp-attachment-item">
                  <button
                    type="button"
                    aria-label={'预览：' + attachment.name}
                    className="tp-attachment-thumb"
                    onClick={() => onPreview({ name: attachment.name, source: attachment.source })}
                  >
                    <img src={attachment.source} alt="" />
                  </button>
                  <button
                    type="button"
                    aria-label={'移除：' + attachment.name}
                    className="tp-attachment-remove"
                    onClick={() => {
                      if (attachment.savedId) onRemoveExistingAttachment(attachment.savedId)
                      else if (attachment.pendingKey) onRemovePendingAttachment(attachment.pendingKey)
                    }}
                  >
                    移除
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="tp-file-btn"
            disabled={attachmentCount >= MAX_ATTACHMENTS}
            onClick={() => fileInput.current?.click()}
          >
            {attachmentCount >= MAX_ATTACHMENTS ? '已达上限' : '＋ 添加图片'}
          </button>
          <input
            ref={fileInput}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif"
            aria-label="添加图片"
            tabIndex={-1}
            className="tp-sr-only"
            disabled={attachmentCount >= MAX_ATTACHMENTS}
            onChange={(event) => {
              const files = Array.from(event.target.files ?? [])
              onAddFiles(files)
              event.target.value = ''
            }}
          />
          {attachmentError && (
            <p role="alert" className="tp-inline-error">
              {attachmentError}
            </p>
          )}
          <p className="tp-field-help">支持 PNG / JPEG / WebP / GIF，单张不超过 20 MB，最多 10 张。</p>
        </fieldset>
      </div>
    </section>
  )
}
