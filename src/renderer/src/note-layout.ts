export type NoteLayout = 'browse' | 'inspect' | 'focus'

export interface NoteLayoutConfig {
  readonly id: NoteLayout
  readonly label: string
  readonly action: string
  readonly next: NoteLayout
  readonly columns: 2 | 3 | 4
  readonly announcement: string
}

export const LAYOUT_PREF_KEY = 'weibai.notes.layout'
export const LEGACY_FOCUS_PREF_KEY = 'weibai.notes.focusWriting'
export const DEFAULT_INSPECT_MIN_WIDTH = 1120

export const NOTE_LAYOUTS: Readonly<Record<NoteLayout, NoteLayoutConfig>> = {
  browse: {
    id: 'browse',
    label: '浏览（三栏）',
    action: '展开知识面板',
    next: 'inspect',
    columns: 3,
    announcement: '已切换到浏览布局（三栏）：笔记库、列表与正文。'
  },
  inspect: {
    id: 'inspect',
    label: '知识面板（四栏）',
    action: '进入专注阅读',
    next: 'focus',
    columns: 4,
    announcement: '已切换到知识面板布局（四栏）：知识面板已展开。'
  },
  focus: {
    id: 'focus',
    label: '专注阅读（两栏）',
    action: '返回浏览布局',
    next: 'browse',
    columns: 2,
    announcement: '已切换到专注阅读布局（两栏）：已收起笔记库与列表，文档大纲已展开。'
  }
}

export const LAYOUT_MOTION = {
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
} as const

export interface LayoutPreferenceReader {
  getItem(key: string): string | null
}

export interface LayoutPreferenceWriter {
  setItem(key: string, value: string): void
}

export function isNoteLayout(value: unknown): value is NoteLayout {
  return value === 'browse' || value === 'inspect' || value === 'focus'
}

export function cycleLayout(layout: NoteLayout): NoteLayout {
  return NOTE_LAYOUTS[layout].next
}

export function layoutAriaLabel(layout: NoteLayout): string {
  const config = NOTE_LAYOUTS[layout]
  return `布局：${config.label}。下一步：${config.action}`
}

export function readLayoutPreference(
  storage: LayoutPreferenceReader | null | undefined,
  viewportWidth: number
): NoteLayout {
  try {
    const stored = storage?.getItem(LAYOUT_PREF_KEY)
    if (isNoteLayout(stored)) return stored
    if (storage?.getItem(LEGACY_FOCUS_PREF_KEY) === '1') return 'focus'
  } catch {
    // 隐私模式或存储被禁用时退回默认布局。
  }
  return viewportWidth >= DEFAULT_INSPECT_MIN_WIDTH ? 'inspect' : 'browse'
}

export function saveLayoutPreference(
  storage: LayoutPreferenceWriter | null | undefined,
  layout: NoteLayout
): void {
  try {
    storage?.setItem(LAYOUT_PREF_KEY, layout)
    storage?.setItem(LEGACY_FOCUS_PREF_KEY, layout === 'focus' ? '1' : '0')
  } catch {
    // 存储不可写时布局仍在本次会话生效。
  }
}

/**
 * 新旧居中内容左边界之差。位置没变时返回 null，不启动位移动画；
 * 变化很大时限制在 ±42px，避免阅读位置出现大幅横移。
 */
export function clampLayoutShift(
  previousLeft: number,
  nextLeft: number,
  limit = LAYOUT_MOTION.contentLimitPx
): number | null {
  if (!Number.isFinite(previousLeft) || !Number.isFinite(nextLeft)) return null
  const delta = previousLeft - nextLeft
  if (Math.abs(delta) < 1) return null
  return Math.max(-limit, Math.min(limit, delta))
}
