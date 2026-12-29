/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NoteGraphEdge, NoteGraphNode, NoteGraphPayload } from '../../shared/notes'
import { layoutGraph, type GraphLayoutTask, type GraphLayoutTaskResult } from '../../shared/note-graph'
import NoteGraph from './NoteGraph'

const layoutInputs: GraphLayoutTask[] = []
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const originalWorker = globalThis.Worker

class FakeWorker {
  static instances: FakeWorker[] = []
  onmessage: ((event: MessageEvent<GraphLayoutTaskResult>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  posted: GraphLayoutTask[] = []
  terminated = false

  constructor(_url: URL | string, _options?: WorkerOptions) {
    FakeWorker.instances.push(this)
  }

  postMessage(task: GraphLayoutTask): void {
    this.posted.push(task)
    layoutInputs.push(task)
  }

  terminate(): void {
    this.terminated = true
  }

  complete(task: GraphLayoutTask): void {
    const positions = layoutGraph(task.nodes, task.edges, task.options)
    this.onmessage?.({ data: { requestId: task.requestId, positions } } as MessageEvent<GraphLayoutTaskResult>)
  }
}

beforeEach(() => {
  FakeWorker.instances = []
  layoutInputs.length = 0
  Object.defineProperty(globalThis, 'Worker', {
    configurable: true,
    writable: true,
    value: FakeWorker
  })
})

afterEach(() => {
  Object.defineProperty(globalThis, 'Worker', {
    configurable: true,
    writable: true,
    value: originalWorker
  })
  document.body.innerHTML = ''
})

function graphOf(count: number, titleSuffix = ''): NoteGraphPayload {
  const nodes: NoteGraphNode[] = Array.from({ length: count }, (_, i) => ({
    id: 'n' + i,
    title: i === 1 || i === 2 ? 'Node ' + i + titleSuffix : 'Node ' + i,
    folder: '',
    tags: [],
    inDegree: i === 0 ? count - 1 : 0,
    outDegree: i === 0 ? 0 : 1,
    degree: i === 0 ? count - 1 : 1
  }))
  const edges: NoteGraphEdge[] = Array.from({ length: count - 1 }, (_, i) => ({
    source: 'n' + (i + 1),
    target: 'n0',
    count: 1
  }))
  return { nodes, edges, unresolved: [], tags: [], revision: 1 }
}

async function mount(graph: NoteGraphPayload): Promise<{ container: HTMLDivElement; root: Root }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <NoteGraph
        graph={graph}
        loading={false}
        focusId={null}
        onOpenNote={vi.fn()}
        onClose={vi.fn()}
      />
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  return { container, root }
}

describe('NoteGraph 后台排版 Worker', () => {
  it('25 节点小图维持同步排版路径，不启动 Worker', async () => {
    const { container } = await mount(graphOf(25))
    expect(FakeWorker.instances).toHaveLength(0)
    expect(container.querySelectorAll('.nm-graph__node-group')).toHaveLength(25)
  })

  it('120 节点大图交给单个 Worker，坐标与同一 layoutGraph 规则完全一致', async () => {
    const { container } = await mount(graphOf(120))
    expect(FakeWorker.instances).toHaveLength(1)
    const worker = FakeWorker.instances[0]!
    expect(worker.posted).toHaveLength(1)
    const task = worker.posted[0]!
    expect(task.nodes).toHaveLength(120)
    expect(container.querySelectorAll('.nm-graph__node-group')).toHaveLength(0)
    expect(container.textContent).toContain('正在排列图谱…')

    await act(async () => {
      worker.complete(task)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    const expected = layoutGraph(task.nodes, task.edges, task.options)
    const groups = Array.from(container.querySelectorAll<SVGGElement>('.nm-graph__node-group'))
    expect(groups).toHaveLength(120)
    expect(groups[0]!.getAttribute('transform')).toBe(
      'translate(' + expected.n0!.x + ' ' + expected.n0!.y + ')'
    )
    expect(container.textContent).not.toContain('正在排列图谱…')
  })

  it('连续变化只保留一个进行中 + 一个最新待处理，旧结果不覆盖最新请求', async () => {
    const { container, root } = await mount(graphOf(120))
    const worker = FakeWorker.instances[0]!
    const firstTask = worker.posted[0]!

    const second = graphOf(120, ' B')
    await act(async () => {
      root.render(<NoteGraph graph={second} loading={false} focusId={null} onOpenNote={vi.fn()} onClose={vi.fn()} />)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    const third = graphOf(120, ' C')
    await act(async () => {
      root.render(<NoteGraph graph={third} loading={false} focusId={null} onOpenNote={vi.fn()} onClose={vi.fn()} />)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    // 第二次变化被第三次覆盖；旧任务还在跑时不新增并行 Worker 任务。
    expect(worker.posted).toHaveLength(1)

    await act(async () => {
      worker.complete(firstTask)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    // 旧结果被丢弃，只把最新待处理（请求 3）交给 Worker。
    expect(worker.posted).toHaveLength(2)
    const latestTask = worker.posted[1]!
    expect(latestTask.requestId).toBeGreaterThan(firstTask.requestId)
    expect(latestTask.nodes.filter((node) => node.title.endsWith(' C'))).toHaveLength(2)
    expect(worker.posted.some((task) => task.nodes.some((node) => node.title.endsWith(' B')))).toBe(false)
    expect(container.querySelectorAll('.nm-graph__node-group')).toHaveLength(0)

    await act(async () => {
      worker.complete(latestTask)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(container.querySelectorAll('.nm-graph__node-group')).toHaveLength(120)

    await act(async () => {
      root.unmount()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(worker.terminated).toBe(true)
  })

  it('Worker 出错时回退到同一同步算法，不留下空图或后台积压任务', async () => {
    const { container } = await mount(graphOf(100))
    const worker = FakeWorker.instances[0]!
    expect(container.querySelectorAll('.nm-graph__node-group')).toHaveLength(0)
    await act(async () => {
      worker.onerror?.(new ErrorEvent('error', { message: 'worker failed' }))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(worker.terminated).toBe(true)
    expect(container.querySelectorAll('.nm-graph__node-group')).toHaveLength(100)
    expect(container.textContent).not.toContain('正在排列图谱…')
  })
})
