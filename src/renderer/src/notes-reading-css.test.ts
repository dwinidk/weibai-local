import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(join(here, 'notes-reading.css'), 'utf8')
const stylesCss = readFileSync(join(here, 'styles.css'), 'utf8')
const colorLines = css.split('\n').filter((line) => /#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(line))
const nonTokenColorLines = colorLines.filter((line) => !/^\s*--reading-[a-z0-9-]+:/.test(line))

describe('notes reading design stylesheet', () => {
  it('颜色只出现在 --reading-* Token 定义中，六套主题均有覆盖', () => {
    expect(nonTokenColorLines).toEqual([])
    expect(css).toContain('--reading-page: #F7F7EF;')
    expect(css).toContain('--reading-outline: #EEF0E7;')
    expect(css).toContain('--reading-body: #2D372F;')
    expect(css).toContain("--reading-link: #315F44;")
    expect(css).toContain('--reading-code-bg: #E9EDE3;')
    expect(css).toContain('--reading-code-fg: #334C3A;')
    expect(css).toContain("[data-theme='night'] .notes-manager")
    expect(css).toContain("[data-skin='mist'] .notes-manager")
    expect(css).toContain("[data-theme='night'][data-skin='mist'] .notes-manager")
    expect(css).toContain("[data-skin='fluorite'] .notes-manager")
    expect(css).toContain("[data-theme='night'][data-skin='fluorite'] .notes-manager")
  })

  it('本地内嵌 IBM Plex Mono 400/500/600，行内代码不依赖系统是否安装', () => {
    expect(css).toContain("font-family: 'IBM Plex Mono';")
    expect(css).toContain("src: url('./assets/fonts/ibm-plex-mono-400-latin.woff2') format('woff2');")
    expect(css).toContain("src: url('./assets/fonts/ibm-plex-mono-500-latin.woff2') format('woff2');")
    expect(css).toContain("src: url('./assets/fonts/ibm-plex-mono-600-latin.woff2') format('woff2');")
    for (const weight of [400, 500, 600]) {
      expect(existsSync(join(here, `assets/fonts/ibm-plex-mono-${weight}-latin.woff2`))).toBe(true)
      expect(existsSync(join(here, `assets/fonts/ibm-plex-mono-${weight}-latin-ext.woff2`))).toBe(true)
    }
    expect(existsSync(join(here, 'assets/fonts/IBM-PLEX-MONO-OFL.txt'))).toBe(true)
  })

  it('正文 17px / 无单位行高 29px、段后 14px、正文栏使用随视口伸缩的宽度、标题 32px', () => {
    expect(css).toContain('font-size: 17px;')
    expect(css).toContain('line-height: 1.7059;')
    expect(css).toContain('margin: 0 0 14px;')
    expect(css).toContain('max-width: var(--notes-reading-width, 700px);')
    expect(css).toContain('font-size: 32px;')
    expect(css).toContain('letter-spacing: normal;')
    expect(css).toContain('overflow-wrap: anywhere;')
  })

  it('H2 22px/32px 无横线、H3 17px/27px、元信息 14px/22px、行内代码 15px', () => {
    expect(css).toContain('font-size: 22px;')
    expect(css).toContain('line-height: 1.4545;')
    expect(css).toContain('font-size: 17px;')
    expect(css).toContain('line-height: 1.5882;')
    expect(css).toContain('font-size: 14px;')
    expect(css).toContain('line-height: 1.5714;')
    expect(css).toContain('font-size: 15px;')
    expect(css).toContain('--reading-code-font: "IBM Plex Mono"')
  })

  it('列表条目间距 8px、续行与文字对齐；隐藏重复 H1；行内双链轻量化', () => {
    expect(css).toContain('.nm-duplicate-title')
    expect(css).toContain('display: none;')
    expect(css).toContain('li + li')
    expect(css).toContain('margin-top: 8px;')
    expect(css).toContain('ul > li::before')
    expect(css).toContain('font-size: inherit;')
    expect(css).toContain('.nm-wikilink')
    expect(css).toContain('text-decoration: underline;')
  })

  it('大纲 44px 点击区、两行标题、当前章节浅绿底与 2px 定位线；旧左两栏隐藏规则已移除', () => {
    expect(css).toContain('min-height: 44px;')
    expect(css).toContain('-webkit-line-clamp: 2;')
    expect(css).toContain('white-space: normal;')
    expect(css).toContain('var(--reading-outline-active-bg)')
    expect(css).toContain('width: 2px;')
    expect(css).not.toContain('@media (max-width: 1599px)')
    expect(css).not.toContain('.nm-sidebar')
    expect(css).not.toContain('.nm-list')
  })
  it('阅读栏随视口平滑伸展并封顶，标题、正文、提示条与页脚共用同一宽度', () => {
    expect(stylesCss).toContain('--notes-reading-width: clamp(720px, 62vw, 1520px);')
    expect(stylesCss).not.toContain('max-width: 700px;')
    expect(css).not.toContain('max-width: 700px;')
    // styles.css：标题区、页脚、源码工具条、源码输入区、编辑器正文共 5 处。
    expect(stylesCss.match(/max-width: var\(--notes-reading-width, 700px\);/g)).toHaveLength(5)
    // notes-reading.css：阅读态正文与保存提示条共 2 处。
    expect(css.match(/max-width: var\(--notes-reading-width, 700px\);/g)).toHaveLength(2)
  })

  it('阅读提示条与响应式正文栏同宽并居中，不铺满整个主区', () => {
    const rule = /\.notes-manager \.nm-banner \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).toContain('width: calc(100% - 2 * var(--notes-gutter));')
    expect(rule).toContain('max-width: var(--notes-reading-width, 700px);')
    expect(rule).toContain('margin: 0 auto 8px;')
  })

  it('表格铺满正文栏、宽表本地横向滚动，表头与隔行底色只用阅读 Token', () => {
    const scrollRule = /\.notes-manager \.note-editor__content \.nm-table-scroll \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(scrollRule).toContain('max-width: 100%;')
    expect(scrollRule).toContain('overflow-x: auto;')
    expect(scrollRule).toContain('overscroll-behavior-x: contain;')
    expect(css).toContain('width: 100%;')
    expect(css).toContain('min-width: 88px;')
    expect(css).toContain('font-weight: 600;')
    expect(css).toContain('text-align: left;')
    expect(css).toContain('tbody tr:nth-child(even) td')
    expect(css).toContain('var(--reading-outline) 48%, transparent')
  })
})

describe('长文紧凑大纲样式', () => {
  it('≥16 节模式使用 30px 单行密度、筛选工具与折叠树，并沿用阅读 Token', () => {
    expect(css).toContain('.nm-outline__content.is-compact')
    expect(css).toContain('min-height: 30px;')
    expect(css).toContain('text-overflow: ellipsis;')
    expect(css).toContain('.nm-outline__tools')
    expect(css).toContain('.nm-outline__toggle')
    expect(css).toContain('.nm-outline__toggle[aria-expanded=\'false\'] .icon')
    expect(css).toContain('var(--reading-outline-active-bg)')
    expect(css).toContain('var(--reading-outline-hover)')
    expect(css).not.toContain('is-outline-target')
  })
})
