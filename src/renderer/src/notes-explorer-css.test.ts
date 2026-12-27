import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const read = (file: string): string =>
  readFileSync(join(here, file), 'utf8').replace(/\r\n?/g, '\n')

const explorer = read('notes-explorer.css')

/** 去掉注释后提取规则选择器；@media 等条件块内的规则也会被展开。 */
function selectorsOf(css: string): string[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const result: string[] = []
  for (const match of clean.matchAll(/([^{}]+)\{/g)) {
    const prelude = match[1].trim()
    if (!prelude || prelude.startsWith('@')) continue
    for (const part of prelude.split(',')) {
      const selector = part.trim()
      if (selector) result.push(selector)
    }
  }
  return result
}

const allSelectors = readdirSync(here)
  .filter((file) => file.endsWith('.css'))
  .flatMap((file) => selectorsOf(read(file)).map((selector) => ({ file, selector })))

// v0.8 改成新目录树后，旧单栏列表 / 旧侧栏 / 旧标签筛选的 JSX 已经全部移除。
// 这些旧类名与新版 .nm-note / .nm-new 语义类名重叠过，曾把 28px 目录叶子撑成 74px 高。
// 旧规则不再做「加作用域保留」，而是彻底删除；本测试扫描全部 renderer CSS 防回流。
const LEGACY_PREFIXES = [
  'nm-list',
  'nm-notes',
  'nm-note',
  'nm-new',
  'nm-sidebar',
  'nm-folder',
  'nm-vault',
  'nm-tag',
  'nm-trash-list',
  'nm-trash-item',
  'nm-filter-chip',
  'nm-search-hints',
  'nm-placeholder',
  'nm-default-folder',
  'nm-default-app'
]

function isLegacyToken(token: string): boolean {
  return LEGACY_PREFIXES.some(
    (prefix) => token === prefix || token.startsWith(`${prefix}__`) || token.startsWith(`${prefix}-`)
  )
}

describe('notes explorer stylesheet isolation', () => {
  it('旧单栏列表 / 旧侧栏 CSS 已彻底删除，不在任何样式里留下污染类', () => {
    const legacyRules = allSelectors.flatMap(({ file, selector }) =>
      Array.from(selector.matchAll(/\.([A-Za-z_][\w-]*)/g))
        .map((match) => match[1])
        .filter(isLegacyToken)
        .map((token) => `${file}: ${selector} -> .${token}`)
    )

    expect(legacyRules).toEqual([])
    expect(explorer).not.toContain('nm-notes')
    expect(explorer).not.toContain('.nm-list')
  })

  it('目录树叶子由 .nm-x-leaf 自己定义 28px 单行、布局复位与标题省略截断', () => {
    const rule = /\.nm-x-leaf \{([^}]*)\}/.exec(explorer)?.[1] ?? ''
    expect(rule).toContain('display: flex;')
    expect(rule).toContain('flex-direction: row;')
    expect(rule).toContain('height: 28px;')
    expect(rule).toContain('min-height: 0;')
    expect(rule).toContain('min-width: 0;')
    expect(rule).toContain('align-items: center;')
    expect(rule).toContain('white-space: nowrap;')
    expect(explorer).toMatch(/\.nm-x-leaf__title \{[^}]*min-width: 0;[^}]*flex: 1;[^}]*overflow: hidden;[^}]*text-overflow: ellipsis;/)
    expect(explorer).toContain('.nm-x-leaf:hover {')
    expect(explorer).toContain('.nm-x-leaf.is-current {')
  })

  it('搜索区与目录标题栏之间保留 12px 留白，目录容器不再贴住搜索框', () => {
    const topRule = /\.nm-explorer__top \{([^}]*)\}/.exec(explorer)?.[1] ?? ''
    expect(topRule).toContain('padding: 4px 14px 12px;')
    expect(allSelectors.filter(({ selector }) => selector.includes('.nm-explorer__top')).length).toBe(1)
    expect(explorer).toContain('.nm-explorer__titlebar:not(:has(+ .nm-explorer__resultbar)) { border-top: 1px solid var(--ne-line); }')
  })
})