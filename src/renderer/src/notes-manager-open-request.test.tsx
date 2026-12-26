/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const now = 1_700_000_000_000
  const makeMeta = (id: string, title: string, offset: number) => ({
    id,
    title,
    folder: '未分类',
    file: `未分类/${title}.md`,
    excerpt: `正文 ${title}`,
    createdAt: now + offset,
    updatedAt: now + offset,
    hasImage: false,
    thumbnailUrl: null,
    tags: [] as string[],
    aliases: [] as string[]
  })
  const notes = [makeMeta('nt_a', '笔记 A', 0), makeMeta('nt_b', '笔记 B', 1000)]
  return {
    now,
    notes,
    records: new Map<string, Record<string, unknown>>(),
    overview: { notes, folders: [], books: [], vaultPath: 'C:/vault', revision: 1 },
    externalDoc: {
      id: 'ext_report',
      path: 'E:/docs/report.md',
      fileName: 'report.md',
      title: 'report',
      content: '# report\n\n外部文档正文',
      createdAt: now + 3000,
      updatedAt: now + 3000,
      size: 32,
      readOnly: false
    },
    useNotesMock: vi.fn(),
    editor: { props: null as Record<string, any> | null },
    requestHandler: null as ((request: Record<string, unknown>) => void) | null
  }
})

vi.mock('./useNotes', () => ({ useNotes: () => h.useNotesMock() }))
vi.mock('./NoteEditor', () => ({
  default: (props: Record<string, any>) => {
    h.editor.props = props
    return null
  }
}))
vi.mock('./NoteGraph', () => ({ default: () => null }))
vi.mock('./NoteInspector', () => ({ default: () => null }))

import NotesManager from './NotesManager'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

const roots: Root[] = []

function makeApi(): Record<string, any> {
  return {
    getNotesWindowState: vi.fn(async () => ({ maximized: false })),
    onNotesWindowState: vi.fn(() => () => undefined),
    getMarkdownDefaultState: vi.fn(async () => ({ status: 'default', progId: null, launcherPath: null, message: '' })),
    onExternalDocChanged: vi.fn(() => () => undefined),
    getPrefs: vi.fn(async () => ({ theme: 'day', view: 'home', skin: 'paper' })),
    onFlushBeforeUpdate: vi.fn(() => () => undefined),
    onNotesManagerRequest: vi.fn((handler: (request: Record<string, unknown>) => void) => {
      h.requestHandler = handler
      return () => undefined
    }),
    onNotesManagerBeforeClose: vi.fn(() => () => undefined),
    notifyNotesReady: vi.fn(),
    getNote: vi.fn(async (id: string) => h.records.get(id) ?? null),
    getNoteConnections: vi.fn(async (noteId: string) => ({ noteId, outgoing: [], backlinks: [], unlinkedMentions: [] })),
    listNoteHistory: vi.fn(async () => []),
    getNoteGraph: vi.fn(async () => ({ nodes: [], edges: [], unresolved: [], tags: [], revision: 1 })),
    searchNotes: vi.fn(async () => ({ hits: [], total: 0 })),
    getExternalDoc: vi.fn(async (id: string) => (id === h.externalDoc.id ? { ...h.externalDoc } : null)),
    updateNote: vi.fn(async (input: Record<string, any>) => ({ ...h.records.get(input.id), updatedAt: h.now + 5000 })),
    deleteNote: vi.fn(async () => true),
    listNoteTrash: vi.fn(async () => []),
    toggleMaximizeNotesWindow: vi.fn(async () => ({ maximized: false })),
    closeNotesManager: vi.fn()
  }
}

beforeEach(() => {
  h.records.clear()
  for (const meta of h.notes) {
    h.records.set(meta.id, { ...meta, content: `# ${meta.title}\n\n正文 ${meta.title}`, properties: {} })
  }
  h.editor.props = null
  h.requestHandler = null
  h.useNotesMock.mockReturnValue({ data: null, loading: true, error: null, refresh: vi.fn(async () => true) })
  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn(() => ({ matches: false, media: '', addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }))
    })
  }
  if (typeof Element.prototype.animate !== 'function') {
    Object.defineProperty(Element.prototype, 'animate', {
      configurable: true,
      writable: true,
      value: vi.fn(() => ({ cancel: vi.fn(), finish: vi.fn(), finished: Promise.resolve() }))
    })
  }
  window.localStorage.clear()
})

afterEach(async () => {
  while (roots.length > 0) {
    const root = roots.pop()!
    await act(async () => { root.unmount() })
  }
  document.body.innerHTML = ''
})

async function mount(api: Record<string, any>): Promise<{ container: HTMLDivElement; root: Root }> {
  Object.defineProperty(window, 'api', { configurable: true, writable: true, value: api })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(React.createElement(NotesManager))
    await flush()
    await flush()
    await flush()
  })
  return { container, root }
}

describe('笔记窗口打开请求与迟到的列表数据', () => {
  it('外部文档先打开时，随后到达的笔记列表不能把视图切回第一篇笔记', async () => {
    const api = makeApi()
    const { root } = await mount(api)
    expect(h.requestHandler).not.toBeNull()

    await act(async () => {
      h.requestHandler!({ externalDocId: h.externalDoc.id })
      await flush()
      await flush()
      await flush()
    })
    expect(h.editor.props!.initialMarkdown).toContain('外部文档正文')

    h.useNotesMock.mockReturnValue({ data: h.overview, loading: false, error: null, refresh: vi.fn(async () => true) })
    await act(async () => {
      root.render(React.createElement(NotesManager))
      await flush()
      await flush()
      await flush()
    })
    expect(h.editor.props!.initialMarkdown).toContain('外部文档正文')
  })

  it('指定笔记先打开时，随后到达的笔记列表不能把视图切到第一篇笔记', async () => {
    const api = makeApi()
    const { root } = await mount(api)
    await act(async () => {
      h.requestHandler!({ noteId: 'nt_b', create: false })
      await flush()
      await flush()
      await flush()
    })
    expect(h.editor.props!.initialMarkdown).toContain('正文 笔记 B')

    h.useNotesMock.mockReturnValue({ data: h.overview, loading: false, error: null, refresh: vi.fn(async () => true) })
    await act(async () => {
      root.render(React.createElement(NotesManager))
      await flush()
      await flush()
      await flush()
    })
    expect(h.editor.props!.initialMarkdown).toContain('正文 笔记 B')
  })
})
