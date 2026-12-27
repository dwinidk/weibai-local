import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDownIcon, CloseIcon, SearchIcon } from './icons'
import {
  buildOutlineTree,
  collectCollapsibleIds,
  filterOutlineTree,
  flattenOutlineTree,
  nextOutlineRevealScrollTop,
  resolveOutlineMode,
  splitOutlineHighlight
} from './note-outline'
import type { OutlineItemView } from './note-outline'

export type { OutlineItemView } from './note-outline'

export interface NoteOutlineProps {
  items: readonly OutlineItemView[]
  activeId: string
  onSelect(item: OutlineItemView): void
  className?: string
  /** 切换笔记时传新的 scopeKey，重置紧凑模式的筛选、折叠与跟随状态。 */
  scopeKey?: string
}

/**
 * 专注阅读右栏与知识面板「大纲」共用的唯一大纲视图：
 * - 短中篇（≤15 节）：舒展阅读版，44px 可点击行、两行标题、浅绿当前项；
 * - 长文（≥16 节）：自动切到紧凑树，单行省略、可折叠、可筛选、可跟随当前章节。
 */
function NoteOutlineView({ items, activeId, onSelect, className, scopeKey = '' }: NoteOutlineProps) {
  const mode = resolveOutlineMode(items.length)
  if (mode === 'compact') {
    return (
      <CompactOutline
        key={`${scopeKey}:compact`}
        items={items}
        activeId={activeId}
        onSelect={onSelect}
        className={className}
      />
    )
  }
  return (
    <ComfortableOutline
      items={items}
      activeId={activeId}
      onSelect={onSelect}
      className={className}
    />
  )
}

export const NoteOutline = memo(NoteOutlineView)

function ComfortableOutline({ items, activeId, onSelect, className }: NoteOutlineProps) {
  return (
    <div
      className={`nm-outline__content${className ? ` ${className}` : ''}`}
      data-outline-mode="comfortable"
    >
      <div className="nm-outline__head">
        <span>本文大纲</span>
        {items.length > 0 && <span className="nm-outline__count">{items.length} 节</span>}
      </div>
      {items.length === 0 ? (
        <div className="nm-outline__empty">
          <p className="nm-outline__empty-title">还没有大纲</p>
          <p className="nm-outline__empty-hint">
            添加 H1–H3 标题后，大纲会出现在这里，并随正文滚动标记当前章节。
          </p>
        </div>
      ) : (
        <nav className="nm-outline__list note-scrollbar note-scrollbar--panel" aria-label="本文大纲">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nm-outline__item is-h${item.level}${activeId === item.id ? ' is-active' : ''}`}
              aria-current={activeId === item.id ? 'location' : undefined}
              title={item.text}
              onClick={() => onSelect(item)}
            >
              <span className="nm-outline__label">{item.text}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}

function CompactOutline({ items, activeId, onSelect, className }: NoteOutlineProps) {
  const [query, setQuery] = useState('')
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set())
  const [followActive, setFollowActive] = useState(true)
  const listRef = useRef<HTMLElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const tree = useMemo(() => buildOutlineTree(items), [items])
  const filter = useMemo(() => filterOutlineTree(tree, query), [tree, query])
  const collapsibleIds = useMemo(() => collectCollapsibleIds(tree), [tree])
  const isFiltering = query.trim().length > 0
  const rows = useMemo(
    () => flattenOutlineTree(filter.nodes, { collapsed: collapsedIds, forceExpanded: isFiltering }),
    [filter.nodes, collapsedIds, isFiltering]
  )
  const allCollapsed =
    collapsibleIds.length > 0 && collapsibleIds.every((id) => collapsedIds.has(id))

  useEffect(() => {
    if (!followActive || !activeId) return
    const list = listRef.current
    if (!list) return
    const target = Array.from(list.querySelectorAll<HTMLElement>('[data-outline-id]')).find(
      (element) => element.dataset.outlineId === activeId
    )
    if (!target) return
    // 紧凑模式在专注栏与知识面板里都让大纲列表自己滚动，工具栏保持固定可见。
    const next = nextOutlineRevealScrollTop(list, target)
    if (next !== list.scrollTop) list.scrollTop = next
  }, [followActive, activeId, rows])

  const toggleCollapse = (id: string): void => {
    setCollapsedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleCollapseAll = (): void => {
    setCollapsedIds(allCollapsed ? new Set() : new Set(collapsibleIds))
  }

  const countText = isFiltering ? `${filter.matchedCount} / ${items.length} 节` : `${items.length} 节`

  return (
    <div
      className={`nm-outline__content is-compact${className ? ` ${className}` : ''}`}
      data-outline-mode="compact"
    >
      <div className="nm-outline__head">
        <span>本文大纲</span>
        <span className="nm-outline__count" title="16 节起自动切换为长文紧凑树">
          {countText}
        </span>
      </div>

      <div className="nm-outline__tools">
        <div className="nm-outline__search">
          <SearchIcon />
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder="筛选标题"
            aria-label="筛选大纲标题"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setQuery('')
                event.currentTarget.blur()
              }
            }}
          />
          {query && (
            <button
              type="button"
              className="nm-outline__search-clear"
              aria-label="清除筛选"
              title="清除筛选"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
            >
              <CloseIcon />
            </button>
          )}
        </div>
        <button
          type="button"
          className={`nm-outline__tool${followActive ? ' is-on' : ''}`}
          aria-label={followActive ? '关闭跟随当前章节' : '跟随当前章节'}
          aria-pressed={followActive}
          title={followActive ? '跟随当前章节：开（正文滚动时自动滚入视野）' : '跟随当前章节：关'}
          onClick={() => setFollowActive((value) => !value)}
        >
          <FollowOutlineIcon />
        </button>
        <button
          type="button"
          className="nm-outline__tool"
          aria-label={allCollapsed ? '展开全部' : '折叠全部'}
          title={isFiltering ? '搜索筛选时自动展开全部命中路径' : allCollapsed ? '展开全部' : '折叠全部'}
          disabled={collapsibleIds.length === 0 || isFiltering}
          onClick={toggleCollapseAll}
        >
          <CollapseAllIcon expand={allCollapsed} />
        </button>
      </div>

      <nav
        ref={listRef}
        className="nm-outline__list note-scrollbar note-scrollbar--panel"
        aria-label="本文大纲"
      >
        {rows.length === 0 ? (
          <p className="nm-outline__filter-empty">没有匹配的标题</p>
        ) : (
          rows.map((row) => {
            const active = activeId === row.item.id
            const segments = splitOutlineHighlight(row.item.text, isFiltering ? query : '')
            return (
              <div
                key={row.item.id}
                className="nm-outline__row"
                data-depth={row.depth}
                data-collapsed={row.collapsed ? 'true' : undefined}
              >
                {row.hasChildren && !isFiltering && (
                  <button
                    type="button"
                    className="nm-outline__toggle"
                    aria-label={`${row.collapsed ? '展开' : '折叠'}「${row.item.text}」`}
                    aria-expanded={!row.collapsed}
                    onClick={() => toggleCollapse(row.item.id)}
                  >
                    <ChevronDownIcon />
                  </button>
                )}
                <button
                  type="button"
                  className={`nm-outline__item is-h${row.item.level}${active ? ' is-active' : ''}`}
                  data-outline-id={row.item.id}
                  aria-current={active ? 'location' : undefined}
                  title={row.item.text}
                  onClick={() => onSelect(row.item)}
                >
                  <span className="nm-outline__label">
                    {segments.map((segment, index) =>
                      segment.match ? (
                        <mark key={index} className="nm-outline__match">
                          {segment.text}
                        </mark>
                      ) : (
                        segment.text
                      )
                    )}
                  </span>
                </button>
              </div>
            )
          })
        )}
      </nav>
    </div>
  )
}

function FollowOutlineIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="1.4" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3" />
    </svg>
  )
}

function CollapseAllIcon({ expand }: { expand: boolean }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {expand ? (
        <>
          <path d="m7 9.5 5-5 5 5" />
          <path d="m7 14.5 5 5 5-5" />
        </>
      ) : (
        <>
          <path d="m7 4.5 5 5 5-5" />
          <path d="m7 19.5 5-5 5 5" />
        </>
      )}
    </svg>
  )
}
