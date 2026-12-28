import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
// Windows CI（core.autocrlf=true）检出的是 CRLF；断言前统一换行，避免测试依赖工作区行尾。
const readCss = (file: string): string => readFileSync(join(here, file), 'utf8').replace(/\r\n/g, '\n')
const styles = readCss('styles.css')
const quickref = readCss('notes-markdown-reference.css')
const reading = readCss('notes-reading.css')

describe('语法速查图标按钮交互样式', () => {
  it('纸张 / 雾蓝 / 荧石 × 白天 / 黑夜六套主题都定义 --rail-hover 与 --rail-active-bg', () => {
    expect(styles.match(/--rail-hover:/g)?.length).toBeGreaterThanOrEqual(6)
    expect(styles.match(/--rail-active-bg:/g)?.length).toBeGreaterThanOrEqual(6)
    // 状态层级遵循 UI 规范：白天 6% → 8%，夜间 7% → 10%；色相取自各自皮肤墨色。
    for (const pair of [
      ':root {\n  --rail-hover: rgb(38 52 46 / 6%);\n  --rail-active-bg: rgb(38 52 46 / 8%);',
      "[data-skin='mist'] {\n  --rail-hover: rgb(38 54 64 / 6%);\n  --rail-active-bg: rgb(38 54 64 / 8%);",
      "[data-theme='night'] {\n  --rail-hover: rgb(230 232 225 / 7%);\n  --rail-active-bg: rgb(230 232 225 / 10%);",
      "[data-theme='night'][data-skin='mist'] {\n  --rail-hover: rgb(220 232 235 / 7%);\n  --rail-active-bg: rgb(220 232 235 / 10%);",
      "[data-skin='fluorite'] {\n  --rail-hover: rgb(37 42 37 / 6%);\n  --rail-active-bg: rgb(37 42 37 / 8%);",
      "[data-theme='night'][data-skin='fluorite'] {\n  --rail-hover: rgb(238 240 232 / 7%);\n  --rail-active-bg: rgb(238 240 232 / 10%);"
    ]) {
      expect(styles).toContain(pair)
    }
  })

  it('按钮点击区至少 44px 高，悬停 / 按住使用轨道 Token，图标固定 19px 且不变形不旋转', () => {
    const block = /\.nm-doc-action \{([^}]*)\}/.exec(styles)?.[1] ?? ''
    expect(block).toContain('width: 44px;')
    expect(block).toContain('height: 44px;')
    expect(block).toContain('min-height: 44px;')
    expect(block).toContain('transform: none;')
    // 阅读态元信息操作沿用 reading-meta → reading-ink，不再把回收站图标单独染红。
    expect(block).toContain('color: var(--reading-meta, var(--notes-text-secondary));')
    expect(styles).toContain('.nm-doc-action:hover {\n  background: var(--rail-hover);\n  color: var(--reading-ink, var(--notes-ink));')
    expect(styles).toContain('.nm-doc-action:active,\n.nm-doc-action.is-holding {\n  background: var(--rail-active-bg);\n  color: var(--reading-ink, var(--notes-ink));')
    expect(styles).not.toContain('.nm-delete {\n  color: var(--notes-danger);')
    expect(styles).toContain('.nm-doc-action:hover {\n  background: var(--rail-hover);')
    expect(styles).toContain('.nm-doc-action:active,\n.nm-doc-action.is-holding {\n  background: var(--rail-active-bg);')
    const svgRule = /\.nm-doc-action svg \{([^}]*)\}/.exec(styles)?.[1] ?? ''
    expect(svgRule).toContain('width: 19px;')
    expect(svgRule).toContain('height: 19px;')
    expect(svgRule).toContain('transform: none;')
    expect(svgRule).not.toContain('rotate')
    expect(styles).not.toMatch(/\.nm-doc-action[^{]*\{[^}]*(rotate|scale)\(/)
    expect(styles).toContain('.nm-doc-action:hover svg,\n.nm-doc-action:active svg,\n.nm-doc-action.is-holding svg {\n  transform: none;')
    // 阅读样式不得再用旧的文字按钮 padding / 颜色覆盖图标按钮。
    expect(reading).not.toContain('.nm-delete')
  })
})

describe('语法速查对话框一屏布局', () => {
  it('是固定居中的大面板，三栏铺开全部语法且不设置滚动容器', () => {
    expect(quickref).toContain('position: fixed;')
    expect(quickref).toContain('width: min(1180px, calc(100vw - 40px));')
    expect(quickref).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));')
    expect(quickref).toContain('pointer-events: none;')
    expect(quickref).not.toMatch(/overflow(?:-[xy])?\s*:\s*(auto|scroll)/)
    expect(quickref).not.toMatch(/^\s*max-height\s*:/m)
    expect(quickref).toContain('@media (max-height: 700px)')
    expect(quickref).toContain('@media (max-width: 960px)')
  })

  it('颜色全部来自 Token，并覆盖日夜主题与减少动效偏好', () => {
    expect(quickref).toContain('var(--reading-page)')
    expect(quickref).toContain('var(--reading-ink)')
    expect(quickref).toContain('var(--reading-code-bg)')
    expect(quickref).toContain("var(--reading-rule)")
    expect(quickref).toContain('border-radius: 16px;')
    expect(quickref).toContain("[data-theme='night'] .notes-manager")
    expect(quickref).toContain('@media (prefers-reduced-motion: reduce)')
    expect(quickref).toContain('animation: none;')
    expect(quickref).toContain('transition: none;')
  })
})