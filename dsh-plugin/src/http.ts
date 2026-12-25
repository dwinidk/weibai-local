import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { NoteConflictError, NoteVaultError } from '../../src/core/note-vault'
import type { TodoPriority, TodoRecurrence, TodoStatus } from '../../src/shared/todo'
import { TodoConflictError, TodoNotFoundError, TodoValidationError } from '../../src/core/errors'
import type { WeibaiRuntime } from './runtime'

const MAX_BODY_BYTES = 5 * 1024 * 1024
const STATUSES = new Set<TodoStatus>(['pending', 'done', 'cancelled'])

class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  })
  res.end(body)
}

async function readJson(
  req: IncomingMessage,
  maxBytes: number = MAX_BODY_BYTES
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buffer.length
    if (total > maxBytes) throw new HttpError(413, '请求内容过大')
    chunks.push(buffer)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new HttpError(400, '请求体不是有效的 JSON')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, '请求体需要是 JSON 对象')
  }
  return parsed as Record<string, unknown>
}

function optionalString(value: unknown, field: string, max: number): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') throw new HttpError(400, `${field} 需要是字符串`)
  if (value.length > max) throw new HttpError(400, `${field} 过长`)
  return value
}

function requiredTitle(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, '标题不能为空')
  const title = value.trim()
  if (title.length > 200) throw new HttpError(400, '标题最长 200 字')
  return title
}

function optionalTimestamp(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  throw new HttpError(400, field + ' 不是有效时间')
}

function optionalBoolean(value: unknown, field: string): boolean | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'boolean') throw new HttpError(400, field + ' 需要是布尔值')
  return value
}

function optionalPriority(value: unknown): TodoPriority | undefined {
  if (value === undefined || value === null) return undefined
  if (value !== 0 && value !== 1 && value !== 2 && value !== 3) {
    throw new HttpError(400, 'priority 只能是 0、1、2、3')
  }
  return value as TodoPriority
}

function optionalRecurrence(value: unknown): TodoRecurrence | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'recurrence 格式不正确')
  const record = value as Record<string, unknown>
  if (record.frequency !== 'daily' && record.frequency !== 'weekly' && record.frequency !== 'monthly') {
    throw new HttpError(400, 'recurrence.frequency 只能是 daily、weekly 或 monthly')
  }
  const interval = record.interval === undefined ? 1 : Number(record.interval)
  if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
    throw new HttpError(400, 'recurrence.interval 需要是 1–365 的整数')
  }
  let weekdays: number[] | undefined
  if (record.weekdays !== undefined) {
    if (!Array.isArray(record.weekdays) || record.weekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
      throw new HttpError(400, 'recurrence.weekdays 需要是 1–7 的整数数组')
    }
    weekdays = record.weekdays as number[]
  }
  return { frequency: record.frequency, interval, ...(weekdays ? { weekdays } : {}) }
}


type LocalSkin = 'paper' | 'mist' | 'fluorite'
type LocalThemeMode = 'system' | 'day' | 'night'

async function readLocalAppearance(dataDir: string): Promise<{ skin: LocalSkin; theme: LocalThemeMode }> {
  const fallback = { skin: 'paper' as LocalSkin, theme: 'system' as LocalThemeMode }
  try {
    const parsed = JSON.parse(await readFile(join(dataDir, 'prefs.json'), 'utf8')) as Record<string, unknown>
    return {
      skin: parsed.skin === 'mist' || parsed.skin === 'fluorite' ? parsed.skin : fallback.skin,
      theme: parsed.theme === 'day' || parsed.theme === 'night' ? parsed.theme : fallback.theme
    }
  } catch {
    return fallback
  }
}

export function createWeibaiApiHandler(
  runtime: WeibaiRuntime
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  return async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (!url.pathname.startsWith('/weibai-api')) throw new HttpError(404, '未找到接口')
      const segments = url.pathname
        .slice('/weibai-api'.length)
        .split('/')
        .filter(Boolean)
        .map((part) => decodeURIComponent(part))
      const method = req.method ?? 'GET'

      if (method === 'GET' && segments.length === 1 && segments[0] === 'overview') {
        const store = await runtime.getStore()
        const vault = await runtime.getVault()
        sendJson(res, 200, {
          dataDir: runtime.dataDir,
          appearance: await readLocalAppearance(runtime.dataDir),
          todos: store.list().slice(0, 500),
          notes: vault.listMeta().slice(0, 200),
          revisions: { todos: store.currentRevision(), notes: vault.currentRevision() }
        })
        return
      }

      if (method === 'POST' && segments.length === 1 && segments[0] === 'todos') {
        const body = await readJson(req)
        const title = requiredTitle(body.title)
        const description = optionalString(body.description, '描述', 5000) ?? ''
        const scheduledFor = optionalTimestamp(body.scheduledFor, 'scheduledFor')
        const dueAt = optionalTimestamp(body.dueAt, 'dueAt')
        const scheduledAllDay = optionalBoolean(body.scheduledAllDay, 'scheduledAllDay')
        const dueAllDay = optionalBoolean(body.dueAllDay, 'dueAllDay')
        const remindAt = optionalTimestamp(body.remindAt, 'remindAt')
        const priority = optionalPriority(body.priority)
        const recurrence = optionalRecurrence(body.recurrence)
        const parentId = optionalString(body.parentId, 'parentId', 128)
        const noteId = optionalString(body.noteId, 'noteId', 128)
        const store = await runtime.getStore()
        const todo = await store.create({
          kind: 'task',
          title,
          description,
          ...(scheduledFor !== undefined ? { scheduledFor } : {}),
          ...(scheduledAllDay !== undefined ? { scheduledAllDay } : {}),
          ...(dueAt !== undefined ? { dueAt } : {}),
          ...(dueAllDay !== undefined ? { dueAllDay } : {}),
          ...(remindAt !== undefined ? { remindAt } : {}),
          ...(priority !== undefined ? { priority } : {}),
          ...(recurrence !== undefined ? { recurrence } : {}),
          ...(parentId !== undefined ? { parentId } : {}),
          ...(noteId !== undefined ? { noteId } : {}),
          source: 'manual'
        })
        sendJson(res, 201, { todo })
        return
      }

      if (
        method === 'POST' &&
        segments.length === 3 &&
        segments[0] === 'todos' &&
        segments[2] === 'status'
      ) {
        const body = await readJson(req)
        const status = body.status
        if (typeof status !== 'string' || !STATUSES.has(status as TodoStatus)) {
          throw new HttpError(400, '状态只能是 pending、done 或 cancelled')
        }
        let expectedVersion: number | undefined
        if (body.expectedVersion !== undefined && body.expectedVersion !== null) {
          if (typeof body.expectedVersion !== 'number' || !Number.isInteger(body.expectedVersion) || body.expectedVersion < 1) {
            throw new HttpError(400, 'expectedVersion 需要是正整数')
          }
          expectedVersion = body.expectedVersion
        }
        const store = await runtime.getStore()
        const todo = await store.setStatus(segments[1]!, status as TodoStatus, { expectedVersion })
        sendJson(res, 200, { todo })
        return
      }

      if (
        method === 'POST' &&
        segments.length === 3 &&
        segments[0] === 'todos' &&
        segments[2] === 'delete'
      ) {
        const store = await runtime.getStore()
        const deleted = await store.delete(segments[1]!)
        if (!deleted) throw new HttpError(404, '待办不存在')
        sendJson(res, 200, { deleted: true, trashed: true })
        return
      }
      if (
        method === 'POST' &&
        segments.length === 3 &&
        segments[0] === 'todos' &&
        segments[2] === 'restore'
      ) {
        const store = await runtime.getStore()
        const restored = await store.restore(segments[1]!)
        if (!restored) throw new HttpError(404, '待办不存在')
        sendJson(res, 200, { restored: true, todo: store.get(segments[1]!) })
        return
      }
      if (
        method === 'GET' &&
        segments.length === 4 &&
        segments[0] === 'notes' &&
        segments[2] === 'assets'
      ) {
        const vault = await runtime.getVault()
        const file = segments[3]!
        if (!/\.(png|jpe?g)$/i.test(file)) throw new HttpError(404, '不支持的图片类型')
        const absolute = await vault.assetPath(segments[1]!, encodeURIComponent(file))
        const data = await readFile(absolute)
        res.writeHead(200, {
          'content-type': /\.png$/i.test(file) ? 'image/png' : 'image/jpeg',
          'content-length': data.length,
          'cache-control': 'private, max-age=60',
          'x-content-type-options': 'nosniff'
        })
        res.end(data)
        return
      }

      if (
        method === 'POST' &&
        segments.length === 3 &&
        segments[0] === 'notes' &&
        segments[2] === 'image'
      ) {
        const body = await readJson(req, 32 * 1024 * 1024)
        if (typeof body.dataBase64 !== 'string' || !body.dataBase64) {
          throw new HttpError(400, '缺少图片数据')
        }
        const ext = typeof body.ext === 'string' ? body.ext.toLowerCase() : 'png'
        if (ext !== 'png' && ext !== 'jpg' && ext !== 'jpeg') {
          throw new HttpError(400, '只支持 PNG、JPG 图片')
        }
        const buffer = Buffer.from(body.dataBase64, 'base64')
        const vault = await runtime.getVault()
        const saved = await vault.saveImage(segments[1]!, buffer, ext)
        const relativeUrl = /\]\(([^)]+)\)/.exec(saved.markdown)?.[1] ?? `./${saved.file}`
        const apiUrl = `/weibai-api/notes/${encodeURIComponent(segments[1]!)}/assets/${encodeURIComponent(saved.file)}`
        sendJson(res, 201, {
          file: saved.file,
          url: apiUrl,
          relativeUrl,
          markdown: saved.markdown
        })
        return
      }

      if (method === 'POST' && segments.length === 1 && segments[0] === 'notes') {
        const body = await readJson(req)
        const title = requiredTitle(body.title)
        const content = optionalString(body.content, '正文', 4 * 1024 * 1024)
        const folder = optionalString(body.folder, '文件夹', 200)
        const vault = await runtime.getVault()
        const note = await vault.create({ title, content, folder })
        sendJson(res, 201, { note })
        return
      }

      if (method === 'GET' && segments.length === 2 && segments[0] === 'notes') {
        const vault = await runtime.getVault()
        const note = vault.get(segments[1]!)
        if (!note) throw new HttpError(404, '笔记不存在')
        sendJson(res, 200, { note })
        return
      }

      if (method === 'POST' && segments.length === 2 && segments[0] === 'notes') {
        const body = await readJson(req)
        const title = body.title === undefined ? undefined : requiredTitle(body.title)
        const content = optionalString(body.content, '正文', 4 * 1024 * 1024)
        if (title === undefined && content === undefined) {
          throw new HttpError(400, '没有需要更新的内容')
        }
        let baseUpdatedAt: number | undefined
        if (body.baseUpdatedAt !== undefined && body.baseUpdatedAt !== null) {
          if (typeof body.baseUpdatedAt !== 'number' || !Number.isFinite(body.baseUpdatedAt)) {
            throw new HttpError(400, 'baseUpdatedAt 需要是有效的数字时间戳')
          }
          baseUpdatedAt = body.baseUpdatedAt
        }
        const vault = await runtime.getVault()
        const note = await vault.update({ id: segments[1]!, title, content, baseUpdatedAt })
        sendJson(res, 200, { note })
        return
      }

      throw new HttpError(404, '未找到接口')
    } catch (err) {
      const publicError =
        err instanceof HttpError ||
        err instanceof NoteConflictError ||
        err instanceof NoteVaultError ||
        err instanceof TodoNotFoundError ||
        err instanceof TodoConflictError ||
        err instanceof TodoValidationError
      const message = publicError && err instanceof Error ? err.message : '内部错误'
      let status = err instanceof HttpError ? err.status : 500
      if (!(err instanceof HttpError)) {
        if (err instanceof NoteConflictError) status = 409
        else if (err instanceof NoteVaultError) status = /不存在/.test(message) ? 404 : 400
        else if (err instanceof TodoNotFoundError) status = 404
        else if (err instanceof TodoConflictError) status = 409
        else if (err instanceof TodoValidationError) status = 400
      }
      // 未预期异常可能包含本机绝对路径或文件系统细节，只写入宿主日志，不回传 HTTP 客户端。
      if (!publicError) console.error('[dsh-api] 请求处理内部错误', err)
      if (!res.headersSent) sendJson(res, status, { error: message })
      else res.end()
    }
  }
}
