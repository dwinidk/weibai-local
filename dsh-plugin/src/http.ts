import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { dayKey, dayRange } from '../../src/shared/time'
import { NoteConflictError, NoteVaultError } from '../../src/core/note-vault'
import type { TodoStatus } from '../../src/core/schema'
import { TodoNotFoundError, TodoValidationError } from '../../src/core/errors'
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

function resolveDueAt(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  const today = dayRange(dayKey(Date.now()))
  return today.to - 1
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
        const dueAt = resolveDueAt(body.dueAt)
        const store = await runtime.getStore()
        const todo = await store.create({
          kind: 'task',
          title,
          description,
          dueAt,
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
        const store = await runtime.getStore()
        const todo = await store.setStatus(segments[1]!, status as TodoStatus)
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
        sendJson(res, 200, { deleted: true })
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
      const message = err instanceof Error ? err.message : String(err)
      let status = err instanceof HttpError ? err.status : 500
      if (!(err instanceof HttpError)) {
        if (err instanceof NoteConflictError) status = 409
        else if (err instanceof NoteVaultError) status = /不存在/.test(message) ? 404 : 400
        else if (err instanceof TodoNotFoundError) status = 404
        else if (err instanceof TodoValidationError) status = 400
      }
      if (!res.headersSent) sendJson(res, status, { error: message })
      else res.end()
    }
  }
}
