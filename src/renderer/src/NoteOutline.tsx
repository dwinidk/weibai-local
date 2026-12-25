export interface OutlineItemView {
  id: string
  level: 1 | 2 | 3
  text: string
}

export interface NoteOutlineProps {
  items: readonly OutlineItemView[]
  activeId: string
  onSelect(item: OutlineItemView): void
  className?: string
}

/**
 * 专注阅读右栏与知识面板「大纲」共用的唯一大纲视图：
 * 同一套层级样式、44px 可点击行、当前章节高亮。
 */
export function NoteOutline({ items, activeId, onSelect, className }: NoteOutlineProps) {
  return (
    <div className={`nm-outline__content${className ? ` ${className}` : ''}`}>
      <div className="nm-outline__head">
        <span>本文大纲</span>
        {items.length > 0 && <span className="nm-outline__count">{items.length} 节</span>}
      </div>
      {items.length === 0 ? (
        <div className="nm-outline__empty">
          <p className="nm-outline__empty-title">还没有大纲</p>
          <p className="nm-outline__empty-hint">添加 H1–H3 标题后，大纲会出现在这里，并随正文滚动标记当前章节。</p>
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
