import { useEffect, useRef, type ReactElement } from 'react'
import { Milkdown, MilkdownProvider, useEditor } from '@milkdown/react'
import {
  defaultValueCtx,
  Editor,
  editorViewOptionsCtx,
  remarkStringifyOptionsCtx,
  rootCtx
} from '@milkdown/kit/core'
import { commonmark } from '@milkdown/kit/preset/commonmark'
import { gfm, taskCheckboxPlugin } from '@milkdown/kit/preset/gfm'
import { history } from '@milkdown/kit/plugin/history'
import { clipboard } from '@milkdown/kit/plugin/clipboard'
import { cursor } from '@milkdown/kit/plugin/cursor'
import { listener, listenerCtx } from '@milkdown/kit/plugin/listener'
import { $prose } from '@milkdown/kit/utils'
import { Plugin } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view'
import { createMilkdownClipboardHandlers } from '../../src/renderer/src/milkdown-clipboard'
import { api } from './client-api'
import { createNoteImageBridge } from './note-images'

export interface WeibaiMilkdownEditorProps {
  noteId: string
  initialMarkdown: string
  onChange(markdown: string): void
  onError(message: string): void
}

const EDITOR_CSS = `
.weibai-milkdown {
  min-height: 300px;
  max-height: 60vh;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.24));
  border-radius: 6px;
  padding: 8px 10px;
  background: transparent;
}
.weibai-milkdown .milkdown { display: block; }
.weibai-milkdown__content {
  min-height: 280px;
  outline: none;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-size: 13px;
  line-height: 1.65;
  word-break: break-word;
}
.weibai-milkdown__content > :first-child { margin-top: 0; }
.weibai-milkdown__content h1 { font-size: 1.5em; margin: .7em 0 .4em; line-height: 1.3; }
.weibai-milkdown__content h2 { font-size: 1.3em; margin: .8em 0 .4em; line-height: 1.35; }
.weibai-milkdown__content h3 { font-size: 1.15em; margin: .8em 0 .35em; }
.weibai-milkdown__content p { margin: .45em 0; }
.weibai-milkdown__content ul, .weibai-milkdown__content ol { padding-left: 1.5em; margin: .45em 0; }
.weibai-milkdown__content blockquote {
  margin: .6em 0;
  padding-left: .8em;
  border-left: 3px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.3));
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
.weibai-milkdown__content pre {
  background: rgba(127,127,127,.12);
  padding: 8px 10px;
  border-radius: 6px;
  overflow: auto;
  font-size: 12px;
}
.weibai-milkdown__content code {
  background: rgba(127,127,127,.12);
  border-radius: 4px;
  padding: 1px 4px;
  font-size: .92em;
}
.weibai-milkdown__content pre code { background: transparent; padding: 0; }
.weibai-milkdown__content img { max-width: 100%; height: auto; border-radius: 6px; display: block; margin: 6px 0; }
.weibai-milkdown__content a { color: var(--dsw-alias-state-business-primary, #4d6bfe); }
.weibai-milkdown__content hr { border: none; border-top: 1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,.24)); margin: 1em 0; }
.weibai-milkdown__content p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  color: var(--dsw-alias-label-tertiary, #6b7280);
  float: left;
  height: 0;
  pointer-events: none;
}
.weibai-milkdown__loading { color: var(--dsw-alias-label-tertiary, #6b7280); padding: 12px 2px; font-size: 12px; }
`

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

const placeholderPlugin = $prose(
  () =>
    new Plugin({
      props: {
        decorations(state) {
          const first = state.doc.firstChild
          if (
            state.doc.childCount === 1 &&
            first?.type.name === 'paragraph' &&
            first.content.size === 0
          ) {
            return DecorationSet.create(state.doc, [
              Decoration.node(0, first.nodeSize, {
                class: 'is-editor-empty',
                'data-placeholder': '开始写 Markdown，或直接粘贴图片…'
              })
            ])
          }
          return null
        }
      }
    })
)

function EditorSurface({
  noteId,
  initialMarkdown,
  onChange,
  onError
}: WeibaiMilkdownEditorProps): ReactElement {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const bridgeRef = useRef<ReturnType<typeof createNoteImageBridge> | null>(null)
  if (!bridgeRef.current) bridgeRef.current = createNoteImageBridge(noteId, initialMarkdown)
  const bridge = bridgeRef.current
  const initialEditorMarkdownRef = useRef(bridge.markdownForEditor)
  const readyRef = useRef(false)

  const { loading } = useEditor((root) => {
    const clipboardHandlers = createMilkdownClipboardHandlers({
      getNoteId: () => noteId,
      saveImage: async (_noteId, file) => {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const ext = file.type === 'image/png' ? 'png' : 'jpg'
        const uploaded = await api<{ url: string; relativeUrl: string }>(
          `/notes/${encodeURIComponent(noteId)}/image`,
          { dataBase64: bytesToBase64(bytes), ext }
        )
        bridge.addImage(uploaded.url, uploaded.relativeUrl)
        return { url: uploaded.url }
      },
      onError: (message) => onErrorRef.current(message)
    })

    return Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, root)
        ctx.set(defaultValueCtx, initialEditorMarkdownRef.current)
        ctx.update(remarkStringifyOptionsCtx, (prev) => ({ ...prev, bullet: '-' as const }))
        ctx.update(editorViewOptionsCtx, (prev) => ({
          ...prev,
          attributes: { class: 'weibai-milkdown__content', spellcheck: 'true' },
          handlePaste: clipboardHandlers.handlePaste,
          handleDrop: clipboardHandlers.handleDrop
        }))
      })
      .use(commonmark)
      .use(gfm)
      .use(taskCheckboxPlugin)
      .use(history)
      .use(clipboard)
      .use(cursor)
      .use(placeholderPlugin)
      .use(listener)
      .config((ctx) => {
        ctx.get(listenerCtx).markdownUpdated((_ctx, markdown) => {
          if (!readyRef.current) return
          onChangeRef.current(bridge.toOriginal(markdown))
        })
      })
  })

  useEffect(() => {
    if (loading) return
    const timer = window.setTimeout(() => {
      readyRef.current = true
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loading])

  return (
    <div className="weibai-milkdown" aria-label="未白笔记编辑器">
      <style>{EDITOR_CSS}</style>
      {loading ? <div className="weibai-milkdown__loading">编辑器加载中…</div> : null}
      <Milkdown />
    </div>
  )
}

export default function WeibaiMilkdownEditor(props: WeibaiMilkdownEditorProps): ReactElement {
  return (
    <MilkdownProvider>
      <EditorSurface {...props} />
    </MilkdownProvider>
  )
}
