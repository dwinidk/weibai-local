import { afterEach, describe, expect, it, vi } from 'vitest'
import { FOCUS_PREF_KEY, readFocusPref, writeFocusPref } from './focus-pref'

function installLocalStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  const localStorage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, String(value)) })
  }
  vi.stubGlobal('window', { localStorage })
  return { values, localStorage }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('focus writing preference', () => {
  it('defaults to off and round-trips through the local desktop preference key', () => {
    const { values } = installLocalStorage()
    expect(readFocusPref()).toBe(false)
    writeFocusPref(true)
    expect(values.get(FOCUS_PREF_KEY)).toBe('1')
    expect(readFocusPref()).toBe(true)
    writeFocusPref(false)
    expect(values.get(FOCUS_PREF_KEY)).toBe('0')
    expect(readFocusPref()).toBe(false)
  })

  it('reads an existing enabled preference from the local desktop app', () => {
    installLocalStorage({ [FOCUS_PREF_KEY]: '1' })
    expect(readFocusPref()).toBe(true)
  })

  it('never throws when storage is blocked or unavailable', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem() { throw new Error('blocked') },
        setItem() { throw new Error('blocked') }
      }
    })
    expect(readFocusPref()).toBe(false)
    expect(() => writeFocusPref(true)).not.toThrow()
    vi.unstubAllGlobals()
    expect(readFocusPref()).toBe(false)
    expect(() => writeFocusPref(true)).not.toThrow()
  })
})
