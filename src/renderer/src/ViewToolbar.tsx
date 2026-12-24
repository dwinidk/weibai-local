import type { Ref } from 'react'
import type { HomeView } from '../../shared/types'
import { SearchIcon } from './icons'

interface ViewToolbarProps {
  view: HomeView
  searchOpen: boolean
  onSelectView(view: HomeView): void
  onToggleSearch(): void
  searchButtonRef?: Ref<HTMLButtonElement>
}

const TABS: ReadonlyArray<{ id: HomeView; label: string }> = [
  { id: 'day', label: '日' },
  { id: 'month', label: '月' },
  { id: 'inbox', label: '收集箱' },
  { id: 'trash', label: '回收站' }
]

export default function ViewToolbar({
  view,
  searchOpen,
  onSelectView,
  onToggleSearch,
  searchButtonRef
}: ViewToolbarProps) {
  return (
    <div className="view-toolbar">
      <div className="view-tabs" role="tablist" aria-label="视图">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={view === tab.id}
            className={`view-tab${view === tab.id ? ' is-active' : ''}`}
            onClick={() => onSelectView(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        ref={searchButtonRef}
        className={`search-button${searchOpen ? ' is-active' : ''}`}
        aria-label={searchOpen ? '关闭搜索' : '搜索待办'}
        aria-pressed={searchOpen}
        title={searchOpen ? '关闭搜索' : '搜索待办'}
        onClick={onToggleSearch}
      >
        <SearchIcon />
      </button>
    </div>
  )
}
