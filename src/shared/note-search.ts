import type { NoteProperties, NotePropertyValue } from './notes'

export type NoteSearchField = 'any' | 'tag' | 'path' | 'folder' | 'title'

export interface NoteSearchClause {
  field: NoteSearchField
  value: string
  negated: boolean
  phrase: boolean
}

export interface NoteSearchQuery {
  raw: string
  clauses: NoteSearchClause[]
}

export interface NoteSearchDoc {
  title: string
  folder: string
  file: string
  content: string
  tags: readonly string[]
  aliases: readonly string[]
  properties?: NoteProperties
}

export function parseNoteQuery(raw: string): NoteSearchQuery {
  const clauses: NoteSearchClause[] = []
  let index = 0
  while (index < raw.length) {
    while (index < raw.length && /\s/.test(raw[index]!)) index += 1
    if (index >= raw.length) break
    let negated = false
    if (raw[index] === '-' && index + 1 < raw.length && !/\s/.test(raw[index + 1]!)) {
      negated = true
      index += 1
    }
    let field: NoteSearchField = 'any'
    const prefix = /^(tag|path|folder|title):/i.exec(raw.slice(index))
    if (prefix) {
      field = prefix[1]!.toLowerCase() as NoteSearchField
      index += prefix[0].length
    }
    let phrase = false
    let value = ''
    if (raw[index] === '"') {
      phrase = true
      index += 1
      let buffer = ''
      while (index < raw.length) {
        const char = raw[index]!
        if (char === '\\' && raw[index + 1] === '"') {
          buffer += '"'
          index += 2
          continue
        }
        if (char === '"') {
          index += 1
          break
        }
        buffer += char
        index += 1
      }
      value = buffer
    } else {
      const start = index
      while (index < raw.length && !/\s/.test(raw[index]!)) index += 1
      value = raw.slice(start, index)
    }
    value = value.trim()
    if (field === 'tag') value = value.replace(/^#+/, '').trim()
    if (!value) continue
    clauses.push({ field, value, negated, phrase })
  }
  return { raw, clauses }
}

export function matchesNoteQuery(doc: NoteSearchDoc, query: NoteSearchQuery): boolean {
  for (const clause of query.clauses) {
    const matched = clauseMatches(doc, clause)
    if (clause.negated ? matched : !matched) return false
  }
  return true
}

export function scoreNoteQuery(doc: NoteSearchDoc, query: NoteSearchQuery): number {
  const title = doc.title.toLowerCase()
  const folder = doc.folder.toLowerCase()
  const file = doc.file.toLowerCase()
  const content = doc.content.toLowerCase()
  const tags = doc.tags.map((tag) => tag.toLowerCase())
  const aliases = doc.aliases.map((alias) => alias.toLowerCase())
  const propertyText = propertyHaystack(doc.properties)
  let score = 0
  for (const clause of query.clauses) {
    if (clause.negated) continue
    const value = clause.value.toLowerCase()
    if (!value) continue
    if (clause.field === 'tag') {
      if (tags.includes(value)) score += 10
      else if (tags.some((tag) => tag.startsWith(`${value}/`))) score += 8
      continue
    }
    if (clause.field === 'path') {
      if (`${folder}/${file}`.includes(value)) score += 4
      continue
    }
    if (clause.field === 'folder') {
      if (folder.includes(value)) score += 3
      continue
    }
    if (clause.field === 'title') {
      if (title === value) score += 30
      else if (title.includes(value)) score += 12
      continue
    }
    let contribution = 0
    if (title === value) contribution += 30
    else if (title.includes(value)) contribution += 12
    if (tags.includes(value)) contribution += 10
    else if (tags.some((tag) => tag.startsWith(`${value}/`))) contribution += 8
    if (aliases.includes(value)) contribution += 9
    else if (aliases.some((alias) => alias.includes(value))) contribution += 6
    if (folder.includes(value) || file.includes(value)) contribution += 3
    const contentOccurrences = countOccurrences(content, value)
    contribution += Math.min(5, contentOccurrences)
    if (contribution === 0 && propertyText.includes(value)) contribution += 2
    score += contribution
  }
  return score
}

export function querySnippetNeedle(query: NoteSearchQuery): string {
  for (const clause of query.clauses) {
    if (!clause.negated && clause.field === 'any' && clause.value) return clause.value
  }
  return ''
}

function clauseMatches(doc: NoteSearchDoc, clause: NoteSearchClause): boolean {
  const value = clause.value.toLowerCase()
  if (clause.field === 'tag') {
    const tags = doc.tags.map((tag) => tag.toLowerCase())
    return tags.some((tag) => tag === value || tag.startsWith(`${value}/`))
  }
  if (clause.field === 'path') {
    return `${doc.folder}/${doc.file}`.toLowerCase().includes(value)
  }
  if (clause.field === 'folder') {
    return doc.folder.toLowerCase().includes(value)
  }
  if (clause.field === 'title') {
    return doc.title.toLowerCase().includes(value)
  }
  const haystack = [
    doc.title,
    doc.folder,
    doc.file,
    ...doc.aliases,
    ...doc.tags,
    propertyHaystack(doc.properties),
    doc.content
  ]
    .join('\n')
    .toLowerCase()
  return haystack.includes(value)
}

function propertyHaystack(properties: NoteProperties | undefined): string {
  if (!properties) return ''
  return Object.entries(properties)
    .map(([key, value]) => `${key} ${propertyValueText(value)}`)
    .join('\n')
    .toLowerCase()
}

function propertyValueText(value: NotePropertyValue): string {
  if (Array.isArray(value)) return value.join(' ')
  if (value === null) return ''
  return String(value)
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0
  let count = 0
  let from = 0
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from)
    if (index < 0) break
    count += 1
    from = index + Math.max(1, needle.length)
  }
  return count
}
