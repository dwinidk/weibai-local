import { normalizeOutlineEntries, type OutlineLevel } from './note-reading'

export interface OutlineItemView {
  id: string
  level: OutlineLevel
  text: string
}

export interface LiveOutlineItem extends OutlineItemView {
  el: HTMLElement
}

/**
 * 正文阅读区里参与大纲的标题。只读查询，不对 ProseMirror 管理的 DOM 做任何写入：
 * 直接给标题节点加 class / 改属性会被 ProseMirror 的 DOMObserver 当成外部改动并重建节点。
 */
export const OUTLINE_HEADING_SELECTOR = [
  '.note-editor__content h1',
  '.note-editor__content h2',
  '.note-editor__content h3'
].join(', ')

export const OUTLINE_TARGET_INSET = 24

/** 从当前编辑器 DOM 现读一份大纲模型；每次调用都返回此刻仍挂在文档里的标题节点。 */
export function readLiveOutline(surface: ParentNode | null, noteTitle: string): LiveOutlineItem[] {
  if (!surface) return []
  const headings: Array<{ text: string; rawLevel: OutlineLevel; el: HTMLElement }> = []
  surface.querySelectorAll<HTMLElement>(OUTLINE_HEADING_SELECTOR).forEach((el) => {
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (!text) return
    const rawLevel = Math.min(3, Number(el.tagName.charAt(1))) as OutlineLevel
    headings.push({ text, rawLevel, el })
  })
  return normalizeOutlineEntries(headings, noteTitle).map((heading, index) => ({
    id: `outline-${index}`,
    level: heading.level,
    text: heading.text,
    el: heading.el
  }))
}

/** React 状态只保存可序列化的大纲数据，不保存会随 ProseMirror 重建而失效的 DOM 引用。 */
export function toOutlineItemView(items: readonly LiveOutlineItem[]): OutlineItemView[] {
  return items.map(({ id, level, text }) => ({ id, level, text }))
}

/**
 * 把一条大纲视图项解析为当前 DOM 中的标题。
 * 正常情况下 id、文本与层级都一致；若标题在防抖刷新前被编辑或被重复标题规则重新归一，
 * 退回到文本 + 层级匹配，避免点到错位的旧下标。
 */
export function resolveOutlineHeading(
  surface: ParentNode | null,
  noteTitle: string,
  target: OutlineItemView
): LiveOutlineItem | null {
  const live = readLiveOutline(surface, noteTitle)
  if (live.length === 0) return null
  const sameId = live.find((item) => item.id === target.id)
  if (sameId && sameId.text === target.text && sameId.level === target.level) return sameId
  const sameText =
    live.find((item) => item.text === target.text && item.level === target.level) ??
    live.find((item) => item.text === target.text)
  return sameText ?? sameId ?? null
}

export interface OutlineScroller {
  scrollTop: number
  scrollHeight: number
  clientHeight: number
  getBoundingClientRect(): { top: number }
}

export interface OutlineHeadingRect {
  getBoundingClientRect(): { top: number }
}

/** 计算让标题停在滚动区上方留白内所需的目标 scrollTop，并夹在可滚动范围内。 */
export function computeOutlineScrollTop(
  surface: OutlineScroller,
  heading: OutlineHeadingRect,
  inset = OUTLINE_TARGET_INSET
): number {
  const offset =
    heading.getBoundingClientRect().top -
    surface.getBoundingClientRect().top +
    surface.scrollTop -
    inset
  const max = Math.max(0, surface.scrollHeight - surface.clientHeight)
  return Math.max(0, Math.min(offset, max))
}

/** 当前滚动位置对应的章节 id；传入的 items 必须是刚从同一滚动区 DOM 读取的活节点。 */
export function findActiveOutlineId(
  surface: OutlineScroller,
  items: ReadonlyArray<{ id: string; el: OutlineHeadingRect }>,
  activeLine = 84
): string {
  if (items.length === 0) return ''
  const surfaceTop = surface.getBoundingClientRect().top
  const atTop = surface.scrollTop <= 2
  const atBottom = surface.scrollTop + surface.clientHeight >= surface.scrollHeight - 2
  let current = atTop ? items[0] : undefined
  if (!atTop) {
    for (const item of items) {
      if (item.el.getBoundingClientRect().top - surfaceTop <= activeLine) current = item
      else break
    }
    if (atBottom) current = items[items.length - 1] ?? current
    if (!current) current = items[0]
  }
  return current?.id ?? ''
}

/**
 * 定位反馈用 Web Animations API 做一次性背景闪烁，不往 ProseMirror 节点上写 class/style 属性。
 * 不支持动画或偏好减少动效时静默跳过。
 */
export function flashOutlineTarget(
  el: HTMLElement,
  options: { reducedMotion?: boolean } = {}
): Animation | null {
  if (options.reducedMotion || typeof el.animate !== 'function') return null
  const view = el.ownerDocument?.defaultView
  if (!view) return null
  const styles = view.getComputedStyle(el)
  const color =
    styles.getPropertyValue('--notes-outline-active-bg').trim() ||
    styles.getPropertyValue('--reading-outline-active-bg').trim()
  if (!color) return null
  return el.animate(
    [{ backgroundColor: color }, { backgroundColor: 'transparent' }],
    { duration: 620, easing: 'ease' }
  )
}


/** 大纲自适应模式：短中篇保留舒展阅读版，达到 16 节起切到长文紧凑树。 */
export const OUTLINE_COMPACT_MIN_SECTIONS = 16
export type OutlineMode = 'comfortable' | 'compact'

export function resolveOutlineMode(sectionCount: number): OutlineMode {
  return sectionCount >= OUTLINE_COMPACT_MIN_SECTIONS ? 'compact' : 'comfortable'
}

export interface OutlineTreeNode {
  item: OutlineItemView
  depth: number
  children: OutlineTreeNode[]
}

/** 把归一化后的扁平标题按层级还原为树：H2 挂到最近的 H1，H3 挂到最近的 H2/H1。 */
export function buildOutlineTree(items: readonly OutlineItemView[]): OutlineTreeNode[] {
  const roots: OutlineTreeNode[] = []
  const stack: OutlineTreeNode[] = []
  for (const item of items) {
    while (stack.length > 0 && stack[stack.length - 1]!.item.level >= item.level) stack.pop()
    const parent = stack[stack.length - 1]
    const node: OutlineTreeNode = { item, depth: parent ? parent.depth + 1 : 0, children: [] }
    if (parent) parent.children.push(node)
    else roots.push(node)
    stack.push(node)
  }
  return roots
}

export function countOutlineNodes(nodes: readonly OutlineTreeNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countOutlineNodes(node.children), 0)
}

export interface OutlineFilterResult {
  nodes: OutlineTreeNode[]
  matchedCount: number
}

/**
 * 标题筛选：自身命中的节点保留；仅后代命中的祖先作为上下文保留，但不保留无关兄弟。
 * 这样长文里搜关键词不会把不相关分支一起带出来。
 */
export function filterOutlineTree(nodes: readonly OutlineTreeNode[], query: string): OutlineFilterResult {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return { nodes: [...nodes], matchedCount: countOutlineNodes(nodes) }
  let matchedCount = 0
  const visit = (node: OutlineTreeNode): OutlineTreeNode | null => {
    const selfMatched = node.item.text.toLocaleLowerCase().includes(needle)
    const children = node.children.map(visit).filter((child): child is OutlineTreeNode => child !== null)
    if (selfMatched) matchedCount += 1
    if (!selfMatched && children.length === 0) return null
    return { ...node, children }
  }
  const filtered = nodes.map(visit).filter((node): node is OutlineTreeNode => node !== null)
  return { nodes: filtered, matchedCount }
}

/** 收集所有当前带子节点的分支 id，用于折叠全部 / 展开全部。 */
export function collectCollapsibleIds(nodes: readonly OutlineTreeNode[]): string[] {
  const ids: string[] = []
  const visit = (node: OutlineTreeNode): void => {
    if (node.children.length > 0) ids.push(node.item.id)
    node.children.forEach(visit)
  }
  nodes.forEach(visit)
  return ids
}

export interface OutlineFlatRow {
  item: OutlineItemView
  depth: number
  hasChildren: boolean
  collapsed: boolean
}

/** 按折叠状态展开成可渲染的扁平行；搜索时强制展开以显示命中路径。 */
export function flattenOutlineTree(
  nodes: readonly OutlineTreeNode[],
  options: { collapsed?: ReadonlySet<string>; forceExpanded?: boolean } = {}
): OutlineFlatRow[] {
  const collapsedIds = options.collapsed ?? new Set<string>()
  const forceExpanded = options.forceExpanded ?? false
  const rows: OutlineFlatRow[] = []
  const visit = (node: OutlineTreeNode): void => {
    const hasChildren = node.children.length > 0
    const collapsed = hasChildren && !forceExpanded && collapsedIds.has(node.item.id)
    rows.push({ item: node.item, depth: node.depth, hasChildren, collapsed })
    if (!collapsed) node.children.forEach(visit)
  }
  nodes.forEach(visit)
  return rows
}

export interface OutlineTextSegment {
  text: string
  match: boolean
}

/** 把标题按搜索词拆成高亮片段；忽略大小写，多个命中全部标记。 */
export function splitOutlineHighlight(text: string, query: string): OutlineTextSegment[] {
  const needle = query.trim()
  if (!needle) return [{ text, match: false }]
  const haystack = text.toLocaleLowerCase()
  const lowerNeedle = needle.toLocaleLowerCase()
  const segments: OutlineTextSegment[] = []
  let cursor = 0
  while (cursor < text.length) {
    const hit = haystack.indexOf(lowerNeedle, cursor)
    if (hit < 0) {
      segments.push({ text: text.slice(cursor), match: false })
      break
    }
    if (hit > cursor) segments.push({ text: text.slice(cursor, hit), match: false })
    segments.push({ text: text.slice(hit, hit + needle.length), match: true })
    cursor = hit + needle.length
  }
  return segments.length > 0 ? segments : [{ text, match: false }]
}

export interface OutlineRevealScroller {
  scrollTop: number
  clientHeight: number
  getBoundingClientRect(): { top: number }
}

export interface OutlineRevealItem {
  getBoundingClientRect(): { top: number; bottom: number }
}

/** “跟随当前章节”只滚大纲自己的滚动容器，让当前项停在最近可见位置，不牵动正文。 */
export function nextOutlineRevealScrollTop(
  scroller: OutlineRevealScroller,
  item: OutlineRevealItem,
  padding = 8
): number {
  const box = scroller.getBoundingClientRect()
  const rect = item.getBoundingClientRect()
  const boxTop = box.top + padding
  const boxBottom = box.top + scroller.clientHeight - padding
  if (rect.top < boxTop) return Math.max(0, scroller.scrollTop - (boxTop - rect.top))
  if (rect.bottom > boxBottom) return scroller.scrollTop + (rect.bottom - boxBottom)
  return scroller.scrollTop
}
