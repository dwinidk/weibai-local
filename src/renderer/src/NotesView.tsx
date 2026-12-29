import { useDeferredValue, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { ChevronRightIcon, CloseIcon, NoteIcon, PlusIcon, SearchIcon } from './icons'

/** 磁贴内的笔记卡片只列出最近更新的几条，完整列表交给独立笔记窗口。 */
const LATEST_NOTE_LIMIT = 5
import { useNotes } from './useNotes'

interface NotesViewProps {
  active: boolean
  onOpenNote(noteId: string): void
  onCreate(): void
  /** 打开完整笔记管理窗口（详细笔记扩展页）。 */
  onOpenAll(): void
}

export default function NotesView({ active, onOpenNote, onCreate, onOpenAll }: NotesViewProps) {
  const { data, loading, error } = useNotes(active)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement | null>(null)
  const notes = data?.notes ?? []
  const deferredQuery = useDeferredValue(query)
  const keyword = deferredQuery.trim().toLowerCase()
  const searchable = useMemo(
    () =>
      notes.map((note) => ({
        note,
        haystack: `${note.title}\n${note.excerpt}\n${note.folder}\n${note.file}`.toLowerCase()
      })),
    [notes]
  )
  const filtered = useMemo(() => {
    if (!keyword) return notes
    return searchable.filter((item) => item.haystack.includes(keyword)).map((item) => item.note)
  }, [keyword, notes, searchable])
  // 始终按最近更新时间展示；即使上游数据顺序变化，磁贴里也不会把旧笔记排到前面。
  const ordered = useMemo(
    () => [...filtered].sort((a, b) => b.updatedAt - a.updatedAt),
    [filtered]
  )
  const visibleNotes = ordered.slice(0, LATEST_NOTE_LIMIT)
  const hiddenCount = Math.max(0, ordered.length - visibleNotes.length)

  return (
    <div className="notes-view note-scrollbar-column">
      <div className="notes-view__head">
        <span className="notes-view__label">全部笔记</span>
        <span className="notes-view__count">{notes.length}</span>
      </div>

      <div className="notes-view__search">
        <SearchIcon />
        <input
          ref={searchRef}
          type="search"
          value={query}
          placeholder="搜索标题、摘要或文件夹"
          aria-label="搜索笔记"
          onChange={(event) => setQuery(event.target.value)}
        />
        {query ? (
          <button
            type="button"
            className="notes-view__clear"
            aria-label="清除搜索"
            onClick={() => {
              setQuery('')
              searchRef.current?.focus()
            }}
          >
            <CloseIcon />
          </button>
        ) : null}
      </div>

      <div className="notes-view__scroll note-scrollbar note-scrollbar--list">
        {error ? (
          <>
            <p className="empty__title">笔记读取失败</p>
            <p className="empty__hint">无法读取本机笔记目录。具体原因：{error}</p>
          </>
        ) : loading && notes.length === 0 ? (
          <p className="empty__hint">正在读取笔记…</p>
        ) : notes.length === 0 ? (
          <div className="notes-empty">
            <NoteIcon />
            <p className="empty__title">还没有笔记</p>
            <p className="empty__hint">
              笔记保存在本机 Markdown 文件中，也可以被已连接的 AI 检索。
            </p>
            <button type="button" className="notes-empty__action" onClick={onCreate}>
              <PlusIcon />
              写第一篇
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <p className="empty__hint">没有匹配的笔记</p>
        ) : (
          <ul className="note-cards">
            {visibleNotes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  className="note-card"
                  onClick={() => onOpenNote(note.id)}
                  aria-label={`打开笔记：${note.title}`}
                >
                  <span className="note-card__body">
                    <span className="note-card__title">{note.title}</span>
                    <span className="note-card__excerpt">
                      {note.excerpt || '空白笔记'}
                    </span>
                    <span className="note-card__meta">
                      {note.folder ? (
                        <>
                          <i>{note.folder}</i>
                          <span className="note-card__meta-sep" aria-hidden="true">
                            ·
                          </span>
                        </>
                      ) : null}
                      <time dateTime={new Date(note.updatedAt).toISOString()}>
                        {formatNoteTime(note.updatedAt)}
                      </time>
                    </span>
                  </span>
                  {note.thumbnailUrl ? (
                    <span className="note-card__thumb">
                      <img src={note.thumbnailUrl} alt="" loading="lazy" decoding="async" />
                    </span>
                  ) : note.hasImage ? (
                    <span className="note-card__thumb note-card__thumb--empty" aria-hidden="true">
                      <NoteIcon />
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
            {hiddenCount > 0 && (
              <li className="note-more-row">
                <button
                  type="button"
                  className="note-more"
                  onClick={onOpenAll}
                  aria-label={`打开详细笔记，查看全部 ${ordered.length} 篇笔记`}
                >
                  <span className="note-more__label">更多笔记</span>
                  <span className="note-more__count">还有 {hiddenCount} 篇</span>
                  <ChevronRightIcon />
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  )
}

function formatNoteTime(value: number): string {
  const date = dayjs(value)
  const now = dayjs()
  if (date.isSame(now, 'day')) return date.format('HH:mm')
  if (date.isSame(now.subtract(1, 'day'), 'day')) return `昨天 ${date.format('HH:mm')}`
  if (date.isSame(now, 'year')) return date.format('M月D日')
  return date.format('YYYY年M月D日')
}