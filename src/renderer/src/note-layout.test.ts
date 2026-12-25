import { describe, expect, it } from 'vitest'
import {
  LAYOUT_MOTION,
  LAYOUT_PREF_KEY,
  LEGACY_FOCUS_PREF_KEY,
  NOTE_LAYOUTS,
  clampLayoutShift,
  cycleLayout,
  layoutAriaLabel,
  readLayoutPreference,
  saveLayoutPreference,
  type NoteLayout
} from './note-layout'

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem(key: string) {
      return values.get(key) ?? null
    },
    setItem(key: string, value: string) {
      values.set(key, value)
    }
  }
}

describe('笔记布局三态循环', () => {
  it('按 浏览三栏 → 知识面板四栏 → 专注阅读两栏 → 浏览三栏 循环', () => {
    const order: NoteLayout[] = ['browse', 'inspect', 'focus']
    for (const layout of order) expect(cycleLayout(layout)).toBe(NOTE_LAYOUTS[layout].next)
    expect(cycleLayout('browse')).toBe('inspect')
    expect(cycleLayout('inspect')).toBe('focus')
    expect(cycleLayout('focus')).toBe('browse')
  })

  it('三态的列数、标签与下一步动作明确且互不重复', () => {
    expect(NOTE_LAYOUTS.browse).toMatchObject({ columns: 3, label: '浏览（三栏）', action: '展开知识面板' })
    expect(NOTE_LAYOUTS.inspect).toMatchObject({ columns: 4, label: '知识面板（四栏）', action: '进入专注阅读' })
    expect(NOTE_LAYOUTS.focus).toMatchObject({ columns: 2, label: '专注阅读（两栏）', action: '返回浏览布局' })
  })

  it('无障碍名称同时说明当前态与下一步', () => {
    expect(layoutAriaLabel('browse')).toContain('浏览（三栏）')
    expect(layoutAriaLabel('browse')).toContain('下一步：展开知识面板')
    expect(layoutAriaLabel('inspect')).toBe('布局：知识面板（四栏）。下一步：进入专注阅读')
    expect(layoutAriaLabel('focus')).toContain('专注阅读（两栏）')
    expect(layoutAriaLabel('focus')).toContain('下一步：返回浏览布局')
  })
})

describe('布局偏好读写', () => {
  it('优先读取新三态偏好，并能从旧专注开关迁移', () => {
    const storage = memoryStorage({ [LAYOUT_PREF_KEY]: 'browse', [LEGACY_FOCUS_PREF_KEY]: '1' })
    expect(readLayoutPreference(storage, 2000)).toBe('browse')
    expect(readLayoutPreference(memoryStorage({ [LEGACY_FOCUS_PREF_KEY]: '1' }), 2000)).toBe('focus')
  })

  it('没有偏好时宽窗口默认知识面板，窄窗口默认浏览；非法值安全回退', () => {
    expect(readLayoutPreference(memoryStorage(), 1600)).toBe('inspect')
    expect(readLayoutPreference(memoryStorage(), 900)).toBe('browse')
    expect(readLayoutPreference(memoryStorage({ [LAYOUT_PREF_KEY]: 'weird' }), 900)).toBe('browse')
    expect(readLayoutPreference(null, 1600)).toBe('inspect')
  })

  it('保存时同步新偏好和旧专注开关，存储异常不抛出', () => {
    const storage = memoryStorage()
    saveLayoutPreference(storage, 'focus')
    expect(storage.values.get(LAYOUT_PREF_KEY)).toBe('focus')
    expect(storage.values.get(LEGACY_FOCUS_PREF_KEY)).toBe('1')
    saveLayoutPreference(storage, 'inspect')
    expect(storage.values.get(LAYOUT_PREF_KEY)).toBe('inspect')
    expect(storage.values.get(LEGACY_FOCUS_PREF_KEY)).toBe('0')
    const broken = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
    expect(readLayoutPreference(broken, 900)).toBe('browse')
    expect(() => saveLayoutPreference(broken, 'focus')).not.toThrow()
  })
})

describe('布局过渡参数', () => {
  it('横向位移限制 ±42px，位置未变不做动画', () => {
    expect(clampLayoutShift(100, 100)).toBeNull()
    expect(clampLayoutShift(100, 100.4)).toBeNull()
    expect(clampLayoutShift(100, 94)).toBe(6)
    expect(clampLayoutShift(0, 180)).toBe(-42)
    expect(clampLayoutShift(260, 0)).toBe(42)
    expect(clampLayoutShift(Number.NaN, 0)).toBeNull()
  })

  it('动画时长与共享缓动符合设计', () => {
    expect(LAYOUT_MOTION).toMatchObject({
      easing: 'cubic-bezier(.2,.75,.25,1)',
      contentMs: 230,
      railMs: 230,
      glyphMs: 170,
      colorMs: 150,
      contentLimitPx: 42,
      railRevealPx: 12,
      railFromOpacity: 0.38,
      glyphFromScale: 0.84,
      glyphFromOpacity: 0.5
    })
  })
})
