/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NoteMeta, NoteSearchHit, NotesManagerRequest } from '../../shared/notes'

const NOW = 1_700_000_000_000

const h = vi.hoisted(() => ({
  notes: [] as NoteMeta[],
  records: new Map<string, Record<string, unknown>>(),
  useNotesMock: vi.fn(),
  inspector: { props: null as Record<string, any> | null },
  editor: { props: null as Record<string, any> | null }
}))

vi.mock('./useNotes', () => ({ useNotes: () => h.useNotesMock() }))
vi.mock('./NoteEditor', () => ({
  default: (props: Record<string, any>) => {
    h.editor.props = props
    return null
  }
}))
vi.mock('./NoteGraph', () => ({ default: () => null }))
vi.mock('./NoteInspector', () => ({
  default: (props: Record<string, any>) => {
    h.inspector.props = props
    return null
  }
}))

import NotesManager from './NotesManager'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface Deferred<T> {
  promise: Promise<T>
  resolve(value: T): void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function noteMeta(index: number, title = '笔记 ' + index, updatedAt = NOW + index * 1000): NoteMeta {
  return {
    id: 'nt_' + index,
    title,
    folder: '未分类',
    file: '未分类/' + title + '.md',
    excerpt: '正文 ' + title,
    createdAt: updatedAt,
    updatedAt,
    hasImage: false,
    thumbnailUrl: null,
    tags: [],
    aliases: []
  }
}

function overview(notes: NoteMeta[], revision = 1) {
  return {
    notes,
    folders: [],
    books: [{ id: 'notes', name: '笔记', noteCount: notes.length }],
    vaultPath: 'C:/vault',
    defaultFolder: '未分类',
    revision
  }
}

const roots: Root[] = []

function setControlValue(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

function findButton(container: ParentNode, label: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
    .find((item) => item.textContent?.trim() === label)
  if (!button) throw new Error('button not found: ' + label)
  return button
}

function makeApi(): Record<string, any> {
  return {
    getNotesWindowState: vi.fn(async () => ({ maximized: false })),
    onNotesWindowState: vi.fn(() => () => undefined),
    getMarkdownDefaultState: vi.fn(async () => ({ status: 'default', progId: null, launcherPath: null, message: '' })),
    onExternalDocChanged: vi.fn(() => () => undefined),
    getPrefs: vi.fn(async () => ({ theme: 'day', view: 'home', skin: 'paper' })),
    onFlushBeforeUpdate: vi.fn(() => () => undefined),
    onNotesManagerRequest: vi.fn((_listener: (request: NotesManagerRequest) => void) => () => undefined),
    onNotesManagerBeforeClose: vi.fn(() => () => undefined),
    notifyNotesReady: vi.fn(),
    getNote: vi.fn(async (id: string) => h.records.get(id) ?? null),
    getNoteConnections: vi.fn(async (noteId: string) => ({ noteId, outgoing: [], backlinks: [], unlinkedMentions: [] })),
    listNoteHistory: vi.fn(async () => []),
    getNoteGraph: vi.fn(async () => ({ nodes: [], edges: [], unresolved: [], tags: [], revision: 1 })),
    searchNotes: vi.fn(async () => ({ query: '', hits: [], total: 0, offset: 0, limit: 30, hasMore: false, nextOffset: null, revision: 1 })),
    getExternalDoc: vi.fn(async () => null),
    updateNote: vi.fn(async (input: Record<string, any>) => ({ ...h.records.get(input.id), updatedAt: NOW + 5000 })),
    deleteNote: vi.fn(async () => true),
    listNoteTrash: vi.fn(async () => []),
    toggleMaximizeNotesWindow: vi.fn(async () => ({ maximized: false })),
    closeNotesManager: vi.fn()
  }
}

async function mountManager(api: Record<string, any>, layout: 'browse' | 'inspect' = 'browse'): Promise<{ container: HTMLDivElement; root: Root }> {
  window.localStorage.setItem('weibai.notes.layout', layout)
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

beforeEach(() => {
  h.notes = [noteMeta(1, '笔记 A'), noteMeta(2, '笔记 B'), noteMeta(3, '笔记 C')]
  h.records.clear()
  for (const meta of h.notes) {
    h.records.set(meta.id, { ...meta, content: '# ' + meta.title + '\n\n正文', properties: {} })
  }
  h.inspector.props = null
  h.editor.props = null
  h.useNotesMock.mockReturnValue({ data: overview(h.notes, 1), loading: false, error: null, refresh: vi.fn(async () => true) })
  const storage = new Map<string, string>()
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, String(value)) },
      removeItem: (key: string) => { storage.delete(key) },
      clear: () => { storage.clear() }
    }
  })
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
  Object.defineProperty(window, 'confirm', { configurable: true, writable: true, value: vi.fn(() => true) })
})

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  document.body.innerHTML = ''
})

describe('NotesManager 性能路径', () => {
  it('浏览布局不请求关联；切到知识面板的链接页后才请求最新关联', async () => {
    const api = makeApi()
    const { container } = await mountManager(api, 'browse')
    expect(h.inspector.props).not.toBeNull()
    expect(api.getNoteConnections).not.toHaveBeenCalled()

    // 库版本变化但链接面板仍隐藏，也不产生无消费者的主进程计算。
    h.useNotesMock.mockReturnValue({ data: overview(h.notes, 2), loading: false, error: null, refresh: vi.fn(async () => true) })
    await act(async () => { await flush() })
    expect(api.getNoteConnections).not.toHaveBeenCalled()

    const toggle = container.querySelector<HTMLButtonElement>('.nm-layout-toggle')!
    expect(toggle.getAttribute('data-note-layout')).toBe('browse')
    await act(async () => {
      toggle.click()
      await flush()
      await flush()
    })
    expect(api.getNoteConnections).toHaveBeenCalledTimes(1)
    expect(api.getNoteConnections).toHaveBeenCalledWith('nt_1')
    expect(h.inspector.props?.connections).toMatchObject({ noteId: 'nt_1' })
    expect(h.inspector.props?.connectionsLoading).toBe(false)
  })

  it('同笔记同版本切页再返回复用进行中的读取；新版本结果不会被旧响应覆盖', async () => {
    const api = makeApi()
    const first = deferred<Record<string, unknown>>()
    const second = deferred<Record<string, unknown>>()
    let calls = 0
    api.getNoteConnections = vi.fn(() => {
      calls += 1
      return calls === 1 ? first.promise : second.promise
    })
    const { root } = await mountManager(api, 'inspect')
    expect(api.getNoteConnections).toHaveBeenCalledTimes(1)

    await act(async () => {
      h.inspector.props!.onTabChange('properties')
      await flush()
    })
    await act(async () => {
      h.inspector.props!.onTabChange('links')
      await flush()
    })
    // 第一次请求尚未结束，同一（笔记、版本）继续等待同一个 Promise。
    expect(api.getNoteConnections).toHaveBeenCalledTimes(1)

    h.useNotesMock.mockReturnValue({ data: overview(h.notes, 2), loading: false, error: null, refresh: vi.fn(async () => true) })
    await act(async () => {
      root.render(React.createElement(NotesManager))
      await flush()
    })
    expect(api.getNoteConnections).toHaveBeenCalledTimes(2)

    const fresh = { noteId: 'nt_1', outgoing: [], backlinks: [{ sourceId: 'fresh-source' }], unlinkedMentions: [] }
    await act(async () => {
      second.resolve(fresh)
      await flush()
      await flush()
    })
    expect(h.inspector.props?.connections).toEqual(fresh)

    await act(async () => {
      first.resolve({ noteId: 'nt_1', outgoing: [], backlinks: [{ sourceId: 'stale-source' }], unlinkedMentions: [] })
      await flush()
      await flush()
    })
    expect(h.inspector.props?.connections).toEqual(fresh)
  })

  it('搜索摘要分页：首屏只取 30 条，加载更多按同一版本合并到 35 条', async () => {
    h.notes = Array.from({ length: 35 }, (_, i) => noteMeta(i + 1, '检索笔记 ' + String(i + 1).padStart(2, '0')))
    h.records.clear()
    for (const meta of h.notes) {
      h.records.set(meta.id, { ...meta, content: '# ' + meta.title + '\n\ncommon-marker', properties: {} })
    }
    h.useNotesMock.mockReturnValue({ data: overview(h.notes, 1), loading: false, error: null, refresh: vi.fn(async () => true) })
    const api = makeApi()
    api.searchNotes = vi.fn(async (query: string, options?: { limit?: number; offset?: number }) => {
      const limit = options?.limit ?? 30
      const offset = options?.offset ?? 0
      const hits: NoteSearchHit[] = h.notes.slice(offset, offset + limit).map((note) => ({ note, snippet: '命中', score: 1 }))
      const nextOffset = offset + hits.length < h.notes.length ? offset + hits.length : null
      return {
        query,
        hits,
        total: h.notes.length,
        offset,
        limit,
        hasMore: nextOffset !== null,
        nextOffset,
        revision: 1
      }
    })
    const { container } = await mountManager(api, 'browse')
    const input = container.querySelector<HTMLInputElement>('.nm-explorer__search-input')!
    await act(async () => {
      setControlValue(input, '检索')
      await flush()
      await flush()
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 260))
      await flush()
      await flush()
    })
    expect(api.searchNotes).toHaveBeenCalledWith('检索', { limit: 30, offset: 0 })
    expect(container.querySelectorAll('.nm-note')).toHaveLength(30)
    expect(container.querySelector('.nm-explorer__resultbar')?.textContent).toContain('全文命中 35 篇（已取 30 篇）')

    await act(async () => {
      findButton(container, '加载更多').click()
      await flush()
      await flush()
    })
    expect(api.searchNotes).toHaveBeenLastCalledWith('检索', { limit: 30, offset: 30 })
    expect(container.querySelectorAll('.nm-note')).toHaveLength(35)
    expect(container.querySelector('.nm-explorer__resultbar')?.textContent).toContain('筛选结果 · 35 篇')
    expect(container.querySelector('.nm-explorer__search-foot')).toBeNull()
  })

  it('默认应用检测只在设置面板打开时进行；普通阅读切窗 10 次不查询，打开后切回会刷新', async () => {
    const api = makeApi()
    const { container } = await mountManager(api, 'browse')
    for (let i = 0; i < 10; i += 1) {
      await act(async () => {
        window.dispatchEvent(new Event('focus'))
        document.dispatchEvent(new Event('visibilitychange'))
        await flush()
      })
    }
    expect(api.getMarkdownDefaultState).not.toHaveBeenCalled()

    const settings = container.querySelector<HTMLButtonElement>('button[aria-label="工作区设置"]')!
    await act(async () => {
      settings.click()
      await flush()
      await flush()
    })
    expect(api.getMarkdownDefaultState).toHaveBeenCalledTimes(1)

    await act(async () => {
      window.dispatchEvent(new Event('focus'))
      await flush()
    })
    expect(api.getMarkdownDefaultState).toHaveBeenCalledTimes(2)

    const close = container.querySelector<HTMLButtonElement>('button[aria-label="关闭设置"]')!
    await act(async () => {
      close.click()
      await flush()
    })
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
      await flush()
    })
    expect(api.getMarkdownDefaultState).toHaveBeenCalledTimes(2)
  })
})
