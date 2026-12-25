import type { NoteLinkRef } from './notes'

export interface WikiResolvableNote {
  id: string
  title: string
  file: string
  folder: string
  aliases: string[]
}

export interface ParsedWikilink extends NoteLinkRef {
  /** 原始 Markdown 中的起始/结束偏移（结束为开区间）。 */
  start: number
  end: number
}

export interface UnlinkedMention {
  term: string
  start: number
  end: number
  context: string
}

interface TextRange {
  start: number
  end: number
}

const WIKILINK_RE = /!?\[\[([^\[\]\n]+)\]\]/g

export function parseWikilinks(content: string): ParsedWikilink[] {
  const masked = maskProse(content, collectProseMaskRanges(content))
  const links: ParsedWikilink[] = []
  WIKILINK_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = WIKILINK_RE.exec(masked))) {
    const start = match.index
    const end = start + match[0].length
    const raw = content.slice(start, end)
    if (!raw.startsWith('[[') && !raw.startsWith('![[')) continue
    const embed = raw.startsWith('!')
    const inner = parseInner(match[1] ?? '')
    links.push({
      raw,
      target: inner.target,
      heading: inner.heading,
      blockId: inner.blockId,
      alias: inner.alias,
      embed,
      resolvedId: null,
      resolvedTitle: null,
      start,
      end
    })
  }
  return links
}

export function resolveWikilink(
  rawTarget: string,
  notes: readonly WikiResolvableNote[],
  source?: { id: string; folder: string }
): WikiResolvableNote | null {
  const target = normalizeLinkTarget(rawTarget)
  if (!target) {
    if (!source) return null
    return notes.find((note) => note.id === source.id) ?? null
  }
  const lower = target.toLowerCase()
  const hasPath = target.includes('/')
  const tiers: WikiResolvableNote[][] = []
  if (hasPath) {
    tiers.push(
      notes.filter((note) => normalizeLinkTarget(note.file).toLowerCase() === lower)
    )
  }
  tiers.push(
    notes.filter((note) => note.title.normalize('NFC').trim().toLowerCase() === lower),
    notes.filter((note) => {
      const base = note.file.replace(/\\/g, '/').split('/').pop() ?? note.file
      return normalizeLinkTarget(base).toLowerCase() === lower
    }),
    notes.filter((note) =>
      note.aliases.some((alias) => alias.normalize('NFC').trim().toLowerCase() === lower)
    )
  )
  for (const candidates of tiers) {
    if (candidates.length === 0) continue
    return pickBest(candidates, source)
  }
  return null
}

export function rewriteWikilinks(
  content: string,
  replacer: (link: ParsedWikilink) => string | null
): string {
  const links = parseWikilinks(content)
  if (links.length === 0) return content
  let output = content
  for (let i = links.length - 1; i >= 0; i -= 1) {
    const link = links[i]!
    const nextTarget = replacer(link)
    if (nextTarget === null || nextTarget === undefined || nextTarget === link.target) continue
    let inside = nextTarget.trim()
    if (link.blockId !== null) inside += `#^${link.blockId}`
    else if (link.heading !== null) inside += `#${link.heading}`
    if (link.alias !== null) inside += `|${link.alias}`
    const raw = `${link.embed ? '!' : ''}[[${inside}]]`
    output = output.slice(0, link.start) + raw + output.slice(link.end)
  }
  return output
}

export function findUnlinkedMentions(
  content: string,
  rawTerms: readonly string[]
): UnlinkedMention[] {
  const seenTerms = new Set<string>()
  const terms: string[] = []
  for (const raw of rawTerms) {
    const term = String(raw ?? '').normalize('NFC').trim()
    if (term.length < 2) continue
    const key = term.toLowerCase()
    if (seenTerms.has(key)) continue
    seenTerms.add(key)
    terms.push(term)
  }
  if (terms.length === 0) return []
  const links = parseWikilinks(content)
  const ranges: TextRange[] = [
    ...collectProseMaskRanges(content),
    ...links.map((link) => ({ start: link.start, end: link.end }))
  ]
  const searchable = maskProse(content, ranges)
  const lowerContent = searchable.toLowerCase()
  const candidates: UnlinkedMention[] = []
  for (const term of terms) {
    const needle = term.toLowerCase()
    let from = 0
    while (from <= lowerContent.length - needle.length) {
      const index = lowerContent.indexOf(needle, from)
      if (index < 0) break
      const end = index + needle.length
      from = index + Math.max(1, needle.length)
      if (hasAsciiBoundaryIssue(searchable, index, end, needle)) continue
      candidates.push({ term, start: index, end, context: contextAround(content, index, end) })
    }
  }
  candidates.sort((a, b) => a.start - b.start || b.term.length - a.term.length)
  const accepted: UnlinkedMention[] = []
  for (const candidate of candidates) {
    if (accepted.some((item) => candidate.start < item.end && candidate.end > item.start)) continue
    accepted.push(candidate)
  }
  return accepted
}

export function wikilinkTargetAtOffset(content: string, offset: number): string | null {
  const links = parseWikilinks(content)
  for (const link of links) {
    if (offset >= link.start && offset <= link.end) return link.target
  }
  return null
}

export function contextAround(
  content: string,
  start: number,
  end: number,
  maxLength = 180
): string {
  const safeStart = Math.max(0, Math.min(start, content.length))
  const safeEnd = Math.max(safeStart, Math.min(end, content.length))
  let lineStart = content.lastIndexOf('\n', Math.max(0, safeStart - 1)) + 1
  if (safeStart === 0) lineStart = 0
  let lineEnd = content.indexOf('\n', safeEnd)
  if (lineEnd < 0) lineEnd = content.length
  const rawLine = content.slice(lineStart, lineEnd)
  const trimmed = rawLine.trim()
  if (trimmed.length <= maxLength) return trimmed
  const leading = rawLine.length - rawLine.trimStart().length
  const localStart = Math.max(0, safeStart - lineStart - leading)
  const localEnd = Math.max(localStart, safeEnd - lineStart - leading)
  const hitLength = localEnd - localStart
  let windowStart = Math.max(0, localStart - Math.max(0, Math.floor((maxLength - hitLength) / 2)))
  let windowEnd = Math.min(trimmed.length, windowStart + maxLength)
  windowStart = Math.max(0, windowEnd - maxLength)
  return `${windowStart > 0 ? '…' : ''}${trimmed.slice(windowStart, windowEnd)}${
    windowEnd < trimmed.length ? '…' : ''
  }`
}

function normalizeLinkTarget(raw: string): string {
  return raw
    .normalize('NFC')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .replace(/\/+/g, '/')
    .replace(/\.md$/i, '')
    .replace(/\/+$/, '')
}

function pickBest(
  candidates: WikiResolvableNote[],
  source?: { id: string; folder: string }
): WikiResolvableNote {
  return [...candidates].sort((a, b) => {
    if (source) {
      const sameA = a.folder === source.folder ? 0 : 1
      const sameB = b.folder === source.folder ? 0 : 1
      if (sameA !== sameB) return sameA - sameB
    }
    if (a.file.length !== b.file.length) return a.file.length - b.file.length
    const byFile = a.file.localeCompare(b.file, 'zh-CN')
    if (byFile !== 0) return byFile
    return a.id.localeCompare(b.id)
  })[0]!
}

function parseInner(inner: string): {
  target: string
  heading: string | null
  blockId: string | null
  alias: string | null
} {
  const pipe = inner.indexOf('|')
  const left = pipe >= 0 ? inner.slice(0, pipe) : inner
  const aliasRaw = pipe >= 0 ? inner.slice(pipe + 1).trim() : ''
  const hash = left.indexOf('#')
  const target = (hash >= 0 ? left.slice(0, hash) : left).trim()
  const anchor = hash >= 0 ? left.slice(hash + 1).trim() : ''
  let heading: string | null = null
  let blockId: string | null = null
  if (anchor) {
    if (anchor.startsWith('^')) blockId = anchor.slice(1).trim() || null
    else heading = anchor
  }
  return { target, heading, blockId, alias: aliasRaw || null }
}

function hasAsciiBoundaryIssue(text: string, start: number, end: number, needle: string): boolean {
  const isWord = (char: string | undefined): boolean => Boolean(char && /[A-Za-z0-9_]/.test(char))
  if (isWord(needle[0]) && start > 0 && isWord(text[start - 1])) return true
  if (isWord(needle[needle.length - 1]) && end < text.length && isWord(text[end])) return true
  return false
}

function collectProseMaskRanges(content: string): TextRange[] {
  const ranges: TextRange[] = []
  const length = content.length
  let index = 0
  let atLineStart = true
  while (index < length) {
    if (atLineStart) {
      let probe = index
      while (probe < length && probe - index < 3 && content[probe] === ' ') probe += 1
      const ch = content[probe]
      const indentationOk = probe - index <= 3 && content[index] !== '\t'
      if (indentationOk && (ch === '`' || ch === '~')) {
        let runEnd = probe
        while (runEnd < length && content[runEnd] === ch) runEnd += 1
        const fenceLength = runEnd - probe
        if (fenceLength >= 3) {
          let openEnd = content.indexOf('\n', runEnd)
          openEnd = openEnd < 0 ? length : openEnd + 1
          ranges.push({ start: index, end: openEnd })
          let cursor = openEnd
          while (cursor < length) {
            let lineEnd = content.indexOf('\n', cursor)
            lineEnd = lineEnd < 0 ? length : lineEnd + 1
            ranges.push({ start: cursor, end: lineEnd })
            const line = content.slice(cursor, lineEnd).replace(/\r?\n$/, '')
            cursor = lineEnd
            const close = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(line)
            if (close && close[1]![0] === ch && close[1]!.length >= fenceLength) break
          }
          index = cursor
          atLineStart = true
          continue
        }
      }
      atLineStart = false
    }
    const char = content[index]!
    if (char === '\n') {
      atLineStart = true
      index += 1
      continue
    }
    if (char === ' ' || char === '\t' || char === '\r') {
      index += 1
      continue
    }
    if (char === '`') {
      let run = 1
      while (index + run < length && content[index + run] === '`') run += 1
      const close = content.indexOf('`'.repeat(run), index + run)
      const newline = content.indexOf('\n', index + run)
      if (close >= 0 && (newline < 0 || close < newline)) {
        ranges.push({ start: index, end: close + run })
        index = close + run
        continue
      }
      index += run
      continue
    }
    if (char === '%' && content[index + 1] === '%') {
      const close = content.indexOf('%%', index + 2)
      if (close >= 0) {
        ranges.push({ start: index, end: close + 2 })
        index = close + 2
        continue
      }
      ranges.push({ start: index, end: length })
      break
    }
    index += 1
  }
  return ranges
}

function maskProse(content: string, inputRanges: readonly TextRange[]): string {
  if (inputRanges.length === 0) return content
  const ranges = inputRanges
    .filter((range) => range.end > range.start)
    .map((range) => ({
      start: Math.max(0, Math.min(range.start, content.length)),
      end: Math.max(0, Math.min(range.end, content.length))
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end)
  let output = ''
  let cursor = 0
  for (const range of ranges) {
    if (range.end <= cursor) continue
    const start = Math.max(cursor, range.start)
    output += content.slice(cursor, start)
    output += content.slice(start, range.end).replace(/[^\r\n]/g, ' ')
    cursor = range.end
  }
  output += content.slice(cursor)
  return output
}
