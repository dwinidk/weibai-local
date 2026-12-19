import { describe, expect, it } from 'vitest'
import {
  looksLikeMarkdownSource,
  readVSCodeEditorMode,
  shouldPreferRenderedHtml
} from './note-paste'

const vscode = (mode: string) => JSON.stringify({ version: 1, mode })

describe('VS Code Markdown 预览粘贴', () => {
  it('解析 vscode-editor-data，损坏或缺省时返回 null', () => {
    expect(readVSCodeEditorMode(vscode('markdown'))).toBe('markdown')
    expect(readVSCodeEditorMode('{"mode":"plaintext"}')).toBe('plaintext')
    expect(readVSCodeEditorMode('{bad')).toBeNull()
    expect(readVSCodeEditorMode('{"mode":""}')).toBeNull()
    expect(readVSCodeEditorMode(null)).toBeNull()
  })

  it('预览复制的纯文本 + 语义 HTML 时优先按 HTML 粘贴', () => {
    const html =
      "<meta charset='utf-8'><div><h1>标题一</h1><p>说明 <strong>粗体</strong></p><ol><li>第一项</li></ol></div>"
    expect(shouldPreferRenderedHtml({ html, vscodeEditorData: vscode('markdown') })).toBe(true)
    expect(shouldPreferRenderedHtml({ html, vscodeEditorData: vscode('plaintext') })).toBe(true)
  })

  it('原始 Markdown 编辑器的语法高亮 HTML 不误判', () => {
    const syntaxHtml =
      '<div style="color:#d4d4d4"><div><span style="color:#569cd6">#</span> 标题一</div><div><span style="font-weight:bold">**粗体**</span></div></div>'
    expect(
      shouldPreferRenderedHtml({ html: syntaxHtml, vscodeEditorData: vscode('markdown') })
    ).toBe(false)
    expect(
      shouldPreferRenderedHtml({
        html: '<div><span>&lt;h1&gt;源码里的 HTML&lt;/h1&gt;</span></div>',
        vscodeEditorData: vscode('markdown')
      })
    ).toBe(false)
  })

  it('非散文语言、无 VS Code 标记或空 HTML 保持原有行为', () => {
    const html = '<h1>标题</h1><p><strong>粗体</strong></p>'
    expect(shouldPreferRenderedHtml({ html, vscodeEditorData: vscode('javascript') })).toBe(false)
    expect(shouldPreferRenderedHtml({ html, vscodeEditorData: null })).toBe(false)
    expect(shouldPreferRenderedHtml({ html: '', vscodeEditorData: vscode('markdown') })).toBe(false)
  })

  it('区分 Markdown 源码与预览渲染后的纯文本', () => {
    expect(looksLikeMarkdownSource('# 标题\n\n正文 **粗体**')).toBe(true)
    expect(looksLikeMarkdownSource('DST × 未白 完整可见对白\n说明：只有可见文字\n一、Lighthouse')).toBe(false)
    expect(looksLikeMarkdownSource('普通段落，没有标记')).toBe(false)
    expect(looksLikeMarkdownSource('')).toBe(false)
  })
})
