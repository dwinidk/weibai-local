/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NoteChangesEvent, NoteMeta } from '../../shared/notes'

const h = vi.hoisted(() => ({
  overview: null as { notes: NoteMeta[]; folders: unknown[]; books: unknown[]; vaultPath: string; defaultFolder: string; revision: number } | null,
  listener: null as ((event: NoteChangesEvent) => void) | null,
  records: new Map<string, Record<string, unknown>>()
}))

vi.mock('./NoteEditor', () => ({ default: () => null }))
vi.mock('./NoteGraph', () => ({ default: () => null }))
vi.mock('./NoteInspector', () => ({ default: () => null }))

import NotesManager from './NotesManager'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const NOW = 1_700_000_000_000
const roots: Root[] = []

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function noteMeta(id: string, title: string, offset: number): NoteMeta {
  return {
    id,
    title,
    folder: '未分类',
    file: '未分类/' + title + '.md',
    excerpt: '正文 ' + title,
    createdAt: NOW + offset,
    updatedAt: NOW + offset,
    hasImage: false,
    thumbnailUrl: null,
    tags: [],
    aliases: []
  }
}

function makeApi(): Record<string, any> {
  return {
    getNotes: vi.fn(async () => h.overview),
    onNotesChanged: vi.fn((listener: (event: NoteChangesEvent) => void) => {
      h.listener = listener
      return () => {
        if (h.listener === listener) h.listener = null
      }
    }),
    getNotesWindowState: vi.fn(async () => ({ maximized: false })),
    onNotesWindowState: vi.fn(() => () => undefined),
    getMarkdownDefaultState: vi.fn(async () => ({ status: 'default', progId: null, launcherPath: null, message: '' })),
    onExternalDocChanged: vi.fn(() => () => undefined),
    getPrefs: vi.fn(async () => ({ theme: 'day', view: 'home', skin: 'paper' })),
    onFlushBeforeUpdate: vi.fn(() => () => undefined),
    onNotesManagerRequest: vi.fn(() => () => undefined),
    onNotesManagerBeforeClose: vi.fn(() => () => undefined),
    notifyNotesReady: vi.fn(),
    getNote: vi.fn(async (id: string) => h.records.get(id) ?? null),
    getNoteConnections: vi.fn(async (noteId: string) => ({ noteId, outgoing: [], backlinks: [], unlinkedMentions: [] })),
    listNoteHistory: vi.fn(async () => []),
    getNoteGraph: vi.fn(async () => ({ nodes: [], edges: [], unresolved: [], tags: [], revision: 1 })),
    searchNotes: vi.fn(async () => ({ query: '', hits: [], total: 0, offset: 0, limit: 30, hasMore: false, nextOffset: null, revision: 1 })),
    updateNote: vi.fn(async (input: Record<string, any>) => ({ ...h.records.get(input.id), updatedAt: NOW + 5000 })),
    deleteNote: vi.fn(async () => true),
    listNoteTrash: vi.fn(async () => []),
    toggleMaximizeNotesWindow: vi.fn(async () => ({ maximized: false })),
    closeNotesManager: vi.fn()
  }
}

async function mountManager(api: Record<string, any>): Promise<HTMLDivElement> {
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
  return container
}

function makeCreatedNote(): { meta: NoteMeta; record: Record<string, unknown> } {
  const meta = noteMeta('nt_created', '未命名笔记', 999_000)
  return { meta, record: { ...meta, content: '', properties: {} } }
}

beforeEach(() => {
  const notes = [noteMeta('nt_a', '笔记 A', 0), noteMeta('nt_b', '笔记 B', 1000)]
  h.records.clear()
  h.records.set('nt_a', { ...notes[0]!, content: '# 笔记 A', properties: {} })
  h.records.set('nt_b', { ...notes[1]!, content: '# 笔记 B', properties: {} })
  h.overview = {
    notes,
    folders: [],
    books: [{ id: 'notes', name: '笔记', noteCount: notes.length }],
    vaultPath: 'C:/vault',
    defaultFolder: '未分类',
    revision: 1
  }
  h.listener = null
  window.localStorage.clear()
  window.localStorage.setItem('weibai.notes.layout', 'browse')
  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn(() => ({ matches: false, media: '', addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }))
    })
  }
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: vi.fn(() => ({ cancel: vi.fn(), finish: vi.fn(), finished: new Promise<never>(() => undefined) }))
  })
})

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  document.body.innerHTML = ''
})

describe('NotesManager 新建笔记只刷新一次列表', () => {
  it('notes:changed 早于写入响应到达时，不额外显式 refresh', async () => {
    const api = makeApi()
    const created = makeCreatedNote()
    api.createNote = vi.fn(async () => {
      h.overview = {
        ...h.overview!,
        notes: [created.meta, ...h.overview!.notes],
        revision: h.overview!.revision + 1
      }
      h.records.set(created.meta.id, created.record)
      // 通知到达早于 invoke 的响应返回。
      h.listener?.({ revision: h.overview.revision })
      await Promise.resolve()
      return created.record
    })
    const container = await mountManager(api)
    expect(api.getNotes).toHaveBeenCalledTimes(1)

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.nm-new')!.click()
      await flush()
      await flush()
      await flush()
      await flush()
    })
    expect(api.createNote).toHaveBeenCalledTimes(1)
    expect(api.getNotes).toHaveBeenCalledTimes(2)
    expect(container.textContent).toContain('未命名笔记')
  })

  it('notes:changed 晚于写入响应到达时，响应本身不触发第二次读取，通知到达后只刷新一次', async () => {
    const api = makeApi()
    const created = makeCreatedNote()
    api.createNote = vi.fn(async () => {
      h.overview = {
        ...h.overview!,
        notes: [created.meta, ...h.overview!.notes],
        revision: h.overview!.revision + 1
      }
      h.records.set(created.meta.id, created.record)
      return created.record
    })
    const container = await mountManager(api)
    expect(api.getNotes).toHaveBeenCalledTimes(1)

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.nm-new')!.click()
      await flush()
      await flush()
      await flush()
    })
    expect(api.createNote).toHaveBeenCalledTimes(1)
    expect(api.getNotes).toHaveBeenCalledTimes(1)

    await act(async () => {
      h.listener?.({ revision: h.overview!.revision })
      await flush()
      await flush()
    })
    expect(api.getNotes).toHaveBeenCalledTimes(2)
    expect(container.textContent).toContain('未命名笔记')
  })
})
