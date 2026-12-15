import { createHash, randomUUID } from 'node:crypto'
import { watch, type FSWatcher } from 'node:fs'
import { copyFile, lstat, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import type {
  NoteBook,
  NoteChunk,
  NoteCreateInput,
  NoteFolderNode,
  NoteImageResult,
  NoteListPayload,
  NoteMeta,
  NoteReadPayload,
  NoteRecord,
  NoteSearchHit,
  NoteTrashItem,
  NoteUpdateInput
} from '../../shared/notes'
import { atomicWriteJson, atomicWriteText } from './atomic'

const META_DIR = '.weibai'
const DEFAULT_FOLDER = '未分类'
const MAX_NOTE_BYTES = 4 * 1024 * 1024
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_TITLE_LENGTH = 200
const MAX_FOLDER_DEPTH = 8

interface VaultConfig {
  version: 1
  root: string | null
}

interface NoteEntry {
  meta: NoteMeta
  content: string
}

interface ParsedFile {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  content: string
}

interface TrashMeta {
  version: 1
  id: string
  title: string
  folder: string
  fileName?: string
  deletedAt: number
}

export class NoteVaultError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NoteVaultError'
  }
}

export class NoteConflictError extends NoteVaultError {
  constructor() {
    super('笔记已在外部修改，请重新加载后再保存')
    this.name = 'NoteConflictError'
  }
}

export class NoteVault {
  readonly dataDir: string
  private readonly configPath: string
  private root = ''
  private entries = new Map<string, NoteEntry>()
  private folders = new Set<string>()
  private revision = 0
  private initialized = false
  private error: string | null = null
  private watcher: FSWatcher | null = null
  private watchTimer: NodeJS.Timeout | null = null
  private readonly listeners = new Set<(revision: number) => void>()

  constructor(dataDir: string) {
    this.dataDir = resolve(dataDir)
    this.configPath = join(this.dataDir, 'notes-config.json')
  }

  async init(): Promise<void> {
    const configured = await this.loadConfig()
    const fallback = join(this.dataDir, 'notes')
    if (configured) {
      try {
        await this.openRoot(configured)
        return
      } catch (err) {
        this.error = `无法打开笔记库：${describeFsError(err)}`
      }
    }
    try {
      await this.openRoot(fallback)
    } catch (err) {
      this.error = `无法创建笔记库：${describeFsError(err)}`
    }
  }

  vaultPath(): string {
    return this.root
  }

  lastError(): string | null {
    return this.error
  }

  currentRevision(): number {
    return this.revision
  }

  subscribe(listener: (revision: number) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async setRoot(nextRoot: string): Promise<void> {
    const target = resolve(nextRoot)
    if (target === this.root) return
    await this.openRoot(target)
    this.error = null
    await atomicWriteJson(this.configPath, { version: 1, root: target } satisfies VaultConfig)
  }

  getListPayload(): NoteListPayload {
    return {
      notes: this.listMeta(),
      folders: this.folderTree(),
      books: this.books(),
      vaultPath: this.root,
      revision: this.revision
    }
  }

  listMeta(): NoteMeta[] {
    return [...this.entries.values()]
      .map((entry) => entry.meta)
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }

  get(id: string): NoteRecord | null {
    const entry = this.entries.get(id)
    if (!entry) return null
    return { ...entry.meta, content: entry.content }
  }

  async create(input: NoteCreateInput): Promise<NoteRecord> {
    const title = sanitizeTitle(input.title)
    const folder = sanitizeFolder(input.folder ?? DEFAULT_FOLDER)
    const folderAbs = this.resolveFolder(folder)
    await mkdir(folderAbs, { recursive: true })
    const now = Date.now()
    const id = this.nextId()
    const file = `${dateKey(now)}-${id.slice(3, 11)}.md`
    const absolute = join(folderAbs, file)
    const content = normalizeContent(input.content ?? '')
    const parsed: ParsedFile = { id, title, createdAt: now, updatedAt: now, content }
    await atomicWriteText(absolute, renderNote(parsed))
    const info = await stat(absolute)
    parsed.updatedAt = info.mtimeMs
    const relFile = toPosix(relative(this.root, absolute))
    const meta = this.metaFor(parsed, relFile)
    this.entries.set(id, { meta, content })
    this.touchFolders(folder)
    this.bumpRevision()
    return { ...meta, content }
  }

  async update(input: NoteUpdateInput): Promise<NoteRecord> {
    const entry = this.entries.get(input.id)
    if (!entry) throw new NoteVaultError('笔记不存在')
    if (input.baseUpdatedAt !== undefined && input.baseUpdatedAt !== entry.meta.updatedAt) {
      throw new NoteConflictError()
    }
    const absolute = join(this.root, entry.meta.file)
    await this.saveHistory(entry)
    const now = Date.now()
    const title = input.title === undefined ? entry.meta.title : sanitizeTitle(input.title)
    const content = input.content === undefined ? entry.content : sanitizeContent(input.content)
    const parsed: ParsedFile = {
      id: entry.meta.id,
      title,
      createdAt: entry.meta.createdAt,
      updatedAt: now,
      content
    }
    await atomicWriteText(absolute, renderNote(parsed))
    const info = await stat(absolute)
    parsed.updatedAt = info.mtimeMs
    const meta = this.metaFor(parsed, entry.meta.file)
    entry.meta = meta
    entry.content = content
    this.bumpRevision()
    return { ...meta, content }
  }

  async remove(id: string): Promise<boolean> {
    const entry = this.entries.get(id)
    if (!entry) return false
    const absolute = join(this.root, entry.meta.file)
    const trashDir = join(this.root, META_DIR, 'trash', `${Date.now()}-${id}`)
    await mkdir(trashDir, { recursive: true })
    const meta: TrashMeta = {
      version: 1,
      id,
      title: entry.meta.title,
      folder: entry.meta.folder,
      fileName: basename(entry.meta.file),
      deletedAt: Date.now()
    }
    await atomicWriteJson(join(trashDir, 'meta.json'), meta)
    try {
      await rename(absolute, join(trashDir, 'note.md'))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    }
    const assetsDir = this.assetsDir(entry)
    try {
      await rename(assetsDir, join(trashDir, `${basename(entry.meta.file, extname(entry.meta.file))}.assets`))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    }
    this.entries.delete(id)
    this.bumpRevision()
    return true
  }

  async move(id: string, folderInput: string): Promise<NoteRecord> {
    const entry = this.entries.get(id)
    if (!entry) throw new NoteVaultError('笔记不存在')
    const folder = sanitizeFolder(folderInput)
    if (folder === entry.meta.folder) return { ...entry.meta, content: entry.content }
    const targetDir = this.resolveFolder(folder)
    await mkdir(targetDir, { recursive: true })
    const fileName = basename(entry.meta.file)
    const target = join(targetDir, fileName)
    await rename(join(this.root, entry.meta.file), target)
    const oldAssets = this.assetsDir(entry)
    const newAssets = join(targetDir, `${basename(fileName, extname(fileName))}.assets`)
    try {
      await rename(oldAssets, newAssets)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    }
    const relFile = toPosix(relative(this.root, target))
    entry.meta = { ...entry.meta, folder, file: relFile }
    this.touchFolders(folder)
    this.bumpRevision()
    return { ...entry.meta, content: entry.content }
  }

  async createFolder(folderInput: string): Promise<NoteFolderNode[]> {
    const folder = sanitizeFolder(folderInput)
    if (!folder) throw new NoteVaultError('文件夹名称不能为空')
    await mkdir(this.resolveFolder(folder), { recursive: true })
    this.touchFolders(folder)
    this.bumpRevision()
    return this.folderTree()
  }

  search(query: string, limit = 30): NoteSearchHit[] {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
    if (tokens.length === 0) return []
    const hits: NoteSearchHit[] = []
    for (const entry of this.entries.values()) {
      const haystack = `${entry.meta.title}\n${entry.meta.folder}\n${entry.content}`.toLowerCase()
      if (!tokens.every((token) => haystack.includes(token))) continue
      let score = 0
      for (const token of tokens) {
        if (entry.meta.title.toLowerCase().includes(token)) score += 8
        if (entry.meta.folder.toLowerCase().includes(token)) score += 3
        if (entry.content.toLowerCase().includes(token)) score += 1
      }
      hits.push({
        note: entry.meta,
        snippet: snippetAround(entry.content, tokens[0] ?? ''),
        score
      })
    }
    return hits
      .sort((a, b) => b.score - a.score || b.note.updatedAt - a.note.updatedAt)
      .slice(0, limit)
  }

  grep(pattern: string, limit = 30): NoteSearchHit[] {
    let regex: RegExp
    try {
      regex = new RegExp(pattern, 'i')
    } catch {
      throw new NoteVaultError('表达式不是合法的正则表达式')
    }
    const hits: NoteSearchHit[] = []
    for (const entry of this.entries.values()) {
      if (!regex.test(entry.content)) continue
      const match = regex.exec(entry.content)
      hits.push({
        note: entry.meta,
        snippet: match ? snippetAround(entry.content, match[0]) : entry.meta.excerpt,
        score: 0
      })
      if (hits.length >= limit) break
    }
    return hits
  }

  readForMcp(
    id: string,
    offset: number,
    limit: number,
    query?: string
  ): NoteReadPayload | null {
    const entry = this.entries.get(id)
    if (!entry) return null
    let chunks = splitChunks(entry.content)
    if (query && query.trim()) {
      const needle = query.trim().toLowerCase()
      chunks = chunks.filter((chunk) => chunk.text.toLowerCase().includes(needle))
    }
    const start = Math.max(0, offset)
    const page = chunks.slice(start, start + limit)
    const nextOffset = start + page.length < chunks.length ? start + page.length : null
    return {
      note: entry.meta,
      chunks: page,
      content: page.map((chunk) => chunk.text).join('\n\n'),
      nextOffset,
      totalChunks: chunks.length
    }
  }

  async readTrash(): Promise<NoteTrashItem[]> {
    const trashRoot = join(this.root, META_DIR, 'trash')
    const items: NoteTrashItem[] = []
    let dirs: string[]
    try {
      dirs = await readdir(trashRoot)
    } catch {
      return items
    }
    for (const dir of dirs) {
      try {
        const meta = JSON.parse(await readFile(join(trashRoot, dir, 'meta.json'), 'utf8')) as TrashMeta
        if (typeof meta.id !== 'string' || typeof meta.title !== 'string') continue
        items.push({
          id: meta.id,
          title: meta.title,
          folder: meta.folder,
          deletedAt: meta.deletedAt,
          file: dir
        })
      } catch {
        // 忽略不完整的回收站条目。
      }
    }
    return items.sort((a, b) => b.deletedAt - a.deletedAt)
  }

  async restoreTrash(id: string): Promise<boolean> {
    const items = await this.readTrash()
    const item = items.find((entry) => entry.id === id)
    if (!item) return false
    const trashDir = join(this.root, META_DIR, 'trash', item.file)
    const targetFolder = this.resolveFolder(item.folder || DEFAULT_FOLDER)
    await mkdir(targetFolder, { recursive: true })
    let originalName = ''
    try {
      const meta = JSON.parse(await readFile(join(trashDir, 'meta.json'), 'utf8')) as TrashMeta
      if (typeof meta.fileName === 'string' && /^[^\\/]+\.md$/i.test(meta.fileName)) {
        originalName = basename(meta.fileName)
      }
    } catch {
      // 旧版回收站没有原始文件名，退回按日期命名。
    }
    let targetFile = originalName || `${dateKey(Date.now())}-${id.slice(3, 11)}.md`
    const occupied = await lstat(join(targetFolder, targetFile)).then(
      () => true,
      () => false
    )
    if (occupied) {
      targetFile = `${basename(targetFile, extname(targetFile))}-${id.slice(3, 11)}.md`
    }
    const targetPath = join(targetFolder, targetFile)
    await rename(join(trashDir, 'note.md'), targetPath)
    const assets = await readdir(trashDir).catch(() => [] as string[])
    const assetDir = assets.find((name) => name.endsWith('.assets'))
    const oldBase = assetDir ? assetDir.slice(0, -'.assets'.length) : ''
    const newBase = basename(targetFile, extname(targetFile))
    if (assetDir) {
      await rename(
        join(trashDir, assetDir),
        join(targetFolder, `${newBase}.assets`)
      ).catch(() => undefined)
    }
    if (oldBase && oldBase !== newBase) {
      const markdown = await readFile(targetPath, 'utf8')
      const next = markdown.split(`./${oldBase}.assets/`).join(`./${newBase}.assets/`)
      if (next !== markdown) await atomicWriteText(targetPath, next)
    }
    await rm(trashDir, { recursive: true, force: true })
    await this.scan()
    return true
  }

  async purgeTrash(id: string): Promise<boolean> {
    const items = await this.readTrash()
    const item = items.find((entry) => entry.id === id)
    if (!item) return false
    await rm(join(this.root, META_DIR, 'trash', item.file), { recursive: true, force: true })
    return true
  }

  async saveImage(id: string, data: Buffer, extInput: string): Promise<NoteImageResult> {
    const entry = this.entries.get(id)
    if (!entry) throw new NoteVaultError('笔记不存在')
    const ext = normalizeImageExt(extInput)
    if (!ext) throw new NoteVaultError('只支持 PNG、JPG 图片')
    if (data.length === 0) throw new NoteVaultError('图片为空')
    if (data.length > MAX_IMAGE_BYTES) throw new NoteVaultError('单张图片不能超过 20MB')
    const assetsDir = this.assetsDir(entry)
    await mkdir(assetsDir, { recursive: true })
    const hash = createHash('sha1').update(data).digest('hex').slice(0, 16)
    const file = `${hash}${ext}`
    const target = join(assetsDir, file)
    try {
      await lstat(target)
    } catch {
      await writeFile(target, data)
    }
    const noteBase = basename(entry.meta.file, extname(entry.meta.file))
    return {
      file,
      url: noteAssetUrl(id, file),
      markdown: `![图片](./${noteBase}.assets/${file})`
    }
  }

  async assetPath(noteId: string, fileInput: string): Promise<string> {
    const entry = this.entries.get(noteId)
    if (!entry) throw new NoteVaultError('笔记不存在')
    const file = decodeURIComponent(fileInput).replace(/^\/+/, '')
    if (!file || file.includes('..') || isAbsolute(file)) {
      throw new NoteVaultError('图片路径不合法')
    }
    const root = this.assetsDir(entry)
    const target = resolve(root, file)
    const rel = relative(root, target)
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
      throw new NoteVaultError('图片路径不合法')
    }
    const rootInfo = await lstat(root).catch(() => null)
    if (!rootInfo || rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) {
      throw new NoteVaultError('图片不存在')
    }
    const info = await lstat(target).catch(() => null)
    if (!info || !info.isFile()) throw new NoteVaultError('图片不存在')
    return target
  }

  async chooseImageFromPath(id: string, source: string): Promise<NoteImageResult> {
    const ext = normalizeImageExt(extname(source))
    if (!ext) throw new NoteVaultError('只支持 PNG、JPG 图片')
    const data = await readFile(source)
    return this.saveImage(id, data, ext)
  }

  async dispose(): Promise<void> {
    if (this.watchTimer) {
      clearTimeout(this.watchTimer)
      this.watchTimer = null
    }
    this.watcher?.close()
    this.watcher = null
    this.listeners.clear()
  }

  private async loadConfig(): Promise<string | null> {
    try {
      const parsed = JSON.parse(await readFile(this.configPath, 'utf8')) as VaultConfig
      return typeof parsed.root === 'string' ? parsed.root : null
    } catch {
      return null
    }
  }

  private async openRoot(nextRoot: string): Promise<void> {
    const target = resolve(nextRoot)
    this.watcher?.close()
    this.watcher = null
    this.root = target
    await mkdir(target, { recursive: true })
    await mkdir(join(target, META_DIR, 'history'), { recursive: true })
    await mkdir(join(target, META_DIR, 'trash'), { recursive: true })
    await mkdir(join(target, DEFAULT_FOLDER), { recursive: true })
    this.initialized = false
    this.entries.clear()
    this.folders.clear()
    await this.scan()
    this.startWatcher()
  }

  private startWatcher(): void {
    try {
      this.watcher = watch(this.root, { recursive: true }, (_event, filename) => {
        const name = filename ? filename.toString() : ''
        if (name.startsWith(META_DIR) || name.includes(`${META_DIR}\\`) || name.includes(`${META_DIR}/`)) {
          return
        }
        if (this.watchTimer) clearTimeout(this.watchTimer)
        this.watchTimer = setTimeout(() => {
          this.watchTimer = null
          void this.scan().catch((err: unknown) => {
            console.warn('[notes] 重新扫描笔记失败', err)
          })
        }, 350)
      })
    } catch (err) {
      console.warn('[notes] 无法监听笔记目录，外部修改需要重新打开管理器', err)
    }
  }

  private async scan(): Promise<void> {
    if (!this.root) return
    const entries = new Map<string, NoteEntry>()
    const folders = new Set<string>()
    await this.walk(this.root, '', entries, folders)
    const changed = this.entriesChanged(entries)
    this.entries = entries
    this.folders = folders
    if (this.initialized && changed) this.bumpRevision()
    this.initialized = true
  }

  private async walk(
    dir: string,
    relDir: string,
    entries: Map<string, NoteEntry>,
    folders: Set<string>
  ): Promise<void> {
    let items
    try {
      items = await readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const item of items) {
      if (item.name.startsWith('.')) continue
      const absolute = join(dir, item.name)
      const rel = relDir ? `${relDir}/${item.name}` : item.name
      if (item.isSymbolicLink()) continue
      if (item.isDirectory()) {
        // 笔记同名的 .assets 目录属于图片附件，不参与文件夹树。
        if (item.name.toLowerCase().endsWith('.assets')) continue
        folders.add(toPosix(rel))
        await this.walk(absolute, rel, entries, folders)
        continue
      }
      if (!item.isFile() || !/\.md$/i.test(item.name)) continue
      try {
        const info = await stat(absolute)
        if (info.size > MAX_NOTE_BYTES) {
          console.warn(`[notes] 跳过超过 4MB 的笔记: ${rel}`)
          continue
        }
        const parsed = await this.readNoteFile(absolute, toPosix(rel))
        let id = parsed.meta.id
        if (entries.has(id)) {
          id = `note_${createHash('sha1').update(toPosix(rel)).digest('hex').slice(0, 10)}`
        }
        entries.set(id, {
          meta: { ...parsed.meta, id },
          content: parsed.content
        })
      } catch (err) {
        console.warn(`[notes] 读取笔记失败: ${rel}`, err)
      }
    }
  }

  private async readNoteFile(
    absolute: string,
    relFile: string
  ): Promise<{ meta: NoteMeta; content: string }> {
    const raw = await readFile(absolute, 'utf8')
    const info = await stat(absolute)
    const parsed = parseNote(raw, relFile, info.mtimeMs, info.birthtimeMs)
    return { meta: this.metaFor(parsed, relFile), content: parsed.content }
  }

  private metaFor(parsed: ParsedFile, relFile: string): NoteMeta {
    const image = firstImage(parsed.content)
    const folder = toPosix(dirname(relFile)) === '.' ? '' : toPosix(dirname(relFile))
    return {
      id: parsed.id,
      title: parsed.title,
      folder,
      file: relFile,
      excerpt: excerptOf(parsed.content, parsed.title),
      createdAt: parsed.createdAt,
      updatedAt: parsed.updatedAt,
      hasImage: image !== null,
      thumbnailUrl: image ? noteAssetUrl(parsed.id, image, 128) : null
    }
  }

  private entriesChanged(next: Map<string, NoteEntry>): boolean {
    if (next.size !== this.entries.size) return true
    for (const [id, entry] of next) {
      const prev = this.entries.get(id)
      if (!prev) return true
      if (prev.meta.file !== entry.meta.file) return true
      if (prev.meta.updatedAt !== entry.meta.updatedAt) return true
      if (prev.content !== entry.content) return true
    }
    return false
  }

  private folderTree(): NoteFolderNode[] {
    const counts = new Map<string, number>()
    for (const entry of this.entries.values()) {
      if (!entry.meta.folder) continue
      const parts = entry.meta.folder.split('/')
      for (let i = 1; i <= parts.length; i += 1) {
        const path = parts.slice(0, i).join('/')
        this.folders.add(path)
        counts.set(path, (counts.get(path) ?? 0) + 1)
      }
    }
    const roots: NoteFolderNode[] = []
    const nodes = new Map<string, NoteFolderNode>()
    const sorted = [...this.folders].sort((a, b) => a.localeCompare(b, 'zh-CN'))
    for (const path of sorted) {
      const name = path.split('/').pop() ?? path
      const node: NoteFolderNode = { path, name, count: counts.get(path) ?? 0, children: [] }
      nodes.set(path, node)
      const parentPath = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
      const parent = parentPath ? nodes.get(parentPath) : undefined
      if (parent) parent.children.push(node)
      else roots.push(node)
    }
    return roots
  }

  private books(): NoteBook[] {
    return [{ id: 'notes', name: '笔记', noteCount: this.entries.size }]
  }

  private touchFolders(folder: string): void {
    if (!folder) return
    const parts = folder.split('/')
    for (let i = 1; i <= parts.length; i += 1) this.folders.add(parts.slice(0, i).join('/'))
  }

  private resolveFolder(folder: string): string {
    const parts = folder ? folder.split('/') : []
    if (parts.length > MAX_FOLDER_DEPTH) throw new NoteVaultError('文件夹层级过深')
    const target = resolve(this.root, ...parts)
    const rel = relative(this.root, target)
    if (rel.startsWith('..') || isAbsolute(rel)) throw new NoteVaultError('文件夹路径不合法')
    return target
  }

  private assetsDir(entry: NoteEntry): string {
    return join(
      this.root,
      dirname(entry.meta.file),
      `${basename(entry.meta.file, extname(entry.meta.file))}.assets`
    )
  }

  private nextId(): string {
    for (let i = 0; i < 20; i += 1) {
      const id = `nt_${randomUUID().replace(/-/g, '').slice(0, 10)}`
      if (!this.entries.has(id)) return id
    }
    throw new NoteVaultError('无法生成笔记编号')
  }

  private async saveHistory(entry: NoteEntry): Promise<void> {
    try {
      const dir = join(this.root, META_DIR, 'history', entry.meta.id)
      await mkdir(dir, { recursive: true })
      const target = join(dir, `${Date.now()}.md`)
      await copyFile(join(this.root, entry.meta.file), target)
      const files = (await readdir(dir)).filter((name) => name.endsWith('.md')).sort()
      while (files.length > 20) {
        const oldest = files.shift()
        if (oldest) await rm(join(dir, oldest), { force: true })
      }
    } catch (err) {
      console.warn('[notes] 保存历史版本失败', err)
    }
  }

  private bumpRevision(): void {
    this.revision += 1
    for (const listener of [...this.listeners]) {
      try {
        listener(this.revision)
      } catch (err) {
        console.error('[notes] 变更监听器异常', err)
      }
    }
  }
}

function parseNote(
  raw: string,
  relFile: string,
  mtimeMs: number,
  birthtimeMs: number
): ParsedFile {
  let body = raw
  const meta: Record<string, string> = {}
  if (raw.startsWith('---')) {
    const end = raw.indexOf('\n---', 3)
    if (end !== -1) {
      const block = raw.slice(3, end)
      for (const line of block.split(/\r?\n/)) {
        const index = line.indexOf(':')
        if (index === -1) continue
        meta[line.slice(0, index).trim()] = line.slice(index + 1).trim()
      }
      body = raw.slice(end + 4).replace(/^\r?\n/, '')
    }
  }
  const fallbackId = `note_${createHash('sha1').update(relFile).digest('hex').slice(0, 10)}`
  const id = /^[A-Za-z0-9_-]{4,80}$/.test(meta.id ?? '') ? meta.id! : fallbackId
  const title = parseYamlString(meta.title) || titleFromBody(body) || basename(relFile, extname(relFile))
  const createdAt = parseTimestamp(meta.created) ?? birthtimeMs
  // 外部编辑器只改正文时 frontmatter 不会更新，用文件时间兜底保证列表排序仍然正确。
  const updatedAt = Math.max(parseTimestamp(meta.updated) ?? 0, mtimeMs)
  return { id, title: sanitizeTitle(title), createdAt, updatedAt, content: body }
}

function renderNote(note: ParsedFile): string {
  const front = [
    '---',
    `id: ${note.id}`,
    `title: ${JSON.stringify(note.title)}`,
    `created: ${new Date(note.createdAt).toISOString()}`,
    `updated: ${new Date(note.updatedAt).toISOString()}`,
    '---',
    ''
  ].join('\n')
  return `${front}${note.content}`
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

function sanitizeTitle(value: string | undefined): string {
  const title = (value ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH)
  return title || '未命名笔记'
}

function sanitizeContent(value: string): string {
  if (Buffer.byteLength(value, 'utf8') > MAX_NOTE_BYTES) {
    throw new NoteVaultError('单篇笔记不能超过 4MB')
  }
  return value.replace(/\r\n/g, '\n')
}

function normalizeContent(value: string): string {
  return sanitizeContent(value)
}

function sanitizeFolder(value: string): string {
  const raw = value.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  if (!raw || raw === '.') return ''
  const parts = raw.split('/').filter((part) => part && part !== '.')
  if (parts.length === 0) return ''
  if (parts.length > MAX_FOLDER_DEPTH) throw new NoteVaultError('文件夹层级过深')
  for (const part of parts) {
    if (part === '..') throw new NoteVaultError('文件夹名称不能包含 ..')
    if (part === META_DIR) throw new NoteVaultError('该文件夹名称由应用保留')
    if (part.length > 80) throw new NoteVaultError('文件夹名称过长')
    if (/[<>:"|?*\x00-\x1f]/.test(part)) throw new NoteVaultError('文件夹名称包含非法字符')
    if (/[. ]$/.test(part)) throw new NoteVaultError('文件夹名称不能以空格或点结尾')
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(part)) {
      throw new NoteVaultError('文件夹名称是系统保留名')
    }
  }
  return parts.join('/')
}

function excerptOf(content: string, title: string): string {
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || /^!\[[^\]]*\]\([^)]*\)$/.test(trimmed)) continue
    const plain = stripMarkdown(trimmed)
    if (!plain || plain === title) continue
    return plain.slice(0, 140)
  }
  return ''
}

function stripMarkdown(value: string): string {
  return value
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/, '')
    .replace(/^>\s*/, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function firstImage(content: string): string | null {
  const regex = /!\[[^\]]*\]\(([^)]+)\)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(content))) {
    const src = match[1]?.trim()
    if (!src || /^(https?:|data:|file:)/i.test(src)) continue
    const marker = '.assets/'
    const index = src.lastIndexOf(marker)
    if (index === -1) continue
    const file = decodeURIComponent(src.slice(index + marker.length)).replace(/^\/+/, '')
    if (!file || file.includes('..')) continue
    return file
  }
  return null
}

function noteAssetUrl(id: string, file: string, thumbnailWidth?: number): string {
  const base = `weibai-note://note/${encodeURIComponent(id)}/${file
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/')}`
  return thumbnailWidth === undefined ? base : `${base}?w=${thumbnailWidth}`
}

function splitChunks(content: string): NoteChunk[] {
  const lines = content.split(/\r?\n/)
  const chunks: NoteChunk[] = []
  let heading = ''
  let buffer: string[] = []
  const flush = (): void => {
    const text = buffer.join('\n').trim()
    if (text) chunks.push({ index: chunks.length, heading, text })
    buffer = []
  }
  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/)
    if (headingMatch) {
      flush()
      heading = headingMatch[2]?.replace(/[*_`]/g, '').trim() ?? ''
      buffer.push(line)
      continue
    }
    if (!line.trim()) {
      buffer.push(line)
      if (buffer.join('\n').trim().length > 700) flush()
      continue
    }
    buffer.push(line)
    if (buffer.join('\n').length > 1200) flush()
  }
  flush()
  if (chunks.length === 0) chunks.push({ index: 0, heading: '', text: '' })
  return chunks
}

function snippetAround(content: string, needle: string): string {
  const normalized = content.replace(/\s+/g, ' ').trim()
  if (!needle) return normalized.slice(0, 140)
  const index = normalized.toLowerCase().indexOf(needle.toLowerCase())
  if (index === -1) return normalized.slice(0, 140)
  const start = Math.max(0, index - 36)
  return normalized.slice(start, start + 160)
}

function normalizeImageExt(value: string): string | null {
  const ext = value.toLowerCase()
  if (ext === '.png' || ext === 'png') return '.png'
  if (ext === '.jpg' || ext === '.jpeg' || ext === 'jpg' || ext === 'jpeg') return '.jpg'
  return null
}

function dateKey(value: number): string {
  const date = new Date(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function toPosix(value: string): string {
  return value.replace(/\\/g, '/')
}

function describeFsError(err: unknown): string {
  const code = (err as NodeJS.ErrnoException | undefined)?.code
  if (code === 'EACCES' || code === 'EPERM') return '当前用户没有写入权限'
  if (code === 'ENOENT') return '目录不存在'
  return err instanceof Error ? err.message : String(err)
}