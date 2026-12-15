import { useCallback, useEffect, useRef, useState } from 'react'
import type { Skin, Theme, ThemeMode } from '../../shared/types'

const DARK_QUERY = '(prefers-color-scheme: dark)'

function systemPrefersDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches
}

export interface ThemeControl {
  theme: Theme
  skin: Skin
  toggleTheme(): void
  setSkin(skin: Skin): void
}

export function useTheme(): ThemeControl {
  const [mode, setMode] = useState<ThemeMode | null>(null)
  const [skin, setSkinState] = useState<Skin>('paper')
  const [systemDark, setSystemDark] = useState(systemPrefersDark)
  const userChosen = useRef(false)

  useEffect(() => {
    let active = true
    void window.api
      .getPrefs()
      .then((prefs) => {
        if (!active || userChosen.current) return
        setMode(prefs.theme)
        setSkinState(prefs.skin)
      })
      .catch(() => {
        if (active && !userChosen.current) setMode('system')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY)
    const onChange = (): void => setSystemDark(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const theme: Theme =
    mode === null
      ? window.api.initialTheme
      : mode === 'system'
        ? systemDark
          ? 'night'
          : 'day'
        : mode

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    document.documentElement.dataset.skin = skin
  }, [skin])

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === 'day' ? 'night' : 'day'
    userChosen.current = true
    setMode(next)
    void window.api.setPrefs({ theme: next }).catch(() => undefined)
  }, [theme])

  const setSkin = useCallback((next: Skin) => {
    if (next === skin) return
    userChosen.current = true
    setSkinState(next)
    void window.api.setPrefs({ skin: next }).catch(() => undefined)
  }, [skin])

  return { theme, skin, toggleTheme, setSkin }
}