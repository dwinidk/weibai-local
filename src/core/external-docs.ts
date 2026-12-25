import { createHash } from 'node:crypto'
import { watchFile, unwatchFile, type Stats } from 'node:fs'
import { access, constants } from 'node:fs/promises'
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  realpath,
  rm,
  stat
} from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import type {
  ExternalDocChangedEvent,
  ExternalDocRecord,
  ExternalDocSaveInput,
  NoteImageResult
} from '../shared/notes'
import { encodeMarkdownDestination, externalDocAssetUrl } from '../shared/external-links'
import { atomicWriteFile, atomicWriteText } from './atomic'

const MAX_DOC_BYTES = 4 * 1024 * 1024
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_HISTORY = 20
const UTF8_BOM = '\uFEFF'
const FRONTMATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/
const RECOGNIZED_FIELDS = ['id', 'title', 'created', 'updated', 'tags', 'aliases', 'date']

export class ExternalDocError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ExternalDocError'
  }
}

export class ExternalDocConflictError extends ExternalDocError {
  constructor() {
    super('文件已在外部修改，请重新加载后再保存')
    this.name = 'ExternalDocConflictError'
  }
}

interface ParsedExternalDoc {
  bom: boolean
  prefix: string
  body: string
  title: string
  lineEnding: '\n' | '\r\n'
  createdAt: number | null
}

interface ExternalSession {
  id: string
  path: string
  fileName: string
  prefix: string
  bom: boolean
  lineEnding: '\n' | '\r\n'
  title: string
  size: number
  readOnly: boolean
  lastKnownMtime: number
  watching: boolean
  watchListener: ((curr: Stats, prev: Stats) => void) | null
}

export function externalDocIdForPath(filePath: string): string {
  const absolute = resolve(filePath)
  const key = process.platform === 'win32' ? absolute.toLowerCase() : absolute
  return `ext_${createHash('sha1').update(key).digest('hex').slice(0, 12)}`
}

/**
 * 外部 Markdown 文档会话：直接读写原文件，不把文件搬进笔记库。
 * 保存前按 mtime 做冲突检测，并保留原文件的 frontmatter、BOM 与换行风格。
 */
export class ExternalDocStore {
  private readonly dataDir: string
  private readonly sessions = new Map<string, ExternalSession>()
  private readonly listeners = new Set<(event: ExternalDocChangedEvent) => void>()
  private readonly sessionQueues = new Map<string, Promise<void>>()

  constructor(dataDir: string) {
    this.dataDir = resolve(dataDir)
  }

  subscribe(listener: (event: ExternalDocChangedEvent) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async open(pathInput: string): Promise<ExternalDocRecord> {
    if (typeof pathInput !== 'string' || !pathInput.trim()) {
      throw new ExternalDocError('文件路径不正确')
    }
    const requested = resolve(pathInput)
    let real: string
    try {
      real = await realpath(requested)
    } catch {
      throw new ExternalDocError('文件不存在或无法访问')
    }
    const ext = extname(real).toLowerCase()
    if (ext !== '.md' && ext !== '.markdown') {
      throw new ExternalDocError('只能打开 .md 或 .markdown 文件')
    }
    let info: Stats
    try {
      info = await stat(real)
    } catch {
      throw new ExternalDocError('文件不存在或无法访问')
    }
    if (!info.isFile()) {
      throw new ExternalDocError('只能打开 Markdown 文件，不能打开文件夹')
    }
    if (info.size > MAX_DOC_BYTES) {
      throw new ExternalDocError('文件超过 4MB，暂不支持用未白打开')
    }

    const id = externalDocIdForPath(real)
    let session = this.sessions.get(id)
    if (!session) {
      session = {
        id,
        path: real,
        fileName: basename(real),
        prefix: '',
        bom: false,
        lineEnding: '\n',
        title: '',
        size: info.size,
        readOnly: false,
        lastKnownMtime: info.mtimeMs,
        watching: false,
        watchListener: null
      }
      this.sessions.set(id, session)
    }
    session.readOnly = await isReadOnly(real)
    const record = await this.readSession(session)
    this.watchSession(session)
    return record
  }

  async get(id: string): Promise<ExternalDocRecord | null> {
    const session = this.sessions.get(id)
    if (!session) return null
    return this.enqueueSession(session.id, async () => {
      try {
        return await this.readSession(session)
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw err
      }
    })
  }

  async save(input: ExternalDocSaveInput): Promise<ExternalDocRecord> {
    if (!input || typeof input.id !== 'string') throw new ExternalDocError('外部文档参数不正确')
    if (typeof input.content !== 'string') throw new ExternalDocError('文档内容不正确')
    if (Buffer.byteLength(input.content, 'utf8') > MAX_DOC_BYTES) {
      throw new ExternalDocError('单篇笔记不能超过 4MB')
    }
    const session = this.requireSession(input.id)
    if (session.readOnly) throw new ExternalDocError('文件为只读，无法保存')

    // 同一文档的读 / 写按调用顺序串行执行，避免两个基于同一 baseUpdatedAt 的保存都先通过 stat 再互相覆盖。
    return this.enqueueSession(session.id, async () => {
      let info: Stats
      try {
        info = await stat(session.path)
      } catch {
        throw new ExternalDocError('原文件已被移动或删除，无法保存')
      }
      if (!info.isFile()) throw new ExternalDocError('原文件已被移动或删除，无法保存')
      if (Number.isFinite(input.baseUpdatedAt) && Math.abs(input.baseUpdatedAt! - info.mtimeMs) > 0.5) {
        throw new ExternalDocConflictError()
      }

      await this.saveHistory(session)
      // 复制历史期间外部编辑器仍可能写入；落盘前再核验一次，缩短冲突检测的 TOCTOU 窗口。
      let latest: Stats
      try {
        latest = await stat(session.path)
      } catch {
        throw new ExternalDocError('原文件已被移动或删除，无法保存')
      }
      if (!latest.isFile()) throw new ExternalDocError('原文件已被移动或删除，无法保存')
      if (Number.isFinite(input.baseUpdatedAt) && Math.abs(input.baseUpdatedAt! - latest.mtimeMs) > 0.5) {
        throw new ExternalDocConflictError()
      }

      const normalizedBody = input.content.replace(/\r\n/g, '\n')
      const bodyOut = session.lineEnding === '\r\n' ? normalizedBody.replace(/\n/g, '\r\n') : normalizedBody
      const nextRaw = `${session.bom ? UTF8_BOM : ''}${session.prefix}${bodyOut}`
      try {
        await atomicWriteText(session.path, nextRaw)
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code
        if (code === 'ENOENT') throw new ExternalDocError('原文件已被移动或删除，无法保存')
        if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
          throw new ExternalDocError('文件不可写（只读或被其他程序占用）')
        }
        throw err
      }

      const nextInfo = await stat(session.path)
      const parsed = parseExternalDocument(nextRaw)
      session.lastKnownMtime = nextInfo.mtimeMs
      session.size = nextInfo.size
      session.title = parsed.title || titleFromFileName(session.fileName)
      session.prefix = parsed.prefix
      session.bom = parsed.bom
      session.lineEnding = parsed.lineEnding
      return buildRecord(session, parsed, nextInfo)
    })
  }

  async saveImage(id: string, data: Buffer, extInput: string): Promise<NoteImageResult> {
    const session = this.requireSession(id)
    const ext = normalizeImageExt(extInput)
    if (!ext) throw new ExternalDocError('只支持 PNG、JPG 图片')
    if (data.length === 0) throw new ExternalDocError('图片为空')
    if (data.length > MAX_IMAGE_BYTES) throw new ExternalDocError('单张图片不能超过 20MB')

    const base = basename(session.fileName, extname(session.fileName))
    const assetsDir = join(dirname(session.path), `${base}.assets`)
    await mkdir(assetsDir, { recursive: true })
    const hash = createHash('sha1').update(data).digest('hex').slice(0, 16)
    const file = `${hash}${ext}`
    const target = join(assetsDir, file)
    try {
      await lstat(target)
    } catch {
      await atomicWriteFile(target, data)
    }
    const relativePath = `${base}.assets/${file}`
    return {
      file,
      url: externalDocAssetUrl(id, relativePath),
      markdown: `![图片](./${encodeMarkdownDestination(relativePath)})`
    }
  }

  /** 只允许读取外部文档所在目录内的图片，解析符号链接后仍必须落在该目录内。 */
  async assetPath(id: string, fileInput: string): Promise<string> {
    const session = this.requireSession(id)
    let decoded: string
    try {
      decoded = decodeURIComponent(fileInput)
    } catch {
      throw new ExternalDocError('图片路径不正确')
    }
    const normalized = decoded.replace(/\\/g, '/').replace(/^\/+/, '')
    if (!normalized || normalized.includes('\0') || isAbsolute(normalized) || /^[A-Za-z]:/.test(normalized)) {
      throw new ExternalDocError('图片路径不合法')
    }
    const segments = normalized.split('/')
    if (segments.some((part) => part === '' || part === '.' || part === '..')) {
      throw new ExternalDocError('图片路径不合法')
    }

    const root = dirname(session.path)
    const target = resolve(root, ...segments)
    const rel = relative(root, target)
    if (!rel || rel.startsWith(`..${sep}`) || rel === '..' || isAbsolute(rel)) {
      throw new ExternalDocError('图片路径不合法')
    }
    let realRoot: string
    let realTarget: string
    try {
      ;[realRoot, realTarget] = await Promise.all([realpath(root), realpath(target)])
    } catch {
      throw new ExternalDocError('图片不存在')
    }
    const realRel = relative(realRoot, realTarget)
    if (!realRel || realRel.startsWith(`..${sep}`) || realRel === '..' || isAbsolute(realRel)) {
      throw new ExternalDocError('图片路径不合法')
    }
    const info = await lstat(realTarget)
    if (!info.isFile() || info.size > MAX_IMAGE_BYTES) throw new ExternalDocError('图片不存在')
    return realTarget
  }

  dispose(): void {
    for (const session of this.sessions.values()) {
      if (session.watching && session.watchListener) {
        unwatchFile(session.path, session.watchListener)
      }
      session.watching = false
      session.watchListener = null
    }
    this.sessions.clear()
    this.listeners.clear()
  }

  private requireSession(id: string): ExternalSession {
    const session = this.sessions.get(id)
    if (!session) throw new ExternalDocError('外部文档未打开或已失效')
    return session
  }

  private async readSession(session: ExternalSession): Promise<ExternalDocRecord> {
    const info = await stat(session.path)
    if (!info.isFile()) throw new ExternalDocError('目标不是文件')
    if (info.size > MAX_DOC_BYTES) throw new ExternalDocError('文件超过 4MB，暂不支持用未白打开')
    const raw = await readFile(session.path, 'utf8')
    const parsed = parseExternalDocument(raw)
    session.prefix = parsed.prefix
    session.bom = parsed.bom
    session.lineEnding = parsed.lineEnding
    session.title = parsed.title || titleFromFileName(session.fileName)
    session.size = info.size
    session.lastKnownMtime = info.mtimeMs
    return buildRecord(session, parsed, info)
  }

  private watchSession(session: ExternalSession): void {
    if (session.watching) return
    const listener = (curr: Stats): void => {
      const mtime = curr.mtimeMs
      if (!(mtime > 0)) {
        if (session.lastKnownMtime !== 0) {
          session.lastKnownMtime = 0
          this.emitChange(session.id, 0)
        }
        return
      }
      if (Math.abs(mtime - session.lastKnownMtime) <= 0.5) return
      session.lastKnownMtime = mtime
      this.emitChange(session.id, mtime)
    }
    session.watchListener = listener
    watchFile(session.path, { interval: 700, persistent: false }, listener)
    session.watching = true
  }

  private emitChange(id: string, updatedAt: number): void {
    for (const listener of [...this.listeners]) {
      try {
        listener({ id, updatedAt })
      } catch (err) {
        console.error('[external-docs] 变更监听器异常', err)
      }
    }
  }

  private enqueueSession<T>(id: string, task: () => Promise<T>): Promise<T> {
    const previous = this.sessionQueues.get(id) ?? Promise.resolve()
    const run = previous.then(task, task)
    const tail = run.then(
      () => undefined,
      () => undefined
    )
    this.sessionQueues.set(id, tail)
    void tail.then(() => {
      if (this.sessionQueues.get(id) === tail) this.sessionQueues.delete(id)
    })
    return run
  }

  private async saveHistory(session: ExternalSession): Promise<void> {
    try {
      const dir = join(this.dataDir, 'external-history', session.id)
      await mkdir(dir, { recursive: true })
      let stamp = Date.now()
      let target = join(dir, `${stamp}.md`)
      while (await pathExists(target)) {
        stamp += 1
        target = join(dir, `${stamp}.md`)
      }
      await copyFile(session.path, target)
      const files = (await readdir(dir)).filter((name) => name.endsWith('.md')).sort()
      while (files.length > MAX_HISTORY) {
        const oldest = files.shift()
        if (oldest) await rm(join(dir, oldest), { force: true })
      }
    } catch (err) {
      console.warn('[external-docs] 保存历史版本失败', err)
    }
  }
}

function buildRecord(session: ExternalSession, parsed: ParsedExternalDoc, info: Stats): ExternalDocRecord {
  return {
    id: session.id,
    path: session.path,
    fileName: session.fileName,
    title: parsed.title || titleFromFileName(session.fileName),
    content: parsed.body.replace(/\r\n/g, '\n'),
    createdAt: parsed.createdAt ?? info.birthtimeMs,
    updatedAt: info.mtimeMs,
    size: info.size,
    readOnly: session.readOnly
  }
}

function parseExternalDocument(raw: string): ParsedExternalDoc {
  const bom = raw.startsWith(UTF8_BOM)
  const text = bom ? raw.slice(1) : raw
  const block = FRONTMATTER.exec(text)
  let prefix = ''
  let body = text
  let frontTitle = ''
  let createdAt: number | null = null

  if (block) {
    const pairs: Record<string, string> = {}
    let valid = true
    for (const line of (block[1] ?? '').split(/\r?\n/)) {
      if (!line.trim()) continue
      if (/^\s/.test(line)) continue
      const index = line.indexOf(':')
      if (index <= 0) {
        valid = false
        break
      }
      const key = line.slice(0, index).trim()
      if (!/^[A-Za-z_][\w-]*$/.test(key)) {
        valid = false
        break
      }
      pairs[key] = line.slice(index + 1).trim()
    }
    const recognized = RECOGNIZED_FIELDS.some((key) => key in pairs)
    if (valid && recognized) {
      prefix = text.slice(0, block[0].length)
      body = text.slice(block[0].length)
      frontTitle = parseYamlString(pairs.title)
      createdAt = parseTimestamp(pairs.created)
    }
  }

  const title = sanitizeTitle(frontTitle || titleFromBody(body))
  return {
    bom,
    prefix,
    body,
    title,
    lineEnding: detectLineEnding(text),
    createdAt
  }
}

function detectLineEnding(text: string): '\n' | '\r\n' {
  let crlf = 0
  let lf = 0
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) !== 10) continue
    if (index > 0 && text.charCodeAt(index - 1) === 13) crlf += 1
    else lf += 1
  }
  return crlf > lf ? '\r\n' : '\n'
}

function parseYamlString(value: string | undefined): string {
  if (!value) return ''
  if (value.startsWith('"')) {
    try {
      return String(JSON.parse(value))
    } catch {
      return value.slice(1, -1)
    }
  }
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1)
  return value
}

function parseTimestamp(value: string | undefined): number | null {
  if (!value) return null
  const parsed = Date.parse(parseYamlString(value))
  return Number.isFinite(parsed) ? parsed : null
}

function titleFromBody(body: string): string {
  for (const line of body.split(/\r?\n/)) {
    const match = line.match(/^\s*#{1,6}\s+(.+?)\s*$/)
    if (match?.[1]) return match[1].replace(/[*_`]/g, '').trim()
  }
  return ''
}

function titleFromFileName(fileName: string): string {
  return sanitizeTitle(basename(fileName, extname(fileName))) || '未命名文档'
}

function sanitizeTitle(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, 200)
}

function normalizeImageExt(value: string): string | null {
  const ext = value.toLowerCase()
  if (ext === '.png' || ext === 'png') return '.png'
  if (ext === '.jpg' || ext === '.jpeg' || ext === 'jpg' || ext === 'jpeg') return '.jpg'
  return null
}

async function pathExists(file: string): Promise<boolean> {
  try {
    await lstat(file)
    return true
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw err
  }
}

async function isReadOnly(file: string): Promise<boolean> {
  try {
    await access(file, constants.W_OK)
    return false
  } catch {
    return true
  }
}
