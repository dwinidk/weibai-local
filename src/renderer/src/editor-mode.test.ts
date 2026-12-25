import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveEditorMode, toggleSourceNoteId } from './editor-mode'

const here = dirname(fileURLToPath(import.meta.url))
const manager = readFileSync(join(here, 'NotesManager.tsx'), 'utf8')
const styles = readFileSync(join(here, 'styles.css'), 'utf8')

describe('explicit Markdown source mode', () => {
  it('defaults every note to rich reading/editing typography', () => {
    expect(resolveEditorMode('note-a', null)).toBe('rich')
    expect(resolveEditorMode(null, 'note-a')).toBe('rich')
  })

  it('enters source mode only for the note explicitly selected by the user', () => {
    expect(resolveEditorMode('note-a', 'note-a')).toBe('source')
    expect(resolveEditorMode('note-b', 'note-a')).toBe('rich')
  })

  it('toggles the current note in and out without affecting other notes', () => {
    expect(toggleSourceNoteId('note-a', null)).toBe('note-a')
    expect(toggleSourceNoteId('note-a', 'note-a')).toBeNull()
    expect(toggleSourceNoteId('note-b', 'note-a')).toBe('note-b')
  })
})

describe('explicit source-mode UI wiring', () => {
  it('不再按文档体积自动退化为等宽编辑，只由显式源码按钮切换', () => {
    expect(manager).not.toContain('LARGE_NOTE_LITE_CHARS')
    expect(manager).not.toContain('liteEditorActive')
    expect(manager).not.toContain('readDeviceProfile')
    expect(manager).toContain('resolveEditorMode(selected?.id ?? null, sourceModeNoteId)')
    expect(manager).toContain('aria-label={sourceModeActive ? \'退出 Markdown 源码模式\' : \'进入 Markdown 源码模式\'}')
    expect(manager).toContain('Markdown 源码模式')
    expect(manager).toContain('返回纸面排版')
    expect(manager).toContain('toEditorMarkdown(draftContent, selected)')
  })

  it('源码模式整篇使用本地 IBM Plex Mono，退出后回到正文排版 Token', () => {
    expect(styles).toContain('font-family: var(--reading-code-font, var(--font-mono));')
    expect(styles).toContain('color: var(--reading-body, var(--notes-ink));')
  })
})
