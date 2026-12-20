import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { NotesManagerRequest } from '../../shared/notes'
import type { ShellState } from '../../shared/types'
import App from './App'
import './styles.css'

const ImageViewer = lazy(() => import('./ImageViewer'))
const NotesManager = lazy(() => import('./NotesManager'))

document.documentElement.dataset.theme = window.api.initialTheme
document.documentElement.dataset.wbdsVersion = '1.2.1'

const container = document.getElementById('root')
if (!container) {
  throw new Error('缺少 #root 容器')
}

const viewerRequest = window.api.viewerRequest

function Root() {
  const [notesRequest, setNotesRequest] = useState<NotesManagerRequest | null>(null)
  const [shellSeed, setShellSeed] = useState<ShellState | null>(null)

  useEffect(() => {
    const offRequest = window.api.onNotesManagerRequest((request) => {
      setShellSeed(null)
      setNotesRequest(request)
    })
    const offClosed = window.api.onNotesManagerClosed(() => {
      void window.api
        .getShellState()
        .then((state) => {
          setShellSeed(state)
          setNotesRequest(null)
        })
        .catch(() => {
          setShellSeed(null)
          setNotesRequest(null)
        })
    })
    // 主进程可能因系统「打开方式」在冷启动时暂存了待打开文件，监听就绪后再通知它派发。
    window.api.notifyNotesReady()
    return () => {
      offRequest()
      offClosed()
    }
  }, [])

  if (viewerRequest) return <ImageViewer request={viewerRequest} />
  if (notesRequest) return <NotesManager initialRequest={notesRequest} />
  return <App initialShell={shellSeed} />
}

createRoot(container).render(
  <StrictMode>
    <Suspense>
      <Root />
    </Suspense>
  </StrictMode>
)
