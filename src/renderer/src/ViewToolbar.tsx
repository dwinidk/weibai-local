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
        <button
          type="button"
          role="tab"
          aria-selected={view === 'day'}
          className={`view-tab${view === 'day' ? ' is-active' : ''}`}
          onClick={() => onSelectView('day')}
        >
          日
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'month'}
          className={`view-tab${view === 'month' ? ' is-active' : ''}`}
          onClick={() => onSelectView('month')}
        >
          月
        </button>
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