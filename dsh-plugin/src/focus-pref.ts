export const FOCUS_PREF_KEY = 'weibai.notes.focusWriting'

/** Shares the same localStorage key as the local desktop notes manager. */
export function readFocusPref(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(FOCUS_PREF_KEY) === '1'
  } catch {
    return false
  }
}

/** Best-effort persistence: private browsing may deny localStorage. */
export function writeFocusPref(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(FOCUS_PREF_KEY, enabled ? '1' : '0')
  } catch {
    // The layout still toggles in memory for this session.
  }
}
