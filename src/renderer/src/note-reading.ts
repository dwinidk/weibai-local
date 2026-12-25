export type OutlineLevel = 1 | 2 | 3

export interface HeadingCandidate {
  text: string
  rawLevel: OutlineLevel
}

export interface NormalizedOutlineHeading {
  text: string
  level: OutlineLevel
}

/** 折叠首尾与连续空白，用于比较笔记标题和正文标题。 */
export function normalizeHeadingText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

export function isDuplicateLeadingTitle(noteTitle: string, headingText: string): boolean {
  const title = normalizeHeadingText(noteTitle)
  return title.length > 0 && normalizeHeadingText(headingText) === title
}

/**
 * 阅读态的大纲模型：
 * - 仅检查 Markdown 的首个 H1；若它与笔记标题相同则从大纲中省略（不改原文）；
 * - 剩余标题按实际最小级别归一为相对层级，H2/H3 分别成为一级/二级章节。
 */
export function normalizeOutlineEntries<T extends HeadingCandidate>(
  headings: readonly T[],
  noteTitle: string
): Array<Omit<T, 'rawLevel'> & { level: OutlineLevel }> {
  const kept: T[] = []
  let seenFirstH1 = false
  for (const heading of headings) {
    if (heading.rawLevel === 1 && !seenFirstH1) {
      seenFirstH1 = true
      if (isDuplicateLeadingTitle(noteTitle, heading.text)) continue
    }
    kept.push(heading)
  }
  if (kept.length === 0) return []
  const baseLevel = Math.min(...kept.map((heading) => heading.rawLevel))
  return kept.map((heading) => {
    const { rawLevel, ...rest } = heading
    return {
      ...rest,
      level: Math.min(3, rawLevel - baseLevel + 1) as OutlineLevel
    }
  })
}

export function normalizeOutlineHeadings(
  headings: readonly HeadingCandidate[],
  noteTitle: string
): NormalizedOutlineHeading[] {
  return normalizeOutlineEntries(headings, noteTitle).map(({ text, level }) => ({ text, level }))
}
