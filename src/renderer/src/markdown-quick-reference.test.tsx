/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { MarkdownQuickReference } from './MarkdownQuickReference'

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

let root: Root | null = null
let host: HTMLDivElement | null = null

afterEach(async () => {
  if (root) {
    await act(async () => root?.unmount())
  }
  host?.remove()
  root = null
  host = null
})

async function mount() {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => {
    root?.render(React.createElement(MarkdownQuickReference))
  })
  const trigger = host.querySelector<HTMLButtonElement>('.nm-quickref__trigger')!
  return { host, trigger }
}

function key(type: 'keydown' | 'keyup', init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
}

describe('语法速查图标与按钮', () => {
  it('使用 19×19 的 Markdown 标志：圆角外框、左侧 M 折线、右侧向下箭头，不填充、圆头圆角', () => {
    const html = renderToStaticMarkup(React.createElement(MarkdownQuickReference))
    expect(html).toContain('width="19" height="19" viewBox="0 0 24 24"')
    expect(html).toContain('fill="none"')
    expect(html).toContain('stroke="currentColor"')
    expect(html).toContain('stroke-width="1.5"')
    expect(html).toContain('stroke-linecap="round"')
    expect(html).toContain('stroke-linejoin="round"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('<rect x="2.5" y="5" width="19" height="14" rx="2.5"></rect>')
    expect(html).toContain('<path d="M6 15V9l3 3 3-3v6"></path>')
    expect(html).toContain('<path d="M16 9v6m-2-2 2 2 2-2"></path>')
    expect(html).toContain('class="nm-quickref__trigger nm-doc-action"')
    expect(html).toContain('aria-label="语法速查"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('data-held="false"')
    expect(html).not.toContain('role="dialog"')
  })
})

describe('语法速查按住交互', () => {
  it('鼠标左键按住显示，拖出图标后松开仍会关闭，松开后恢复默认状态', async () => {
    const { host, trigger } = await mount()
    expect(host.querySelector('[role="dialog"]')).toBeNull()

    await act(async () => {
      trigger.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
    })
    expect(trigger.dataset.held).toBe('true')
    expect(trigger.classList.contains('is-holding')).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    expect(dialog).not.toBeNull()
    // 瞬时按住预览不抢占焦点，因此不声明 aria-modal / 焦点陷阱；避免打断空格与 Alt+M 的松开。
    expect(dialog.hasAttribute('aria-modal')).toBe(false)

    // 指针移出图标仍保持显示；松开发生在外面的 document 上也要关闭。
    await act(async () => {
      trigger.dispatchEvent(new MouseEvent('pointerleave', { bubbles: false }))
    })
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()

    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, cancelable: true, button: 0 }))
    })
    expect(trigger.dataset.held).toBe('false')
    expect(trigger.classList.contains('is-holding')).toBe(false)
    expect(host.querySelector('[role="dialog"]')).toBeNull()
  })

  it('兼容 mouse 事件；右键不触发；按住时窗口失焦也会关闭', async () => {
    const { host, trigger } = await mount()
    await act(async () => {
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2 }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()

    await act(async () => {
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
    })
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()

    await act(async () => {
      window.dispatchEvent(new Event('blur'))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()

    await act(async () => {
      trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
    })
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()
    await act(async () => {
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()
  })

  it('按住 Alt + M 显示、松开即隐藏；Mac 的 Option + M 会产出 µ 也能识别', async () => {
    const { host } = await mount()

    const down = key('keydown', { key: 'm', code: 'KeyM', altKey: true })
    await act(async () => {
      window.dispatchEvent(down)
    })
    expect(down.defaultPrevented).toBe(true)
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()

    await act(async () => {
      window.dispatchEvent(key('keyup', { key: 'm', code: 'KeyM', altKey: true }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()

    // Escape 也能关闭按住中的浮层；持续的 keydown repeat 不应把它重新打开。
    await act(async () => {
      window.dispatchEvent(key('keydown', { key: 'm', code: 'KeyM', altKey: true }))
    })
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()
    await act(async () => {
      window.dispatchEvent(key('keydown', { key: 'Escape', code: 'Escape' }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    await act(async () => {
      window.dispatchEvent(key('keydown', { key: 'm', code: 'KeyM', altKey: true, repeat: true }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()

    // Mac Option+M：key 为 µ，物理键位仍是 KeyM。
    await act(async () => {
      window.dispatchEvent(key('keydown', { key: 'µ', code: 'KeyM', altKey: true }))
    })
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()

    // 先松开 Option / Alt 也会关闭。
    await act(async () => {
      window.dispatchEvent(key('keyup', { key: 'Alt', code: 'AltLeft', altKey: false }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()

    // 普通输入 m 不触发，也不拦截默认行为。
    const plain = key('keydown', { key: 'm', code: 'KeyM', altKey: false })
    await act(async () => {
      window.dispatchEvent(plain)
    })
    expect(plain.defaultPrevented).toBe(false)
    expect(host.querySelector('[role="dialog"]')).toBeNull()
  })

  it('Tab 聚焦图标后可按住空格查看，松开或失焦即收起', async () => {
    const { host, trigger } = await mount()
    expect(trigger.tabIndex).toBe(0)
    trigger.focus()
    expect(document.activeElement).toBe(trigger)

    const down = key('keydown', { key: ' ', code: 'Space' })
    await act(async () => {
      trigger.dispatchEvent(down)
    })
    expect(down.defaultPrevented).toBe(true)
    expect(trigger.classList.contains('is-holding')).toBe(true)
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()

    await act(async () => {
      trigger.dispatchEvent(key('keyup', { key: ' ', code: 'Space' }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    expect(trigger.classList.contains('is-holding')).toBe(false)

    await act(async () => {
      trigger.dispatchEvent(key('keydown', { key: ' ', code: 'Space' }))
    })
    expect(host.querySelector('[role="dialog"]')).not.toBeNull()
    await act(async () => {
      trigger.blur()
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()
  })

  it('对话框覆盖本地编辑器当前支持的 Markdown 语法，松手即销毁', async () => {
    const { host, trigger } = await mount()
    await act(async () => {
      trigger.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
    })
    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    const text = dialog.textContent ?? ''
    for (const sample of [
      '语法速查',
      '# 一级标题',
      '## 二级标题',
      '### 三级标题',
      '**粗体**',
      '*斜体*',
      '~~删除线~~',
      '`代码`',
      '- 列表',
      '1. 有序列表',
      '- [ ] 任务',
      '- [x] 任务',
      '> 引用',
      '---',
      '[链接](url)',
      '![图片](url)',
      '[[笔记]]',
      '[[笔记|别名]]',
      '代码块',
      '| A | B |'
    ]) {
      expect(text).toContain(sample)
    }
    expect(dialog.querySelectorAll('.nm-quickref__group')).toHaveLength(3)
    expect(dialog.querySelectorAll('.nm-quickref__row')).toHaveLength(19)
    expect(dialog.querySelectorAll('strong').length).toBeGreaterThan(0)
    expect(dialog.querySelectorAll('em').length).toBeGreaterThan(0)
    expect(dialog.querySelectorAll('del').length).toBeGreaterThan(0)
    expect(dialog.querySelectorAll('blockquote').length).toBeGreaterThan(0)
    expect(dialog.querySelectorAll('table').length).toBeGreaterThan(0)
    expect(dialog.querySelectorAll('pre code').length).toBeGreaterThan(0)
    const labelledBy = dialog.getAttribute('aria-labelledby')!
    expect(dialog.querySelector(`#${CSS.escape(labelledBy)}`)?.textContent).toBe('语法速查')

    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, cancelable: true, button: 0 }))
    })
    expect(host.querySelector('[role="dialog"]')).toBeNull()
  })
})