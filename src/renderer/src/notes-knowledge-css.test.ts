import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'notes-knowledge.css'), 'utf8')

describe('notes knowledge workspace stylesheet', () => {
  it('只使用主题 Token，不在组件规则中写死 hex 或 rgb 颜色', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(css).not.toMatch(/\brgba?\(/)
    expect(css).toContain('var(--notes-outline-bg)')
    expect(css).toContain('var(--notes-editor)')
    expect(css).toContain('var(--notes-green)')
    expect(css).toContain('var(--notes-acid)')
  })

  it('覆盖知识面板、图谱、内联链接与可折叠四列布局', () => {
    for (const marker of [
      '.notes-manager.is-inspector-closed:not(.is-focus)',
      '.nm-inspector__inner',
      '.nm-inspector__tab',
      '.nm-insp__history-item',
      '.nm-graph__svg',
      '.nm-graph__node-group.is-dimmed',
      '.nm-wikilink',
      '@media (prefers-reduced-motion: reduce)'
    ]) {
      expect(css).toContain(marker)
    }
  })
})
