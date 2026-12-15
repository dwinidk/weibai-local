import { useCallback, useEffect, useRef, useState } from 'react'
import type { McpState } from '../../shared/types'

export interface McpStateController {
  state: McpState | null
  refresh: () => Promise<void>
  retry: () => Promise<void>
  reset: () => Promise<void>
  beginWaiting: () => Promise<void>
}

export function useMcpState(): McpStateController {
  const [state, setState] = useState<McpState | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  const refresh = useCallback(async (): Promise<void> => {
    const next = await window.api.getMcpState()
    setState(next)
  }, [])

  const retry = useCallback(async (): Promise<void> => {
    setState(await window.api.retryMcp())
  }, [])

  const reset = useCallback(async (): Promise<void> => {
    setState(await window.api.resetMcpKey())
  }, [])

  const beginWaiting = useCallback(async (): Promise<void> => {
    setState(await window.api.setMcpWaiting())
  }, [])

  useEffect(() => {
    let active = true
    const load = async (): Promise<void> => {
      try {
        const next = await window.api.getMcpState()
        if (active) setState(next)
      } catch {
        // 状态读取失败时保留空态，由界面提示等待
      }
    }
    void load()

    const offReady = window.api.onMcpServiceReady(({ port }) => {
      if (!stateRef.current) {
        void load()
        return
      }
      setState((prev) =>
        prev ? { ...prev, status: 'ready', port, error: null } : prev
      )
    })
    const offCalled = window.api.onMcpCalled((event) => {
      if (!stateRef.current) {
        void load()
        return
      }
      setState((prev) =>
        prev
          ? {
              ...prev,
              status: 'connected',
              hasEverConnected: true,
              lastSyncAt: event.calledAt,
              error: null,
              activities: [event.activity, ...prev.activities].slice(0, 5)
            }
          : prev
      )
    })
    const offError = window.api.onMcpError((error) => {
      if (!stateRef.current) {
        void load()
        return
      }
      setState((prev) => (prev ? { ...prev, status: 'error', error } : prev))
    })
    const offKeyReset = window.api.onMcpKeyReset(() => {
      void load()
    })

    return () => {
      active = false
      offReady()
      offCalled()
      offError()
      offKeyReset()
    }
  }, [])

  return { state, refresh, retry, reset, beginWaiting }
}