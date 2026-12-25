export type NoteEditorMode = 'rich' | 'source'

/**
 * 纸面排版是默认编辑/阅读模式；整篇等宽的 Markdown 源码模式只能在用户
 * 明确切换后进入，不再因文档体积自动退化。
 */
export function resolveEditorMode(
  noteId: string | null,
  sourceNoteId: string | null
): NoteEditorMode {
  return noteId !== null && sourceNoteId === noteId ? 'source' : 'rich'
}

export function toggleSourceNoteId(noteId: string, sourceNoteId: string | null): string | null {
  return sourceNoteId === noteId ? null : noteId
}
