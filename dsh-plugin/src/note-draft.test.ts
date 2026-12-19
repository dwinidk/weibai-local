import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearSavedNoteDraft, readSavedNoteDraft, writeSavedNoteDraft } from './note-draft'

function installSessionStorage() {
  const values = new Map<string, string>()
  const sessionStorage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, String(value)) }),
    removeItem: vi.fn((key: string) => { values.delete(key) }),
  }
  vi.stubGlobal('window', { sessionStorage })
  return { values, sessionStorage }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('unsaved note draft', () => {
  it('round-trips a note draft and clears it', () => {
    const { values } = installSessionStorage()
    const draft = { noteId: 'note-1', title: '未保存的标题', content: '# 未保存的正文\n\n还有一行。' }
    writeSavedNoteDraft(draft)
    expect(values.size).toBe(1)
    expect(readSavedNoteDraft()).toEqual(draft)
    clearSavedNoteDraft()
    expect(values.size).toBe(0)
    expect(readSavedNoteDraft()).toBeNull()
  })

  it('ignores malformed drafts and unavailable storage', () => {
    const { values } = installSessionStorage()
    values.set('weibai-dsh-plugin:unsaved-note', '{"noteId":"only-id"}')
    expect(readSavedNoteDraft()).toBeNull()

    vi.stubGlobal('window', {
      sessionStorage: {
        getItem() { throw new Error('blocked') },
        setItem() { throw new Error('blocked') },
        removeItem() { throw new Error('blocked') },
      },
    })
    expect(() => writeSavedNoteDraft({ noteId: 'x', title: 't', content: 'c' })).not.toThrow()
    expect(() => clearSavedNoteDraft()).not.toThrow()
    expect(readSavedNoteDraft()).toBeNull()
  })
})
