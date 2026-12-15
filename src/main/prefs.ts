import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AppPrefs, HomeView, PrefsPatch, Skin, Theme, ThemeMode } from '../shared/types'
import { atomicWriteJson } from './data/atomic'

const DEFAULT_THEME: ThemeMode = 'system'
const DEFAULT_VIEW: HomeView = 'day'
const DEFAULT_SKIN: Skin = 'paper'

export class PrefsStore {
  private prefs: AppPrefs = { theme: DEFAULT_THEME, view: DEFAULT_VIEW, skin: DEFAULT_SKIN }
  private writeChain: Promise<void> = Promise.resolve()

  private constructor(readonly filePath: string) {}

  static async create(dataDir: string): Promise<PrefsStore> {
    const store = new PrefsStore(join(dataDir, 'prefs.json'))
    await store.load()
    return store
  }

  get(): AppPrefs {
    return { ...this.prefs }
  }

  async set(patch: PrefsPatch): Promise<AppPrefs> {
    if (patch.theme !== undefined) {
      if (!isThemeMode(patch.theme)) throw new Error('主题设置不合法')
      this.prefs = { ...this.prefs, theme: patch.theme }
    }
    if (patch.view !== undefined) {
      if (!isHomeView(patch.view)) throw new Error('视图设置不合法')
      this.prefs = { ...this.prefs, view: patch.view }
    }
    if (patch.skin !== undefined) {
      if (!isSkin(patch.skin)) throw new Error('皮肤设置不合法')
      this.prefs = { ...this.prefs, skin: patch.skin }
    }
    const snapshot = this.get()
    this.writeChain = this.writeChain
      .then(() => atomicWriteJson(this.filePath, { version: 1, ...snapshot }))
      .catch((err: unknown) => {
        console.error('[prefs] 保存偏好失败', err)
      })
    await this.writeChain
    return snapshot
  }

  private async load(): Promise<void> {
    let parsed: unknown
    try {
      parsed = JSON.parse(await readFile(this.filePath, 'utf8'))
    } catch {
      return
    }
    if (typeof parsed !== 'object' || parsed === null) return
    const record = parsed as Record<string, unknown>
    this.prefs.theme = sanitizeTheme(record.theme)
    this.prefs.view = sanitizeView(record.view)
    this.prefs.skin = sanitizeSkin(record.skin)
  }
}

export function isHomeView(value: unknown): value is HomeView {
  return value === 'day' || value === 'month' || value === 'notes'
}

export function sanitizeView(value: unknown): HomeView {
  return isHomeView(value) ? value : DEFAULT_VIEW
}

export function isSkin(value: unknown): value is Skin {
  return value === 'paper' || value === 'mist' || value === 'fluorite'
}

export function sanitizeSkin(value: unknown): Skin {
  return isSkin(value) ? value : DEFAULT_SKIN
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'day' || value === 'night'
}

export function sanitizeTheme(value: unknown): ThemeMode {
  return isThemeMode(value) ? value : DEFAULT_THEME
}

export function resolveTheme(mode: ThemeMode, systemDark: boolean): Theme {
  if (mode === 'system') return systemDark ? 'night' : 'day'
  return mode
}