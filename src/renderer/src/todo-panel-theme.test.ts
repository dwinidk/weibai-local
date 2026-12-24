import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// GitHub Actions checkout uses CRLF on Windows; normalize before slicing token and rule sections.
const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'todo-panel.css'), 'utf8').replace(/\r\n?/g, '\n')
const bodyMarker = '.todo-panel,\n.todo-panel *,'
const bodyStart = css.indexOf(bodyMarker)
const tokens = css.slice(0, bodyStart)
if (bodyStart < 0) throw new Error('todo-panel.css 缺少规则区标记')
const rules = css.slice(bodyStart)

function blockTokens(selector: string): Set<string> {
  const start = tokens.indexOf(selector)
  expect(start, 'missing token block ' + selector).toBeGreaterThanOrEqual(0)
  const end = tokens.indexOf('\n}', start)
  const block = tokens.slice(start, end)
  return new Set(Array.from(block.matchAll(/(--tp-[a-z0-9-]+)\s*:/g), (match) => match[1]!))
}

const variants = [
  ['.todo-panel {', '纸张 · 白天'],
  ["[data-theme='night'] .todo-panel {", '纸张 · 黑夜'],
  ["[data-skin='mist'] .todo-panel {", '雾蓝 · 白天'],
  ["[data-theme='night'][data-skin='mist'] .todo-panel {", '雾蓝 · 黑夜'],
  ["[data-skin='fluorite'] .todo-panel {", '荧石 · 白天'],
  ["[data-theme='night'][data-skin='fluorite'] .todo-panel {", '荧石 · 黑夜']
] as const

describe('待办页三套皮肤 × 日/夜主题 tokens', () => {
  it('六种组合都有独立的颜色 token 覆盖（除共同透明底）', () => {
    const base = blockTokens(variants[0][0])
    const structural = (name: string): boolean =>
      name.startsWith('--tp-radius') || name.startsWith('--tp-title') || name === '--tp-bg'
    const required = [...base].filter((name) => !structural(name))
    expect(required.length).toBeGreaterThan(60)
    for (const [selector] of variants) {
      const defined = blockTokens(selector)
      const missing = required.filter((name) => !defined.has(name))
      expect(missing, selector + ' 缺少 ' + missing.join(', ')).toEqual([])
    }
  })

  it('组件规则只使用 --tp-* tokens，不再写死颜色', () => {
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(rules).not.toMatch(/\brgba?\(/)
    expect(rules).not.toMatch(/\bhsla?\(/)
    const used = new Set(Array.from(rules.matchAll(/var\((--tp-[a-z0-9-]+)\)/g), (match) => match[1]!))
    const defined = blockTokens(variants[0][0])
    expect([...used].filter((name) => !defined.has(name))).toEqual([])
  })

  it('主操作、选中日期、卡片和文字都经过各自的皮肤 token', () => {
    expect(rules).toContain('background: var(--tp-action-bg)')
    expect(rules).toContain('color: var(--tp-action-ink)')
    expect(rules).toContain('background: var(--tp-highlight)')
    expect(rules).toContain('background: var(--tp-card)')
    expect(rules).toContain('color: var(--tp-ink)')
    expect(tokens).toContain('color-scheme: dark')
  })
})
