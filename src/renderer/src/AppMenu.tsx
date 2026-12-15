import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { Skin } from '../../shared/types'
import { CheckIcon, ChevronRightIcon } from './icons'

interface AppMenuProps {
  hasEverConnected: boolean
  skin: Skin
  onClose: (focusTrigger: boolean) => void
  onSelectSkin: (skin: Skin) => void
  onOpenGuide: () => void
  onRefresh: () => void
  onQuit: () => void
}

export default function AppMenu({
  hasEverConnected,
  skin,
  onClose,
  onSelectSkin,
  onOpenGuide,
  onRefresh,
  onQuit
}: AppMenuProps) {
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  const focusAt = (index: number): void => {
    const items = itemRefs.current.filter((item): item is HTMLButtonElement => item !== null)
    if (items.length === 0) return
    const next = (index + items.length) % items.length
    items[next]?.focus()
  }

  useEffect(() => {
    focusAt(0)
  }, [])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const items = itemRefs.current.filter(
      (item): item is HTMLButtonElement => item !== null
    )
    const current = items.findIndex((item) => item === document.activeElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onClose(true)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusAt(current + 1)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      focusAt(current - 1)
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      focusAt(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      focusAt(items.length - 1)
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      focusAt(event.shiftKey ? current - 1 : current + 1)
    }
  }

  return (
    <>
      <div
        className="app-menu-backdrop"
        aria-hidden="true"
        onPointerDown={() => onClose(false)}
      />
      <div className="app-menu" role="menu" aria-label="应用菜单" onKeyDown={handleKeyDown}>
        <button
          type="button"
          className="app-menu__item"
          role="menuitem"
          ref={(node) => {
            itemRefs.current[0] = node
          }}
          onClick={onOpenGuide}
        >
          <span>{hasEverConnected ? '重新复制配置' : '接入 AI…'}</span>
          <ChevronRightIcon />
        </button>
        <button
          type="button"
          className="app-menu__item"
          role="menuitem"
          ref={(node) => {
            itemRefs.current[1] = node
          }}
          onClick={onRefresh}
        >
          <span>刷新数据</span>
        </button>
        <div className="app-menu__rule" role="separator" />
        <div className="app-menu__label" aria-hidden="true">
          皮肤
        </div>
        <button
          type="button"
          className="app-menu__item app-menu__item--choice"
          role="menuitemradio"
          aria-checked={skin === 'paper'}
          ref={(node) => {
            itemRefs.current[2] = node
          }}
          onClick={() => onSelectSkin('paper')}
        >
          <span>纸张</span>
          <span className="app-menu__check">
            {skin === 'paper' ? <CheckIcon /> : null}
          </span>
        </button>
        <button
          type="button"
          className="app-menu__item app-menu__item--choice"
          role="menuitemradio"
          aria-checked={skin === 'mist'}
          ref={(node) => {
            itemRefs.current[3] = node
          }}
          onClick={() => onSelectSkin('mist')}
        >
          <span>雾蓝</span>
          <span className="app-menu__check">
            {skin === 'mist' ? <CheckIcon /> : null}
          </span>
        </button>
        <button
          type="button"
          className="app-menu__item app-menu__item--choice"
          role="menuitemradio"
          aria-checked={skin === 'fluorite'}
          ref={(node) => {
            itemRefs.current[4] = node
          }}
          onClick={() => onSelectSkin('fluorite')}
        >
          <span>荧石</span>
          <span className="app-menu__check">
            {skin === 'fluorite' ? <CheckIcon /> : null}
          </span>
        </button>
        <div className="app-menu__rule" role="separator" />
        <button
          type="button"
          className="app-menu__item app-menu__item--danger"
          role="menuitem"
          ref={(node) => {
            itemRefs.current[5] = node
          }}
          onClick={onQuit}
        >
          <span>退出应用</span>
        </button>
      </div>
    </>
  )
}