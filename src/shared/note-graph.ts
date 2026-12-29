import type { NoteGraphEdge, NoteGraphNode, NoteGraphPayload } from './notes'

export interface GraphFilterOptions {
  mode: 'global' | 'local'
  focusId?: string | null
  depth?: number
  includeOrphans?: boolean
  query?: string
}

export interface GraphLayoutOptions {
  width: number
  height: number
  iterations?: number
}

/** 传给图谱排版 Worker 的完整输入；坐标规则只在 layoutGraph 一处实现。 */
export interface GraphLayoutTask {
  requestId: number
  nodes: NoteGraphNode[]
  edges: NoteGraphEdge[]
  options: GraphLayoutOptions
}

export interface GraphLayoutTaskResult {
  requestId: number
  positions: Record<string, GraphPoint>
}

export interface GraphPoint {
  x: number
  y: number
}

export function buildLocalGraph(
  graph: NoteGraphPayload,
  focusId: string | null,
  depth = 1
): NoteGraphPayload {
  if (!focusId || !graph.nodes.some((node) => node.id === focusId)) return graph
  const adjacency = new Map<string, Set<string>>()
  for (const node of graph.nodes) adjacency.set(node.id, new Set())
  for (const edge of graph.edges) {
    if (!adjacency.has(edge.source) || !adjacency.has(edge.target)) continue
    adjacency.get(edge.source)!.add(edge.target)
    adjacency.get(edge.target)!.add(edge.source)
  }
  const maxDepth = Math.max(1, Math.min(3, Math.trunc(depth)))
  const distances = new Map<string, number>([[focusId, 0]])
  const queue = [focusId]
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor]!
    const distance = distances.get(current) ?? 0
    if (distance >= maxDepth) continue
    for (const next of adjacency.get(current) ?? []) {
      if (distances.has(next)) continue
      distances.set(next, distance + 1)
      queue.push(next)
    }
  }
  const nodes = graph.nodes.filter((node) => distances.has(node.id))
  const edges = graph.edges.filter((edge) => distances.has(edge.source) && distances.has(edge.target))
  const unresolved = graph.unresolved
    .map((item) => ({
      ...item,
      sources: item.sources.filter((source) => distances.has(source))
    }))
    .filter((item) => item.sources.length > 0)
  return { ...graph, nodes, edges, unresolved }
}

export function filterGraph(
  graph: NoteGraphPayload,
  options: GraphFilterOptions
): NoteGraphPayload {
  const base =
    options.mode === 'local' && options.focusId
      ? buildLocalGraph(graph, options.focusId, options.depth ?? 1)
      : graph
  const touched = new Set<string>()
  for (const edge of base.edges) {
    touched.add(edge.source)
    touched.add(edge.target)
  }
  let nodes = options.includeOrphans === false
    ? base.nodes.filter((node) => touched.has(node.id))
    : [...base.nodes]
  let edges = [...base.edges]
  let unresolved = [...base.unresolved]

  const query = options.query?.trim().toLowerCase() ?? ''
  if (query) {
    const matched = new Set(
      nodes
        .filter((node) =>
          `${node.title}\n${node.folder}\n${node.tags.join('\n')}`.toLowerCase().includes(query)
        )
        .map((node) => node.id)
    )
    const kept = new Set(matched)
    for (const edge of edges) {
      if (matched.has(edge.source)) kept.add(edge.target)
      if (matched.has(edge.target)) kept.add(edge.source)
    }
    nodes = nodes.filter((node) => kept.has(node.id))
  }
  const nodeIds = new Set(nodes.map((node) => node.id))
  edges = edges.filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
  unresolved = unresolved
    .map((item) => ({ ...item, sources: item.sources.filter((source) => nodeIds.has(source)) }))
    .filter((item) => item.sources.length > 0)
  return { ...base, nodes, edges, unresolved }
}

export function layoutGraph(
  nodes: readonly NoteGraphNode[],
  edges: readonly NoteGraphEdge[],
  options: GraphLayoutOptions
): Record<string, GraphPoint> {
  const width = Math.max(80, options.width)
  const height = Math.max(80, options.height)
  const count = nodes.length
  const result: Record<string, GraphPoint> = {}
  if (count === 0) return result
  const centerX = width / 2
  const centerY = height / 2
  if (count === 1) {
    result[nodes[0]!.id] = { x: centerX, y: centerY }
    return result
  }
  const marginX = Math.min(96, Math.max(24, width * 0.16))
  const marginY = Math.min(96, Math.max(24, height * 0.16))
  const xs = new Float64Array(count)
  const ys = new Float64Array(count)
  const indexById = new Map<string, number>()
  for (let i = 0; i < count; i += 1) {
    const node = nodes[i]!
    indexById.set(node.id, i)
    const angle = (i / count) * Math.PI * 2 + (seededUnit(`${node.id}:a`) - 0.5) * 0.55
    const radius = Math.min(width, height) * (0.2 + seededUnit(`${node.id}:r`) * 0.16)
    xs[i] = clamp(centerX + Math.cos(angle) * radius * 1.16, marginX, width - marginX)
    ys[i] = clamp(centerY + Math.sin(angle) * radius * 0.9, marginY, height - marginY)
  }
  const validEdges: Array<[number, number]> = []
  for (const edge of edges) {
    const source = indexById.get(edge.source)
    const target = indexById.get(edge.target)
    if (source === undefined || target === undefined || source === target) continue
    validEdges.push([source, target])
  }
  const iterations = Math.max(1, Math.trunc(options.iterations ?? 140))
  const area = width * height
  const k = Math.sqrt(area / count) * 0.62
  const dx = new Float64Array(count)
  const dy = new Float64Array(count)

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    dx.fill(0)
    dy.fill(0)
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        let vx = xs[i]! - xs[j]!
        let vy = ys[i]! - ys[j]!
        let distance = Math.hypot(vx, vy)
        if (distance < 0.01) {
          vx = seededUnit(`${nodes[i]!.id}:${nodes[j]!.id}`) - 0.5
          vy = seededUnit(`${nodes[j]!.id}:${nodes[i]!.id}`) - 0.5
          distance = Math.max(0.01, Math.hypot(vx, vy))
        }
        const force = (k * k) / distance
        const fx = (vx / distance) * force
        const fy = (vy / distance) * force
        dx[i]! += fx
        dy[i]! += fy
        dx[j]! -= fx
        dy[j]! -= fy
      }
    }
    for (const [source, target] of validEdges) {
      let vx = xs[source]! - xs[target]!
      let vy = ys[source]! - ys[target]!
      let distance = Math.hypot(vx, vy)
      if (distance < 0.01) {
        vx = 0.01
        vy = 0.01
        distance = Math.hypot(vx, vy)
      }
      const force = ((distance * distance) / k) * 0.12
      const fx = (vx / distance) * force
      const fy = (vy / distance) * force
      dx[source]! -= fx
      dy[source]! -= fy
      dx[target]! += fx
      dy[target]! += fy
    }
    const gravity = 0.035
    for (let i = 0; i < count; i += 1) {
      dx[i]! += (centerX - xs[i]!) * gravity
      dy[i]! += (centerY - ys[i]!) * gravity
    }
    const temperature = Math.max(1, Math.max(width, height) * 0.11 * (1 - iteration / iterations))
    for (let i = 0; i < count; i += 1) {
      const length = Math.hypot(dx[i]!, dy[i]!)
      if (length > 0.0001) {
        const step = Math.min(length, temperature)
        xs[i] = clamp(xs[i]! + (dx[i]! / length) * step, marginX, width - marginX)
        ys[i] = clamp(ys[i]! + (dy[i]! / length) * step, marginY, height - marginY)
      }
      result[nodes[i]!.id] = { x: xs[i]!, y: ys[i]! }
    }
  }
  for (let i = 0; i < count; i += 1) result[nodes[i]!.id] = { x: xs[i]!, y: ys[i]! }
  return result
}

export function fuzzyScore(query: string, text: string): number {
  const needle = query.trim().toLowerCase()
  const haystack = text.trim().toLowerCase()
  if (!needle || !haystack) return 0
  if (haystack === needle) return 1000
  if (haystack.startsWith(needle)) return 760 - Math.min(100, haystack.length - needle.length)
  const substring = haystack.indexOf(needle)
  if (substring >= 0) return 560 - Math.min(120, substring * 4)
  let cursor = 0
  let score = 0
  let streak = 0
  let lastMatch = -2
  for (const char of needle) {
    let found = -1
    for (let i = cursor; i < haystack.length; i += 1) {
      if (haystack[i] === char) {
        found = i
        break
      }
    }
    if (found < 0) return 0
    if (found === lastMatch + 1) {
      streak += 1
      score += 10 + streak * 8
    } else {
      streak = 0
      score += 10
    }
    if (found === 0 || /[\s/_-]/.test(haystack[found - 1] ?? '')) score += 12
    lastMatch = found
    cursor = found + 1
  }
  return Math.max(1, score - Math.max(0, haystack.length - needle.length) * 0.2)
}

function seededUnit(seed: string): number {
  let hash = 2166136261
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return ((hash >>> 0) % 100003) / 100003
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return (min + max) / 2
  return Math.min(max, Math.max(min, value))
}
