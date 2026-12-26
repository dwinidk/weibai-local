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

  it('保留 Obsidian YAML 属性，正文标签合并，并在保存后保持未知条目原文', async () => {
    const obsidianRaw = [
      '---',
      'tags:',
      '  - 研究',
      '  - AI',
      'aliases: [笔记系统, PKM]',
      'status: active',
      'cssclasses:',
      '  - wide',
      '# 保留这条注释',
      '---',
      '# 知识库',
      '',
      '正文 #灵感'
    ].join('\n')
    await writeFile(join(vault.vaultPath(), 'obsidian.md'), obsidianRaw, 'utf8')
    await vault.dispose()
    vault = new NoteVault(dir)
    await vault.init()

    const meta = vault.listMeta().find((item) => item.file === 'obsidian.md')
    expect(meta).toBeTruthy()
    expect(meta?.tags).toEqual(['研究', 'AI', '灵感'])
    expect(meta?.aliases).toEqual(['笔记系统', 'PKM'])
    const before = vault.get(meta!.id)
    expect(before?.properties).toEqual({
      tags: ['研究', 'AI'],
      aliases: ['笔记系统', 'PKM'],
      status: 'active',
      cssclasses: ['wide']
    })
    expect(before?.content).not.toContain('cssclasses')
    expect(before?.content).toContain('正文 #灵感')

    const updated = await vault.update({
      id: meta!.id,
      content: '# 知识库\n\n新正文 #输出'
    })
    expect(updated.tags).toEqual(['研究', 'AI', '输出'])
    const raw = await readFile(join(vault.vaultPath(), updated.file), 'utf8')
    expect(raw).toContain('tags:\n  - 研究\n  - AI')
    expect(raw).toContain('aliases: [笔记系统, PKM]')
    expect(raw).toContain('status: active')
    expect(raw).toContain('cssclasses:\n  - wide\n# 保留这条注释')
    expect(raw).toContain('新正文 #输出')
    expect(raw).toContain(`id: ${meta!.id}`)
  })

  it('识别带 UTF-8 BOM 的既有笔记，保存后不把旧 frontmatter 留在正文', async () => {
    const original = [
      '\uFEFF---',
      'id: nt_bomnote1',
      'title: "BOM 笔记"',
      'created: 2026-12-20T00:00:00.000Z',
      'updated: 2026-12-20T00:00:00.000Z',
      'tags: [兼容]',
      'status: active',
      '---',
      '# BOM 笔记',
      '',
      '正文 #原标签'
    ].join('\n')
    await writeFile(join(vault.vaultPath(), 'bom.md'), original, 'utf8')
    await vault.dispose()
    vault = new NoteVault(dir)
    await vault.init()

    const meta = vault.listMeta().find((item) => item.file === 'bom.md')
    expect(meta?.id).toBe('nt_bomnote1')
    expect(meta?.title).toBe('BOM 笔记')
    expect(meta?.tags).toEqual(['兼容', '原标签'])
    expect(vault.get('nt_bomnote1')?.properties).toMatchObject({ status: 'active' })

    const updated = await vault.update({ id: 'nt_bomnote1', content: '# BOM 笔记\n\n新正文' })
    const raw = await readFile(join(vault.vaultPath(), updated.file), 'utf8')
    const closing = raw.indexOf('\n---\n')
    expect(closing).toBeGreaterThan(0)
    const body = raw.slice(closing + 5)
    expect(body).toBe('# BOM 笔记\n\n新正文')
    expect(body).not.toContain('id: nt_bomnote1')
    expect(body).not.toContain('status: active')
  })

  it('属性补丁可更新和删除用户属性，拒绝写入保留键或非法值', async () => {
    const note = await vault.create({ title: '属性测试', content: '正文' })
    const first = await vault.update({
      id: note.id,
      properties: {
        tags: ['旧标签', '研究'],
        aliases: ['别名A'],
        status: 'draft',
        cssclasses: ['wide'],
        obsolete: 'remove-me',
        pinned: true
      }
    })
    expect(first.properties).toMatchObject({
      tags: ['旧标签', '研究'],
      aliases: ['别名A'],
      status: 'draft',
      cssclasses: ['wide'],
      obsolete: 'remove-me',
      pinned: true
    })
    expect(first.tags).toEqual(['旧标签', '研究'])

    const second = await vault.update({
      id: note.id,
      properties: {
        cssclasses: null,
        obsolete: null,
        status: 'done',
        tags: ['研究', 'AI']
      }
    })
    expect(second.properties).toEqual({
      tags: ['研究', 'AI'],
      aliases: ['别名A'],
      status: 'done',
      pinned: true
    })
    expect(second.tags).toEqual(['研究', 'AI'])
    const raw = await readFile(join(vault.vaultPath(), second.file), 'utf8')
    expect(raw).not.toContain('cssclasses')
    expect(raw).not.toContain('obsolete')
    expect(raw).not.toContain('旧标签')
    expect(raw).toContain('status: done')
    expect(raw).toContain('tags:\n  - 研究\n  - AI')

    await expect(
      vault.update({ id: note.id, properties: { title: '越权标题' } })
    ).rejects.toThrow(/保留/)
    await expect(
      vault.update({ id: note.id, properties: { bad: { nested: true } as never } })
    ).rejects.toThrow(/属性/)
  })

  it('打开已有笔记库时不额外创建未分类目录，新建默认笔记时才创建', async () => {
    const externalRoot = join(dir, 'obsidian-vault')
    await mkdir(join(externalRoot, '项目'), { recursive: true })
    await writeFile(join(externalRoot, '项目', '已有笔记.md'), '# 已有笔记\n\n正文', 'utf8')

    await vault.setRoot(externalRoot)
    await expect(access(join(externalRoot, '未分类'))).rejects.toThrow()
    expect(vault.listMeta().some((item) => item.title === '已有笔记')).toBe(true)

    const created = await vault.create({ title: '新笔记', content: 'x' })
    expect(created.file).toBe('未分类/新笔记.md')
    await expect(access(join(externalRoot, '未分类', '新笔记.md'))).resolves.toBeUndefined()
  })

  it('默认文件夹可配置并持久化，未指定 folder 时生效而显式 folder 仍优先', async () => {
    expect(vault.getDefaultFolder()).toBe('未分类')
    expect(vault.getListPayload().defaultFolder).toBe('未分类')
    const first = await vault.create({ title: '旧默认', content: 'a' })
    expect(first.file).toBe('未分类/旧默认.md')

    expect(await vault.setDefaultFolder('收件箱/新笔记')).toBe('收件箱/新笔记')
    expect(vault.getDefaultFolder()).toBe('收件箱/新笔记')
    expect(vault.getListPayload().defaultFolder).toBe('收件箱/新笔记')

    const second = await vault.create({ title: '新默认', content: 'b' })
    expect(second.folder).toBe('收件箱/新笔记')
    expect(second.file).toBe('收件箱/新笔记/新默认.md')

    const explicit = await vault.create({ title: '显式', content: 'c', folder: '归档' })
    expect(explicit.file).toBe('归档/显式.md')

    const rootNote = await vault.create({ title: '根目录', content: 'd', folder: '' })
    expect(rootNote.folder).toBe('')
    expect(rootNote.file).toBe('根目录.md')

    await vault.dispose()
    vault = new NoteVault(dir)
    await vault.init()
    expect(vault.getDefaultFolder()).toBe('收件箱/新笔记')
    const afterRestart = await vault.create({ title: '重启后', content: 'e' })
    expect(afterRestart.file).toBe('收件箱/新笔记/重启后.md')
  })

  it('共享数据目录的其他实例能读到最新默认文件夹，切换笔记库也不会丢失设置', async () => {
    const otherRoot = join(dir, 'obsidian-vault')
    await mkdir(otherRoot, { recursive: true })
    const sibling = new NoteVault(dir)
    await sibling.init()
    try {
      await vault.setDefaultFolder('知识')
      expect(sibling.getDefaultFolder()).toBe('未分类')
      expect(await sibling.resolveDefaultFolder()).toBe('知识')
      const created = await sibling.create({ title: '同步默认', content: 'x' })
      expect(created.file).toBe('知识/同步默认.md')

      await sibling.setRoot(otherRoot)
      expect(sibling.getDefaultFolder()).toBe('知识')
      const raw = JSON.parse(await readFile(join(dir, 'notes-config.json'), 'utf8')) as {
        root: string
        defaultFolder: string
      }
      expect(raw).toMatchObject({ root: otherRoot, defaultFolder: '知识' })
    } finally {
      await sibling.dispose()
    }
  })

  it('默认文件夹可设为根目录，非法路径被拒绝且不改变原设置', async () => {
    await expect(vault.setDefaultFolder('../逃逸')).rejects.toThrow(/\.\./)
    expect(vault.getDefaultFolder()).toBe('未分类')
    await expect(vault.setDefaultFolder('.weibai')).rejects.toThrow(/保留/)
    expect(vault.getDefaultFolder()).toBe('未分类')

    expect(await vault.setDefaultFolder('')).toBe('')
    expect(vault.getListPayload().defaultFolder).toBe('')
    const rootNote = await vault.create({ title: '根目录默认', content: 'x' })
    expect(rootNote.folder).toBe('')
    expect(rootNote.file).toBe('根目录默认.md')
  })

  it('损坏的默认文件夹配置安全回退为未分类', async () => {
    await vault.dispose()
    await writeFile(
      join(dir, 'notes-config.json'),
      JSON.stringify({ version: 1, root: null, defaultFolder: '../坏路径' }),
      'utf8'
    )
    vault = new NoteVault(dir)
    await vault.init()
    expect(vault.getDefaultFolder()).toBe('未分类')
  })

  it('连接索引返回出链、反向链接上下文与未链接提及，并解析别名', async () => {
    const linked = await vault.create({
      title: '目标B',
      content: '被链接的目标'
    })
    const target = await vault.create({
      title: '分布式笔记系统设计',
      content: '# 设计\n\n本文提到 [[目标B]]。'
    })
    await vault.update({ id: target.id, properties: { aliases: ['DNotes'] } })
    const mentioner = await vault.create({
      title: '下一轮研究问题',
      content: [
        '这份草稿提到了分布式笔记系统设计，但还没有决定。',
        '',
        '[[分布式笔记系统设计#设计|看看]] 已链接。',
        '',
        '`分布式笔记系统设计` 代码不算。'
      ].join('\n')
    })
    const source = await vault.create({
      title: '同步与冲突处理',
      content: [
        'see [[分布式笔记系统设计]] and [[分布式笔记系统设计|别名显示]]',
        '',
        '![[分布式笔记系统设计]]',
        '',
        '别名入口 [[DNotes]]'
      ].join('\n')
    })

    const connections = vault.getConnections(target.id)
    expect(connections).not.toBeNull()
    expect(connections?.outgoing).toHaveLength(1)
    expect(connections?.outgoing[0]).toMatchObject({
      target: '目标B',
      resolvedId: linked.id,
      resolvedTitle: '目标B'
    })
    expect(connections?.backlinks).toHaveLength(5)
    const fromMentioner = connections!.backlinks.filter((item) => item.sourceId === mentioner.id)
    expect(fromMentioner).toHaveLength(1)
    expect(fromMentioner[0]).toMatchObject({
      link: {
        heading: '设计',
        alias: '看看',
        resolvedId: target.id
      }
    })
    expect(fromMentioner[0]?.context).toContain('[[分布式笔记系统设计#设计|看看]]')
    const fromSource = connections!.backlinks.filter((item) => item.sourceId === source.id)
    expect(fromSource).toHaveLength(4)
    expect(fromSource.filter((item) => item.link.embed)).toHaveLength(1)
    expect(fromSource.some((item) => item.link.target === 'DNotes')).toBe(true)

    expect(connections?.unlinkedMentions).toHaveLength(1)
    expect(connections?.unlinkedMentions[0]).toMatchObject({
      sourceId: mentioner.id,
      sourceTitle: '下一轮研究问题'
    })
    expect(connections?.unlinkedMentions[0]?.context).toContain('这份草稿提到了分布式笔记系统设计')
    expect(vault.getConnections('missing-id')).toBeNull()
  })

  it('图谱统计解析度数、未解析目标与标签计数', async () => {
    const target = await vault.create({ title: '图中心', content: '连到 [[尚未创建]]' })
    await vault.update({ id: target.id, properties: { tags: ['研究', '架构'] } })
    const a = await vault.create({ title: '引用甲', content: '[[图中心]]' })
    await vault.update({ id: a.id, properties: { tags: ['手记'] } })
    const b = await vault.create({ title: '引用乙', content: '[[图中心]] 和 [[图中心|再次]]' })
    await vault.create({ title: '孤立页', content: '没有链接' })

    const graph = vault.getGraph()
    expect(graph.nodes).toHaveLength(4)
    expect(graph.nodes.find((node) => node.id === target.id)).toMatchObject({
      inDegree: 3,
      outDegree: 0,
      degree: 3,
      tags: ['研究', '架构']
    })
    expect(graph.nodes.find((node) => node.id === a.id)).toMatchObject({ inDegree: 0, outDegree: 1 })
    expect(graph.nodes.find((node) => node.id === b.id)).toMatchObject({ inDegree: 0, outDegree: 2 })
    expect(graph.edges).toEqual(
      expect.arrayContaining([
        { source: a.id, target: target.id, count: 1 },
        { source: b.id, target: target.id, count: 2 }
      ])
    )
    expect(graph.unresolved).toEqual([{ target: '尚未创建', sources: [target.id], count: 1 }])
    expect(graph.revision).toBe(vault.currentRevision())
    expect(vault.getTagCounts()).toEqual(
      expect.arrayContaining([
        { tag: '研究', count: 1 },
        { tag: '架构', count: 1 },
        { tag: '手记', count: 1 }
      ])
    )
  })

  it('重命名标题后自动回写入链并保留锚点、别名、嵌入与代码原文', async () => {
    const target = await vault.create({ title: '旧标题', content: 'old body' })
    const ref1 = await vault.create({
      title: '引用者一',
      content: '# 引用\n\n见 [[旧标题#小节|显示名]] 与 ![[旧标题]]。\n\n代码 `[[旧标题]]` 不变。'
    })
    const ref2 = await vault.create({
      title: '路径引用',
      content: '[[未分类/旧标题]] 和 [[旧标题|别名]]'
    })
    const caseTarget = await vault.create({ title: 'Foo', content: 'x' })
    const caseRef = await vault.create({ title: '大小写引用', content: '看 [[Foo]]' })

    const renamed = await vault.update({ id: target.id, title: '新标题' })
    expect(renamed.file).toBe('未分类/新标题.md')
    expect(vault.get(ref1.id)?.content).toBe(
      '# 引用\n\n见 [[新标题#小节|显示名]] 与 ![[新标题]]。\n\n代码 `[[旧标题]]` 不变。'
    )
    expect(vault.get(ref2.id)?.content).toBe('[[未分类/新标题]] 和 [[新标题|别名]]')
    const rawRef = await readFile(join(vault.vaultPath(), ref1.file), 'utf8')
    expect(rawRef).toContain('[[新标题#小节|显示名]]')

    await vault.update({ id: caseTarget.id, title: 'foo' })
    expect(vault.get(caseRef.id)?.content).toBe('看 [[foo]]')
  })

  it('移动笔记时只把显式路径入链改到新目录，纯标题入链保持不动', async () => {
    const target = await vault.create({ title: '移动标题', content: '正文', folder: 'A' })
    const ref = await vault.create({
      title: '路径引用者',
      content: '[[A/移动标题]] 和 [[移动标题]]'
    })
    const moved = await vault.move(target.id, 'B')
    expect(moved.file).toBe('B/移动标题.md')
    expect(vault.get(ref.id)?.content).toBe('[[B/移动标题]] 和 [[移动标题]]')
    const connections = vault.getConnections(target.id)
    expect(connections?.backlinks).toHaveLength(2)
  })

  it('全文检索支持 tag/path/folder/title、引号短语、排除、别名与属性，并按相关度排序', async () => {
    const a = await vault.create({
      title: '分布式笔记系统设计',
      folder: '项目',
      content: '# 设计\n\n本地优先与分布式 笔记 系统。\n\nactive 状态。'
    })
    await vault.update({
      id: a.id,
      properties: { tags: ['研究', '研究/方法'], aliases: ['DNotes'], status: 'active' }
    })
    const b = await vault.create({
      title: '周会记录',
      folder: '项目/周会',
      content: '讨论分布式笔记系统的草稿。'
    })
    const c = await vault.create({
      title: '卡片盒笔记法',
      folder: '阅读',
      content: 'zettelkasten 原子笔记'
    })
    await vault.update({ id: c.id, properties: { tags: ['阅读/方法'] } })
    const d = await vault.create({ title: '另一篇', folder: '项目', content: '普通内容' })
    await vault.update({ id: d.id, properties: { tags: ['研究2'] } })

    expect(vault.search('tag:研究').map((hit) => hit.note.id)).toEqual([a.id])
    expect(vault.search('tag:#研究/方法').map((hit) => hit.note.id)).toEqual([a.id])
    expect(vault.search('tag:研究2').map((hit) => hit.note.id)).toEqual([d.id])
    expect(vault.search('title:周会').map((hit) => hit.note.id)).toEqual([b.id])
    expect(vault.search('folder:阅读').map((hit) => hit.note.id)).toEqual([c.id])
    expect(vault.search('path:项目/周会').map((hit) => hit.note.id)).toEqual([b.id])
    expect(vault.search('"分布式 笔记"').map((hit) => hit.note.id)).toEqual([a.id])
    expect(vault.search('DNotes').map((hit) => hit.note.id)).toEqual([a.id])
    expect(vault.search('active').map((hit) => hit.note.id)).toEqual([a.id])
    expect(vault.search('分布式 -草稿').map((hit) => hit.note.id)).toEqual([a.id])
    expect(vault.search('tag:研究 分布式 -草稿').map((hit) => hit.note.id)).toEqual([a.id])

    const ranked = vault.search('分布式')
    expect(ranked[0]?.note.id).toBe(a.id)
    expect(ranked[0]!.score).toBeGreaterThan(ranked[1]!.score)
    expect(vault.search('分布式', 1)).toHaveLength(1)
    expect(vault.search('tag:研究')[0]?.snippet).toBeTruthy()
    expect(vault.search('').length).toBe(0)
  })

  it('历史快照可列出并恢复旧版正文、标题与属性，且当前版本会先入历史可再回退', async () => {
    const note = await vault.create({ title: '历史原文', content: '版本一 #标签一' })
    await vault.update({
      id: note.id,
      properties: { tags: ['旧标签'], aliases: ['旧别名'], status: 'draft' }
    })
    await vault.update({ id: note.id, title: '历史新标题', content: '版本二' })
    const current = await vault.update({ id: note.id, content: '版本三' })
    expect(current.content).toBe('版本三')

    const history = await vault.listHistory(note.id)
    expect(history).toHaveLength(3)
    expect(history.every((item) => /^\d+\.md$/.test(item.file))).toBe(true)
    expect(history.every((item) => item.savedAt > 0 && item.size > 0)).toBe(true)
    expect(history[0]).toMatchObject({ title: '历史新标题' })
    expect(history[0]?.excerpt).toContain('版本二')
    expect(history[0]!.savedAt).toBeGreaterThanOrEqual(history[1]!.savedAt)
    const oldest = history[history.length - 1]!
    expect(oldest.title).toBe('历史原文')
    expect(oldest.excerpt).toContain('版本一')

    const restored = await vault.restoreHistory(note.id, oldest.file)
    expect(restored.title).toBe('历史原文')
    expect(restored.content).toBe('版本一 #标签一')
    expect(restored.properties).toEqual({})
    expect(restored.tags).toEqual(['标签一'])
    expect(restored.file).toBe('未分类/历史原文.md')

    const afterRestore = await vault.listHistory(note.id)
    expect(afterRestore).toHaveLength(4)
    const beforeRestore = afterRestore[0]!
    expect(beforeRestore.title).toBe('历史新标题')
    expect(beforeRestore.excerpt).toContain('版本三')
    const rolledBack = await vault.restoreHistory(note.id, beforeRestore.file)
    expect(rolledBack.title).toBe('历史新标题')
    expect(rolledBack.content).toBe('版本三')
    expect(rolledBack.properties).toMatchObject({
      tags: ['旧标签'],
      aliases: ['旧别名'],
      status: 'draft'
    })

    await expect(vault.restoreHistory(note.id, '../x.md')).rejects.toThrow(/不合法/)
    await expect(vault.restoreHistory(note.id, 'abc.md')).rejects.toThrow(/不合法/)
    await expect(vault.restoreHistory(note.id, '9999999999999.md')).rejects.toThrow(/不存在/)
    await expect(vault.restoreHistory('missing-id', oldest.file)).rejects.toThrow(/笔记不存在/)
  })

  it('恢复历史前若笔记已在外部修改，拒绝覆盖并保留外部版本', async () => {
    const note = await vault.create({ title: '历史冲突', content: '版本零' })
    await vault.update({ id: note.id, content: '版本一' })
    const history = await vault.listHistory(note.id)
    const oldest = history[history.length - 1]!
    const file = join(vault.vaultPath(), note.file)
    const raw = await readFile(file, 'utf8')
    await new Promise((resolve) => setTimeout(resolve, 25))
    await writeFile(file, raw.replace('版本一', '外部编辑器写入'), 'utf8')

    await expect(vault.restoreHistory(note.id, oldest.file)).rejects.toBeInstanceOf(NoteConflictError)
    expect(await readFile(file, 'utf8')).toContain('外部编辑器写入')
    expect(vault.get(note.id)?.content).toBe('外部编辑器写入')
  })

  it('历史快照最多保留最近 20 份', async () => {
    const note = await vault.create({ title: '保留策略', content: 'v0' })
    for (let i = 1; i <= 23; i += 1) {
      await vault.update({ id: note.id, content: `v${i}` })
    }
    const history = await vault.listHistory(note.id)
    expect(history).toHaveLength(20)
    expect(history[0]?.excerpt).toContain('v22')
    expect(history[19]?.excerpt).toContain('v3')
  })
})

function flatten(nodes: NoteFolderNode[]): string[] {
  return nodes.flatMap((node) => [node.path, ...flatten(node.children)])
}