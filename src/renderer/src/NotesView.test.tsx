/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NoteMeta } from '../../shared/notes'

const h = vi.hoisted(() => ({ notes: [] as NoteMeta[] }))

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

beforeEach(() => {
  h.notes = Array.from({ length: 8 }, (_, i) => makeNote(i + 1, '笔记 ' + String(i + 1)))
})

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  document.body.innerHTML = ''
})

describe('笔记磁贴卡片', () => {
  it('只展示最新 5 条，随后一行“更多笔记”打开完整笔记窗口', async () => {
    const hMount = await mount()
    const cards = Array.from(hMount.container.querySelectorAll<HTMLButtonElement>('.note-card'))
    expect(cards).toHaveLength(5)
    expect(cards.map((card) => card.querySelector('.note-card__title')?.textContent)).toEqual([
      '笔记 8',
      '笔记 7',
      '笔记 6',
      '笔记 5',
      '笔记 4'
    ])
    const more = hMount.container.querySelector<HTMLButtonElement>('.note-more')!
    expect(more).not.toBeNull()
    expect(more.textContent).toContain('更多笔记')
    expect(more.textContent).toContain('还有 3 篇')
    expect(more.getAttribute('aria-label')).toContain('全部 8 篇笔记')

    await act(async () => {
      more.click()
      await flush()
    })
    expect(hMount.onOpenAll).toHaveBeenCalledTimes(1)
    expect(hMount.onOpenNote).not.toHaveBeenCalled()

    await act(async () => {
      cards[0]!.click()
      await flush()
    })
    expect(hMount.onOpenNote).toHaveBeenCalledWith('nt_8')
  })

  it('笔记不超过 5 条时不显示“更多”行，也不丢任何一条', async () => {
    h.notes = h.notes.slice(0, 3)
    const hMount = await mount()
    const cards = Array.from(hMount.container.querySelectorAll('.note-card'))
    expect(cards).toHaveLength(3)
    expect(hMount.container.querySelector('.note-more')).toBeNull()
  })

  it('搜索后在匹配结果中取最新 5 条，“更多”仍打开完整笔记窗口', async () => {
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
    const hMount = await mount()
    const input = hMount.container.querySelector<HTMLInputElement>('input[aria-label="搜索笔记"]')!
    await act(async () => {
      setSearch(input, '项目甲')
      await flush()
    })
    const cards = Array.from(hMount.container.querySelectorAll<HTMLButtonElement>('.note-card'))
    expect(cards).toHaveLength(5)
    expect(cards.map((card) => card.querySelector('.note-card__title')?.textContent)).toEqual([
      '项目甲 08',
      '项目甲 07',
      '项目甲 06',
      '项目甲 04',
      '项目甲 03'
    ])
    const more = hMount.container.querySelector<HTMLButtonElement>('.note-more')!
    expect(more.textContent).toContain('还有 2 篇')
    await act(async () => {
      more.click()
      await flush()
    })
    expect(hMount.onOpenAll).toHaveBeenCalledTimes(1)
  })
})

