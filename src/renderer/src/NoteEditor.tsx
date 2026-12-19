import { useEffect, useRef } from 'react'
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
import { $prose, getMarkdown, replaceAll } from '@milkdown/kit/utils'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { Plugin } from '@milkdown/kit/prose/state'
import {
  Decoration,
  DecorationSet,
  type EditorView,
  type NodeView
} from '@milkdown/kit/prose/view'
import '@milkdown/kit/prose/view/style/prosemirror.css'
import '@milkdown/kit/prose/gapcursor/style/gapcursor.css'
import { looksLikeMarkdownSource, shouldPreferRenderedHtml } from './note-paste'
import { convertRtfToSemanticHtml } from './rtf-paste'

interface NoteEditorProps {
  noteId: string
  initialMarkdown: string
  syncToken: string
  onChange(markdown: string): void
  onError(message: string): void
  onReady?: () => void
}

export default function NoteEditor(props: NoteEditorProps) {
  return (
    <MilkdownProvider>
      <EditorSurface {...props} />
    </MilkdownProvider>
  )
}

function EditorSurface({
  noteId,
  initialMarkdown,
  syncToken,
  onChange,
  onError,
  onReady
}: NoteEditorProps) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const noteIdRef = useRef(noteId)
  noteIdRef.current = noteId
  const initialMarkdownRef = useRef(initialMarkdown)
  initialMarkdownRef.current = initialMarkdown
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const lastTokenRef = useRef(syncToken)
  // 外部切换笔记或重新加载时，忽略 replaceAll 产生的首次 markdownUpdated 回调。
  const syncBaselineRef = useRef<string | null>(null)

  const { loading, get } = useEditor((root) => {
    let richPasteInProgress = false
    return Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, root)
        ctx.set(defaultValueCtx, initialMarkdownRef.current)
        ctx.update(remarkStringifyOptionsCtx, (prev) => ({ ...prev, bullet: '-' as const }))
        ctx.update(editorViewOptionsCtx, (prev) => ({
          ...prev,
          attributes: { class: 'note-editor__content', spellcheck: 'true' },
          nodeViews: {
            ...prev.nodeViews,
            image: (node, view) => createLazyImageView(node, view)
          },
          handlePaste: (view, event) => {
            if (richPasteInProgress) return false
            const data = event.clipboardData
            const file = firstImageFile(data)
            if (file) {
              event.preventDefault()
              void insertImage(view, file, noteIdRef.current, onErrorRef.current)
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
          handleDrop: (view, event) => {
            const file = firstImageFile(event.dataTransfer)
            if (!file) return false
            event.preventDefault()
            void insertImage(view, file, noteIdRef.current, onErrorRef.current)
            return true
          }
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
          if (syncBaselineRef.current !== null) {
            const baseline = syncBaselineRef.current
            syncBaselineRef.current = null
            if (markdown === baseline) return
          }
          onChangeRef.current(markdown)
        })
      })
  })

  useEffect(() => {
    if (loading) return
    onReadyRef.current?.()
  }, [loading])

  useEffect(() => {
    if (loading || lastTokenRef.current === syncToken) return
    const editor = get()
    if (!editor) return
    lastTokenRef.current = syncToken
    syncBaselineRef.current = null
    editor.action(replaceAll(initialMarkdownRef.current, true))
    const normalized = editor.action(getMarkdown())
    syncBaselineRef.current = typeof normalized === 'string' ? normalized : null
    surfaceRef.current?.scrollTo({ top: 0 })
  }, [syncToken, loading, get])

  return (
    <div className="note-editor">
      <div className="note-editor__surface" ref={surfaceRef}>
        <Milkdown />
      </div>
    </div>
  )
}

const MAX_PARALLEL_IMAGE_LOADS = 2
let activeImageLoads = 0
const queuedImageStarts: Array<() => void> = []

function requestImageLoadSlot(start: () => void): void {
  queuedImageStarts.push(start)
  pumpImageLoadSlots()
}

function pumpImageLoadSlots(): void {
  while (activeImageLoads < MAX_PARALLEL_IMAGE_LOADS && queuedImageStarts.length > 0) {
    const start = queuedImageStarts.shift()
    if (!start) continue
    activeImageLoads += 1
    start()
  }
}

function releaseImageLoadSlot(): void {
  activeImageLoads = Math.max(0, activeImageLoads - 1)
  pumpImageLoadSlots()
}

// 编辑器图片只加载视口附近的资源，离屏后释放 src，避免长笔记里整页图片同时解码常驻内存。
function createLazyImageView(node: ProseNode, view: EditorView): NodeView {
  const img = document.createElement('img')
  img.decoding = 'async'

  let src = typeof node.attrs.src === 'string' ? node.attrs.src : ''
  let mounted = true
  let visible = false
  let loadVersion = 0
  let state: 'idle' | 'queued' | 'loading' | 'loaded' = 'idle'

  function applyTextAttrs(target: ProseNode): void {
    const alt = typeof target.attrs.alt === 'string' ? target.attrs.alt : ''
    const title = typeof target.attrs.title === 'string' ? target.attrs.title : ''
    img.alt = alt
    if (title) img.title = title
    else img.removeAttribute('title')
  }

  function startLoad(): void {
    if (!mounted || !visible || !src || state !== 'idle') return
    const version = ++loadVersion
    state = 'queued'
    requestImageLoadSlot(() => {
      if (!mounted || !visible || state !== 'queued' || version !== loadVersion) {
        releaseImageLoadSlot()
        return
      }
      state = 'loading'
      img.src = src
    })
  }

  function abortLoad(): void {
    loadVersion += 1
    if (state === 'loading') {
      state = 'idle'
      img.removeAttribute('src')
      releaseImageLoadSlot()
      return
    }
    if (state === 'queued') {
      state = 'idle'
      return
    }
    if (state === 'loaded') {
      state = 'idle'
      img.removeAttribute('src')
    }
  }

  img.addEventListener('load', () => {
    if (state !== 'loading') return
    state = 'loaded'
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      img.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`
      img.style.width = `min(100%, ${img.naturalWidth}px)`
    }
    releaseImageLoadSlot()
  })
  img.addEventListener('error', () => {
    if (state !== 'loading') return
    state = 'idle'
    releaseImageLoadSlot()
  })

  applyTextAttrs(node)

  const observer =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1]
            if (!entry) return
            visible = entry.isIntersecting
            if (visible) startLoad()
            else abortLoad()
          },
          { root: null, rootMargin: '600px 0px', threshold: 0 }
        )

  if (observer) {
    observer.observe(img)
  } else {
    visible = true
    startLoad()
  }

  void view

  return {
    dom: img,
    update(nextNode) {
      if (nextNode.type.name !== 'image') return false
      applyTextAttrs(nextNode)
      const nextSrc = typeof nextNode.attrs.src === 'string' ? nextNode.attrs.src : ''
      if (nextSrc !== src) {
        abortLoad()
        src = nextSrc
        if (visible) startLoad()
      }
      return true
    },
    destroy() {
      mounted = false
      observer?.disconnect()
      abortLoad()
      state = 'idle'
    }
  }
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

async function insertImage(
  view: EditorView,
  file: File,
  noteId: string,
  onError: (message: string) => void
): Promise<void> {
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    const ext = file.type === 'image/png' ? 'png' : 'jpg'
    const result = await window.api.saveNoteImage(noteId, data, ext)
    if (view.isDestroyed) return
    const imageType = view.state.schema.nodes.image
    if (!imageType) return
    const node = imageType.create({ src: result.url, alt: '图片' })
    view.dispatch(view.state.tr.replaceSelectionWith(node).scrollIntoView())
    view.focus()
  } catch (err) {
    onError(err instanceof Error ? err.message : '插入图片失败')
  }
}

function firstImageFile(data: DataTransfer | null): File | null {
  if (!data) return null
  for (const file of Array.from(data.files)) {
    if (file.type === 'image/png' || file.type === 'image/jpeg') return file
  }
  return null
}