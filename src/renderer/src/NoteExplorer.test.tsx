/** @vitest-environment happy-dom */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NoteExplorer from './NoteExplorer'
import type { NoteMeta, NoteFolderNode, NoteSearchHit, NoteTrashItem } from '../../shared/notes'

const now = Date.now()

function meta(id: string, title: string, folder: string, tags: string[], createdAt = now, updatedAt = now): NoteMeta {
  return { id, title, folder, file: folder ? folder + '/' + title + '.md' : title + '.md', excerpt: '摘要 ' + title, createdAt, updatedAt, hasImage: false, thumbnailUrl: null, tags, aliases: [] }
}

const notes = [
  meta('a', '分布式笔记系统设计', 'docs/未白/产品设计', ['设计', 'AI', '未白']),
  meta('b', '检索增强阅读索引', '阅读/论文', ['AI', '阅读'], now - 86400000 * 300, now - 86400000 * 300),
  meta('c', '没有归属的一句话', '', [], now - 86400000 * 400, now - 86400000 * 400)
]

const roots: Root[] = []
const baseProps = {
  notes,
  folderNodes: [] as NoteFolderNode[],
  trash: [] as NoteTrashItem[],
  mode: 'notes' as const,
  loading: false,
  error: null,
  selectedId: null,
  selectedFolder: null,
  query: '',
  searchQuery: '',
  searching: false,
  searchHits: null as NoteSearchHit[] | null,
  defaultFolder: '未分类',
  autoFolder: false,
  externalTopic: null,
  onSearchChange: vi.fn(),
  onOpenNote: vi.fn(),
  onCreateNote: vi.fn(),
  onCreateFolder: vi.fn(async () => null),
  onOpenTrash: vi.fn(),
  onExitTrash: vi.fn(),
  onRestoreTrash: vi.fn(),
  onPurgeTrash: vi.fn()
}

async function mount(overrides: Record<string, unknown> = {}): Promise<HTMLDivElement> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const props = { ...baseProps, onSearchChange: vi.fn(), onOpenNote: vi.fn(), onCreateNote: vi.fn(), ...overrides }
  await act(async () => {
    root.render(React.createElement(NoteExplorer, props as never))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  return container
}

function setInput(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

async function openNoteMenu(container: HTMLDivElement, leaf: Element): Promise<HTMLElement> {
  await act(async () => {
    leaf.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 180, clientY: 240 }))
    await tick()
  })
  return container.querySelector<HTMLElement>('[role="menu"]')!
}

function menuButton(scope: ParentNode, label: string): HTMLButtonElement {
  const button = Array.from(scope.querySelectorAll<HTMLButtonElement>('button'))
    .find((item) => item.textContent?.trim() === label)
  if (!button) throw new Error('button not found: ' + label)
  return button
}

function dragEvent(type: string): Event & { dataTransfer: Record<string, unknown> } {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn(),
      getData: vi.fn(() => '')
    }
  })
  return event as Event & { dataTransfer: Record<string, unknown> }
}

beforeEach(() => {
  ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

afterEach(async () => {
  while (roots.length) {
    const root = roots.pop()!
    await act(async () => { root.unmount() })
  }
  document.body.innerHTML = ''
})

describe('NoteExplorer', () => {
  it('默认收起筛选；树按目录展示笔记并将未分类置底', async () => {
    const container = await mount()
    expect(container.querySelector('#nm-explorer-filters')?.hasAttribute('hidden')).toBe(true)
    const text = container.querySelector('[role="tree"]')?.textContent ?? ''
    expect(text).toContain('docs')
    expect(text).toContain('阅读')
    expect(text.indexOf('阅读')).toBeLessThan(text.indexOf('未分类'))
    expect(container.querySelector('.nm-note')?.textContent).toContain('没有归属的一句话')
  })

  it('折叠按钮在收起与展开两态间切换，并可一次展开全部目录', async () => {
    const container = await mount()
    const toggleButton = (): HTMLButtonElement => container.querySelector<HTMLButtonElement>('.nm-x-tool--collapse')!
    const branch = (name: string): HTMLElement => Array.from(container.querySelectorAll<HTMLElement>('.nm-x-branch'))
      .find((item) => item.querySelector('.nm-x-folder-row__name')?.textContent === name)!
    expect(toggleButton().getAttribute('aria-label')).toBe('折叠全部')
    expect(toggleButton().title).toBe('折叠全部')
    expect(toggleButton().disabled).toBe(false)
    const glyph = (): Element => toggleButton().querySelector('.nm-x-collapse-glyph')!
    expect(glyph().classList.contains('is-expand')).toBe(false)
    expect(toggleButton().querySelectorAll('.nm-x-collapse-glyph__chevron')).toHaveLength(2)
    expect(toggleButton().querySelector('.nm-x-collapse-glyph__line')).not.toBeNull()
    expect(branch('docs').getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('[role="tree"]')?.textContent).not.toContain('分布式笔记系统设计')
    await act(async () => { toggleButton().click(); await tick() })
    expect(toggleButton().getAttribute('aria-label')).toBe('展开全部')
    expect(toggleButton().title).toBe('展开全部')
    expect(toggleButton().classList.contains('is-expand')).toBe(true)
    expect(glyph().classList.contains('is-expand')).toBe(true)
    expect(branch('docs').getAttribute('aria-expanded')).toBe('false')
    expect(branch('阅读').getAttribute('aria-expanded')).toBe('false')
    expect(branch('未分类').getAttribute('aria-expanded')).toBe('false')
    expect(container.querySelectorAll('.nm-x-folder-row')).toHaveLength(3)
    await act(async () => { toggleButton().click(); await tick() })
    expect(toggleButton().getAttribute('aria-label')).toBe('折叠全部')
    expect(glyph().classList.contains('is-expand')).toBe(false)
    expect(branch('docs').getAttribute('aria-expanded')).toBe('true')
    expect(branch('未白').getAttribute('aria-expanded')).toBe('true')
    expect(branch('产品设计').getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('[role="tree"]')?.textContent).toContain('分布式笔记系统设计')
    expect(container.querySelector('[role="tree"]')?.textContent).toContain('检索增强阅读索引')
  })

  it('筛选态下折叠按钮同样可收起并再次展开全部命中目录', async () => {
    const container = await mount()
    const filterToggle = container.querySelector<HTMLButtonElement>('button[aria-controls="nm-explorer-filters"]')!
    await act(async () => { filterToggle.click() })
    const chip = Array.from(container.querySelectorAll<HTMLButtonElement>('.nm-x-topic')).find((button) => button.textContent?.includes('#设计'))!
    await act(async () => { chip.click(); await tick() })
    const toggleButton = (): HTMLButtonElement => container.querySelector<HTMLButtonElement>('.nm-x-tool--collapse')!
    const branch = (name: string): HTMLElement => Array.from(container.querySelectorAll<HTMLElement>('.nm-x-branch'))
      .find((item) => item.querySelector('.nm-x-folder-row__name')?.textContent === name)!
    expect(toggleButton().getAttribute('aria-label')).toBe('折叠全部')
    expect(branch('docs').getAttribute('aria-expanded')).toBe('true')
    await act(async () => { toggleButton().click(); await tick() })
    expect(toggleButton().getAttribute('aria-label')).toBe('展开全部')
    expect(container.querySelector('.nm-x-collapse-glyph')?.classList.contains('is-expand')).toBe(true)
    expect(branch('docs').getAttribute('aria-expanded')).toBe('false')
    expect(container.querySelectorAll('.nm-x-folder-row')).toHaveLength(1)
    await act(async () => { toggleButton().click(); await tick() })
    expect(toggleButton().getAttribute('aria-label')).toBe('折叠全部')
    expect(branch('docs').getAttribute('aria-expanded')).toBe('true')
    expect(branch('未白').getAttribute('aria-expanded')).toBe('true')
    expect(branch('产品设计').getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('[role="tree"]')?.textContent).toContain('分布式笔记系统设计')
  })

  it('回收站中没有目录时折叠按钮禁用', async () => {
    const trash: NoteTrashItem[] = [{ id: 't1', title: '已删笔记', file: 'x.md', folder: '', deletedAt: now }]
    const container = await mount({ mode: 'trash', trash })
    const button = container.querySelector<HTMLButtonElement>('.nm-x-tool--collapse')!
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('aria-label')).toBe('折叠全部')
  })

  it('折叠图标以旋转与线条收拢微动画在两态间过渡，并尊重减少动效偏好', () => {
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'notes-explorer.css'), 'utf8')
    expect(css).toContain('.nm-x-collapse-glyph.is-expand .nm-x-collapse-glyph__chevron { transform: rotate(180deg); }')
    expect(css).toContain('transition: transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1);')
    expect(css).toContain('.nm-x-collapse-glyph.is-expand .nm-x-collapse-glyph__line { transform: scaleX(0); opacity: 0; }')
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.nm-x-collapse-glyph__chevron,[\s\S]*transition: none !important;/)
  })

  it('话题筛选立即修剪目录，结果条显示命中数', async () => {
    const container = await mount()
    const filterToggle = container.querySelector<HTMLButtonElement>('button[aria-controls="nm-explorer-filters"]')!
    await act(async () => { filterToggle.click() })
    expect(container.querySelector('#nm-explorer-filters')?.hasAttribute('hidden')).toBe(false)
    const chip = Array.from(container.querySelectorAll<HTMLButtonElement>('.nm-x-topic')).find((button) => button.textContent?.includes('#设计'))!
    await act(async () => { chip.click(); await new Promise((resolve) => setTimeout(resolve, 0)) })
    const titles = Array.from(container.querySelectorAll('.nm-note')).map((el) => el.textContent ?? '')
    expect(titles.some((title) => title.includes('分布式笔记系统设计'))).toBe(true)
    expect(titles.some((title) => title.includes('检索增强阅读索引'))).toBe(false)
    expect(container.querySelector('.nm-explorer__resultbar')?.textContent).toContain('1 篇')
  })

  it('日期快捷项立即应用并显示口径', async () => {
    const container = await mount()
    const filterToggle = container.querySelector<HTMLButtonElement>('button[aria-controls="nm-explorer-filters"]')!
    await act(async () => { filterToggle.click() })
    const trigger = container.querySelector<HTMLButtonElement>('.nm-x-date-trigger')!
    await act(async () => { trigger.click() })
    const today = Array.from(container.querySelectorAll<HTMLButtonElement>('.nm-x-menu__item')).find((button) => button.textContent?.trim() === '今天')!
    await act(async () => { today.click(); await new Promise((resolve) => setTimeout(resolve, 0)) })
    expect(container.querySelector('.nm-x-date-trigger')?.textContent).toContain('创建 · 今天')
    const titles = Array.from(container.querySelectorAll('.nm-note')).map((el) => el.textContent ?? '')
    expect(titles.some((title) => title.includes('分布式笔记系统设计'))).toBe(true)
    expect(titles.some((title) => title.includes('没有归属的一句话'))).toBe(false)
  })

  it('新建文件夹以当前笔记目录为父路径，成功后显示空目录', async () => {
    const onCreateFolder = vi.fn(async () => null)
    const container = await mount({ selectedFolder: 'docs/未白', onCreateFolder })
    const add = container.querySelector<HTMLButtonElement>('button[aria-label="新建文件夹"]')!
    await act(async () => { add.click() })
    const input = container.querySelector<HTMLInputElement>('input[aria-label="文件夹名称"]')!
    await act(async () => { setInput(input, '草稿') })
    const form = container.querySelector<HTMLFormElement>('.nm-x-folder-form')!
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await new Promise((resolve) => setTimeout(resolve, 0)) })
    expect(onCreateFolder).toHaveBeenCalledWith('docs/未白/草稿')
    expect(container.querySelector('[role="tree"]')?.textContent).toContain('草稿')
  })

  it('右键笔记弹出菜单：移动、改名、删除三项齐全，删除直接回调', async () => {
    const onDeleteNote = vi.fn()
    const container = await mount({ onDeleteNote })
    const leaf = container.querySelector('.nm-note')!
    const menu = await openNoteMenu(container, leaf)
    expect(menu).not.toBeNull()
    const labels = Array.from(menu.querySelectorAll('[role="menuitem"]')).map((item) => item.textContent?.trim())
    expect(labels).toEqual(['移动', '改名', '删除'])
    await act(async () => { menuButton(menu, '删除').click(); await tick() })
    expect(onDeleteNote).toHaveBeenCalledWith('c')
    expect(container.querySelector('[role="menu"]')).toBeNull()
  })

  it('移动面板：当前目录标记为当前位置，选择目标目录后调用 onMoveNote', async () => {
    const onMoveNote = vi.fn(async () => null)
    const container = await mount({ onMoveNote })
    const menu = await openNoteMenu(container, container.querySelector('.nm-note')!)
    await act(async () => { menuButton(menu, '移动').click(); await tick() })
    const panel = container.querySelector<HTMLElement>('[role="dialog"][aria-label="移动笔记"]')!
    expect(panel).not.toBeNull()
    expect(panel.querySelector('[data-move-path="__root__"]')?.textContent).toContain('当前位置')
    expect(panel.querySelector<HTMLButtonElement>('[data-move-path="__root__"]')?.disabled).toBe(true)
    const target = panel.querySelector<HTMLButtonElement>('[data-move-path="docs"]')!
    expect(target.disabled).toBe(false)
    await act(async () => { target.click(); await tick(); await tick() })
    expect(onMoveNote).toHaveBeenCalledWith('c', 'docs')
    expect(container.querySelector('[aria-label="移动笔记"]')).toBeNull()
  })

  it('改名：菜单触发就地输入，回车提交并调用 onRenameNote', async () => {
    const onRenameNote = vi.fn(async () => null)
    const container = await mount({ onRenameNote })
    const menu = await openNoteMenu(container, container.querySelector('.nm-note')!)
    await act(async () => { menuButton(menu, '改名').click(); await tick() })
    const input = container.querySelector<HTMLInputElement>('input[aria-label="笔记新名称"]')!
    expect(input.value).toBe('没有归属的一句话')
    await act(async () => {
      setInput(input, '新的名字')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      await tick()
      await tick()
    })
    expect(onRenameNote).toHaveBeenCalledTimes(1)
    expect(onRenameNote).toHaveBeenCalledWith('c', '新的名字')
    expect(container.querySelector('input[aria-label="笔记新名称"]')).toBeNull()
  })

  it('改名：Esc 取消且不触发改名回调', async () => {
    const onRenameNote = vi.fn(async () => null)
    const container = await mount({ onRenameNote })
    const menu = await openNoteMenu(container, container.querySelector('.nm-note')!)
    await act(async () => { menuButton(menu, '改名').click(); await tick() })
    const input = container.querySelector<HTMLInputElement>('input[aria-label="笔记新名称"]')!
    await act(async () => {
      setInput(input, '不应提交')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await tick()
    })
    expect(onRenameNote).not.toHaveBeenCalled()
    expect(container.querySelector('input[aria-label="笔记新名称"]')).toBeNull()
  })

  it('拖拽：左键拖动笔记到目录行，高亮目标并在落下时移动', async () => {
    const onMoveNote = vi.fn(async () => null)
    const container = await mount({ onMoveNote })
    const leaf = container.querySelector('.nm-note')!
    await act(async () => {
      leaf.dispatchEvent(dragEvent('dragstart'))
      await tick()
    })
    expect(container.querySelector('.nm-x-root-drop')).not.toBeNull()
    const docsRow = Array.from(container.querySelectorAll<HTMLElement>('.nm-x-folder-row'))
      .find((row) => row.querySelector('.nm-x-folder-row__name')?.textContent === 'docs')!
    await act(async () => {
      docsRow.dispatchEvent(dragEvent('dragover'))
      await tick()
    })
    expect(docsRow.classList.contains('is-drop-target')).toBe(true)
    await act(async () => {
      docsRow.dispatchEvent(dragEvent('drop'))
      await tick()
      await tick()
    })
    expect(onMoveNote).toHaveBeenCalledWith('c', 'docs')
  })

  it('拖拽：可把目录内笔记拖到“移到未分类”根目录投放区', async () => {
    const onMoveNote = vi.fn(async () => null)
    const withDirect = [...notes, meta('e', '直接放在阅读', '阅读', [])]
    const container = await mount({ notes: withDirect, onMoveNote })
    const leaf = Array.from(container.querySelectorAll('.nm-note'))
      .find((item) => item.textContent?.includes('直接放在阅读'))!
    await act(async () => {
      leaf.dispatchEvent(dragEvent('dragstart'))
      await tick()
    })
    const rootDrop = container.querySelector<HTMLElement>('.nm-x-root-drop')!
    expect(rootDrop).not.toBeNull()
    await act(async () => {
      rootDrop.dispatchEvent(dragEvent('dragover'))
      await tick()
    })
    expect(rootDrop.classList.contains('is-drop-target')).toBe(true)
    await act(async () => {
      rootDrop.dispatchEvent(dragEvent('drop'))
      await tick()
      await tick()
    })
    expect(onMoveNote).toHaveBeenCalledWith('e', '')
  })

  it('全文搜索超过一页时明确展示总数与已加载页，仍可继续取回全部结果', async () => {
    const many = Array.from({ length: 35 }, (_, i) =>
      meta('s' + i, '搜索笔记 ' + i, i % 2 === 0 ? '阅读' : '项目', i === 0 ? ['设计'] : ['其他'], now - i * 1000, now - i * 1000)
    )
    const firstPage = many.slice(0, 30).map((note) => ({ note, snippet: '命中片段', score: 10 }))
    const onLoadMoreSearch = vi.fn()
    const container = await mount({
      notes: many,
      query: '搜索',
      searchQuery: '搜索',
      searching: false,
      searchHits: firstPage,
      searchTotal: 35,
      searchHasMore: true,
      searchLoadingMore: false,
      searchError: null,
      onLoadMoreSearch
    })
    expect(container.querySelectorAll('.nm-note')).toHaveLength(30)
    const resultbar = container.querySelector('.nm-explorer__resultbar')?.textContent ?? ''
    expect(resultbar).toContain('已加载页内 30 篇')
    expect(resultbar).toContain('全文命中 35 篇')
    expect(resultbar).toContain('已取 30 篇')
    const loadMore = menuButton(container, '加载更多')
    expect(loadMore.closest('.nm-explorer__search-foot')?.textContent).toContain('已显示 30 / 共 35 篇')
    await act(async () => loadMore.click())
    expect(onLoadMoreSearch).toHaveBeenCalledTimes(1)

    // 组合话题筛选后，不把当前已加载页里的局部交集冒充整库交集。
    const filterToggle = container.querySelector<HTMLButtonElement>('button[aria-controls="nm-explorer-filters"]')!
    await act(async () => filterToggle.click())
    const chip = Array.from(container.querySelectorAll<HTMLButtonElement>('.nm-x-topic')).find((button) => button.textContent?.includes('#设计'))!
    await act(async () => {
      chip.click()
      await tick()
    })
    expect(container.querySelectorAll('.nm-note')).toHaveLength(1)
    const filteredBar = container.querySelector('.nm-explorer__resultbar')?.textContent ?? ''
    expect(filteredBar).toContain('已加载页内 1 篇')
    expect(filteredBar).toContain('全文命中 35 篇')
    expect(menuButton(container, '加载更多')).toBeTruthy()
  })

  it('全文搜索失败时显示错误与重试，不能伪装成 0 条命中', async () => {
    const onRetrySearch = vi.fn()
    const container = await mount({
      query: '搜索',
      searchQuery: '搜索',
      searching: false,
      searchHits: null,
      searchTotal: null,
      searchHasMore: false,
      searchError: '笔记库暂时无法读取',
      onRetrySearch
    })
    expect(container.textContent).toContain('搜索失败')
    expect(container.textContent).toContain('笔记库暂时无法读取')
    expect(container.textContent).not.toContain('没有同时满足这些条件的笔记')
    expect(container.textContent).not.toContain('筛选结果 · 0 篇')
    await act(async () => menuButton(container, '重试搜索').click())
    expect(onRetrySearch).toHaveBeenCalledTimes(1)
  })

  it('加载更多失败时保留已加载结果，并提供重试入口', async () => {
    const many = Array.from({ length: 35 }, (_, i) => meta('r' + i, '保留结果 ' + i, '阅读', []))
    const firstPage = many.slice(0, 30).map((note) => ({ note, snippet: '', score: 10 }))
    const onLoadMoreSearch = vi.fn()
    const container = await mount({
      notes: many,
      query: '保留',
      searchQuery: '保留',
      searching: false,
      searchHits: firstPage,
      searchTotal: 35,
      searchHasMore: true,
      searchLoadingMore: false,
      searchError: '请求超时',
      onLoadMoreSearch
    })
    expect(container.querySelectorAll('.nm-note')).toHaveLength(30)
    expect(container.textContent).toContain('加载更多失败：请求超时')
    await act(async () => menuButton(container, '重试加载更多').click())
    expect(onLoadMoreSearch).toHaveBeenCalledTimes(1)
  })
})
