import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode
} from 'react'
import { MarkdownQuickReferenceIcon } from './icons'

interface HeldState {
  pointer: boolean
  shortcut: boolean
  space: boolean
}

const NOT_HELD: HeldState = { pointer: false, shortcut: false, space: false }

interface SyntaxRow {
  md: string
  preview: ReactNode
}

interface SyntaxGroup {
  id: string
  index: string
  title: string
  rows: SyntaxRow[]
}

function CheckGlyph({ checked }: { checked: boolean }) {
  return (
    <span className={`nm-mdref-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
      {checked && (
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="m2.6 6.2 2.2 2.2 4.6-4.8" />
        </svg>
      )}
    </span>
  )
}

function ImageGlyph() {
  return (
    <svg className="nm-mdref-image__glyph" viewBox="0 0 24 20" aria-hidden="true">
      <rect x="2.5" y="3" width="19" height="14" rx="2" />
      <circle cx="8" cy="8" r="1.5" />
      <path d="m4.5 14.5 4.2-4 3.2 3 2.4-2.2 4.6 4.2" />
    </svg>
  )
}

/** 与本地 Milkdown（CommonMark + GFM + taskCheckbox + wikilink）实际支持范围对齐。 */
const SYNTAX_GROUPS: SyntaxGroup[] = [
  {
    id: 'text',
    index: '01',
    title: '基础文本',
    rows: [
      { md: '# 一级标题', preview: <span className="nm-mdref-h1">一级标题</span> },
      { md: '## 二级标题', preview: <span className="nm-mdref-h2">二级标题</span> },
      { md: '### 三级标题', preview: <span className="nm-mdref-h3">三级标题</span> },
      { md: '**粗体**', preview: <strong className="nm-mdref-strong">粗体</strong> },
      { md: '*斜体*', preview: <em className="nm-mdref-em">斜体</em> },
      { md: '~~删除线~~', preview: <del className="nm-mdref-del">删除线</del> },
      { md: '`代码`', preview: <code className="nm-mdref-inline-code">代码</code> }
    ]
  },
  {
    id: 'structure',
    index: '02',
    title: '结构',
    rows: [
      {
        md: '- 列表',
        preview: (
          <ul className="nm-mdref-list">
            <li>列表</li>
          </ul>
        )
      },
      {
        md: '1. 有序列表',
        preview: (
          <ol className="nm-mdref-list">
            <li>有序列表</li>
          </ol>
        )
      },
      {
        md: '- [ ] 任务',
        preview: (
          <span className="nm-mdref-task">
            <CheckGlyph checked={false} />
            <span>任务</span>
          </span>
        )
      },
      {
        md: '- [x] 任务',
        preview: (
          <span className="nm-mdref-task is-done">
            <CheckGlyph checked />
            <span>任务</span>
          </span>
        )
      },
      { md: '> 引用', preview: <blockquote className="nm-mdref-quote">引用</blockquote> },
      { md: '---', preview: <span className="nm-mdref-hr" role="separator" /> }
    ]
  },
  {
    id: 'content',
    index: '03',
    title: '内容与扩展',
    rows: [
      { md: '[链接](url)', preview: <span className="nm-mdref-link">链接</span> },
      {
        md: '![图片](url)',
        preview: (
          <span className="nm-mdref-image">
            <ImageGlyph />
            <span>图片</span>
          </span>
        )
      },
      {
        md: '[[笔记]]',
        preview: <span className="nm-mdref-link nm-mdref-wikilink">笔记</span>
      },
      {
        md: '[[笔记|别名]]',
        preview: <span className="nm-mdref-link nm-mdref-wikilink">别名</span>
      },
      {
        md: '```\n代码块\n```',
        preview: (
          <pre className="nm-mdref-pre">
            <code>代码块</code>
          </pre>
        )
      },
      {
        md: '| A | B |\n|---|---|\n| 1 | 2 |',
        preview: (
          <table className="nm-mdref-table">
            <thead>
              <tr>
                <th>A</th>
                <th>B</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td>2</td>
              </tr>
            </tbody>
          </table>
        )
      }
    ]
  }
]

function isPrimaryButton(button: number | undefined): boolean {
  return button === undefined || button === 0
}

/** Alt+M；Mac 上 Option+M 的 key 可能是 µ，因此优先看物理键位 code。 */
function isAltMShortcut(event: KeyboardEvent): boolean {
  if (!event.altKey || event.ctrlKey || event.metaKey) return false
  const key = event.key.toLowerCase()
  return event.code === 'KeyM' || key === 'm' || key === 'µ' || event.keyCode === 77
}

/** 松开 M 或 Alt / Option 任意一个都收起。 */
function isAltMRelease(event: KeyboardEvent): boolean {
  if (event.key === 'Alt' || event.key === 'Option' || event.keyCode === 18) return true
  if (event.code === 'AltLeft' || event.code === 'AltRight') return true
  const key = event.key.toLowerCase()
  return event.code === 'KeyM' || key === 'm' || key === 'µ' || event.keyCode === 77
}

function isSpaceKey(event: { key: string; code?: string; keyCode?: number }): boolean {
  return event.code === 'Space' || event.key === ' ' || event.key === 'Space' || event.key === 'Spacebar' || event.keyCode === 32
}

export function MarkdownQuickReference({ suspended = false }: { suspended?: boolean }) {
  const [held, setHeld] = useState<HeldState>(NOT_HELD)
  const open = held.pointer || held.shortcut || held.space
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    if (!suspended) return
    setHeld((prev) => (prev.pointer || prev.shortcut || prev.space ? NOT_HELD : prev))
  }, [suspended])

  useEffect(() => {
    if (suspended) return
    const releasePointer = (): void => {
      setHeld((prev) => (prev.pointer ? { ...prev, pointer: false } : prev))
    }
    const releaseAll = (): void => {
      setHeld((prev) => (prev.pointer || prev.shortcut || prev.space ? NOT_HELD : prev))
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setHeld((prev) => (prev.pointer || prev.shortcut || prev.space ? NOT_HELD : prev))
        return
      }
      if (!isAltMShortcut(event)) return
      event.preventDefault()
      // 长按产生的重复 keydown 不再重新展开：Escape 收起后保持关闭，直到用户重新按键。
      if (event.repeat) return
      setHeld((prev) => (prev.shortcut ? prev : { ...prev, shortcut: true }))
    }
    const onKeyUp = (event: KeyboardEvent): void => {
      if (!isAltMRelease(event)) return
      setHeld((prev) => (prev.shortcut ? { ...prev, shortcut: false } : prev))
    }
    // 捕获阶段监听：即使指针已拖出图标、甚至焦点在编辑器里，也能可靠收到松开事件。
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('pointerup', releasePointer, true)
    window.addEventListener('pointercancel', releasePointer, true)
    window.addEventListener('mouseup', releasePointer, true)
    window.addEventListener('blur', releaseAll)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('pointerup', releasePointer, true)
      window.removeEventListener('pointercancel', releasePointer, true)
      window.removeEventListener('mouseup', releasePointer, true)
      window.removeEventListener('blur', releaseAll)
    }
  }, [suspended])

  const releasePointer = (): void => {
    setHeld((prev) => (prev.pointer ? { ...prev, pointer: false } : prev))
  }

  const holdPointer = (event: ReactMouseEvent<HTMLButtonElement>): void => {
    if (!isPrimaryButton(event.button)) return
    setHeld((prev) => (prev.pointer ? prev : { ...prev, pointer: true }))
  }

  const holdPointerDown = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    if (!isPrimaryButton(event.button)) return
    // 指针捕获保证拖出按钮后再松开仍能收到 pointerup，不会把速查面板留在屏幕上。
    if (typeof event.pointerId === 'number' && typeof event.currentTarget.setPointerCapture === 'function') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        // 合成事件没有活动指针；窗口级 pointerup 仍会兜底收起。
      }
    }
    setHeld((prev) => (prev.pointer ? prev : { ...prev, pointer: true }))
  }

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (!isSpaceKey(event)) return
    event.preventDefault()
    if (event.repeat) return
    setHeld((prev) => (prev.space ? prev : { ...prev, space: true }))
  }

  const handleTriggerKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (!isSpaceKey(event)) return
    event.preventDefault()
    setHeld((prev) => (prev.space ? { ...prev, space: false } : prev))
  }

  const handleTriggerBlur = (): void => {
    setHeld((prev) => (prev.space ? { ...prev, space: false } : prev))
  }

  return (
    <>
      <button
        type="button"
        className={`nm-quickref__trigger nm-doc-action${open ? ' is-holding' : ''}`}
        aria-label="语法速查"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Alt+M"
        title="语法速查 · 按住查看"
        data-held={open ? 'true' : 'false'}
        onPointerDown={holdPointerDown}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
        onMouseDown={holdPointer}
        onMouseUp={releasePointer}
        onKeyDown={handleTriggerKeyDown}
        onKeyUp={handleTriggerKeyUp}
        onBlur={handleTriggerBlur}
        onDragStart={(event) => event.preventDefault()}
      >
        <MarkdownQuickReferenceIcon />
      </button>

      {open && (
        <div className="nm-quickref__overlay">
          {/* 按住查看的瞬时对话框：刻意不抢占焦点，松开空格 / Alt+M 必须继续落在原焦点上。 */}
          <section
            className="nm-quickref__dialog"
            role="dialog"
            aria-labelledby={titleId}
            aria-describedby={descId}
          >
            <header className="nm-quickref__head">
              <div className="nm-quickref__heading">
                <p className="nm-quickref__eyebrow">倾听 · MARKDOWN</p>
                <h2 id={titleId} className="nm-quickref__title">语法速查</h2>
              </div>
              <div className="nm-quickref__aside">
                <p id={descId} className="nm-quickref__desc">
                  当前编辑器支持的 Markdown 语法 · 按住查看，松开即收起
                </p>
                <div className="nm-quickref__keys" aria-label="键盘快捷方式：按住 Alt 或 Option 加 M">
                  <span className="nm-quickref__keys-label">按住</span>
                  <kbd>Alt</kbd>
                  <span className="nm-quickref__keys-sep">/</span>
                  <kbd>Option</kbd>
                  <span className="nm-quickref__keys-sep">+</span>
                  <kbd>M</kbd>
                </div>
              </div>
            </header>

            <div className="nm-quickref__grid">
              {SYNTAX_GROUPS.map((group) => (
                <section
                  key={group.id}
                  className="nm-quickref__group"
                  aria-labelledby={`${titleId}-${group.id}`}
                >
                  <header className="nm-quickref__group-head">
                    <span className="nm-quickref__group-index" aria-hidden="true">{group.index}</span>
                    <h3 id={`${titleId}-${group.id}`} className="nm-quickref__group-title">{group.title}</h3>
                  </header>
                  <div className="nm-quickref__rows">
                    {group.rows.map((row) => (
                      <div className="nm-quickref__row" key={row.md}>
                        <code className="nm-quickref__md">{row.md}</code>
                        <div className="nm-quickref__preview">{row.preview}</div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <footer className="nm-quickref__foot">
              <span className="nm-quickref__foot-hint">
                按住图标 · <kbd>Alt</kbd> / <kbd>Option</kbd> + <kbd>M</kbd> · 聚焦后按住 <kbd>空格</kbd>
              </span>
              <span className="nm-quickref__foot-support">CommonMark · GFM · 本地双链</span>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}

export default MarkdownQuickReference