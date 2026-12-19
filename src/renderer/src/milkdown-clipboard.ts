import type { EditorView } from '@milkdown/kit/prose/view'
import { looksLikeMarkdownSource, shouldPreferRenderedHtml } from './note-paste'
import { convertRtfToSemanticHtml } from './rtf-paste'

export interface MilkdownClipboardOptions {
  getNoteId(): string
  saveImage(noteId: string, file: File): Promise<{ url: string }>
  onError(message: string): void
}

export interface MilkdownClipboardHandlers {
  handlePaste(view: EditorView, event: ClipboardEvent): boolean
  handleDrop(view: EditorView, event: DragEvent): boolean
}

/**
 * Milkdown/ProseMirror 共用的剪贴板与拖放处理：
 * - 图片优先保存后插入
 * - VS Code 预览复制：HTML 或 RTF 富文本还原语义格式
 * - 原始 Markdown 源码粘贴保持默认解析
 */
export function createMilkdownClipboardHandlers(
  options: MilkdownClipboardOptions
): MilkdownClipboardHandlers {
  let richPasteInProgress = false

  async function insertImage(view: EditorView, file: File): Promise<void> {
    try {
      const result = await options.saveImage(options.getNoteId(), file)
      if (view.isDestroyed) return
      const imageType = view.state.schema.nodes.image
      if (!imageType) return
      const node = imageType.create({ src: result.url, alt: '图片' })
      view.dispatch(view.state.tr.replaceSelectionWith(node).scrollIntoView())
      view.focus()
    } catch (err) {
      options.onError(err instanceof Error ? err.message : '插入图片失败')
    }
  }

  return {
    handlePaste(view, event) {
      if (richPasteInProgress) return false
      const data = event.clipboardData
      const file = firstImageFile(data)
      if (file) {
        event.preventDefault()
        void insertImage(view, file)
        return true
      }
      if (data) {
        let htmlToPaste = ''
        if (
          shouldPreferRenderedHtml({
            html: data.getData('text/html'),
            vscodeEditorData: data.getData('vscode-editor-data')
          })
        ) {
          htmlToPaste = data.getData('text/html')
        } else if (!looksLikeMarkdownSource(data.getData('text/plain'))) {
          // Windows 上 VS Code 预览复制可能不带 text/html，只给出已渲染纯文本 + RTF 富文本。
          const rendered = convertRtfToSemanticHtml(data.getData('text/rtf'))
          if (rendered?.semantic && rendered.html) htmlToPaste = rendered.html
        }
        if (htmlToPaste) {
          richPasteInProgress = true
          try {
            // 预览复制的 text/plain 已无 Markdown 标记，必须按富文本解析才能保住标题/粗体/列表。
            if (view.pasteHTML(htmlToPaste)) {
              event.preventDefault()
              return true
            }
          } finally {
            richPasteInProgress = false
          }
        }
      }
      return false
    },
    handleDrop(view, event) {
      const file = firstImageFile(event.dataTransfer)
      if (!file) return false
      event.preventDefault()
      void insertImage(view, file)
      return true
    }
  }
}

function firstImageFile(data: DataTransfer | null): File | null {
  if (!data) return null
  for (const file of Array.from(data.files)) {
    if (file.type === 'image/png' || file.type === 'image/jpeg') return file
  }
  return null
}
