import type { NoteMeta, NoteFolderNode } from '../../shared/notes'

export const UNCATEGORIZED = '__uncategorized__'
export const UNCATEGORIZED_LABEL = '未分类'
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })

export function sortNames(a: string, b: string): number {
  return collator.compare(a, b)
}

/** 把真实文件夹和根目录映射到目录树路径：根目录与「未分类」合并为虚拟的未分类分支。 */
export function explorerFolderPath(folder: string): string {
  if (!folder || folder === UNCATEGORIZED_LABEL) return UNCATEGORIZED
  if (folder.startsWith(`${UNCATEGORIZED_LABEL}/`)) {
    return `${UNCATEGORIZED}/${folder.slice(UNCATEGORIZED_LABEL.length + 1)}`
  }
  return folder
}

export function isUncategorizedPath(path: string): boolean {
  return path === UNCATEGORIZED || path.startsWith(`${UNCATEGORIZED}/`)
}

/** 新建文件夹时使用的真实父路径：虚拟「未分类」不能作为父目录。 */
export function realFolderForTarget(folder: string | null | undefined): string {
  if (!folder) return ''
  const normalized = folder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  if (normalized === UNCATEGORIZED_LABEL || normalized === UNCATEGORIZED) return ''
  if (normalized.startsWith(`${UNCATEGORIZED_LABEL}/`)) return normalized.slice(UNCATEGORIZED_LABEL.length + 1)
  return normalized
}

export function displayFolderPath(path: string): string {
  if (!path) return ''
  if (path === UNCATEGORIZED) return UNCATEGORIZED_LABEL
  if (path.startsWith(`${UNCATEGORIZED}/`)) return `${UNCATEGORIZED_LABEL}/${path.slice(UNCATEGORIZED.length + 1)}`
  return path
}

export function collectFolderPaths(nodes: readonly NoteFolderNode[]): string[] {
  const result: string[] = []
  const visit = (items: readonly NoteFolderNode[]): void => {
    for (const node of items) {
      if (node.path) result.push(node.path)
      if (node.children.length) visit(node.children)
    }
  }
  visit(nodes)
  return result
}

export interface ExplorerFolder {
  path: string
  name: string
  folders: ExplorerFolder[]
  notes: NoteMeta[]
  count: number
}

/**
 * 把笔记与空文件夹构造成目录树。
 * - 同层文件夹在前、笔记在后；两者都按自然名称排序；
 * - 「未分类」永远排在最后；
 * - count 是该节点递归包含的笔记数（筛选时传进来的 notes 已经是命中集，因此自动变命中数）。
 */
export function buildFolderTree(
  notes: readonly NoteMeta[],
  folderPaths: readonly string[]
): ExplorerFolder[] {
  const root: ExplorerFolder = { path: '', name: '', folders: [], notes: [], count: 0 }

  function visit(rawPath: string, note?: NoteMeta): void {
    const path = explorerFolderPath(rawPath)
    let current = root
    let key = ''
    for (const name of path.split('/').filter(Boolean)) {
      key = key ? `${key}/${name}` : name
      let child = current.folders.find((item) => item.path === key)
      if (!child) {
        child = {
          path: key,
          name: name === UNCATEGORIZED ? UNCATEGORIZED_LABEL : name,
          folders: [],
          notes: [],
          count: 0
        }
        current.folders.push(child)
      }
      current = child
      if (note) current.count += 1
    }
    if (note) current.notes.push(note)
  }

  for (const rawPath of folderPaths) visit(rawPath)
  for (const note of notes) visit(note.folder || UNCATEGORIZED, note)

  function sortFolder(folder: ExplorerFolder): void {
    folder.folders.sort((a, b) => {
      const aUnc = isUncategorizedPath(a.path)
      const bUnc = isUncategorizedPath(b.path)
      if (aUnc !== bUnc) return aUnc ? 1 : -1
      return sortNames(a.name, b.name)
    })
    folder.notes.sort((a, b) => sortNames(a.title, b.title))
    folder.folders.forEach(sortFolder)
  }
  sortFolder(root)
  return root.folders
}

export type ExplorerDateBasis = 'created' | 'updated'
export interface ExplorerDayRange {
  start: string
  end: string
  label: string
}
export interface ExplorerDateFilter {
  basis: ExplorerDateBasis
  range: ExplorerDayRange | null
}

export const noDateFilter: ExplorerDateFilter = { basis: 'created', range: null }
export const dateBasisLabels: Record<ExplorerDateBasis, string> = {
  created: '创建日期',
  updated: '更新日期'
}
export const quickRangeLabels = ['今天', '近 7 天', '近 30 天', '本月', '今年'] as const
export type QuickRangeLabel = (typeof quickRangeLabels)[number]

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function timestampDay(ms: number): string {
  return localDay(new Date(ms))
}

export function parseLocalDay(day: string): Date {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function formatDayRange(start: string, end: string): string {
  const today = localDay()
  const format = (day: string): string => {
    const sameYear = start.slice(0, 4) === end.slice(0, 4) && end.slice(0, 4) === today.slice(0, 4)
    return (sameYear ? day.slice(5) : day).replaceAll('-', '.')
  }
  return start === end ? format(start) : `${format(start)} – ${format(end)}`
}

export function quickDayRange(label: QuickRangeLabel): ExplorerDayRange {
  const now = new Date()
  const end = localDay(now)
  if (label === '近 7 天') now.setDate(now.getDate() - 6)
  if (label === '近 30 天') now.setDate(now.getDate() - 29)
  if (label === '本月') now.setDate(1)
  if (label === '今年') now.setMonth(0, 1)
  return { start: localDay(now), end, label }
}

export function noteDay(note: NoteMeta, basis: ExplorerDateBasis): string {
  if (basis === 'created') return timestampDay(note.createdAt || note.updatedAt)
  return timestampDay(note.updatedAt || note.createdAt)
}

export function matchesDateFilter(note: NoteMeta, filter: ExplorerDateFilter): boolean {
  if (!filter.range) return true
  const day = noteDay(note, filter.basis)
  return day >= filter.range.start && day <= filter.range.end
}

export function matchesTopicFilter(
  note: NoteMeta,
  selectedTopics: readonly string[],
  anyTopic: boolean
): boolean {
  if (!selectedTopics.length) return true
  const tags = new Set(note.tags.map((tag) => tag.trim().toLowerCase()))
  const wanted = selectedTopics.map((tag) => tag.trim().toLowerCase())
  return anyTopic ? wanted.some((tag) => tags.has(tag)) : wanted.every((tag) => tags.has(tag))
}

/** 前端即时检索（在全文索引结果返回前先响应用户；后端命中后以全文结果为准）。 */
export function matchesLocalSearch(note: NoteMeta, rawQuery: string): boolean {
  const query = rawQuery.trim()
  if (!query) return true
  const haystack = `${note.title}\n${note.excerpt}\n${note.folder}\n${note.aliases.join(' ')}`.toLocaleLowerCase()
  const words = query.match(/"[^"]*"|[^\s"]+/g) ?? []
  return words.every((word) => {
    const token = word.replaceAll('"', '').toLocaleLowerCase()
    if (token.startsWith('tag:')) {
      const wanted = token.slice(4).replace(/^#/, '')
      return note.tags.some((tag) => tag.toLocaleLowerCase().includes(wanted))
    }
    if (token.startsWith('path:')) return note.folder.toLocaleLowerCase().includes(token.slice(5))
    return haystack.includes(token)
  })
}

export function folderAncestors(noteFolder: string | null | undefined): string[] {
  const path = explorerFolderPath(noteFolder ?? '')
  const parts = path.split('/').filter(Boolean)
  return parts.map((_, index) => parts.slice(0, index + 1).join('/'))
}

export function folderKey(path: string): string {
  return `folder:${path}`
}

export function noteKey(id: string): string {
  return `note:${id}`
}

/** 笔记移动到目录面板的一个候选目标。`path` 是真实存储路径，空字符串表示未分类/根目录。 */
export interface MoveDestination {
  path: string
  name: string
  pathLabel: string
  depth: number
  isRoot: boolean
}

/**
 * 从完整目录树生成移动目标：未分类（根目录）固定排在首位，其后按目录树顺序展开。
 * 空目录也保留；同一真实路径只出现一次。depth 只表示视觉缩进，根目录项恒为 0。
 */
export function buildMoveDestinations(folders: readonly ExplorerFolder[]): MoveDestination[] {
  const destinations: MoveDestination[] = [
    { path: '', name: UNCATEGORIZED_LABEL, pathLabel: UNCATEGORIZED_LABEL, depth: 0, isRoot: true }
  ]
  const seen = new Set([''])
  const visit = (nodes: readonly ExplorerFolder[], depth: number): void => {
    for (const node of nodes) {
      const realPath = realFolderForTarget(node.path)
      const virtualGroup = isUncategorizedPath(node.path)
      if (realPath && !seen.has(realPath)) {
        seen.add(realPath)
        destinations.push({
          path: realPath,
          name: node.name,
          pathLabel: displayFolderPath(node.path),
          depth,
          isRoot: false
        })
      }
      visit(node.folders, virtualGroup ? depth : depth + 1)
    }
  }
  visit(folders, 0)
  return destinations
}

/** 把浮层（右键菜单 / 移动面板）钳制在视口内，避免贴近右、下边缘时被裁掉。 */
export function clampFloatingPosition(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  width: number,
  height: number,
  margin = 8
): { left: number; top: number } {
  const maxLeft = Math.max(margin, viewportWidth - width - margin)
  const maxTop = Math.max(margin, viewportHeight - height - margin)
  return {
    left: Math.round(Math.min(Math.max(x, margin), maxLeft)),
    top: Math.round(Math.min(Math.max(y, margin), maxTop))
  }
}
