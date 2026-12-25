import { describe, expect, it } from 'vitest'
import type { NoteGraphPayload } from './notes'
import { buildLocalGraph, filterGraph, fuzzyScore, layoutGraph } from './note-graph'

const graph: NoteGraphPayload = {
  nodes: [
    { id: 'a', title: 'A 笔记', folder: '项目', tags: ['核心'], inDegree: 0, outDegree: 1, degree: 1 },
    { id: 'b', title: 'B 笔记', folder: '项目', tags: ['核心'], inDegree: 1, outDegree: 1, degree: 2 },
    { id: 'c', title: 'C 卡片', folder: '阅读', tags: ['方法'], inDegree: 1, outDegree: 0, degree: 1 },
    { id: 'd', title: 'D 孤立', folder: '阅读', tags: [], inDegree: 0, outDegree: 0, degree: 0 }
  ],
  edges: [
    { source: 'a', target: 'b', count: 1 },
    { source: 'b', target: 'c', count: 2 }
  ],
  unresolved: [
    { target: '未来', sources: ['b'], count: 1 },
    { target: '另一篇', sources: ['c'], count: 1 }
  ],
  tags: [{ tag: '核心', count: 2 }, { tag: '方法', count: 1 }],
  revision: 3
}

describe('buildLocalGraph', () => {
  it('按无向距离截取 1 跳 / 2 跳邻域并过滤未解析链接', () => {
    const one = buildLocalGraph(graph, 'a', 1)
    expect(one.nodes.map((node) => node.id)).toEqual(['a', 'b'])
    expect(one.edges).toEqual([{ source: 'a', target: 'b', count: 1 }])
    expect(one.unresolved).toEqual([{ target: '未来', sources: ['b'], count: 1 }])
    const two = buildLocalGraph(graph, 'a', 2)
    expect(two.nodes.map((node) => node.id)).toEqual(['a', 'b', 'c'])
    expect(two.edges).toHaveLength(2)
  })

  it('焦点不存在或为空时返回完整图', () => {
    expect(buildLocalGraph(graph, null).nodes).toHaveLength(4)
    expect(buildLocalGraph(graph, 'missing').nodes).toHaveLength(4)
  })
})

describe('filterGraph', () => {
  it('过滤孤立节点', () => {
    const result = filterGraph(graph, { mode: 'global', includeOrphans: false, query: '' })
    expect(result.nodes.map((node) => node.id)).toEqual(['a', 'b', 'c'])
  })

  it('搜索保留匹配节点的一跳邻接关系', () => {
    const result = filterGraph(graph, { mode: 'global', includeOrphans: false, query: '卡片' })
    expect(result.nodes.map((node) => node.id)).toEqual(['b', 'c'])
    expect(result.edges).toEqual([{ source: 'b', target: 'c', count: 2 }])
  })

  it('局部模式先截取邻域再过滤标签或标题', () => {
    const local = filterGraph(graph, { mode: 'local', focusId: 'a', depth: 1, includeOrphans: true, query: '课程' })
    expect(local.nodes).toEqual([])
    expect(local.edges).toEqual([])
    expect(local.unresolved).toEqual([])
  })
})

describe('layoutGraph', () => {
  it('对同一输入确定性输出有限坐标并限制在画布内', () => {
    const a = layoutGraph(graph.nodes, graph.edges, { width: 640, height: 420, iterations: 40 })
    const b = layoutGraph(graph.nodes, graph.edges, { width: 640, height: 420, iterations: 40 })
    expect(a).toEqual(b)
    expect(Object.keys(a).sort()).toEqual(['a', 'b', 'c', 'd'])
    for (const point of Object.values(a)) {
      expect(Number.isFinite(point.x)).toBe(true)
      expect(Number.isFinite(point.y)).toBe(true)
      expect(point.x).toBeGreaterThanOrEqual(0)
      expect(point.x).toBeLessThanOrEqual(640)
      expect(point.y).toBeGreaterThanOrEqual(0)
      expect(point.y).toBeLessThanOrEqual(420)
    }
  })

  it('单节点位于画布中心', () => {
    const pos = layoutGraph([graph.nodes[0]!], [], { width: 500, height: 300 })
    expect(pos.a).toEqual({ x: 250, y: 150 })
  })
})

describe('fuzzyScore', () => {
  it('精确、前缀、子串与顺序子序列依次降分，未命中为 0', () => {
    expect(fuzzyScore('', 'anything')).toBe(0)
    const exact = fuzzyScore('Daily notes', 'Daily notes')
    const prefix = fuzzyScore('daily', 'Daily notes')
    const substring = fuzzyScore('notes', 'Daily notes')
    const subseq = fuzzyScore('dn', 'Daily notes')
    expect(exact).toBeGreaterThan(prefix)
    expect(prefix).toBeGreaterThan(substring)
    expect(substring).toBeGreaterThan(subseq)
    expect(subseq).toBeGreaterThan(0)
    expect(fuzzyScore('zzz', 'Daily notes')).toBe(0)
  })
})
