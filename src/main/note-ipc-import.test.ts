import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NoteRecord } from '../shared/notes'

const mocks = vi.hoisted(() => {
  const handlers = new Map<string, (...args: any[]) => any>()
  const makeWin = () => ({
    isDestroyed: () => false,
    webContents: { send: () => undefined }
  })
  const shellWin = makeWin()
  const notesWin = makeWin()
  return { handlers, shellWin, notesWin }
})

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, listener: (...args: any[]) => any) => {
      mocks.handlers.set(channel, listener)
    },
    on: (_channel: string, _listener: (...args: any[]) => any) => undefined,
    removeHandler: (channel: string) => { mocks.handlers.delete(channel) },
    removeAllListeners: () => undefined
  },
  dialog: { showOpenDialog: vi.fn(async () => ({ canceled: true, filePaths: [] })) },
  BrowserWindow: { fromWebContents: () => null },
  shell: { showItemInFolder: vi.fn(), openPath: vi.fn(async () => '') }
}))

import { ExternalDocStore } from '../core/external-docs'
import { NoteVault } from '../core/note-vault'
import { registerNoteIpc, type NoteIpcHandle } from './note-ipc'

let workspace: string
let vaultRoot: string
let docsRoot: string
let vault: NoteVault
let docs: ExternalDocStore
let ipc: NoteIpcHandle

beforeEach(async () => {
  workspace = await mkdtemp(join(tmpdir(), 'weibai-note-import-'))
  vaultRoot = join(workspace, 'vault')
  docsRoot = join(workspace, 'docs outside')
  await mkdir(vaultRoot, { recursive: true })
  await mkdir(join(docsRoot, 'guide.assets'), { recursive: true })
  await mkdir(join(docsRoot, 'images'), { recursive: true })
  vault = new NoteVault(vaultRoot)
  await vault.init()
  docs = new ExternalDocStore(join(workspace, 'data'))
  mocks.handlers.clear()
  ipc = registerNoteIpc({
    vault,
    externalDocs: docs,
    getShellWindow: () => mocks.shellWin as any,
    getNotesWindow: () => mocks.notesWin as any,
    openNotesManager: () => undefined,
    closeNotesManager: () => undefined
  })
})

afterEach(async () => {
  ipc.dispose()
  docs.dispose()
  await vault.dispose()
  await rm(workspace, { recursive: true, force: true })
})

describe('外部 Markdown 导入到笔记库', () => {
  it('复制相对图片到新笔记 assets 并重写链接，远程/缺失/非图片引用保持原样', async () => {
    const png = Buffer.from('external-png-bytes')
    const gif = Buffer.from('GIF89a-external')
    const documentAssets = join(docsRoot, 'guide.assets')
    const nestedImages = join(docsRoot, 'images')
    await writeFile(join(documentAssets, 'diagram.png'), png)
    await writeFile(join(nestedImages, '流程 图.gif'), gif)
    await writeFile(join(documentAssets, 'notes.txt'), 'not an image')
    const markdown = [
      '# 外部指南',
      '',
      '![图一](./guide.assets/diagram.png "图一标题")',
      `![流程图](images/${encodeURIComponent('流程 图.gif')} "流程")`,
      '![同图再次](./guide.assets/diagram.png)',
      '![缺失](./guide.assets/missing.png)',
      '![文本](./guide.assets/notes.txt)',
      '![远程](https://example.com/remote.png)',
      ''
    ].join('\n')
    const docPath = join(docsRoot, 'guide.md')
    await writeFile(docPath, markdown, 'utf8')
    const doc = await docs.open(docPath)
    const create = mocks.handlers.get('notes:create')
    expect(create).toBeTypeOf('function')

    const note = (await create!({ sender: mocks.shellWin.webContents }, {
      title: '外部指南（来自外部文件）',
      content: doc.content,
      folder: '未分类',
      fromExternalDocId: doc.id
    })) as NoteRecord

    expect(note.content).toContain('![远程](https://example.com/remote.png)')
    expect(note.content).toContain('![缺失](./guide.assets/missing.png)')
    expect(note.content).toContain('![文本](./guide.assets/notes.txt)')
    expect(note.content).toContain('"流程"')
    const base = basename(note.file, '.md')
    const allLinks = [...note.content.matchAll(/!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((match) => match[1]!)
    const localLinks = allLinks.filter((link) => link.startsWith(`./${base}.assets/`))
    expect(localLinks).toHaveLength(3)
    const uniqueLinks = [...new Set(localLinks)]
    expect(uniqueLinks).toHaveLength(2)
    const files = uniqueLinks.map((link) => link.slice(`./${base}.assets/`.length))
    for (const file of files) {
      expect(file).toMatch(/^[0-9a-f]{16}\.(png|jpeg|jpg|webp|gif)$/)
    }
    const importedPng = files.find((file) => file.endsWith('.png'))!
    const importedGif = files.find((file) => file.endsWith('.gif'))!
    const assetsDir = join(vault.vaultPath(), '未分类', `${base}.assets`)
    expect(await readFile(join(assetsDir, importedPng))).toEqual(png)
    expect(await readFile(join(assetsDir, importedGif))).toEqual(gif)
    expect((await readFile(docPath, 'utf8'))).toBe(markdown)
    expect(note.hasImage).toBe(true)
    expect(note.thumbnailUrl).toBe(`weibai-note://note/${note.id}/${importedPng}?w=128`)
    expect(note.content).toContain('"图一标题"')

    // 导入后再通过笔记界面的文件夹移动，图片目录应随笔记一起移动且链接仍可解析。
    const moved = await vault.move(note.id, '归档')
    const movedAssetsDir = join(vault.vaultPath(), '归档', `${base}.assets`)
    expect(moved.content).toBe(note.content)
    expect(await readFile(join(movedAssetsDir, importedPng))).toEqual(png)
    expect(await readFile(join(movedAssetsDir, importedGif))).toEqual(gif)
  })

  it('外部会话不存在时拒绝导入，不产生没有图片的半成品', async () => {
    const create = mocks.handlers.get('notes:create')!
    await expect(
      create({ sender: mocks.shellWin.webContents }, {
        title: '失效导入',
        content: '![图](./missing.png)',
        folder: '未分类',
        fromExternalDocId: 'ext_ffffffffffff'
      })
    ).rejects.toThrow('外部文档')
    expect(vault.getListPayload().notes).toHaveLength(0)
  })
})


describe('notes:search IPC 分页契约', () => {
  it('兼容旧字符串查询并返回 total / offset / hasMore / nextOffset / revision', async () => {
    await vault.create({ title: '搜索一', content: 'common-marker 一' })
    await vault.create({ title: '搜索二', content: 'common-marker 二' })
    await vault.create({ title: '搜索三', content: 'common-marker 三' })
    const search = mocks.handlers.get('notes:search')!
    const revision = vault.currentRevision()

    const legacy = search({ sender: mocks.shellWin.webContents }, 'common-marker')
    expect(legacy).toMatchObject({
      query: 'common-marker',
      total: 3,
      offset: 0,
      limit: 30,
      hasMore: false,
      nextOffset: null,
      revision
    })
    expect(legacy.hits).toHaveLength(3)

    const first = search({ sender: mocks.shellWin.webContents }, { query: 'common-marker', limit: 2, offset: 0 })
    expect(first).toMatchObject({ total: 3, offset: 0, limit: 2, hasMore: true, nextOffset: 2, revision })
    expect(first.hits).toHaveLength(2)
    const second = search({ sender: mocks.shellWin.webContents }, { query: 'common-marker', limit: 2, offset: 2 })
    expect(second).toMatchObject({ total: 3, offset: 2, limit: 2, hasMore: false, nextOffset: null, revision })
    expect(second.hits).toHaveLength(1)
    expect(new Set([...first.hits, ...second.hits].map((hit: { note: { id: string } }) => hit.note.id)).size).toBe(3)

    const empty = search({ sender: mocks.shellWin.webContents }, { query: '   ', limit: 2, offset: 0 })
    expect(empty).toMatchObject({ query: '', hits: [], total: 0, hasMore: false, nextOffset: null })
    const clamped = search({ sender: mocks.shellWin.webContents }, { query: 'common-marker', limit: 0, offset: -4 })
    expect(clamped).toMatchObject({ limit: 1, offset: 0 })
  })
})
