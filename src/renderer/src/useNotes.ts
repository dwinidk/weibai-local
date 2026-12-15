import { useCallback, useEffect, useState } from 'react'
import type { NoteListPayload } from '../../shared/notes'

interface NotesState {
  data: NoteListPayload | null
  loading: boolean
  error: string | null
}

export function useNotes(active: boolean) {
  const [state, setState] = useState<NotesState>({ data: null, loading: false, error: null })

  const refresh = useCallback(async (): Promise<boolean> => {
    setState((prev) => ({ ...prev, loading: true, error: null }))
    try {
      const data = await window.api.getNotes()
      setState({ data, loading: false, error: null })
      return true
    } catch (err) {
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
    return window.api.onNotesChanged(() => {
      void refresh()
    })
  }, [active, refresh])

  return { ...state, refresh }
}