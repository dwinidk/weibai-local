import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent
} from 'react'
import type { NoteGraphNode, NoteGraphPayload } from '../../shared/notes'
import {
  filterGraph,
  layoutGraph,
  type GraphLayoutTask,
  type GraphLayoutTaskResult,
  type GraphPoint
} from '../../shared/note-graph'

/** 小图继续同步排版（无额外启动成本）；超过阈值后把同样的纯函数交给专用 Worker。 */
export const GRAPH_LAYOUT_WORKER_MIN_NODES = 80
const GRAPH_LAYOUT_ITERATIONS = 120

export interface NoteGraphProps {
  graph: NoteGraphPayload | null
  loading: boolean
  focusId: string | null
  onOpenNote(id: string): void
  onClose(): void
}

type GraphMode = 'global' | 'local'

export default function NoteGraph({ graph, loading, focusId, onOpenNote, onClose }: NoteGraphProps) {
  const [mode, setMode] = useState<GraphMode>('global')
  const [query, setQuery] = useState('')
  const [includeOrphans, setIncludeOrphans] = useState(true)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [size, setSize] = useState({ width: 860, height: 620 })
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null)

  useEffect(() => {
    setHoverId(null)
  }, [focusId])

  useEffect(() => {
    const element = canvasRef.current
    if (!element) return
    const measure = (): void => {
      const rect = element.getBoundingClientRect()
      if (rect.width < 10 || rect.height < 10) return
      setSize((prev) =>
        Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
          ? prev
          : { width: Math.round(rect.width), height: Math.round(rect.height) }
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const filtered = useMemo(() => {
    if (!graph) return null
    return filterGraph(graph, {
      mode,
      focusId: mode === 'local' ? focusId : null,
      depth: 1,
      includeOrphans,
      query
    })
  }, [graph, mode, focusId, includeOrphans, query])

  const nodes = useMemo(() => filtered?.nodes ?? [], [filtered])
  const edges = useMemo(() => filtered?.edges ?? [], [filtered])
  const [workerPositions, setWorkerPositions] = useState<Record<string, GraphPoint>>({})
  const [layoutPending, setLayoutPending] = useState(false)
  const layoutWorkerRef = useRef<Worker | null>(null)
  const layoutInFlightRef = useRef(false)
  const layoutLatestSeqRef = useRef(0)
  const layoutPendingTaskRef = useRef<GraphLayoutTask | null>(null)
  const layoutLatestTaskRef = useRef<GraphLayoutTask | null>(null)

  // 小图同步重排，保持原有交互帧路径；大图直接复用上一次可用坐标，后台计算完成后再整体替换。
  const directPositions = useMemo(() => {
    if (typeof Worker !== 'undefined' && nodes.length >= GRAPH_LAYOUT_WORKER_MIN_NODES) return null
    return layoutGraph(nodes, edges, {
      width: size.width,
      height: size.height,
      iterations: GRAPH_LAYOUT_ITERATIONS
    })
  }, [nodes, edges, size.width, size.height])
  const positions = directPositions ?? workerPositions
  const hasUsablePositions = nodes.some((node) => positions[node.id] !== undefined)
  const showLayoutPlaceholder = directPositions === null && !hasUsablePositions

  function fallbackFromWorkerError(): void {
    const task = layoutLatestTaskRef.current
    layoutWorkerRef.current?.terminate()
    layoutWorkerRef.current = null
    layoutInFlightRef.current = false
    layoutPendingTaskRef.current = null
    if (!task || task.requestId !== layoutLatestSeqRef.current) return
    setWorkerPositions(layoutGraph(task.nodes, task.edges, task.options))
    setLayoutPending(false)
  }

  function dispatchLayoutTask(task: GraphLayoutTask): void {
    if (!layoutWorkerRef.current) {
      try {
        const worker = new Worker(new URL('./note-graph.worker.ts', import.meta.url), {
          type: 'module'
        })
        worker.onmessage = (event: MessageEvent<GraphLayoutTaskResult>) => {
          const result = event.data
          layoutInFlightRef.current = false
          if (result.requestId === layoutLatestSeqRef.current) {
            setWorkerPositions(result.positions)
            setLayoutPending(false)
          }
          const pending = layoutPendingTaskRef.current
          layoutPendingTaskRef.current = null
          if (pending && pending.requestId === layoutLatestSeqRef.current) {
            dispatchLayoutTask(pending)
          }
        }
        worker.onerror = () => {
          fallbackFromWorkerError()
        }
        layoutWorkerRef.current = worker
      } catch {
        fallbackFromWorkerError()
        return
      }
    }
    layoutInFlightRef.current = true
    try {
      layoutWorkerRef.current.postMessage(task)
    } catch {
      fallbackFromWorkerError()
    }
  }

  useEffect(() => {
    const seq = ++layoutLatestSeqRef.current
    if (directPositions !== null) {
      // 回到小图或卸载前停止旧 Worker 任务，不留下无人消费的积压计算。
      if (layoutWorkerRef.current) {
        layoutWorkerRef.current.terminate()
        layoutWorkerRef.current = null
      }
      layoutInFlightRef.current = false
      layoutPendingTaskRef.current = null
      layoutLatestTaskRef.current = null
      setLayoutPending(false)
      return
    }
    const task: GraphLayoutTask = {
      requestId: seq,
      nodes,
      edges,
      options: { width: size.width, height: size.height, iterations: GRAPH_LAYOUT_ITERATIONS }
    }
    layoutLatestTaskRef.current = task
    setLayoutPending(true)
    if (layoutInFlightRef.current) {
      // 只有一个进行中 + 一个最新待处理；后续尺寸/筛选变化覆盖旧等待项，避免积压。
      layoutPendingTaskRef.current = task
      return
    }
    dispatchLayoutTask(task)
  }, [directPositions, nodes, edges, size.width, size.height])

  useEffect(() => {
    return () => {
      layoutWorkerRef.current?.terminate()
      layoutWorkerRef.current = null
      layoutInFlightRef.current = false
      layoutPendingTaskRef.current = null
      layoutLatestTaskRef.current = null
    }
  }, [])

  const activeId = hoverId ?? focusId
  const neighbors = useMemo(() => {
    const set = new Set<string>()
    if (!activeId) return set
    for (const edge of edges) {
      if (edge.source === activeId) set.add(edge.target)
      if (edge.target === activeId) set.add(edge.source)
    }
    return set
  }, [activeId, edges])

  const focusNode = graph?.nodes.find((node) => node.id === focusId) ?? null
  const previewNode =
    (hoverId ? filtered?.nodes.find((node) => node.id === hoverId) : null) ??
    focusNode ??
    nodes[0] ??
    null
  const references = edges.reduce((total, edge) => total + edge.count, 0)

  function zoomBy(factor: number): void {
    const next = clamp(zoom * factor, 0.55, 2.2)
    if (Math.abs(next - zoom) < 0.001) return
    const ratio = next / zoom
    setPan((prev) => ({
      x: size.width / 2 - (size.width / 2 - prev.x) * ratio,
      y: size.height / 2 - (size.height / 2 - prev.y) * ratio
    }))
    setZoom(next)
  }

  function resetView(): void {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  function handleWheel(event: ReactWheelEvent<SVGSVGElement>): void {
    event.preventDefault()
    zoomBy(event.deltaY < 0 ? 1.1 : 0.9)
  }

  function handlePointerDown(event: ReactPointerEvent<SVGSVGElement>): void {
    if (event.button !== 0) return
    const target = event.target as Element | null
    if (target?.closest('.nm-graph__node-group')) return
    dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>): void {
    const drag = dragRef.current
    if (!drag) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true
    if (drag.moved) setPan({ x: drag.panX + dx, y: drag.panY + dy })
  }

  function handlePointerUp(event: ReactPointerEvent<SVGSVGElement>): void {
    if (!dragRef.current) return
    dragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // 指针已释放时忽略。
    }
  }

  return (
    <div className="nm-graph" aria-busy={layoutPending || undefined}>
      <header className="nm-graph__head">
        <div className="nm-graph__title-wrap">
          <span className="nm-graph__eyebrow">KNOWLEDGE MAP</span>
          <h2 className="nm-graph__title">关系图谱</h2>
        </div>
        <div className="nm-graph__head-actions">
          <span className="nm-graph__stats">
            {layoutPending ? '正在排列图谱… · ' : ''}{nodes.length} 个节点 · {references} 条引用
          </span>
          <button type="button" className="nm-graph__back" onClick={onClose}>
            返回笔记
          </button>
        </div>
      </header>

      <div className="nm-graph__body">
        <div className="nm-graph__canvas" ref={canvasRef}>
          {loading && !graph ? (
            <div className="nm-graph__empty">正在整理笔记关系…</div>
          ) : !graph ? (
            <div className="nm-graph__empty">
              <strong>图谱暂不可用</strong>
              <span>请关闭后重新打开关系图谱。</span>
            </div>
          ) : nodes.length === 0 ? (
            <div className="nm-graph__empty">
              <strong>{query.trim() ? '没有匹配的笔记' : '这里还没有可显示的连接'}</strong>
              <span>
                {query.trim()
                  ? '试试其他关键词，或切换到全库视图。'
                  : mode === 'local'
                    ? '当前笔记没有直接关联。打开“显示孤立笔记”或切换到全库。'
                    : '在正文里写下 [[另一篇笔记]]，连接会出现在这里。'}
              </span>
            </div>
          ) : showLayoutPlaceholder ? (
            <div className="nm-graph__empty" role="status">正在排列图谱…</div>
          ) : (
            <svg
              className="nm-graph__svg"
              viewBox={`0 0 ${size.width} ${size.height}`}
              role="img"
              aria-label="笔记关系图谱"
              onWheel={handleWheel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
                {edges.map((edge, index) => {
                  const source = positions[edge.source]
                  const target = positions[edge.target]
                  if (!source || !target) return null
                  const active = activeId !== null && (edge.source === activeId || edge.target === activeId)
                  const dimmed = activeId !== null && !active
                  return (
                    <line
                      key={`${edge.source}-${edge.target}-${index}`}
                      x1={source.x}
                      y1={source.y}
                      x2={target.x}
                      y2={target.y}
                      vectorEffect="non-scaling-stroke"
                      strokeWidth={1 + Math.min(1.8, Math.max(0, edge.count - 1) * 0.5)}
                      className={`nm-graph__edge${active ? ' is-active' : ''}${dimmed ? ' is-dimmed' : ''}`}
                    />
                  )
                })}
                {nodes.map((node) => {
                  const point = positions[node.id]
                  if (!point) return null
                  const radius = nodeRadius(node, node.id === focusId)
                  const active = node.id === activeId
                  const neighbor = neighbors.has(node.id)
                  const dimmed = activeId !== null && !active && !neighbor
                  return (
                    <g
                      key={node.id}
                      className={`nm-graph__node-group${active ? ' is-active' : ''}${neighbor ? ' is-neighbor' : ''}${dimmed ? ' is-dimmed' : ''}${node.id === focusId ? ' is-focus' : ''}`}
                      transform={`translate(${point.x} ${point.y})`}
                      tabIndex={0}
                      role="button"
                      aria-label={`打开笔记 ${node.title}`}
                      onMouseEnter={() => setHoverId(node.id)}
                      onMouseLeave={() => setHoverId((current) => (current === node.id ? null : current))}
                      onFocus={() => setHoverId(node.id)}
                      onBlur={() => setHoverId((current) => (current === node.id ? null : current))}
                      onClick={() => onOpenNote(node.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          onOpenNote(node.id)
                        }
                      }}
                    >
                      {node.id === focusId && <circle r={radius + 4} className="nm-graph__node-ring" />}
                      <circle r={radius} className="nm-graph__node" />
                      <text y={radius + 17} textAnchor="middle" className="nm-graph__label">
                        {shorten(node.title, 16)}
                      </text>
                      <title>{`${node.title}\n${node.folder || '根目录'}${node.tags.length ? ` · ${node.tags.map((tag) => `#${tag}`).join(' ')}` : ''}`}</title>
                    </g>
                  )
                })}
              </g>
            </svg>
          )}

          {graph && nodes.length > 0 && (
            <div className="nm-graph__zoom" role="group" aria-label="图谱缩放">
              <button type="button" aria-label="缩小图谱" onClick={() => zoomBy(0.9)}>−</button>
              <span>{Math.round(zoom * 100)}%</span>
              <button type="button" aria-label="放大图谱" onClick={() => zoomBy(1.1)}>＋</button>
              <button type="button" aria-label="重置视图" title="重置视图" onClick={resetView}>⌖</button>
            </div>
          )}

          {graph && nodes.length > 0 && (
            <div className="nm-graph__legend" aria-hidden="true">
              <span><i className="is-focus" />当前笔记</span>
              <span><i />直接关联</span>
            </div>
          )}
        </div>

        <aside className="nm-graph__side" aria-label="浏览关系">
          <div className="nm-graph__side-head">
            <span>浏览关系</span>
            <small>RELATIONS</small>
          </div>
          <label className="nm-graph__search">
            <span className="nm-sr-only">搜索图谱笔记</span>
            <input
              type="search"
              value={query}
              placeholder="搜索标题、文件夹或标签"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="nm-graph__modes" role="group" aria-label="图谱范围">
            <button
              type="button"
              className={mode === 'global' ? 'is-active' : ''}
              aria-pressed={mode === 'global'}
              onClick={() => setMode('global')}
            >
              全库
            </button>
            <button
              type="button"
              className={mode === 'local' ? 'is-active' : ''}
              aria-pressed={mode === 'local'}
              disabled={!focusId}
              title={focusId ? '只显示当前笔记及直接邻居' : '请先打开一篇笔记'}
              onClick={() => setMode('local')}
            >
              局部
            </button>
          </div>
          <label className="nm-graph__toggle">
            <input
              type="checkbox"
              checked={includeOrphans}
              onChange={(event) => setIncludeOrphans(event.target.checked)}
            />
            <span>显示孤立笔记</span>
          </label>
          <div className="nm-graph__current">
            <span className="nm-graph__current-label">{hoverId ? '悬停预览' : '当前节点'}</span>
            {previewNode ? (
              <>
                <strong>{previewNode.title}</strong>
                <span className="nm-graph__current-meta">
                  {previewNode.folder || '根目录'}
                  {previewNode.tags.length > 0 ? ` · ${previewNode.tags.map((tag) => `#${tag}`).join(' ')}` : ''}
                </span>
                <span className="nm-graph__degrees">
                  入链 {previewNode.inDegree} · 出链 {previewNode.outDegree}
                </span>
                <button type="button" className="nm-graph__open" onClick={() => onOpenNote(previewNode.id)}>
                  打开笔记 →
                </button>
              </>
            ) : (
              <span className="nm-graph__current-meta">未选择节点</span>
            )}
          </div>
          {filtered && filtered.unresolved.length > 0 && (
            <div className="nm-graph__unresolved-note">
              <span>未创建目标</span>
              <strong>{filtered.unresolved.length} 个</strong>
            </div>
          )}
        </aside>
      </div>

      <footer className="nm-graph__foot">
        <span>WEIBAI / KNOWLEDGE WORKSPACE</span>
        <span>本机解析 · 不上传 · 不跨设备保存</span>
      </footer>
    </div>
  )
}

function nodeRadius(node: NoteGraphNode, focused: boolean): number {
  return 7 + Math.min(9, node.inDegree * 1.55 + node.outDegree * 0.35 + (focused ? 2 : 0))
}

function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
