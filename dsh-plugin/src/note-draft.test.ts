import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearSavedNoteDraft, noteSavePayload, readSavedNoteDraft, reconcileSavedNoteDraft, writeSavedNoteDraft } from './note-draft'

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

describe('reconcileSavedNoteDraft', () => {
  it('草稿未变时采用服务端规范化后的标题与正文', () => {
    const sent = { title: '标题', content: '正文' }
    const saved = { title: '标题', content: '正文\n' }
    expect(reconcileSavedNoteDraft({ title: '  标题  ', content: '正文' }, sent, saved)).toEqual({
      applySaved: true,
      title: '标题',
      content: '正文\n'
    })
  })

  it('保存期间又改了标题或正文时保留新草稿', () => {
    const sent = { title: '标题', content: '正文' }
    const saved = { title: '标题', content: '正文' }
    expect(reconcileSavedNoteDraft({ title: '新标题', content: '正文' }, sent, saved)).toEqual({
      applySaved: false,
      title: '新标题',
      content: '正文'
    })
    expect(reconcileSavedNoteDraft({ title: '标题', content: '新正文' }, sent, saved)).toEqual({
      applySaved: false,
      title: '标题',
      content: '新正文'
    })
  })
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
  it("keeps the base version in drafts and includes it only when finite", () => {
    const { values } = installSessionStorage()
    const draft = { noteId: "note-1", title: "标题", content: "正文", baseUpdatedAt: 1720000000123 }
    writeSavedNoteDraft(draft)
    expect(readSavedNoteDraft()).toEqual(draft)

    expect(noteSavePayload("标题", "正文", 1720000000123)).toEqual({
      title: "标题",
      content: "正文",
      baseUpdatedAt: 1720000000123
    })
    expect(noteSavePayload("标题", "正文", null)).toEqual({ title: "标题", content: "正文" })
    expect(noteSavePayload("标题", "正文", Number.NaN)).toEqual({ title: "标题", content: "正文" })

    values.set("weibai-dsh-plugin:unsaved-note", JSON.stringify({ ...draft, baseUpdatedAt: "bad" }))
    expect(readSavedNoteDraft()).toEqual({ noteId: "note-1", title: "标题", content: "正文" })
  })
})
