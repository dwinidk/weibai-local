// VS Code 复制 Markdown 预览时仍可能带 vscode-editor-data（mode=markdown），
// 但 text/plain 已渲染成纯文本；仅当 HTML 含真实语义排版标签时才改走 HTML 粘贴。
const RENDERED_TAG = /<\/?(?:h[1-6]|p|ul|ol|li|blockquote|pre|code|strong|b|em|i|u|s|del|mark|table|thead|tbody|tfoot|tr|th|td|a|img|hr)(?=[\s/>])/i

export interface RenderedClipboardInput {
  html: string | null | undefined
  vscodeEditorData: string | null | undefined
}

export function readVSCodeEditorMode(raw: string | null | undefined): string | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const mode = (parsed as { mode?: unknown }).mode
    return typeof mode === 'string' && mode.length > 0 ? mode : null
  } catch {
    return null
  }
}

export function shouldPreferRenderedHtml(input: RenderedClipboardInput): boolean {
  const html = input.html ?? ''
  if (!html.trim()) return false
  const mode = readVSCodeEditorMode(input.vscodeEditorData)
  if (mode !== 'markdown' && mode !== 'plaintext') return false
  return RENDERED_TAG.test(html)
}
