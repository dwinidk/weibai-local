import { useCallback, useEffect, useState } from 'react'
import type { UpdateRestartResult, UpdateState } from '../../shared/update'

export interface UpdateStateController {
  state: UpdateState | null
  check: () => Promise<UpdateState>
  retryDownload: () => Promise<UpdateState>
  restart: () => Promise<UpdateRestartResult>
}

export function useUpdateState(): UpdateStateController {
  const [state, setState] = useState<UpdateState | null>(null)

  useEffect(() => {
    let active = true
    let revision = 0
    const off = window.api.onUpdateState((next) => {
      revision += 1
      if (active) setState(next)
    })
    void window.api
      .getUpdateState()
      .then((next) => {
        if (active && revision === 0) setState(next)
      })
      .catch(() => {
        // 状态读取失败时由更新页提示重试；不影响待办和笔记
      })
    return () => {
      active = false
      off()
    }
  }, [])

  const check = useCallback(async (): Promise<UpdateState> => {
    const next = await window.api.checkForUpdates()
    setState(next)
    return next
  }, [])

  const retryDownload = useCallback(async (): Promise<UpdateState> => {
    const next = await window.api.retryUpdateDownload()
    setState(next)
    return next
  }, [])

  const restart = useCallback(async (): Promise<UpdateRestartResult> => {
    return window.api.restartToUpdate()
  }, [])

  return { state, check, retryDownload, restart }
}