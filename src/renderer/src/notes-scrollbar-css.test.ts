import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(join(here, 'notes-scrollbar.css'), 'utf8').replace(/\r\n?/g, '\n')
const read = (file: string) => readFileSync(join(here, file), 'utf8').replace(/\r\n?/g, '\n')

describe('notes scrollbar delivery spec', () => {
  it('四栏静止色与交互色使用指定 Token，无渐变、阴影、动画或延时', () => {
    expect(css).toContain('--note-scrollbar-vault: #39443630;')
    expect(css).toContain('--note-scrollbar-list: #39443642;')
    expect(css).toContain('--note-scrollbar-body: #39443650;')
    expect(css).toContain('--note-scrollbar-panel: #39443630;')
    expect(css).toContain('--note-scrollbar-hover: #717C6D;')
    expect(css).toContain('--note-scrollbar-thumb-hover: #5E6A59;')
    expect(css).toContain('--note-scrollbar-thumb-active: #4C5848;')
    expect(css).not.toMatch(/gradient\(/i)
    expect(css).not.toMatch(/box-shadow/i)
    expect(css).not.toMatch(/transition|animation/i)
  })

  it('原生 14px 滚动条 + 透明边框 paint width：4px / 正文 6px，圆角 999px 上下留 5px', () => {
    expect(css).toContain('scrollbar-width: thin;')
    expect(css).toContain('scrollbar-color: var(--note-scrollbar-current) transparent;')
    expect(css).toContain('::-webkit-scrollbar {')
    expect(css).toContain('width: 14px;')
    expect(css).toContain('::-webkit-scrollbar-track {')
    expect(css).toContain('background: transparent;')
    expect(css).toContain('::-webkit-scrollbar-button {')
    expect(css).toContain('display: none;')
    expect(css).toContain('--scroll-inset: 5px;')
    expect(css).toContain('--scroll-inset: 4px;')
    expect(css).toContain('border: var(--scroll-inset, 5px) solid transparent;')
    expect(css).toContain('border-block-width: 5px;')
    expect(css).toContain('border-radius: 999px;')
    expect(css).toContain('background: var(--note-scrollbar-current) padding-box;')
  })

  it('仅当前栏 hover / focus-within 加深，滑块直接悬停与拖动再加深；正文对称预留滚动槽', () => {
    expect(css).toContain('.note-scrollbar-column:hover .note-scrollbar,')
    expect(css).toContain('.note-scrollbar-column:focus-within .note-scrollbar {')
    expect(css).toContain('--note-scrollbar-current: var(--note-scrollbar-hover);')
    expect(css).toContain('.note-scrollbar::-webkit-scrollbar-thumb:hover {')
    expect(css).toContain('background-color: var(--note-scrollbar-thumb-hover);')
    expect(css).toContain('.note-scrollbar::-webkit-scrollbar-thumb:active {')
    expect(css).toContain('background-color: var(--note-scrollbar-thumb-active);')
    expect(css).toContain('scrollbar-gutter: stable both-edges;')
  })

  it('高对比度模式交还原生滚动条', () => {
    expect(css).toContain('@supports selector(::-webkit-scrollbar)')
    expect(css).toContain('@media (forced-colors: none)')
    expect(css).toContain('@media (forced-colors: active)')
    expect(css).toContain('scrollbar-color: auto;')
    expect(css).toContain('scrollbar-width: auto;')
  })

  it('四栏、窄列表、详情列表、知识面板与专注大纲均接入对应参数', () => {
    const manager = read('NotesManager.tsx')
    expect(manager).toContain('className="nm-sidebar note-scrollbar-column"')
    expect(manager).toContain('className="nm-folder-list note-scrollbar note-scrollbar--vault"')
    expect(manager).toContain('className="nm-list note-scrollbar-column"')
    expect(manager.match(/className="nm-list__scroll note-scrollbar note-scrollbar--list"/g)).toHaveLength(2)
    expect(manager).toContain('className="nm-main note-scrollbar-column"')
    expect(manager).toContain('className="note-editor__lite-input note-scrollbar note-scrollbar--body"')
    expect(manager).toContain('nm-outline note-scrollbar-column')
    expect(read('NoteEditor.tsx')).toContain('className="note-editor__surface note-scrollbar note-scrollbar--body"')
    expect(read('NoteOutline.tsx')).toContain('className="nm-outline__list note-scrollbar note-scrollbar--panel"')
    expect(read('NoteInspector.tsx')).toContain('className="nm-inspector__body note-scrollbar note-scrollbar--panel"')
    const tile = read('NotesView.tsx')
    expect(tile).toContain('className="notes-view note-scrollbar-column"')
    expect(tile).toContain('className="notes-view__scroll note-scrollbar note-scrollbar--list"')
    expect(read('main.tsx')).toContain("import './notes-scrollbar.css'")
  })

  it('旧的各栏临时滚动条颜色已移除，由统一规则接管', () => {
    expect(read('styles.css')).not.toContain('scrollbar-color: var(--notes-border) transparent;')
    expect(read('styles.css')).not.toContain('scrollbar-color: var(--notes-outline-border) transparent;')
    expect(read('notes-knowledge.css')).not.toContain('scrollbar-color: var(--notes-outline-border) transparent;')
  })
})
