import dayjs from 'dayjs'
import type { NoteConnections, NoteHistoryEntry, NoteRecord } from '../../shared/notes'
import { formatPropertyValue } from './note-workspace'

export type InspectorTab = 'links' | 'properties' | 'outline' | 'history'

export interface InspectorOutlineItem {
  id: string
  level: 1 | 2 | 3
  text: string
}

export interface NoteInspectorProps {
  note: NoteRecord
  connections: NoteConnections | null
  connectionsLoading: boolean
  tab: InspectorTab
  onTabChange(tab: InspectorTab): void
  outline: readonly InspectorOutlineItem[]
  activeHeading: string
  onOutlineSelect(item: InspectorOutlineItem): void
  history: readonly NoteHistoryEntry[]
  historyLoading: boolean
  onOpenNote(id: string): void
  onCreateLink(target: string): void
  onRestoreHistory(file: string): void
  onFilterTag?(tag: string): void
}

const TABS: ReadonlyArray<{ id: InspectorTab; label: string }> = [
  { id: 'links', label: '链接' },
  { id: 'properties', label: '属性' },
  { id: 'outline', label: '大纲' },
  { id: 'history', label: '历史' }
]

export default function NoteInspector({
  note,
  connections,
  connectionsLoading,
  tab,
  onTabChange,
  outline,
  activeHeading,
  onOutlineSelect,
  history,
  historyLoading,
  onOpenNote,
  onCreateLink,
  onRestoreHistory,
  onFilterTag
}: NoteInspectorProps) {
  const customProperties = Object.entries(note.properties).filter(
    ([key]) => !['tags', 'aliases'].includes(key.toLowerCase())
  )
  return (
    <div className="nm-inspector__inner" role="complementary" aria-label="笔记知识面板">
      <div className="nm-inspector__head">
        <span className="nm-inspector__eyebrow">知识面板</span>
        <span className="nm-inspector__caption">INSPECTOR</span>
      </div>
      <div className="nm-inspector__tabs" role="tablist" aria-label="笔记知识面板视图">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`nm-inspector__tab${tab === item.id ? ' is-active' : ''}`}
            onClick={() => onTabChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="nm-inspector__body" role="tabpanel">
        {tab === 'links' && (
          <LinksPanel
            connections={connections}
            loading={connectionsLoading}
            onOpenNote={onOpenNote}
            onCreateLink={onCreateLink}
          />
        )}
        {tab === 'properties' && (
          <div className="nm-insp__stack">
            <section className="nm-insp__section">
              <div className="nm-insp__section-head">
                <span>标签</span>
                <span className="nm-insp__count">{note.tags.length}</span>
              </div>
              {note.tags.length === 0 ? (
                <p className="nm-insp__empty">还没有标签。正文输入 #标签，或在 YAML 中写 tags。</p>
              ) : (
                <div className="nm-insp__chips">
                  {note.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="nm-insp__tag"
                      title={onFilterTag ? `筛选 #${tag}` : `#${tag}`}
                      onClick={() => onFilterTag?.(tag)}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </section>
            <section className="nm-insp__section">
              <div className="nm-insp__section-head">
                <span>aliases</span>
                <span className="nm-insp__count">{note.aliases.length}</span>
              </div>
              {note.aliases.length === 0 ? (
                <div className="nm-insp__prop-row"><span className="nm-insp__prop-value">—</span></div>
              ) : (
                <div className="nm-insp__chips">
                  {note.aliases.map((alias) => (
                    <span key={alias} className="nm-insp__alias">{alias}</span>
                  ))}
                </div>
              )}
            </section>
            {customProperties.length > 0 && (
              <section className="nm-insp__section">
                <div className="nm-insp__section-head">
                  <span>属性</span>
                  <span className="nm-insp__count">{customProperties.length}</span>
                </div>
                <dl className="nm-insp__props">
                  {customProperties.map(([key, value]) => (
                    <div key={key} className="nm-insp__prop-row">
                      <dt className="nm-insp__prop-key">{key}</dt>
                      <dd className="nm-insp__prop-value">{formatPropertyValue(value)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            <section className="nm-insp__section nm-insp__section--meta">
              <div className="nm-insp__meta-line"><span>文件</span><strong title={note.file}>{note.file}</strong></div>
              <div className="nm-insp__meta-line"><span>更新</span><strong>{dayjs(note.updatedAt).format('YYYY-MM-DD HH:mm')}</strong></div>
              {customProperties.length === 0 && (
                <p className="nm-insp__empty">还没有自定义 YAML 属性；已有属性在保存时会原样保留。</p>
              )}
            </section>
          </div>
        )}
        {tab === 'outline' && (
          <div className="nm-insp__outline">
            {outline.length === 0 ? (
              <div className="nm-insp__empty-block">
                <p className="nm-insp__empty-title">还没有大纲</p>
                <p className="nm-insp__empty">添加 H1–H3 标题后，目录会出现在这里。</p>
              </div>
            ) : (
              <nav aria-label="本文大纲">
                {outline.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`nm-insp__outline-item is-h${item.level}${activeHeading === item.id ? ' is-active' : ''}`}
                    aria-current={activeHeading === item.id ? 'location' : undefined}
                    title={item.text}
                    onClick={() => onOutlineSelect(item)}
                  >
                    {item.text}
                  </button>
                ))}
              </nav>
            )}
          </div>
        )}
        {tab === 'history' && (
          <div className="nm-insp__history">
            <p className="nm-insp__hint">每次保存前会自动保留上一版（本机最多 20 份）。恢复前也会先备份当前内容。</p>
            {historyLoading && history.length === 0 ? (
              <p className="nm-insp__empty">正在读取历史版本…</p>
            ) : history.length === 0 ? (
              <div className="nm-insp__empty-block">
                <p className="nm-insp__empty-title">还没有历史版本</p>
                <p className="nm-insp__empty">修改并保存这篇笔记后，上一版会出现在这里。</p>
              </div>
            ) : (
              <ul className="nm-insp__history-list">
                {history.map((item) => (
                  <li key={item.file} className="nm-insp__history-item">
                    <div className="nm-insp__history-main">
                      <span className="nm-insp__history-time">
                        {dayjs(item.savedAt).format('MM-DD HH:mm:ss')}
                        <i>{formatBytes(item.size)}</i>
                      </span>
                      <strong>{item.title}</strong>
                      <span className="nm-insp__history-excerpt">{item.excerpt || '空白笔记'}</span>
                    </div>
                    <button
                      type="button"
                      className="nm-insp__restore"
                      onClick={() => onRestoreHistory(item.file)}
                    >
                      恢复
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function LinksPanel({
  connections,
  loading,
  onOpenNote,
  onCreateLink
}: {
  connections: NoteConnections | null
  loading: boolean
  onOpenNote(id: string): void
  onCreateLink(target: string): void
}) {
  if (!connections) {
    return (
      <div className="nm-insp__empty-block">
        <p className="nm-insp__empty-title">{loading ? '正在解析链接…' : '连接暂不可用'}</p>
        <p className="nm-insp__empty">外部文件不参与笔记库链接索引。</p>
      </div>
    )
  }
  const { outgoing, backlinks, unlinkedMentions } = connections
  const uniqueOutgoing = outgoing.filter((link, index) => {
    const key = (item: typeof link): string =>
      item.resolvedId ? `id:${item.resolvedId}` : `target:${item.target.trim().toLowerCase()}`
    return outgoing.findIndex((candidate) => key(candidate) === key(link)) === index
  })
  return (
    <div className="nm-insp__stack">
      <section className="nm-insp__section">
        <div className="nm-insp__section-head">
          <span>出链</span>
          <span className="nm-insp__count">{uniqueOutgoing.length}</span>
        </div>
        {uniqueOutgoing.length === 0 ? (
          <p className="nm-insp__empty">还没有出链。在正文里输入 [[笔记标题]] 建立连接。</p>
        ) : (
          <ul className="nm-insp__list">
            {uniqueOutgoing.map((link, index) => (
              <li key={`${link.raw}-${index}`}>
                {link.resolvedId ? (
                  <button
                    type="button"
                    className="nm-insp__link"
                    title={`打开《${link.resolvedTitle ?? link.target}》`}
                    onClick={() => onOpenNote(link.resolvedId!)}
                  >
                    <span className="nm-insp__link-title">{link.resolvedTitle ?? link.target}</span>
                    <span className="nm-insp__link-meta">{linkMeta(link)}</span>
                  </button>
                ) : (
                  <div className="nm-insp__unresolved">
                    <span className="nm-insp__unresolved-title">{link.target || link.raw}</span>
                    {link.target.trim() && (
                      <button type="button" onClick={() => onCreateLink(link.target)}>
                        创建
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="nm-insp__section">
        <div className="nm-insp__section-head">
          <span>反向链接</span>
          <span className="nm-insp__count">{backlinks.length}</span>
        </div>
        {backlinks.length === 0 ? (
          <p className="nm-insp__empty">还没有其他笔记链接到这里。</p>
        ) : (
          <ul className="nm-insp__list">
            {backlinks.map((item, index) => (
              <li key={`${item.sourceId}-${index}`}>
                <button
                  type="button"
                  className="nm-insp__mention"
                  title={`打开《${item.sourceTitle}》`}
                  onClick={() => onOpenNote(item.sourceId)}
                >
                  <span className="nm-insp__mention-title">{item.sourceTitle}</span>
                  <span className="nm-insp__context">{item.context}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="nm-insp__section">
        <div className="nm-insp__section-head">
          <span>未链接提及</span>
          <span className="nm-insp__count">{unlinkedMentions.length}</span>
        </div>
        {unlinkedMentions.length === 0 ? (
          <p className="nm-insp__empty">没有发现正文中未链接的标题或别名。</p>
        ) : (
          <ul className="nm-insp__list">
            {unlinkedMentions.map((item, index) => (
              <li key={`${item.sourceId}-mention-${index}`}>
                <button
                  type="button"
                  className="nm-insp__mention"
                  title={`打开《${item.sourceTitle}》`}
                  onClick={() => onOpenNote(item.sourceId)}
                >
                  <span className="nm-insp__mention-title">
                    {item.sourceTitle}
                    <i>未链接</i>
                  </span>
                  <span className="nm-insp__context">{item.context}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function linkMeta(link: NoteConnections['outgoing'][number]): string {
  const parts: string[] = []
  if (link.embed) parts.push('嵌入')
  else parts.push('引用')
  if (link.heading) parts.push(`#${link.heading}`)
  else if (link.blockId) parts.push(`#^${link.blockId}`)
  if (link.alias) parts.push(`别名 ${link.alias}`)
  return parts.join(' · ')
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  return `${(size / 1024).toFixed(1)} KB`
}
