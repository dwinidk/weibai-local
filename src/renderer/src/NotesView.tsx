import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { ChevronRightIcon, CloseIcon, NoteIcon, PlusIcon, SearchIcon } from './icons'
import {
  fitNotePreviewCount,
  NOTE_PREVIEW_FALLBACK_MORE_HEIGHT,
  NOTE_PREVIEW_MAX
} from './note-preview-fit'
import type { NoteMeta } from '../../shared/notes'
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
  // 数据尚未加载时也保持空数组引用稳定，避免布局测量被无意义地反复触发。
  const notes = useMemo(() => data?.notes ?? [], [data?.notes])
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
  // 不写死条数：按列表容器真实可用高度动态决定这一页展示多少条。
  // 初始先按上限渲染候选行；useLayoutEffect 在绘制前量取真实行高并裁剪到刚好铺满一页。
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const rowHeightCacheRef = useRef<number[]>([])
  const moreRowHeightRef = useRef(NOTE_PREVIEW_FALLBACK_MORE_HEIGHT)
  const cacheWidthRef = useRef<number | null>(null)
  const lastViewportRef = useRef({ width: -1, height: -1 })
  const [layoutVersion, setLayoutVersion] = useState(0)
  const [fitState, setFitState] = useState<{ list: NoteMeta[]; count: number }>({
    list: ordered,
    count: NOTE_PREVIEW_MAX
  })

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    if (!scroller) return
    lastViewportRef.current = { width: scroller.clientWidth, height: scroller.clientHeight }
    const syncViewport = () => {
      const element = scrollRef.current
      if (!element) return
      const width = element.clientWidth
      const height = element.clientHeight
      const previous = lastViewportRef.current
      if (Math.abs(previous.width - width) < 0.5 && Math.abs(previous.height - height) < 0.5) {
        return
      }
      lastViewportRef.current = { width, height }
      setLayoutVersion((value) => value + 1)
    }
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(syncViewport)
      observer.observe(scroller)
      return () => observer.disconnect()
    }
    window.addEventListener('resize', syncViewport)
    return () => window.removeEventListener('resize', syncViewport)
  }, [])

  useLayoutEffect(() => {
    if (!active) return
    const scroller = scrollRef.current
    if (!scroller) return
    const listChanged = fitState.list !== ordered
    if (listChanged) {
      rowHeightCacheRef.current = []
      moreRowHeightRef.current = NOTE_PREVIEW_FALLBACK_MORE_HEIGHT
    }
    const width = scroller.clientWidth
    if (cacheWidthRef.current !== width) {
      cacheWidthRef.current = width
      rowHeightCacheRef.current = []
      moreRowHeightRef.current = NOTE_PREVIEW_FALLBACK_MORE_HEIGHT
    }
    const style = window.getComputedStyle(scroller)
    const paddingTop = Number.parseFloat(style.paddingTop) || 0
    const paddingBottom = Number.parseFloat(style.paddingBottom) || 0
    const availableHeight = scroller.clientHeight - paddingTop - paddingBottom
    if (!(availableHeight > 0)) return

    let measuredAny = false
    const rowElements = scroller.querySelectorAll<HTMLElement>('.note-cards > li[data-note-row]')
    rowElements.forEach((element) => {
      const index = Number(element.dataset.noteRow)
      if (!Number.isInteger(index) || index < 0 || index >= NOTE_PREVIEW_MAX) return
      const height = element.getBoundingClientRect().height
      if (Number.isFinite(height) && height > 0) {
        rowHeightCacheRef.current[index] = height
        measuredAny = true
      }
    })
    const moreRow = scroller.querySelector<HTMLElement>('.note-more-row')
    if (moreRow) {
      const height = moreRow.getBoundingClientRect().height
      if (Number.isFinite(height) && height > 0) moreRowHeightRef.current = height
    }
    if (!measuredAny) return

    const nextCount = fitNotePreviewCount({
      totalNotes: ordered.length,
      availableHeight,
      rowHeights: rowHeightCacheRef.current,
      moreRowHeight: moreRowHeightRef.current
    })
    if (fitState.list !== ordered || fitState.count !== nextCount) {
      setFitState({ list: ordered, count: nextCount })
    }
  }, [active, fitState, layoutVersion, ordered])

  const candidateLimit =
    fitState.list === ordered ? Math.min(fitState.count, NOTE_PREVIEW_MAX) : NOTE_PREVIEW_MAX
  const visibleNotes = ordered.slice(0, Math.min(candidateLimit, ordered.length))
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

      <div
        ref={scrollRef}
        className="notes-view__scroll note-scrollbar note-scrollbar--list"
      >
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
            {visibleNotes.map((note, index) => (
              <li key={note.id} data-note-row={index}>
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