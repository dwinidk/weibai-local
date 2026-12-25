import type {
  NoteCreateInput,
  NoteProperties,
  NotePropertyValue,
  NoteUpdateInput
} from '../shared/notes'
import { RESERVED_NOTE_KEYS } from '../shared/note-format'

export function parseNoteCreateInput(value: unknown): NoteCreateInput {
  if (typeof value !== 'object' || value === null) return {}
  const record = value as Record<string, unknown>
  return {
    title: typeof record.title === 'string' ? record.title : undefined,
    content: typeof record.content === 'string' ? record.content : undefined,
    folder: typeof record.folder === 'string' ? record.folder : undefined,
    copyAssetsFrom:
      typeof record.copyAssetsFrom === 'string' && record.copyAssetsFrom.length > 0
        ? record.copyAssetsFrom.slice(0, 80)
        : undefined,
    fromExternalDocId:
      typeof record.fromExternalDocId === 'string' && /^ext_[0-9a-f]{12}$/.test(record.fromExternalDocId)
        ? record.fromExternalDocId
        : undefined
  }
}

export function parseNoteUpdateInput(value: unknown): NoteUpdateInput {
  const record = requireRecord(value, '笔记更新参数不正确')
  return {
    id: requireString(record.id, '笔记编号不正确'),
    title: typeof record.title === 'string' ? record.title : undefined,
    content: typeof record.content === 'string' ? record.content : undefined,
    baseUpdatedAt:
      typeof record.baseUpdatedAt === 'number' && Number.isFinite(record.baseUpdatedAt)
        ? record.baseUpdatedAt
        : undefined,
    properties: parsePropertiesPatch(record.properties)
  }
}

export function parseHistoryRestoreInput(value: unknown): { id: string; file: string } {
  const record = requireRecord(value, '历史恢复参数不正确')
  const id = requireString(record.id, '笔记编号不正确')
  const file = typeof record.file === 'string' ? record.file : ''
  if (!/^\d+\.md$/.test(file)) throw new Error('历史版本文件名不合法')
  return { id, file }
}

function parsePropertiesPatch(value: unknown): NoteProperties | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('属性补丁格式不正确')
  }
  const record = value as Record<string, unknown>
  const keys = Object.keys(record)
  if (keys.length > 100) throw new Error('单次最多更新 100 个属性')
  const out: NoteProperties = {}
  for (const key of keys) {
    if (!key || key.length > 80 || /[\r\n:]/.test(key) || /^[\-?]/.test(key)) {
      throw new Error(`属性名「${key.slice(0, 40)}」不合法`)
    }
    if ((RESERVED_NOTE_KEYS as readonly string[]).includes(key)) {
      throw new Error('保留字段不可通过 properties 修改')
    }
    const raw = record[key]
    if (raw === null || typeof raw === 'string' || typeof raw === 'boolean') {
      out[key] = raw as NotePropertyValue
      continue
    }
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw)) throw new Error(`属性「${key}」的值不合法`)
      out[key] = raw
      continue
    }
    if (Array.isArray(raw)) {
      if (raw.length > 200 || raw.some((item) => typeof item !== 'string')) {
        throw new Error(`属性「${key}」的值不合法：列表只能包含字符串`)
      }
      out[key] = [...(raw as string[])]
      continue
    }
    throw new Error(`属性「${key}」的值不合法`)
  }
  return out
}

function requireString(value: unknown, message: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 4096) {
    throw new Error(message)
  }
  return value
}

function requireRecord(value: unknown, message: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new Error(message)
  return value as Record<string, unknown>
}
