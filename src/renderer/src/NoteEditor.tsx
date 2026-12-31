import { useEffect, useRef } from 'react'
import { Milkdown, MilkdownProvider, useEditor } from '@milkdown/react'
import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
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
import { wikilinkTargetAtOffset } from '../../shared/note-links'
import { isDuplicateLeadingTitle } from './note-reading'
import { createMilkdownClipboardHandlers } from './milkdown-clipboard'
import { createTableScrollView } from './note-table-view'

interface NoteEditorProps {
  noteId: string
  noteTitle: string
  initialMarkdown: string
  syncToken: string
  onChange(markdown: string): void
  onError(message: string): void
  onReady?: () => void
  onOpenWikilink?: (target: string) => void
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
  noteTitle,
  initialMarkdown,
  syncToken,
  onChange,
  onError,
  onReady,
  onOpenWikilink
}: NoteEditorProps) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const noteIdRef = useRef(noteId)
  noteIdRef.current = noteId
  const noteTitleRef = useRef(noteTitle)
  noteTitleRef.current = noteTitle
  const initialMarkdownRef = useRef(initialMarkdown)
  initialMarkdownRef.current = initialMarkdown
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onOpenWikilinkRef = useRef(onOpenWikilink)
  onOpenWikilinkRef.current = onOpenWikilink
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const lastTokenRef = useRef(syncToken)
  // 外部切换笔记或重新加载时，忽略 replaceAll 产生的首次 markdownUpdated 回调。
  const syncBaselineRef = useRef<string | null>(null)

  const { loading, get } = useEditor((root) => {
    const clipboardHandlers = createMilkdownClipboardHandlers({
      getNoteId: () => noteIdRef.current,
      saveImage: async (noteId, file) => {
        const data = new Uint8Array(await file.arrayBuffer())
        const ext = file.type === 'image/png' ? 'png' : 'jpg'
        return window.api.saveNoteImage(noteId, data, ext)
      },
      onError: (message) => onErrorRef.current(message)
    })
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
            image: (node, view) => createLazyImageView(node, view),
            // 表格不换 schema，只包一层横向滚动容器；宽表不撑破阅读栏。
            table: (node) => createTableScrollView(node)
          },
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
      .use(createDuplicateTitlePlugin(() => noteTitleRef.current))
      .use(createWikilinkPlugin(() => onOpenWikilinkRef.current))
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

  // 标题在独立输入框中修改时，通知 ProseMirror 重新计算首个 H1 的重复标题装饰。
  useEffect(() => {
    if (loading) return
    const editor = get()
    if (!editor) return
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      view?.dispatch(view.state.tr)
    })
  }, [noteTitle, loading, get])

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
      <div className="note-editor__surface note-scrollbar note-scrollbar--body" ref={surfaceRef}>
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

function createWikilinkPlugin(getHandler: () => ((target: string) => void) | undefined) {
  return $prose(
    () =>
      new Plugin({
        props: {
          decorations(state) {
            const decorations: Decoration[] = []
            state.doc.descendants((node, pos) => {
              if (!node.isText) return
              const text = node.text ?? ''
              const regex = /!?\[\[([^\[\]\n]+)\]\]/g
              let match: RegExpExecArray | null
              while ((match = regex.exec(text))) {
                const raw = match[0]
                const inner = match[1] ?? ''
                const left = inner.split('|')[0] ?? ''
                const target = (left.split('#')[0] ?? '').trim()
                const start = pos + match.index
                decorations.push(
                  Decoration.inline(start, start + raw.length, {
                    class: raw.startsWith('!') ? 'nm-wikilink is-embed' : 'nm-wikilink',
                    'data-wikilink': target,
                    title: target ? `Ctrl/Cmd + 点击打开：${target}` : '本文标题锚点'
                  })
                )
              }
            })
            return DecorationSet.create(state.doc, decorations)
          },
          handleClick(view, pos, event) {
            if (!(event.ctrlKey || event.metaKey)) return false
            let target: string | null = null
            const element = (event.target as HTMLElement | null)?.closest?.(
              '[data-wikilink]'
            ) as HTMLElement | null
            if (element) {
              const attribute = element.getAttribute('data-wikilink')
              if (attribute !== null) target = attribute
            }
            if (target === null) {
              const resolved = view.state.doc.resolve(pos)
              if (resolved.parent.isTextblock) {
                target = wikilinkTargetAtOffset(resolved.parent.textContent, resolved.parentOffset)
              }
            }
            if (target === null) return false
            event.preventDefault()
            getHandler()?.(target)
            return true
          }
        }
      })
  )
}

function createDuplicateTitlePlugin(getTitle: () => string) {
  return $prose(
    () =>
      new Plugin({
        props: {
          decorations(state) {
            const title = getTitle()
            if (!title.trim()) return null
            let offset = 0
            for (let index = 0; index < state.doc.childCount; index += 1) {
              const node = state.doc.child(index)
              if (node.type.name === 'heading' && Number(node.attrs.level) === 1) {
                if (!isDuplicateLeadingTitle(title, node.textContent)) return null
                return DecorationSet.create(state.doc, [
                  Decoration.node(offset, offset + node.nodeSize, {
                    class: 'nm-duplicate-title'
                  })
                ])
              }
              offset += node.nodeSize
            }
            return null
          }
        }
      })
  )
}
