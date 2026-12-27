import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'todo-composer.css'), 'utf8').replace(/\r\n?/g, '\n')

describe('待办新增层动效降级', () => {
  it('prefers-reduced-motion 下关闭背景淡入与面板上升动画', () => {
    const marker = '@media (prefers-reduced-motion: reduce)'
    const start = css.lastIndexOf(marker)
    expect(start, '缺少 reduced-motion 媒体查询').toBeGreaterThanOrEqual(0)
    const block = css.slice(start)
    expect(block).toMatch(/\.composer-backdrop,\s*\.composer\s*\{[^}]*animation:\s*none\s*;/)
  })
})
