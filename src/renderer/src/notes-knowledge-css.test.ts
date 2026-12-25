import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(join(here, 'notes-knowledge.css'), 'utf8')
const baseStyles = readFileSync(join(here, 'styles.css'), 'utf8')
const tokenStart = css.indexOf('.notes-manager {')
const tokenEnd = css.indexOf('\n}', tokenStart) + 2
const tokens = css.slice(tokenStart, tokenEnd)
const rules = css.slice(0, tokenStart) + css.slice(tokenEnd)

describe('notes knowledge workspace stylesheet', () => {
  it('组件规则只引用 Token，具体色值集中在顶部三态布局 Token 区', () => {
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(rules).not.toMatch(/\brgba?\(/)
    expect(tokens).toContain('--nm-layout-lime: #D9F576;')
    expect(tokens).toContain('--nm-layout-inspect-bg: #D9F576;')
    expect(tokens).toContain('--nm-layout-inspect-fg: #29342A;')
    expect(tokens).toContain('--nm-layout-focus-bg: #42533E;')
    expect(css).toContain('var(--notes-outline-bg)')
    expect(css).toContain('var(--notes-editor)')
    expect(css).toContain('var(--notes-green)')
    expect(css).toContain('var(--notes-outline-active-bg)')
  })

  it('三态列宽一次到位：三栏 / 四栏 / 两栏，不再过渡 grid-template-columns', () => {
    expect(css).toContain(".notes-manager[data-note-layout='browse'] .nm-body")
    expect(css).toContain(".notes-manager[data-note-layout='inspect'] .nm-body")
    expect(css).toContain(".notes-manager[data-note-layout='focus'] .nm-body")
    expect(css).toContain('grid-template-columns: var(--nm-sidebar-w) var(--nm-list-w) minmax(0, 1fr) var(--nm-inspector-w);')
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) var(--nm-outline-w);')
    expect(css).toContain('transition: none;')
    expect(baseStyles).not.toContain('transition: grid-template-columns')
    expect(baseStyles).not.toContain('.notes-manager.is-focus .nm-body')
    expect(css).toContain('.notes-manager [data-layout-rail][hidden]')
    expect(css).toContain('display: none !important;')
  })

  it('布局按钮 44×44、图标 25×25，悬停/聚焦显示两行提示，三态有独立配色与共享缓动', () => {
    expect(css).toContain('width: 44px;')
    expect(css).toContain('height: 44px;')
    expect(css).toContain('border-radius: 8px;')
    expect(css).toContain('width: 25px;')
    expect(css).toContain('height: 25px;')
    expect(css).toContain('.nm-layout-toggle[data-note-layout=\'browse\']')
    expect(css).toContain('.nm-layout-toggle[data-note-layout=\'inspect\']')
    expect(css).toContain('.nm-layout-toggle[data-note-layout=\'focus\']')
    expect(css).toContain('.nm-layout-glyph__accent')
    expect(css).toContain('.nm-layout-switch:hover .nm-layout-tooltip')
    expect(css).toContain('.nm-layout-switch:focus-within .nm-layout-tooltip')
    expect(css).toContain('cubic-bezier(.2, .75, .25, 1)')
    expect(css).not.toContain('.nm-focus-btn')
    expect(baseStyles).not.toContain('nm-focus-btn')
  })

  it('知识面板只保留三个页签，移除纯大纲视图样式', () => {
    expect(css).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));')
    expect(css).not.toContain('repeat(4, minmax(0, 1fr))')
    expect(css).not.toContain('.nm-insp__outline')
  })

  it('覆盖知识面板、图谱、内联链接与减少动效偏好', () => {
    for (const marker of [
      '.nm-inspector__inner',
      '.nm-inspector__tab',
      '.nm-insp__history-item',
      '.nm-graph__svg',
      '.nm-graph__node-group.is-dimmed',
      '.nm-wikilink',
      '@media (prefers-reduced-motion: reduce)',
      '.nm-layout-toggle,',
      '.nm-layout-tooltip {'
    ]) {
      expect(css).toContain(marker)
    }
  })
})
