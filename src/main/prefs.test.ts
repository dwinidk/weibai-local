import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { PrefsStore, isSkin, isThemeMode, resolveTheme, sanitizeSkin, sanitizeTheme } from './prefs'

const dirs: string[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-prefs-'))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('PrefsStore', () => {
  it('默认跟随系统，写入后落盘并可重载', async () => {
    const dir = await tempDir()
    const store = await PrefsStore.create(dir)
    expect(store.get().theme).toBe('system')

    const saved = await store.set({ theme: 'night' })
    expect(saved.theme).toBe('night')

    const raw = JSON.parse(await readFile(join(dir, 'prefs.json'), 'utf8')) as {
      version: number
      theme: string
    }
    expect(raw).toMatchObject({ version: 1, theme: 'night' })

    const reloaded = await PrefsStore.create(dir)
    expect(reloaded.get().theme).toBe('night')
  })

  it('视图偏好默认日视图并持久化', async () => {
    const dir = await tempDir()
    const store = await PrefsStore.create(dir)
    expect(store.get().view).toBe('day')

    const saved = await store.set({ view: 'month' })
    expect(saved.view).toBe('month')

    const reloaded = await PrefsStore.create(dir)
    expect(reloaded.get()).toMatchObject({ view: 'month', theme: 'system' })
    await expect(store.set({ view: 'week' as never })).rejects.toThrow('视图设置不合法')
  })

  it('混合补丁含非法字段时整体不生效', async () => {
    const store = await PrefsStore.create(await tempDir())
    await expect(
      store.set({ theme: 'night', view: 'week' as never })
    ).rejects.toThrow('视图设置不合法')
    expect(store.get().theme).toBe('system')
  })

  it('非法主题被拒绝', async () => {
    const store = await PrefsStore.create(await tempDir())
    await expect(store.set({ theme: 'dusk' as never })).rejects.toThrow('主题设置不合法')
  })

  it('皮肤偏好默认纸张并持久化', async () => {
    const dir = await tempDir()
    const store = await PrefsStore.create(dir)
    expect(store.get().skin).toBe('paper')

    await store.set({ skin: 'mist' })
    const reloaded = await PrefsStore.create(dir)
    expect(reloaded.get().skin).toBe('mist')

    await store.set({ skin: 'fluorite' })
    const reloadedAgain = await PrefsStore.create(dir)
    expect(reloadedAgain.get().skin).toBe('fluorite')
    await expect(store.set({ skin: 'glass' as never })).rejects.toThrow('皮肤设置不合法')
  })

  it('损坏文件回退默认值', async () => {
    const dir = await tempDir()
    await writeFile(join(dir, 'prefs.json'), '{not json')
    const store = await PrefsStore.create(dir)
    expect(store.get().theme).toBe('system')
    expect(store.get().skin).toBe('paper')
  })
})

describe('theme helpers', () => {
  it('校验并归一化主题值', () => {
    expect(isThemeMode('system')).toBe(true)
    expect(isThemeMode('day')).toBe(true)
    expect(isThemeMode('night')).toBe(true)
    expect(isThemeMode('dusk')).toBe(false)
    expect(sanitizeTheme(undefined)).toBe('system')
    expect(sanitizeTheme('night')).toBe('night')
  })

  it('跟随系统时解析为亮/暗', () => {
    expect(resolveTheme('system', false)).toBe('day')
    expect(resolveTheme('system', true)).toBe('night')
    expect(resolveTheme('day', true)).toBe('day')
    expect(resolveTheme('night', false)).toBe('night')
  })
})

describe('skin helpers', () => {
  it('校验并归一化皮肤值', () => {
    expect(isSkin('paper')).toBe(true)
    expect(isSkin('mist')).toBe(true)
    expect(isSkin('fluorite')).toBe(true)
    expect(isSkin('glass')).toBe(false)
    expect(sanitizeSkin(undefined)).toBe('paper')
    expect(sanitizeSkin('mist')).toBe('mist')
    expect(sanitizeSkin('fluorite')).toBe('fluorite')
  })
})