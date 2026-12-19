const UNSAVED_NOTE_DRAFT_KEY = 'weibai-dsh-plugin:unsaved-note'

export interface WeibaiNoteDraft {
  noteId: string
  title: string
  content: string
}

export function readSavedNoteDraft(): WeibaiNoteDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(UNSAVED_NOTE_DRAFT_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as Partial<WeibaiNoteDraft>
    if (typeof draft.noteId !== 'string' || typeof draft.title !== 'string' || typeof draft.content !== 'string') return null
    return { noteId: draft.noteId, title: draft.title, content: draft.content }
  } catch {
    return null
  }
}

export function writeSavedNoteDraft(draft: WeibaiNoteDraft): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(UNSAVED_NOTE_DRAFT_KEY, JSON.stringify(draft))
  } catch {
    // A browser may deny session storage; the in-memory editor remains usable.
  }
}

export function clearSavedNoteDraft(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(UNSAVED_NOTE_DRAFT_KEY)
  } catch {
    // Nothing else is required when session storage is unavailable.
  }
}
