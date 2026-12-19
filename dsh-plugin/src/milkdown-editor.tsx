import { Component, useEffect, useRef, type ReactElement, type ReactNode } from 'react'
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
  onReady?: () => void
}

const EDITOR_CSS = `
.weibai-milkdown { width: 100%; min-height: 0; padding: 0; border: 0; background: transparent; }
.weibai-milkdown [data-milkdown-root], .weibai-milkdown .milkdown { display: block; width: 100%; }
.weibai-milkdown__content { width: 100%; max-width: var(--wb-note-measure, 800px); margin: 0 auto; min-height: 300px; outline: 0; color: var(--wb-ink); font-family: var(--wb-sans); font-size: 15px; font-weight: 400; line-height: 2.05; user-select: text; word-break: break-word; }
.weibai-milkdown__content:focus-visible { outline: 0; }
.weibai-milkdown__content > :first-child { margin-top: 0; }
.weibai-milkdown__content p { min-height: 1em; margin: 0 0 0.8em; }
.weibai-milkdown__content h1, .weibai-milkdown__content h2, .weibai-milkdown__content h3, .weibai-milkdown__content h4 { margin: 1.25em 0 0.55em; color: var(--wb-ink); font-family: var(--wb-serif); font-weight: 700; }
.weibai-milkdown__content h1 { font-size: 25px; line-height: 1.45; }
.weibai-milkdown__content h2 { font-size: 20px; line-height: 1.5; }
.weibai-milkdown__content h3 { font-size: 17px; line-height: 1.55; }
.weibai-milkdown__content h4 { font-size: 15px; line-height: 1.55; }
.weibai-milkdown__content strong { font-weight: 600; }
.weibai-milkdown__content ul, .weibai-milkdown__content ol { margin: 0 0 0.8em; padding-left: 22px; }
.weibai-milkdown__content li { min-height: 30px; margin: 0.1em 0; }
.weibai-milkdown__content ol > li::marker { color: var(--wb-green); }
.weibai-milkdown__content ul > li { position: relative; list-style: none; }
.weibai-milkdown__content ul > li::before { content: ''; position: absolute; left: -14px; top: 1.02em; width: 4px; height: 4px; border-radius: 50%; background: var(--wb-green); }
.weibai-milkdown__content ul > li[data-item-type='task']::before { display: none; }
.weibai-milkdown__content li[data-item-type='task'] { list-style: none; }
.weibai-milkdown__content li[data-item-type='task'] > input.milkdown-task-checkbox { float: left; width: 13px; height: 13px; margin: 0.62em 0.5em 0 -1.4em; border-radius: 3px; accent-color: var(--wb-green); }
.weibai-milkdown__content li[data-item-type='task'][data-checked='true'] { color: var(--wb-text-secondary); text-decoration: line-through; text-decoration-color: var(--wb-text-tertiary); }
.weibai-milkdown__content blockquote { margin: 0.8em 0; padding: 0 0 0 16px; border-left: 2px solid var(--wb-green); color: var(--wb-text-secondary); }
.weibai-milkdown__content code { padding: 0.15em 0.4em; border-radius: 4px; background: var(--wb-elevated); color: var(--wb-green); font-family: var(--wb-mono); font-size: 0.88em; }
.weibai-milkdown__content pre { margin: 0.8em 0; padding: 14px 16px; overflow-x: auto; border: 1px solid var(--wb-border); border-radius: calc(var(--wb-image-radius) - 2px); background: var(--wb-elevated); }
.weibai-milkdown__content pre code { padding: 0; background: transparent; color: var(--wb-ink); font-size: 13px; line-height: 1.7; }
.weibai-milkdown__content img { max-width: 100%; height: auto; margin: 0.5em 0; border-radius: var(--wb-image-radius); display: block; }
.weibai-milkdown__content img:not([src]) { visibility: hidden; }
.weibai-milkdown__content a { color: var(--wb-green); text-decoration: underline; text-underline-offset: 2px; }
.weibai-milkdown__content hr { margin: 1.4em 0; border: 0; border-top: 1px dashed var(--wb-separator); }
.weibai-milkdown__content table { margin: 0.8em 0; border-collapse: collapse; font-size: 13px; }
.weibai-milkdown__content th, .weibai-milkdown__content td { padding: 5px 10px; border: 1px solid var(--wb-border); vertical-align: top; }
.weibai-milkdown__content th { background: var(--wb-elevated); font-weight: 600; text-align: left; }
.weibai-milkdown__content p.is-editor-empty:first-child::before { content: attr(data-placeholder); float: left; height: 0; color: var(--wb-text-tertiary); pointer-events: none; }
.weibai-milkdown__content ::selection { background: var(--wb-green-soft); background: color-mix(in srgb, var(--wb-green) 24%, transparent); }
.weibai-milkdown__loading { color: var(--wb-text-tertiary); padding: 12px 2px; font-family: var(--wb-mono); font-size: 10px; }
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
          if (state.doc.childCount === 1 && first?.type.name === 'paragraph' && first.content.size === 0) {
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
  onError,
  onReady
}: WeibaiMilkdownEditorProps): ReactElement {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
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
      if (onReadyRef.current) onReadyRef.current()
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

class EditorErrorBoundary extends Component<{ children: ReactNode; onError: (message: string) => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: Error): void {
    this.props.onError(error.message || '编辑器加载失败')
  }

  render(): ReactNode {
    if (this.state.failed) {
      return (
        <div className="weibai-milkdown">
          <style>{EDITOR_CSS}</style>
          <div className="weibai-milkdown__loading" role="alert">编辑器未能加载。切换到其他笔记后再回来即可重试。</div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function WeibaiMilkdownEditor(props: WeibaiMilkdownEditorProps): ReactElement {
  return (
    <MilkdownProvider>
      <EditorErrorBoundary onError={props.onError}>
        <EditorSurface {...props} />
      </EditorErrorBoundary>
    </MilkdownProvider>
  )
}
