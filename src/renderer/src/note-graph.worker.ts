import { layoutGraph, type GraphLayoutTask, type GraphLayoutTaskResult } from '../../shared/note-graph'

interface GraphLayoutWorkerScope {
  onmessage: ((event: MessageEvent<GraphLayoutTask>) => void) | null
  postMessage(message: GraphLayoutTaskResult): void
}

const scope = self as unknown as GraphLayoutWorkerScope

scope.onmessage = (event) => {
  const { requestId, nodes, edges, options } = event.data
  scope.postMessage({ requestId, positions: layoutGraph(nodes, edges, options) })
}
