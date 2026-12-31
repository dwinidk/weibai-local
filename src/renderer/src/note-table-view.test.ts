/** @vitest-environment happy-dom */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { createTableScrollView } from './note-table-view'

const here = dirname(fileURLToPath(import.meta.url))
const fakeTypes = new Map<string, { name: string }>()
const fakeNode = (name: string): ProseNode => {
  let type = fakeTypes.get(name)
  if (!type) {
    type = { name }
    fakeTypes.set(name, type)
  }
  return { type } as unknown as ProseNode
}

describe('阅读态表格滚动容器', () => {
  it('只包一层滚动壳并保留 tbody 作为编辑内容容器', () => {
    const view = createTableScrollView(fakeNode('table'))
    const wrapper = view.dom as HTMLElement
    expect(wrapper.className).toBe('nm-table-scroll')
    const table = wrapper.querySelector(':scope > table')
    expect(table).not.toBeNull()
    const tbody = table?.querySelector(':scope > tbody')
    expect(tbody).not.toBeNull()
    expect(view.contentDOM).toBe(tbody)
    expect(wrapper.querySelectorAll('table')).toHaveLength(1)
    expect(wrapper.querySelectorAll('tbody')).toHaveLength(1)
  })

  it('同类型节点复用视图，异类型交回 ProseMirror 重建', () => {
    const view = createTableScrollView(fakeNode('table'))
    const update = view.update as (node: ProseNode) => boolean
    expect(update(fakeNode('table'))).toBe(true)
    expect(update(fakeNode('paragraph'))).toBe(false)
  })

  it('NoteEditor 为 GFM table 节点接入该视图', () => {
    const source = readFileSync(join(here, 'NoteEditor.tsx'), 'utf8')
    expect(source).toContain("import { createTableScrollView } from './note-table-view'")
    expect(source).toContain('table: (node) => createTableScrollView(node)')
  })
})
