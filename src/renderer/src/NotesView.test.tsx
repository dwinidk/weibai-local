/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NoteMeta } from '../../shared/notes'

interface LayoutMock {
  height: number
  width: number
  rowHeight: (index: number) => number
  moreHeight: number
}

interface ObserverEntry {
  callback: ResizeObserverCallback
  target: Element | null
  disconnected: boolean
}

const h = vi.hoisted(() => ({
  notes: [] as NoteMeta[],
  layout: {
    height: 900,
    width: 400,
    rowHeight: (_index: number) => 90,
    moreHeight: 49
  } as LayoutMock,
  observers: [] as ObserverEntry[]
}))

vi.mock('./useNotes', () => ({
  useNotes: () => ({
    data: {
      notes: h.notes,
      folders: [],
      books: [{ id: 'notes', name: '笔记', noteCount: h.notes.length }],
      vaultPath: 'C:/vault',
      defaultFolder: '未分类',
      revision: 1
    },
    loading: false,
    error: null,
    refresh: vi.fn(async () => true)
  })
}))

import NotesView from './NotesView'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
const layoutPropertyNames = ['clientHeight', 'clientWidth', 'getBoundingClientRect'] as const
const savedDescriptors = new Map<string, PropertyDescriptor | undefined>()

function makeNote(index: number, title: string, updatedAt = 1_700_000_000_000 + index * 1000): NoteMeta {
  return {
    id: 'nt_' + index,
    title,
    folder: '未分类',
    file: '未分类/' + title + '.md',
    excerpt: '摘要 ' + title,
    createdAt: updatedAt,
    updatedAt,
    hasImage: false,
    thumbnailUrl: null,
    tags: [],
    aliases: []
  }
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

async function mount(props: Partial<React.ComponentProps<typeof NotesView>> = {}) {
  const onOpenNote = vi.fn()
  const onCreate = vi.fn()
  const onOpenAll = vi.fn()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(
      <NotesView
        active
        onOpenNote={onOpenNote}
        onCreate={onCreate}
        onOpenAll={onOpenAll}
        {...props}
      />
    )
    await flush()
  })
  return { container, onOpenNote, onCreate, onOpenAll }
}

function setSearch(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function changeViewport(patch: Partial<LayoutMock>): Promise<void> {
  Object.assign(h.layout, patch)
  await act(async () => {
    for (const entry of h.observers) {
      if (!entry.disconnected && entry.target) entry.callback([], {} as ResizeObserver)
    }
    await flush()
    await flush()
  })
}

function visibleTitles(container: HTMLElement): Array<string | null | undefined> {
  return Array.from(container.querySelectorAll('.note-card__title')).map((node) => node.textContent)
}

beforeAll(() => {
  const proto = HTMLElement.prototype
  for (const name of layoutPropertyNames) {
    savedDescriptors.set(name, Object.getOwnPropertyDescriptor(proto, name))
  }
  Object.defineProperty(proto, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList.contains('notes-view__scroll') ? h.layout.height : 0
    }
  })
  Object.defineProperty(proto, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList.contains('notes-view__scroll') ? h.layout.width : 0
    }
  })
  Object.defineProperty(proto, 'getBoundingClientRect', {
    configurable: true,
    value(this: HTMLElement) {
      let height = 0
      if (this.dataset.noteRow !== undefined) height = h.layout.rowHeight(Number(this.dataset.noteRow))
      else if (this.classList.contains('note-more-row')) height = h.layout.moreHeight
      else if (this.classList.contains('notes-view__scroll')) height = h.layout.height
      const width = this.classList.contains('notes-view__scroll') ? h.layout.width : 400
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: height,
        width,
        height,
        toJSON: () => ({})
      } as DOMRect
    }
  })
})

afterAll(() => {
  const proto = HTMLElement.prototype
  for (const name of layoutPropertyNames) {
    const descriptor = savedDescriptors.get(name)
    if (descriptor) Object.defineProperty(proto, name, descriptor)
    else Reflect.deleteProperty(proto, name)
  }
})

beforeEach(() => {
  h.notes = Array.from({ length: 8 }, (_, i) => makeNote(i + 1, '笔记 ' + String(i + 1)))
  h.layout.height = 900
  h.layout.width = 400
  h.layout.rowHeight = () => 90
  h.layout.moreHeight = 49
  h.observers = []
  class MockResizeObserver {
    private readonly entry: ObserverEntry
    constructor(callback: ResizeObserverCallback) {
      this.entry = { callback, target: null, disconnected: false }
    }
    observe(target: Element): void {
      this.entry.target = target
      h.observers.push(this.entry)
    }
    unobserve(): void {}
    disconnect(): void {
      this.entry.disconnected = true
    }
  }
  vi.stubGlobal('ResizeObserver', MockResizeObserver)
})

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('笔记磁贴的自适应一页列表', () => {
  it('空间足够时展示全部最新笔记，不再固定 5 条也不出现“更多”行', async () => {
    h.notes = Array.from({ length: 9 }, (_, i) => makeNote(i + 1, '笔记 ' + String(i + 1)))
    h.layout.height = 900
    const hMount = await mount()
    expect(visibleTitles(hMount.container)).toEqual([
      '笔记 9',
      '笔记 8',
      '笔记 7',
      '笔记 6',
      '笔记 5',
      '笔记 4',
      '笔记 3',
      '笔记 2',
      '笔记 1'
    ])
    expect(hMount.container.querySelector('.note-more')).toBeNull()

    const cards = Array.from(hMount.container.querySelectorAll<HTMLButtonElement>('.note-card'))
    await act(async () => {
      cards[0]!.click()
      await flush()
    })
    expect(hMount.onOpenNote).toHaveBeenCalledWith('nt_9')
  })

  it('窗口变矮时动态减少到刚好放下，展开后自动恢复更多条目', async () => {
    // 3 条 270px + 更多行 49px = 319px，正好一页。
    h.layout.height = 319
    const hMount = await mount()
    expect(visibleTitles(hMount.container)).toEqual(['笔记 8', '笔记 7', '笔记 6'])
    let more = hMount.container.querySelector<HTMLButtonElement>('.note-more')!
    expect(more).not.toBeNull()
    expect(more.textContent).toContain('更多笔记')
    expect(more.textContent).toContain('还有 5 篇')
    expect(more.getAttribute('aria-label')).toContain('全部 8 篇笔记')

    await changeViewport({ height: 499 })
    expect(visibleTitles(hMount.container)).toEqual(['笔记 8', '笔记 7', '笔记 6', '笔记 5', '笔记 4'])
    more = hMount.container.querySelector<HTMLButtonElement>('.note-more')!
    expect(more.textContent).toContain('还有 3 篇')

    await changeViewport({ height: 900 })
    expect(visibleTitles(hMount.container)).toHaveLength(8)
    expect(hMount.container.querySelector('.note-more')).toBeNull()

    await act(async () => {
      hMount.container.querySelector<HTMLButtonElement>('.note-card')!.click()
      await flush()
    })
    expect(hMount.onOpenNote).toHaveBeenCalledWith('nt_8')
  })

  it('窗口极矮时至少保留一条，仍可通过“更多笔记”进入完整窗口', async () => {
    h.layout.height = 100
    const hMount = await mount()
    expect(visibleTitles(hMount.container)).toEqual(['笔记 8'])
    const more = hMount.container.querySelector<HTMLButtonElement>('.note-more')!
    expect(more.textContent).toContain('还有 7 篇')
    await act(async () => {
      more.click()
      await flush()
    })
    expect(hMount.onOpenAll).toHaveBeenCalledTimes(1)
    expect(hMount.onOpenNote).not.toHaveBeenCalled()
  })

  it('行高随内容或宽度变化时按真实高度重算，不留下大片空白', async () => {
    h.notes = Array.from({ length: 9 }, (_, i) => makeNote(i + 1, '笔记 ' + String(i + 1)))
    h.layout.height = 700
    h.layout.width = 500
    h.layout.rowHeight = () => 90
    const hMount = await mount()
    // 7 × 90 + 49 = 679 ≤ 700；8 × 90 + 49 > 700。
    expect(visibleTitles(hMount.container)).toHaveLength(7)
    expect(hMount.container.querySelector('.note-more')?.textContent).toContain('还有 2 篇')

    // 变窄后摘要折成两行：每行 106px。6 × 106 + 49 = 685 ≤ 700；7 × 106 + 49 > 700。
    await changeViewport({ width: 320, rowHeight: () => 106 })
    expect(visibleTitles(hMount.container)).toHaveLength(6)
    expect(hMount.container.querySelector('.note-more')?.textContent).toContain('还有 3 篇')

    // 再拉高后，使用可变行高的真实累计值恢复一条：7 × 106 + 49 = 791 ≤ 800。
    await changeViewport({ height: 800 })
    expect(visibleTitles(hMount.container)).toHaveLength(7)
    expect(hMount.container.querySelector('.note-more')?.textContent).toContain('还有 2 篇')
  })

  it('超高屏幕最多铺满安全上限，剩余笔记继续通过“更多”进入完整窗口', async () => {
    h.notes = Array.from({ length: 20 }, (_, i) => makeNote(i + 1, '笔记 ' + String(i + 1)))
    h.layout.height = 100_000
    const hMount = await mount()
    expect(visibleTitles(hMount.container)).toHaveLength(12)
    const more = hMount.container.querySelector<HTMLButtonElement>('.note-more')!
    expect(more.textContent).toContain('还有 8 篇')
    expect(more.getAttribute('aria-label')).toContain('全部 20 篇笔记')
  })

  it('搜索后在匹配结果里重新计算一页容量，“更多”仍打开完整笔记窗口', async () => {
    h.notes = [
      makeNote(1, '项目甲 01'),
      makeNote(2, '项目甲 02'),
      makeNote(3, '项目甲 03'),
      makeNote(4, '项目甲 04'),
      makeNote(5, '无关记录 05'),
      makeNote(6, '项目甲 06'),
      makeNote(7, '项目甲 07'),
      makeNote(8, '项目甲 08')
    ]
    // 4 条 360px + 更多行 49px = 409px。
    h.layout.height = 409
    const hMount = await mount()
    const input = hMount.container.querySelector<HTMLInputElement>('input[aria-label="搜索笔记"]')!
    await act(async () => {
      setSearch(input, '项目甲')
      await flush()
      await flush()
    })
    expect(visibleTitles(hMount.container)).toEqual(['项目甲 08', '项目甲 07', '项目甲 06', '项目甲 04'])
    const more = hMount.container.querySelector<HTMLButtonElement>('.note-more')!
    expect(more.textContent).toContain('还有 3 篇')
    await act(async () => {
      more.click()
      await flush()
    })
    expect(hMount.onOpenAll).toHaveBeenCalledTimes(1)
  })
})
