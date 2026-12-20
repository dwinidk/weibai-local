import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NoteVault } from './note-vault'

let dir: string
let vault: NoteVault

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'weibai-resolve-'))
  vault = new NoteVault(dir)
  await vault.init()
})

afterEach(async () => {
  await vault.dispose()
  await rm(dir, { recursive: true, force: true })
})

describe('NoteVault.resolveIdByPath', () => {
  it('能把笔记库内文件的绝对路径映射回笔记 id', async () => {
    const note = await vault.create({ title: '路径映射', content: '正文', folder: '项目/子目录' })
    const absolute = join(vault.vaultPath(), note.file)

    expect(vault.resolveIdByPath(absolute)).toBe(note.id)
    expect(vault.resolveIdByPath(resolve(absolute))).toBe(note.id)
    if (process.platform === 'win32') {
      expect(vault.resolveIdByPath(absolute.toUpperCase())).toBe(note.id)
    }
  })

  it('库外路径与不存在的文件返回 null', async () => {
    await vault.create({ title: '库内', content: '正文' })
    expect(vault.resolveIdByPath(join(dir, 'outside.md'))).toBeNull()
    expect(vault.resolveIdByPath(join(vault.vaultPath(), '不存在.md'))).toBeNull()
  })
})
