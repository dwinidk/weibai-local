import { useCallback, useEffect, useRef, useState } from 'react'
import type { NoteListPayload } from '../../shared/notes'

interface NotesState {
  data: NoteListPayload | null
  loading: boolean
  error: string | null
}

export function useNotes(active: boolean) {
  const [state, setState] = useState<NotesState>({ data: null, loading: false, error: null })
  const requestRef = useRef(0)

  const refresh = useCallback(async (): Promise<boolean> => {
    const request = ++requestRef.current
    setState((prev) => ({ ...prev, loading: true, error: null }))
    try {
      const data = await window.api.getNotes()
      if (request !== requestRef.current) return false
      setState({ data, loading: false, error: null })
      return true
    } catch (err) {
      if (request !== requestRef.current) return false
      setState((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : '读取笔记失败'
      }))
      return false
    }
  }, [])

  useEffect(() => {
    if (!active) return
    void refresh()
    const off = window.api.onNotesChanged(() => {
      void refresh()
    })
    return () => {
      off()
      // 卸载或失活后，晚到的读取结果不应再写回界面。
      requestRef.current += 1
    }
  }, [active, refresh])

  return { ...state, refresh }
}