import type { NoteMeta, NotePropertyValue, NoteSearchHit, NoteTagCount } from '../../shared/notes'

export const ALL_FOLDERS = '__all__'
export const ROOT_FOLDER = '__root__'

export interface NoteViewItem {
  note: NoteMeta
  excerpt: string
  fromSearch: boolean
}

export interface NoteViewOptions {
  folderFilter: string
  tagFilter: string
  searchHits: readonly NoteSearchHit[] | null
}

export function buildTagCounts(notes: readonly NoteMeta[]): NoteTagCount[] {
  const counts = new Map<string, NoteTagCount>()
  for (const note of notes) {
    const seen = new Set<string>()
    for (const rawTag of note.tags) {
      const tag = rawTag.trim()
      if (!tag) continue
      const key = tag.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      const existing = counts.get(key)
      if (existing) existing.count += 1
      else counts.set(key, { tag, count: 1 })
    }
  }
  return [...counts.values()].sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN')
  )
}

export function matchesTagFilter(tags: readonly string[], rawFilter: string): boolean {
  const filter = rawFilter.trim().replace(/^#+/, '').toLowerCase()
  if (!filter) return true
  return tags.some((raw) => {
    const tag = raw.toLowerCase()
    return tag === filter || tag.startsWith(`${filter}/`)
  })
}

export function matchesFolderFilter(folder: string, filter: string): boolean {
  if (!filter || filter === ALL_FOLDERS) return true
  if (filter === ROOT_FOLDER) return folder === ''
  return folder === filter || folder.startsWith(`${filter}/`)
}

/**
 * 决定新建笔记的目标文件夹：具体文件夹或根目录沿用当前浏览位置，
 * 正在看“全部笔记”时使用用户设置的默认文件夹。
 */
export function resolveNewNoteFolder(folderFilter: string, defaultFolder: string): string {
  if (folderFilter === ROOT_FOLDER) return ''
  if (folderFilter !== ALL_FOLDERS) return folderFilter
  return defaultFolder
}

export function buildNoteViewItems(
  notes: readonly NoteMeta[],
  options: NoteViewOptions
): NoteViewItem[] {
  const fromSearch = options.searchHits !== null
  const source: Array<{ note: NoteMeta; excerpt: string }> = fromSearch
    ? (options.searchHits ?? []).map((hit) => ({
        note: hit.note,
        excerpt: hit.snippet || hit.note.excerpt
      }))
    : notes.map((note) => ({ note, excerpt: note.excerpt }))
  const seen = new Set<string>()
  const result: NoteViewItem[] = []
  for (const item of source) {
    if (seen.has(item.note.id)) continue
    seen.add(item.note.id)
    if (!matchesFolderFilter(item.note.folder, options.folderFilter)) continue
    if (!matchesTagFilter(item.note.tags, options.tagFilter)) continue
    result.push({ note: item.note, excerpt: item.excerpt, fromSearch })
  }
  return result
}

export function formatPropertyValue(value: NotePropertyValue): string {
  if (Array.isArray(value)) {
    const items = value.filter((item) => item.trim().length > 0)
    return items.length > 0 ? items.join('、') : '—'
  }
  if (value === null) return '—'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'number') return String(value)
  const text = value.trim()
  return text || '—'
}
