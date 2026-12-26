import { useEffect, useState } from 'react'
import type { SyncUiState } from '../../shared/sync'

/** 入口摘要读取与同步窗口同一份主进程状态；只用于提示，准确结果以窗口为准。 */
export function useSyncState(): SyncUiState | null {
  const [state, setState] = useState<SyncUiState | null>(null)
  useEffect(() => {
    let active = true
    const off =
      typeof window.api.onSyncState === 'function'
        ? window.api.onSyncState((next) => {
            if (active) setState(next)
          })
        : () => undefined
    if (typeof window.api.getSyncState === 'function') {
      void window.api
        .getSyncState()
        .then((next) => {
          if (active) setState(next)
        })
        .catch(() => undefined)
    }
    return () => {
      active = false
      off()
    }
  }, [])
  return state
}

export function syncMenuEntry(state: SyncUiState | null): { label: string; summary: string } {
  if (!state || state.connection === 'unbound') return { label: '同步到云端…', summary: '' }
  if (state.connection === 'pairing') return { label: '云端同步', summary: '等待确认' }
  if (state.connection === 'expired') return { label: '云端同步', summary: '连接已失效' }
  return { label: '云端同步', summary: state.summary }
}

export function syncButtonLabel(state: SyncUiState | null): string {
  const entry = syncMenuEntry(state)
  return entry.summary ? `${entry.label.replace('…', '')} · ${entry.summary}` : entry.label
}
