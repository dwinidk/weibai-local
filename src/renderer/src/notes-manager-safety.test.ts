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
  const notes = [makeMeta('nt_a', '笔记 A', 0), makeMeta('nt_b', '笔记 B', 1000), makeMeta('nt_c', '笔记 C', 2000)]
  return {
    now,
    notes,
    records: new Map<string, Record<string, unknown>>(),
    overview: { notes, folders: [], books: [], vaultPath: 'C:/vault', defaultFolder: '未分类', revision: 1 },
    useNotesMock: vi.fn(),
    inspector: { props: null as Record<string, any> | null },
    editor: { props: null as Record<string, any> | null }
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
vi.mock('./NoteInspector', () => ({
  default: (props: Record<string, any>) => {
    h.inspector.props = props
    return null
  }
}))

import NotesManager from './NotesManager'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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

const roots: Root[] = []

function setControlValue(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

function makeApi(): Record<string, any> {
  return {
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
    searchNotes: vi.fn(async () => ({ hits: [], total: 0 })),
    updateNote: vi.fn(async (input: Record<string, any>) => ({
      ...h.records.get(input.id),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      updatedAt: h.now + 5000
    })),
    deleteNote: vi.fn(async () => true),
    moveNote: vi.fn(async (id: string, folder: string) => ({ ...h.records.get(id), folder })),
    createNote: vi.fn(async (input: Record<string, any>) => ({
      id: 'nt_created',
      title: input.title ?? '',
      folder: input.folder ?? '',
      file: input.folder ? `${input.folder}/${input.title}.md` : `${input.title}.md`,
      excerpt: '',
      createdAt: h.now + 10000,
      updatedAt: h.now + 10000,
      hasImage: false,
      thumbnailUrl: null,
      tags: [],
      aliases: [],
      properties: {},
      content: input.content ?? ''
    })),
    setDefaultNoteFolder: vi.fn(async (folder: string) => folder),
    restoreNoteHistory: vi.fn(async (id: string, _file: string) => ({
      ...h.records.get(id),
      title: '历史标题',
      content: '历史内容',
      updatedAt: h.now + 9000
    })),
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

beforeEach(() => {
  h.records.clear()
  for (const meta of h.notes) {
    h.records.set(meta.id, { ...meta, content: `# ${meta.title}\n\n正文 ${meta.title}`, properties: {} })
  }
  h.inspector.props = null
  h.editor.props = null
  const useNotes = { data: h.overview, loading: false, error: null, refresh: vi.fn(async () => true) }
  h.useNotesMock.mockReturnValue(useNotes)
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
  Object.defineProperty(window, 'confirm', { configurable: true, writable: true, value: vi.fn(() => true) })
  window.localStorage.clear()
})

afterEach(async () => {
  while (roots.length > 0) {
    const root = roots.pop()!
    await act(async () => { root.unmount() })
  }
  document.body.innerHTML = ''
})

describe('NotesManager 草稿安全', () => {
  it('保存失败时移到回收站不会继续执行，也不弹删除确认', async () => {
    const api = makeApi()
    api.updateNote = vi.fn(async () => { throw new Error('磁盘只读，无法保存') })
    const container = await mountManager(api)
    const title = container.querySelector<HTMLTextAreaElement>('.nm-title')!
    expect(title.value).toBe('笔记 A')
    await act(async () => {
      setControlValue(title, '尚未落盘的草稿')
      await flush()
    })
    expect(api.updateNote).not.toHaveBeenCalled()
    const confirm = window.confirm as unknown as ReturnType<typeof vi.fn>
    await act(async () => {
      container.querySelector<HTMLButtonElement>('.nm-delete')!.click()
      await flush()
      await flush()
    })
    expect(api.updateNote).toHaveBeenCalled()
    expect(api.deleteNote).not.toHaveBeenCalled()
    expect(confirm).not.toHaveBeenCalled()
  })

  it('恢复历史版本前先保存未落盘草稿，再调用恢复接口', async () => {
    const api = makeApi()
    const order: string[] = []
    const update = api.updateNote
    api.updateNote = vi.fn(async (input: Record<string, any>) => { order.push('update'); return update(input) })
    const restore = api.restoreNoteHistory
    api.restoreNoteHistory = vi.fn(async (id: string, file: string) => { order.push('restore'); return restore(id, file) })
    const container = await mountManager(api)
    const title = container.querySelector<HTMLTextAreaElement>('.nm-title')!
    await act(async () => {
      setControlValue(title, '待保存的草稿标题')
      await flush()
    })
    expect(h.inspector.props).not.toBeNull()
    await act(async () => {
      h.inspector.props!.onRestoreHistory('123.md')
      await flush()
      await flush()
      await flush()
    })
    expect(order).toEqual(['update', 'restore'])
    expect(api.restoreNoteHistory).toHaveBeenCalledWith('nt_a', '123.md')
    expect(title.value).toBe('历史标题')
  })

  it('快速连续打开两篇笔记时，较慢返回的旧请求不会覆盖最后点击的笔记', async () => {
    const api = makeApi()
    const slowB = deferred<Record<string, unknown>>()
    const slowC = deferred<Record<string, unknown>>()
    api.getNote = vi.fn((id: string) => {
      if (id === 'nt_b') return slowB.promise
      if (id === 'nt_c') return slowC.promise
      return Promise.resolve(h.records.get(id) ?? null)
    })
    const container = await mountManager(api)
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('.nm-note'))
    const buttonB = buttons.find((button) => button.textContent?.includes('笔记 B'))!
    const buttonC = buttons.find((button) => button.textContent?.includes('笔记 C'))!
    await act(async () => {
      buttonB.click()
      buttonC.click()
      await flush()
      await flush()
    })
    const title = container.querySelector<HTMLTextAreaElement>('.nm-title')!
    await act(async () => {
      slowC.resolve({ ...h.records.get('nt_c')! })
      await flush()
      await flush()
    })
    expect(title.value).toBe('笔记 C')
    await act(async () => {
      slowB.resolve({ ...h.records.get('nt_b')! })
      await flush()
      await flush()
    })
    expect(title.value).toBe('笔记 C')
  })

  it('带标题的图片在笔记协议地址与存储相对路径之间往返时不丢失标题或文件名', async () => {
    h.records.set('nt_a', {
      ...h.records.get('nt_a')!,
      content: '# 笔记 A\n\n![图一](./笔记 A.assets/hash.png "图注")\n![无标题](./笔记 A.assets/b.png)\n\n新增文字'
    })
    const api = makeApi()
    const container = await mountManager(api)
    expect(h.editor.props).not.toBeNull()
    expect(h.editor.props!.initialMarkdown).toBe(
      '# 笔记 A\n\n![图一](weibai-note://note/nt_a/hash.png "图注")\n![无标题](weibai-note://note/nt_a/b.png)\n\n新增文字'
    )
    await act(async () => {
      h.editor.props!.onChange(
        '# 笔记 A\n\n![图一](weibai-note://note/nt_a/hash.png "图注")\n![无标题](weibai-note://note/nt_a/b.png)'
      )
      await flush()
      // 复用删除前的强制保存路径，验证写入服务端的正文；删除本身不是本用例关注点。
      container.querySelector<HTMLButtonElement>('.nm-delete')!.click()
      await flush()
      await flush()
      await flush()
    })
    expect(api.updateNote).toHaveBeenCalled()
    const saved = api.updateNote.mock.calls.at(-1)![0] as { content: string }
    expect(saved.content).toBe(
      '# 笔记 A\n\n![图一](./笔记 A.assets/hash.png "图注")\n![无标题](./笔记 A.assets/b.png)'
    )
  })
})

describe('NotesManager 新笔记默认位置', () => {
  it('可在侧栏更改默认文件夹，全部笔记下新建使用新默认值', async () => {
    const api = makeApi()
    const overview = {
      ...h.overview,
      defaultFolder: '收件箱',
      folders: [
        { path: '收件箱', name: '收件箱', count: 1, children: [] },
        { path: '项目', name: '项目', count: 0, children: [] }
      ]
    }
    h.useNotesMock.mockReturnValue({ data: overview, loading: false, error: null, refresh: vi.fn(async () => true) })
    const container = await mountManager(api)
    const select = container.querySelector<HTMLSelectElement>('.nm-default-folder__select')!
    expect(select.value).toBe('收件箱')
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['', '收件箱', '项目'])

    await act(async () => {
      select.value = '项目'
      select.dispatchEvent(new Event('change', { bubbles: true }))
      await flush()
      await flush()
    })
    expect(api.setDefaultNoteFolder).toHaveBeenCalledWith('项目')
    expect(select.value).toBe('项目')

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.nm-new')!.click()
      await flush()
      await flush()
      await flush()
    })
    expect(api.createNote).toHaveBeenCalledWith(expect.objectContaining({ folder: '项目' }))
  })
})

describe('NotesManager 目录栏右键操作', () => {
  async function openNoteMenu(container: HTMLDivElement, title: string): Promise<HTMLElement> {
    const leaf = Array.from(container.querySelectorAll<HTMLElement>('.nm-note'))
      .find((item) => item.textContent?.includes(title))!
    await act(async () => {
      leaf.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 180, clientY: 240 }))
      await flush()
    })
    return container.querySelector<HTMLElement>('[role="menu"]')!
  }

  function menuButton(menu: HTMLElement, label: string): HTMLButtonElement {
    return Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
      .find((item) => item.textContent?.trim() === label)!
  }

  it('右键未选中笔记选择目标目录，调用 moveNote 且不写正文', async () => {
    const api = makeApi()
    h.useNotesMock.mockReturnValue({
      data: {
        ...h.overview,
        folders: [{ path: '项目', name: '项目', count: 0, children: [] }]
      },
      loading: false,
      error: null,
      refresh: vi.fn(async () => true)
    })
    const container = await mountManager(api)
    const menu = await openNoteMenu(container, '笔记 B')
    await act(async () => { menuButton(menu, '移动').click(); await flush() })
    const target = container.querySelector<HTMLButtonElement>('[data-move-path="项目"]')!
    await act(async () => { target.click(); await flush(); await flush(); await flush() })
    expect(api.moveNote).toHaveBeenCalledWith('nt_b', '项目')
    expect(api.updateNote).not.toHaveBeenCalled()
  })

  it('右键未选中笔记改名，按标题更新且不切换当前笔记', async () => {
    const api = makeApi()
    const container = await mountManager(api)
    const menu = await openNoteMenu(container, '笔记 B')
    await act(async () => { menuButton(menu, '改名').click(); await flush() })
    const input = container.querySelector<HTMLInputElement>('input[aria-label="笔记新名称"]')!
    await act(async () => {
      setControlValue(input, '改名后的 B')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      await flush()
      await flush()
      await flush()
    })
    expect(api.updateNote).toHaveBeenCalledWith(expect.objectContaining({ id: 'nt_b', title: '改名后的 B' }))
    expect(container.querySelector<HTMLTextAreaElement>('.nm-title')!.value).toBe('笔记 A')
  })

  it('右键未选中笔记删除，确认后移入回收站且不影响当前笔记', async () => {
    const api = makeApi()
    const container = await mountManager(api)
    const menu = await openNoteMenu(container, '笔记 B')
    await act(async () => { menuButton(menu, '删除').click(); await flush(); await flush() })
    expect(window.confirm).toHaveBeenCalledWith('把《笔记 B》移到回收站？')
    expect(api.deleteNote).toHaveBeenCalledWith('nt_b')
    expect(container.querySelector<HTMLTextAreaElement>('.nm-title')!.value).toBe('笔记 A')
  })
})

describe('NotesManager 笔记编辑页语法速查入口', () => {
  it('把移到回收站改为图标，旁边紧邻语法速查图标；按住显示、松开隐藏', async () => {
    const api = makeApi()
    const container = await mountManager(api)
    const actions = container.querySelector<HTMLElement>('.nm-doc-actions')!
    expect(actions).not.toBeNull()

    const deleteButton = actions.querySelector<HTMLButtonElement>('button.nm-delete')!
    expect(deleteButton).not.toBeNull()
    expect(deleteButton.textContent?.trim()).toBe('')
    expect(deleteButton.getAttribute('aria-label')).toBe('移到回收站')
    expect(deleteButton.querySelector('svg')).not.toBeNull()

    const trigger = actions.querySelector<HTMLButtonElement>('.nm-quickref__trigger')!
    expect(trigger).not.toBeNull()
    expect(trigger.getAttribute('aria-label')).toBe('语法速查')
    expect(trigger.previousElementSibling).toBe(deleteButton)
    expect(trigger.classList.contains('nm-doc-action')).toBe(true)

    const svg = trigger.querySelector('svg')!
    expect(svg.getAttribute('width')).toBe('19')
    expect(svg.getAttribute('height')).toBe('19')
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(svg.querySelector('rect')?.getAttribute('rx')).toBe('2.5')
    expect(svg.querySelectorAll('path')).toHaveLength(2)

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', code: 'KeyM', altKey: true, bubbles: true, cancelable: true }))
    })
    expect(trigger.dataset.held).toBe('true')
    const dialog = container.querySelector<HTMLElement>('[role="dialog"]')!
    expect(dialog).not.toBeNull()
    expect(dialog.textContent).toContain('语法速查')
    expect(dialog.textContent).toContain('[[笔记|别名]]')

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt', code: 'AltLeft', bubbles: true }))
    })
    expect(trigger.dataset.held).toBe('false')
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })
})
