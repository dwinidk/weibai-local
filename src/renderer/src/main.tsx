import { StrictMode, Suspense, lazy, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './notes-scrollbar.css'

const ImageViewer = lazy(() => import('./ImageViewer'))
const NotesManager = lazy(() => import('./NotesManager'))
const CloudSyncWindow = lazy(() => import('./CloudSyncWindow'))

document.documentElement.dataset.theme = window.api.initialTheme
document.documentElement.dataset.wbdsVersion = '1.2.1'

const container = document.getElementById('root')
if (!container) {
  throw new Error('缺少 #root 容器')
}

const viewerRequest = window.api.viewerRequest
const isNotesWindow = window.api.windowRole === 'notes'
const isSyncWindow = window.api.windowRole === 'sync'

function ShellRoot() {
  useEffect(() => {
    // 主进程可能因系统「打开方式」在冷启动时暂存了待打开文件，监听就绪后再通知它派发。
    window.api.notifyNotesReady()
  }, [])
  return <App />
}

function Root() {
  if (viewerRequest) return <ImageViewer request={viewerRequest} />
  if (isSyncWindow) return <CloudSyncWindow />
  if (isNotesWindow) return <NotesManager />
  return <ShellRoot />
}

createRoot(container).render(
  <StrictMode>
    <Suspense>
      <Root />
    </Suspense>
  </StrictMode>
)
