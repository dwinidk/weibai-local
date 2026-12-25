import type { NoteProperties, NotePropertyValue } from './notes'

export const RESERVED_NOTE_KEYS = ['id', 'title', 'created', 'updated'] as const
const RESERVED_KEYS = new Set<string>(RESERVED_NOTE_KEYS)

const FRONTMATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/
const TAG_CHARS = /^[\p{L}\p{N}\p{M}_\-/\p{Extended_Pictographic}]+$/u
const TAG_HAS_WORD = /[\p{L}\p{Extended_Pictographic}]/u

export interface ParsedNoteFrontmatter {
  /** frontmatter 内部原文（不含两条 --- 分隔线）；不存在或无效时为 null。 */
  raw: string | null
  /** 去掉 frontmatter 后的 Markdown 正文。 */
  body: string
  /** 用户可读属性；不包含未白保留键。 */
  properties: NoteProperties
  /** id/title/created/updated 的原始标量文本。 */
  managed: Record<string, string>
}

export interface SerializeFrontmatterOptions {
  raw: string | null
  managed: { id: string; title: string; created: string; updated: string }
  propertyUpdates?: Record<string, NotePropertyValue>
}

interface YamlEntry {
  key: string
  lines: string[]
}

interface ParsedYamlBlock {
  entries: YamlEntry[]
  preamble: string[]
  valid: boolean
}

export function parseNoteFrontmatter(input: string): ParsedNoteFrontmatter {
  // UTF-8 BOM 是文件编码标记，不是正文：Windows / Obsidian 既有文件常带它，
  // 若不剥离，开头的 --- 无法识别，保存时会把整段旧 frontmatter 当正文再包一层。
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const match = FRONTMATTER.exec(text)
  if (!match) return { raw: null, body: text, properties: {}, managed: {} }
  const raw = match[1] ?? ''
  const doc = parseYamlBlock(raw)
  if (!doc.valid || doc.entries.length === 0) {
    return { raw: null, body: text, properties: {}, managed: {} }
  }
  const properties: NoteProperties = {}
  const managed: Record<string, string> = {}
  for (const entry of doc.entries) {
    if (RESERVED_KEYS.has(entry.key)) {
      managed[entry.key] = rawManagedValue(entry)
      continue
    }
    properties[entry.key] = parseEntryValue(entry.key, entry)
  }
  return { raw, body: text.slice(match[0].length), properties, managed }
}

export function serializeFrontmatter(options: SerializeFrontmatterOptions): string {
  const doc = options.raw ? parseYamlBlock(options.raw) : { entries: [], preamble: [], valid: true }
  const updates = options.propertyUpdates ?? {}
  const updateKeys = new Set(
    Object.keys(updates).filter((key) => !RESERVED_KEYS.has(key) && isValidPropertyKey(key))
  )
  const lines: string[] = [
    `id: ${options.managed.id}`,
    `title: ${JSON.stringify(options.managed.title)}`,
    `created: ${options.managed.created}`,
    `updated: ${options.managed.updated}`
  ]
  if (doc.valid) {
    for (const line of doc.preamble) lines.push(line)
    for (const entry of doc.entries) {
      if (RESERVED_KEYS.has(entry.key) || updateKeys.has(entry.key)) continue
      lines.push(...entry.lines)
    }
  }
  for (const key of Object.keys(updates)) {
    if (RESERVED_KEYS.has(key) || !isValidPropertyKey(key)) continue
    const value = updates[key]
    if (value === null || value === undefined) continue
    lines.push(...serializeProperty(key, value))
  }
  return lines.join('\n')
}

export function normalizeTag(input: string): string | null {
  let value = String(input ?? '').normalize('NFC').trim()
  while (value.startsWith('#')) value = value.slice(1).trim()
  if (!value || value.length > 120) return null
  if (!TAG_CHARS.test(value) || !TAG_HAS_WORD.test(value)) return null
  const parts = value.split('/')
  if (parts.some((part) => part.length === 0 || part.length > 80)) return null
  return value
}

export function uniqueTags(values: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    const tag = normalizeTag(value)
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(tag)
  }
  return out
}

export function mergeTags(yamlTags: readonly string[], bodyTags: readonly string[]): string[] {
  return uniqueTags([...yamlTags, ...bodyTags])
}

export function normalizeAliases(value: NotePropertyValue | unknown): string[] {
  let raw: unknown[] = []
  if (typeof value === 'string') raw = [value]
  else if (Array.isArray(value)) raw = value
  else return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const alias = item.normalize('NFC').trim().slice(0, 200)
    if (!alias) continue
    const key = alias.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(alias)
  }
  return out
}

export function extractBodyTags(content: string): string[] {
  const tags: string[] = []
  let fenceChar = ''
  let fenceLength = 0
  for (const line of content.split(/\r?\n/)) {
    const fence = line.match(/^\s*(`{3,}|~{3,})/)
    if (fence) {
      const marker = fence[1] ?? ''
      if (!fenceChar) {
        fenceChar = marker[0] ?? ''
        fenceLength = marker.length
      } else if (
        marker[0] === fenceChar &&
        marker.length >= fenceLength &&
        /^\s*(?:`+|~+)\s*$/.test(line)
      ) {
        fenceChar = ''
        fenceLength = 0
      }
      continue
    }
    if (fenceChar) continue
    // 行内代码中的 # 不是标签；用等长空格遮蔽不会影响标签边界判断。
    const masked = line.replace(/`+[^`]*`+/g, (span) => ' '.repeat(span.length))
    const regex = /(^|[\s(\[{>，。；：、])#([\p{L}\p{N}\p{M}_\-/\p{Extended_Pictographic}]+)/gu
    let match: RegExpExecArray | null
    while ((match = regex.exec(masked))) {
      const tag = normalizeTag(match[2] ?? '')
      if (tag) tags.push(tag)
    }
  }
  return uniqueTags(tags)
}

function parseYamlBlock(raw: string): ParsedYamlBlock {
  const lines = raw.split(/\r?\n/)
  const entries: YamlEntry[] = []
  const preamble: string[] = []
  let invalid = false
  for (const line of lines) {
    if (/^\s*$/.test(line) || /^\s*#/.test(line)) {
      if (entries.length > 0) entries[entries.length - 1]!.lines.push(line)
      else preamble.push(line)
      continue
    }
    if (/^\s/.test(line) || /^-\s+/.test(line) || line === '-') {
      if (entries.length === 0) {
        invalid = true
        break
      }
      entries[entries.length - 1]!.lines.push(line)
      continue
    }
    const colon = line.indexOf(':')
    if (colon <= 0) {
      invalid = true
      break
    }
    const key = line.slice(0, colon).trim()
    if (!isValidPropertyKey(key)) {
      invalid = true
      break
    }
    entries.push({ key, lines: [line] })
  }
  return { entries, preamble, valid: !invalid && entries.length > 0 }
}

function isValidPropertyKey(key: string): boolean {
  if (!key || key.length > 80) return false
  if (/[\r\n:]/.test(key)) return false
  if (/^[\-?]/.test(key)) return false
  return true
}

function rawManagedValue(entry: YamlEntry): string {
  const first = entry.lines[0] ?? ''
  const colon = first.indexOf(':')
  const inline = colon >= 0 ? first.slice(colon + 1).trim() : ''
  if (inline) return inline
  const parsed = parseEntryValue(entry.key, entry)
  if (Array.isArray(parsed)) return parsed.join(', ')
  return parsed === null || parsed === undefined ? '' : String(parsed)
}

function parseEntryValue(key: string, entry: YamlEntry): NotePropertyValue {
  const first = entry.lines[0] ?? ''
  const colon = first.indexOf(':')
  const inline = colon >= 0 ? first.slice(colon + 1).trim() : ''
  const continuations = entry.lines.slice(1)
  let parsed: NotePropertyValue

  if (/^[|>][+-]?$/.test(inline)) {
    const textLines = continuations
      .filter((line) => !/^\s*#/.test(line))
      .map((line) => line.replace(/^\s{1,4}/, ''))
    parsed = inline.startsWith('>') ? textLines.join(' ').trim() : textLines.join('\n').trim()
  } else if (inline.startsWith('[') && inline.endsWith(']')) {
    parsed = parseInlineList(inline)
  } else if (inline) {
    const extra = continuations
      .filter((line) => line.trim() && !/^\s*#/.test(line))
      .map((line) => line.trim())
    const joined = [inline, ...extra].join(' ')
    parsed = parseScalar(joined)
  } else {
    const items = continuations
      .filter((line) => /^\s*-\s+/.test(line) || /^\s*-$/.test(line))
      .map((line) => parseScalar(line.replace(/^\s*-\s?/, '')))
    if (items.length > 0) {
      parsed = items.map((item) => (item === null ? '' : String(item)))
    } else {
      const textLines = continuations
        .filter((line) => line.trim() && !/^\s*#/.test(line))
        .map((line) => line.trim())
      parsed = textLines.length > 0 ? parseScalar(textLines.join(' ')) : null
    }
  }

  const lower = key.toLowerCase()
  if (lower === 'tags') return parseTagList(parsed)
  if (lower === 'aliases') return normalizeAliases(parsed)
  return parsed
}

function parseTagList(value: NotePropertyValue): string[] {
  let items: string[] = []
  if (Array.isArray(value)) items = value
  else if (typeof value === 'string') {
    items = splitTopLevelCommas(value).map((item) => {
      const parsed = parseScalar(item)
      return parsed === null ? '' : String(parsed)
    })
  }
  else if (value === null) items = []
  else items = [String(value)]
  return uniqueTags(items)
}

function parseInlineList(raw: string): string[] {
  const inner = raw.trim().slice(1, -1).trim()
  if (!inner) return []
  return splitTopLevelCommas(inner).map((item) => {
    const parsed = parseScalar(item)
    return parsed === null ? '' : String(parsed)
  })
}

function splitTopLevelCommas(raw: string): string[] {
  const parts: string[] = []
  let current = ''
  let quote = ''
  let escaped = false
  for (let i = 0; i < raw.length; i += 1) {
    const char = raw[i] ?? ''
    if (escaped) {
      current += char
      escaped = false
      continue
    }
    if (char === '\\' && quote === '"') {
      current += char
      escaped = true
      continue
    }
    if (quote) {
      current += char
      if (char === quote) quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      current += char
      continue
    }
    if (char === ',') {
      if (current.trim()) parts.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

function parseScalar(raw: string): NotePropertyValue {
  const value = raw.trim()
  if (!value) return null
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    try {
      return String(JSON.parse(value))
    } catch {
      return value.slice(1, -1).replace(/\\"/g, '"')
    }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replace(/''/g, "'")
  }
  if (/^(?:null|~)$/i.test(value)) return null
  if (/^true$/i.test(value)) return true
  if (/^false$/i.test(value)) return false
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) {
    const num = Number(value)
    if (Number.isFinite(num)) return num
  }
  return value
}

function serializeProperty(key: string, value: Exclude<NotePropertyValue, null>): string[] {
  if (Array.isArray(value)) {
    if (value.length === 0) return [`${key}: []`]
    return [`${key}:`, ...value.map((item) => `  - ${encodeYamlString(String(item))}`)]
  }
  if (typeof value === 'number') return Number.isFinite(value) ? [`${key}: ${value}`] : []
  if (typeof value === 'boolean') return [`${key}: ${value ? 'true' : 'false'}`]
  return [`${key}: ${encodeYamlString(value)}`]
}

function encodeYamlString(value: string): string {
  if (value === '') return '""'
  const tricky =
    value !== value.trim() ||
    /[:#\[\]{}&*!|>'"%@`,]/u.test(value) ||
    /^(?:[-?:]\s|[~])/u.test(value) ||
    /^(?:true|false|null|yes|no|on|off)$/i.test(value) ||
    /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)
  if (tricky || /[\r\n]/.test(value)) return JSON.stringify(value)
  return value
}
