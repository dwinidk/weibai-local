import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import type { NodeView } from '@milkdown/kit/prose/view'

/**
 * 表格节点外包一层横向滚动容器。
 * 只增加一个轻量 DOM 壳，不改表格 schema 与 Markdown 结构：
 * 窄表铺满正文栏，宽表只在表格区域横向滚动，不撑破正文阅读栏。
 */
export function createTableScrollView(node: ProseNode): NodeView {
  const wrapper = document.createElement('div')
  wrapper.className = 'nm-table-scroll'
  const table = document.createElement('table')
  const tbody = document.createElement('tbody')
  table.appendChild(tbody)
  wrapper.appendChild(table)
  return {
    dom: wrapper,
    contentDOM: tbody,
    update(nextNode) {
      return nextNode.type === node.type
    }
  }
}
