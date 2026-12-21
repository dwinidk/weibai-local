import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { NoteFolderNode } from '../shared/notes'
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
    expect(note.file).toBe('项目/海外车联网/周会记录.md')
    expect(vault.filePath(note.id)).toBe(join(vault.vaultPath(), '项目', '海外车联网', '周会记录.md'))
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

  it('正文包含非法图片编码时仍可保存并重新扫描', async () => {
    const created = await vault.create({
      title: '容错笔记',
      content: '正文\n\n![坏图](./a.assets/%)'
    })
    expect(created.content).toContain('%')
    const updated = await vault.update({
      id: created.id,
      content: '更新\n\n![坏图](./a.assets/%E0%A4%A)'
    })
    expect(updated.content).toContain('%E0%A4%A')

    await vault.dispose()
    vault = new NoteVault(dir)
    await vault.init()
    expect(vault.get(created.id)?.content).toContain('%E0%A4%A')
  })

  it('正文里的 --- 分隔线不会被误当成 frontmatter 吞掉', async () => {
    await vault.dispose()
    const notesRoot = join(dir, 'notes')
    await mkdir(notesRoot, { recursive: true })
    await writeFile(
      join(notesRoot, 'thematic.md'),
      '---\n\n# 标题\n\n第一段\n\n---\n\n结尾\n',
      'utf8'
    )
    vault = new NoteVault(dir)
    await vault.init()
    const meta = vault.listMeta().find((item) => item.title === '标题')
    expect(meta).toBeTruthy()
    const content = vault.get(meta!.id)?.content ?? ''
    expect(content).toContain('# 标题')
    expect(content).toContain('第一段')
    expect(content).toContain('结尾')
  })

  it('恢复时避开已有 .assets 目录，不丢图片也不覆盖已有目录', async () => {
    const note = await vault.create({ title: '图片恢复', content: '正文', folder: '归档' })
    const image = await vault.saveImage(note.id, Buffer.from('restore-png'), 'png')
    await vault.update({ id: note.id, content: `正文\n\n${image.markdown}` })
    await vault.remove(note.id)

    const fileName = basename(note.file)
    const base = fileName.replace(/\.md$/, '')
    const collisionAssets = join(vault.vaultPath(), note.folder, `${base}.assets`)
    await mkdir(collisionAssets, { recursive: true })
    await writeFile(join(collisionAssets, 'keep.txt'), 'existing')

    expect(await vault.restoreTrash(note.id)).toBe(true)
    const restored = vault.get(note.id)
    expect(restored).not.toBeNull()
    expect(restored?.file).not.toBe(note.file)
    const restoredBase = basename(restored!.file).replace(/\.md$/, '')
    expect(restored?.content).toContain(`./${restoredBase}.assets/${image.file}`)
    const restoredImage = join(
      vault.vaultPath(),
      restored!.file.replace(/\.md$/, '.assets'),
      image.file
    )
    expect(await readFile(restoredImage, 'utf8')).toBe('restore-png')
    expect(await readFile(join(collisionAssets, 'keep.txt'), 'utf8')).toBe('existing')
  })

  it('另存副本时复制图片目录并重写相对链接', async () => {
    const source = await vault.create({ title: '原图', content: '正文', folder: '资料' })
    const image = await vault.saveImage(source.id, Buffer.from('copy-png'), 'png')
    const content = `正文\n\n${image.markdown}`
    await vault.update({ id: source.id, content })

    const copy = await vault.create({
      title: '原图（副本）',
      content,
      folder: source.folder,
      copyAssetsFrom: source.id
    })
    const sourceBase = basename(source.file).replace(/\.md$/, '')
    const copyBase = basename(copy.file).replace(/\.md$/, '')
    expect(copy.content).toContain(`./${copyBase}.assets/${image.file}`)
    expect(copy.content).not.toContain(`./${sourceBase}.assets/`)

    const copyAsset = join(
      vault.vaultPath(),
      copy.file.replace(/\.md$/, '.assets'),
      image.file
    )
    const sourceAsset = join(
      vault.vaultPath(),
      source.file.replace(/\.md$/, '.assets'),
      image.file
    )
    expect(await readFile(copyAsset, 'utf8')).toBe('copy-png')
    expect(await readFile(sourceAsset, 'utf8')).toBe('copy-png')
  })

  it('移动到存在同名笔记的文件夹时拒绝且保持原文件与图片完整', async () => {
    const source = await vault.create({ title: '源笔记', content: '正文', folder: 'A' })
    const image = await vault.saveImage(source.id, Buffer.from('move-png'), 'png')
    await vault.update({ id: source.id, content: `正文\n\n${image.markdown}` })
    const targetFolder = join(vault.vaultPath(), 'B')
    await mkdir(targetFolder, { recursive: true })
    await writeFile(join(targetFolder, basename(source.file)), 'occupant', 'utf8')

    await expect(vault.move(source.id, 'B')).rejects.toThrow(/同名笔记/)
    expect(vault.get(source.id)?.folder).toBe('A')
    expect(await readFile(join(vault.vaultPath(), source.file), 'utf8')).toContain('源笔记')
    const sourceAsset = join(
      vault.vaultPath(),
      source.file.replace(/\.md$/, '.assets'),
      image.file
    )
    expect(await readFile(sourceAsset, 'utf8')).toBe('move-png')
  })

  it('正则检索正常命中并拒绝非法表达式', async () => {
    const note = await vault.create({
      title: '检索测试',
      content: '日志：console.log(123)\n\n下一段'
    })
    const hits = await vault.grep('console\\.log\\(\\d+\\)')
    expect(hits.map((hit) => hit.note.id)).toEqual([note.id])
    expect(hits[0]?.snippet).toContain('console.log(123)')
    await expect(vault.grep('([')).rejects.toThrow(/不是合法的正则表达式/)
  })

  it('高危回溯正则在限定时间内中止，不冻结主进程', async () => {
    await vault.create({
      title: '回溯压力',
      content: `${'a'.repeat(32)}!`
    })
    const startedAt = Date.now()
    await expect(vault.grep('(a+)+$')).rejects.toThrow(/复杂|超时/)
    expect(Date.now() - startedAt).toBeLessThan(1500)
  })

  it('已配置目录打不开时回退默认目录并清除错误状态', async () => {
    await vault.dispose()
    const blocker = join(dir, 'blocker')
    await writeFile(blocker, 'not-a-directory', 'utf8')
    await writeFile(
      join(dir, 'notes-config.json'),
      JSON.stringify({ version: 1, root: join(blocker, 'vault') }),
      'utf8'
    )
    vault = new NoteVault(dir)
    await vault.init()
    expect(vault.lastError()).toBeNull()
    expect(vault.vaultPath()).toBe(join(dir, 'notes'))
    const note = await vault.create({ title: '回退可用', content: 'ok' })
    expect(vault.get(note.id)?.title).toBe('回退可用')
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

  it('同名文章自动追加序号，不覆盖已有笔记', async () => {
    const first = await vault.create({ title: '周会记录', content: '第一份' })
    const second = await vault.create({ title: '周会记录', content: '第二份' })

    expect(first.file).toBe('未分类/周会记录.md')
    expect(second.file).toBe('未分类/周会记录 (2).md')
    expect(vault.get(first.id)?.content).toBe('第一份')
    expect(vault.get(second.id)?.content).toBe('第二份')
  })

  it('修改标题时同步重命名文件、图片目录和正文图片链接', async () => {
    const note = await vault.create({ title: '旧标题', content: '正文', folder: '项目' })
    const image = await vault.saveImage(note.id, Buffer.from('png-under-title'), 'png')
    await vault.update({ id: note.id, content: `正文\n\n${image.markdown}` })

    const updated = await vault.update({
      id: note.id,
      title: '新标题',
      content: `正文\n\n${image.markdown}`
    })

    expect(updated.id).toBe(note.id)
    expect(updated.file).toBe('项目/新标题.md')
    expect(updated.content).toContain('./新标题.assets/')
    expect(updated.content).not.toContain('./旧标题.assets/')
    await expect(access(join(vault.vaultPath(), '项目', '旧标题.md'))).rejects.toThrow()
    await expect(access(join(vault.vaultPath(), '项目', '旧标题.assets'))).rejects.toThrow()
    const asset = join(vault.vaultPath(), '项目', '新标题.assets', image.file)
    expect(await readFile(asset, 'utf8')).toBe('png-under-title')
    const raw = await readFile(join(vault.vaultPath(), '项目', '新标题.md'), 'utf8')
    expect(raw).toContain('title: "新标题"')
    expect(raw).toContain('./新标题.assets/')
    expect(raw).not.toContain('./旧标题.assets/')
    expect(vault.resolveIdByPath(join(vault.vaultPath(), '项目', '新标题.md'))).toBe(note.id)
  })

  it('标题中的非法文件名字符和系统保留名会被安全处理', async () => {
    const special = await vault.create({ title: 'A:B/C*D?E"F<G>H|I.', content: '' })
    expect(special.file).toBe('未分类/A B C D E F G H I.md')
    const reserved = await vault.create({ title: 'CON', content: '' })
    expect(reserved.file).toBe('未分类/_CON.md')
  })

  it('标题仅大小写变化时也能完成文件重命名', async () => {
    const note = await vault.create({ title: 'alpha', content: 'x' })
    const updated = await vault.update({ id: note.id, title: 'Alpha' })
    expect(updated.file).toBe('未分类/Alpha.md')
    expect(vault.get(note.id)?.file).toBe('未分类/Alpha.md')
  })

  it('打开笔记库时把旧版日期短编号文件迁移为文章标题文件名', async () => {
    await vault.dispose()
    const notesRoot = join(dir, 'notes')
    const legacyBase = '2026-12-19-29797eb0'
    const legacyDir = join(notesRoot, '资料')
    await mkdir(join(legacyDir, `${legacyBase}.assets`), { recursive: true })
    await writeFile(join(legacyDir, `${legacyBase}.assets`, 'a.png'), 'legacy-png', 'utf8')
    await writeFile(
      join(legacyDir, `${legacyBase}.md`),
      [
        '---',
        'id: nt_legacy001',
        'title: "旧版文章"',
        'created: 2026-12-19T00:00:00.000Z',
        'updated: 2026-12-19T00:00:00.000Z',
        '---',
        '',
        '正文',
        '',
        `![图片](./${legacyBase}.assets/a.png)`
      ].join('\n'),
      'utf8'
    )

    vault = new NoteVault(dir)
    await vault.init()
    const migrated = vault.get('nt_legacy001')
    expect(migrated?.file).toBe('资料/旧版文章.md')
    expect(migrated?.content).toContain('./旧版文章.assets/a.png')
    await expect(access(join(legacyDir, `${legacyBase}.md`))).rejects.toThrow()
    await expect(access(join(legacyDir, `${legacyBase}.assets`))).rejects.toThrow()
    expect(await readFile(join(legacyDir, '旧版文章.assets', 'a.png'), 'utf8')).toBe('legacy-png')
    const raw = await readFile(join(legacyDir, '旧版文章.md'), 'utf8')
    expect(raw).toContain('./旧版文章.assets/a.png')
    expect(raw).not.toContain(`./${legacyBase}.assets/`)
  })
})

function flatten(nodes: NoteFolderNode[]): string[] {
  return nodes.flatMap((node) => [node.path, ...flatten(node.children)])
}