const UNSAVED_NOTE_DRAFT_KEY = 'weibai-dsh-plugin:unsaved-note'

export interface WeibaiNoteDraft {
  noteId: string
  title: string
  content: string
  /** 打开笔记时的 updatedAt；用于拒绝并发旧稿覆盖新稿。 */
  baseUpdatedAt?: number
}

export interface NoteSavePayload {
  title: string
  content: string
  baseUpdatedAt?: number
}

/** 仅把有限数字作为乐观锁版本发给后端；旧草稿没有版本时不伪造。 */
export function noteSavePayload(
  title: string,
  content: string,
  baseUpdatedAt: number | null | undefined
): NoteSavePayload {
  const payload: NoteSavePayload = { title, content }
  if (typeof baseUpdatedAt === 'number' && Number.isFinite(baseUpdatedAt)) {
    payload.baseUpdatedAt = baseUpdatedAt
  }
  return payload
}

export interface DraftSnapshot {
  title: string
  content: string
}

export interface ReconciledSavedDraft {
  /** false 表示保存请求在途时用户又改了标题或正文，不能用旧响应覆盖新草稿。 */
  applySaved: boolean
  title: string
  content: string
}

export function reconcileSavedNoteDraft(
  current: DraftSnapshot,
  sent: DraftSnapshot,
  saved: DraftSnapshot
): ReconciledSavedDraft {
  const unchanged = current.title.trim() === sent.title && current.content === sent.content
  return unchanged
    ? { applySaved: true, title: saved.title, content: saved.content }
    : { applySaved: false, title: current.title, content: current.content }
}

export function readSavedNoteDraft(): WeibaiNoteDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(UNSAVED_NOTE_DRAFT_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as Partial<WeibaiNoteDraft>
    if (typeof draft.noteId !== 'string' || typeof draft.title !== 'string' || typeof draft.content !== 'string') return null
    const result: WeibaiNoteDraft = { noteId: draft.noteId, title: draft.title, content: draft.content }
    if (typeof draft.baseUpdatedAt === 'number' && Number.isFinite(draft.baseUpdatedAt)) {
      result.baseUpdatedAt = draft.baseUpdatedAt
    }
    return result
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
