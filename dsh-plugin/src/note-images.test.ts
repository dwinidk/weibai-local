import { describe, expect, it } from 'vitest'
import { createNoteImageBridge } from './note-images'

describe('createNoteImageBridge', () => {
  it('加载时把笔记相对图片地址改为 API 地址，保存时再还原', () => {
    const initial = [
      '# 标题',
      '',
      '![第一张](./笔记.assets/abc123.png)',
      '![外链](https://example.com/a.png)',
      '![第二张](2026/assets/def456.jpg "说明")'
    ].join('\n')
    const bridge = createNoteImageBridge('nt_1', initial)
    expect(bridge.markdownForEditor).toContain('![第一张](/weibai-api/notes/nt_1/assets/abc123.png)')
    expect(bridge.markdownForEditor).toContain('![第二张](/weibai-api/notes/nt_1/assets/def456.jpg "说明")')
    expect(bridge.markdownForEditor).toContain('https://example.com/a.png')
    expect(bridge.toOriginal(bridge.markdownForEditor)).toBe(initial)
  })

  it('新上传图片可以登记映射并还原相对 Markdown', () => {
    const bridge = createNoteImageBridge('nt_2', '')
    const apiUrl = '/weibai-api/notes/nt_2/assets/new1.png'
    bridge.addImage(apiUrl, './2026-12-19-abc.assets/new1.png')
    const fromEditor = `# 带图\n\n![图片](${apiUrl})\n`
    expect(bridge.toOriginal(fromEditor)).toBe('# 带图\n\n![图片](./2026-12-19-abc.assets/new1.png)\n')
  })
})
