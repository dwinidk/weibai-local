import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const rendererHtml = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'renderer', 'index.html'),
  'utf8'
)

describe('renderer CSP', () => {
  it('允许编辑器加载外部文档目录内的图片（weibai-ext:）', () => {
    const imgSrc = /img-src\s+([^;"]+)/i.exec(rendererHtml)?.[1] ?? ''
    expect(imgSrc.split(/\s+/)).toContain('weibai-ext:')
  })
})
