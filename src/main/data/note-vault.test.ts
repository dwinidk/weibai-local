import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { NoteFolderNode } from '../../shared/notes'
import { NoteConflictError, NoteVault } from './note-vault'

let dir: string
let vault: NoteVault

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'weibai-notes-'))
  vault = new NoteVault(dir)
  await vault.init()
})

afterEach(async () => {
  await vault.dispose()
  await rm(dir, { recursive: true, force: true })
})

describe('NoteVault', () => {
  it('创建笔记时写入 frontmatter 并按文件夹归入目录', async () => {
    const note = await vault.create({
      title: '周会记录',
      content: '# 周会\n\n讨论接入成本。',
      folder: '项目/海外车联网'
    })

    expect(note.folder).toBe('项目/海外车联网')
    expect(note.file).toMatch(/^项目\/海外车联网\/\d{4}-\d{2}-\d{2}-[0-9a-f]+\.md$/)
    const raw = await readFile(join(vault.vaultPath(), note.file), 'utf8')
    expect(raw).toContain(`id: ${note.id}`)
    expect(raw).toContain('title: "周会记录"')
    expect(raw).toContain('# 周会')

    const folders = flatten(vault.getListPayload().folders)
    expect(folders).toContain('项目')
    expect(folders).toContain('项目/海外车联网')
  })

  it('图片目录不进入文件夹树，回收站恢复后保留文件名与图片链接', async () => {
    const note = await vault.create({
      title: '带图的笔记',
      content: '正文',
      folder: '资料'
    })
    const image = await vault.saveImage(note.id, Buffer.from('fake-png'), 'png')
    await vault.update({ id: note.id, content: `正文\n\n${image.markdown}` })

    const folders = flatten(vault.getListPayload().folders)
    expect(folders.some((folder) => folder.endsWith('.assets'))).toBe(false)

    const current = vault.get(note.id)
    expect(current).not.toBeNull()
    await vault.remove(note.id)
    expect(vault.get(note.id)).toBeNull()

    expect(await vault.restoreTrash(note.id)).toBe(true)
    const restored = vault.get(note.id)
    expect(restored).not.toBeNull()
    expect(restored?.file).toBe(note.file)
    expect(restored?.content).toContain(image.markdown)

    const raw = await readFile(join(vault.vaultPath(), restored!.file), 'utf8')
    expect(raw).toContain(image.markdown)
    const assetPath = join(
      vault.vaultPath(),
      restored!.file.replace(/\.md$/, '.assets'),
      image.file
    )
    expect(await readFile(assetPath, 'utf8')).toBe('fake-png')
  })

  it('恢复遇到同名文件时改名并同步改写图片链接', async () => {
    const note = await vault.create({ title: '冲突恢复', content: '正文', folder: '归档' })
    const image = await vault.saveImage(note.id, Buffer.from('png'), 'png')
    await vault.update({ id: note.id, content: `正文\n\n${image.markdown}` })
    await vault.remove(note.id)

    const originalName = note.file.split('/').pop() ?? ''
    await writeFile(
      join(vault.vaultPath(), note.folder, originalName),
      '---\nid: nt_other\ntitle: "占位"\n---\n占位\n'
    )

    expect(await vault.restoreTrash(note.id)).toBe(true)
    const restored = vault.get(note.id)
    expect(restored).not.toBeNull()
    expect(restored?.file).not.toBe(note.file)
    expect(restored?.content).toContain(`./${(restored!.file.split('/').pop() ?? '').replace(/\.md$/, '')}.assets/`)
  })

  it('以旧版本时间保存时报告外部修改冲突', async () => {
    const created = await vault.create({ title: '冲突', content: 'v1' })
    const updated = await vault.update({
      id: created.id,
      content: 'v2',
      baseUpdatedAt: created.updatedAt
    })

    await expect(
      vault.update({ id: created.id, content: 'v3', baseUpdatedAt: created.updatedAt })
    ).rejects.toBeInstanceOf(NoteConflictError)

    const final = await vault.update({
      id: created.id,
      content: 'v3',
      baseUpdatedAt: updated.updatedAt
    })
    expect(final.content).toBe('v3')
  })
})

function flatten(nodes: NoteFolderNode[]): string[] {
  return nodes.flatMap((node) => [node.path, ...flatten(node.children)])
}