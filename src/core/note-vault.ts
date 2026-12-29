import { createHash, randomUUID } from 'node:crypto'
import { watch, type FSWatcher } from 'node:fs'
import { copyFile, cp, lstat, mkdir, readFile, readdir, rename, rm, stat } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { Worker } from 'node:worker_threads'
import { DEFAULT_NOTE_FOLDER } from '../shared/notes'
import type {
  NoteBacklink,
  NoteBook,
  NoteChunk,
  NoteConnections,
  NoteCreateInput,
  NoteFolderNode,
  NoteGraphEdge,
  NoteGraphNode,
  NoteGraphPayload,
  NoteGraphUnresolved,
  NoteHistoryEntry,
  NoteImageResult,
  NoteLinkRef,
  NoteListPayload,
  NoteMention,
  NoteMeta,
  NoteProperties,
  NotePropertyValue,
  NoteReadPayload,
  NoteRecord,
  NoteSearchHit,
  NoteTagCount,
  NoteTrashItem,
  NoteUpdateInput
} from '../shared/notes'
import {
  extractBodyTags,
  mergeTags,
  normalizeAliases,
  parseNoteFrontmatter,
  RESERVED_NOTE_KEYS,
  serializeFrontmatter,
  uniqueTags
} from '../shared/note-format'
import {
  contextAround,
  createWikilinkResolver,
  findUnlinkedMentions,
  parseWikilinks,
  rewriteWikilinks,
  type WikiResolvableNote,
  type WikilinkResolver
} from '../shared/note-links'
import {
  matchesNoteQuery,
  parseNoteQuery,
  querySnippetNeedle,
  scoreNoteQuery
} from '../shared/note-search'
import { atomicWriteFile, atomicWriteJson, atomicWriteText } from './atomic'
import { withFileLock } from './file-lock'

const META_DIR = '.weibai'
const MAX_NOTE_BYTES = 4 * 1024 * 1024
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const IMPORTABLE_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])
const MAX_TITLE_LENGTH = 200
const MAX_FOLDER_DEPTH = 8
const MAX_FILE_STEM_LENGTH = 80
// 扫描时并发读取文件元数据：低配机械盘上并行 I/O 比逐文件串行等待快得多。
const SCAN_CONCURRENCY = 8
const LEGACY_FILE_STEM = /^\d{4}-\d{2}-\d{2}-[0-9a-f]{8}$/i
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9]|conin\$|conout\$)(?:\..*)?$/i
interface VaultConfig {
  version: 1
  root: string | null
  /** 新笔记未指定文件夹时的默认位置；空字符串表示笔记库根目录。 */
  defaultFolder?: string
}

interface NoteEntry {
  meta: NoteMeta
  content: string
  properties: NoteProperties
  frontmatterRaw: string | null
}

interface ParsedFile {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  content: string
  properties: NoteProperties
  frontmatterRaw: string | null
}

/** 单次扫描缓存：只有文件元数据变化时才重新读取、解析正文。 */
interface ScanCacheEntry {
  size: number
  mtimeMs: number
  ctimeMs: number
  birthtimeMs: number
  meta: NoteMeta
  content: string
  properties: NoteProperties
  frontmatterRaw: string | null
}

interface ScannedNote {
  rel: string
  cache: ScanCacheEntry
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
  private defaultFolder: string = DEFAULT_NOTE_FOLDER
  private entries = new Map<string, NoteEntry>()
  private folders = new Set<string>()
  private scanCache = new Map<string, ScanCacheEntry>()
  private revision = 0
  private initialized = false
  private error: string | null = null
  private watcher: FSWatcher | null = null
  private watchTimer: NodeJS.Timeout | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private readonly listeners = new Set<(revision: number) => void>()

  constructor(dataDir: string) {
    this.dataDir = resolve(dataDir)
    this.configPath = join(this.dataDir, 'notes-config.json')
  }

  async init(): Promise<void> {
    const configured = await this.loadConfig()
    this.defaultFolder = configured.defaultFolder
    const fallback = join(this.dataDir, 'notes')
    if (configured.root) {
      try {
        await this.openRoot(configured.root)
        this.error = null
        return
      } catch (err) {
        // 回退成功后不应继续报告笔记库不可用，否则界面与日志会误判。
        console.warn(`[notes] 无法打开已配置的笔记库，回退到默认目录: ${describeFsError(err)}`)
      }
    }
    try {
      await this.openRoot(fallback)
      this.error = null
    } catch (err) {
      this.error = `无法创建笔记库：${describeFsError(err)}`
    }
  }

  vaultPath(): string {
    return this.root
  }

  /** 新笔记未指定 folder 时的目标文件夹；空字符串表示笔记库根目录。 */
  getDefaultFolder(): string {
    return this.defaultFolder
  }

  /**
   * 重新读取持久化配置里的默认文件夹。
   * DSH 插件与桌面 EXE 可能同时长驻并共用同一数据目录，写入时用这里拿到用户最新设置。
   */
  async resolveDefaultFolder(): Promise<string> {
    const persisted = await this.readPersistedDefaultFolder()
    if (persisted !== null) this.defaultFolder = persisted
    return this.defaultFolder
  }

  async setDefaultFolder(folderInput: string): Promise<string> {
    return this.enqueue(async () => {
      const next = sanitizeFolder(folderInput)
      this.defaultFolder = next
      await this.persistConfig()
      return next
    })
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
    await this.enqueue(async () => {
      if (target !== this.root) await this.openRoot(target)
      this.error = null
      await this.persistConfig()
    })
  }

  getListPayload(): NoteListPayload {
    return {
      notes: this.listMeta(),
      folders: this.folderTree(),
      books: this.books(),
      vaultPath: this.root,
      defaultFolder: this.defaultFolder,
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
    return { ...entry.meta, content: entry.content, properties: { ...entry.properties } }
  }

  getConnections(id: string): NoteConnections | null {
    const target = this.entries.get(id)
    if (!target) return null
    // 候选表只服务本次查询：遍历正文时不再为每条链接重复扫描整库。
    const resolve = createWikilinkResolver(this.resolvableNotes())
    const outgoing = parseWikilinks(target.content).map((link) =>
      this.resolveLinkForEntry(link, target, resolve)
    )
    const backlinks: NoteBacklink[] = []
    const terms = [target.meta.title, ...target.meta.aliases]
    const unlinkedMentions: NoteMention[] = []
    for (const entry of this.entries.values()) {
      if (entry.meta.id === id) continue
      // 每篇正文只解析一次 wikilink，同时用于反链解析与未链接提及排除，避免重复建掩码。
      const occurrences = parseWikilinks(entry.content)
      for (const occurrence of occurrences) {
        const link = this.resolveLinkForEntry(occurrence, entry, resolve)
        if (link.resolvedId !== id) continue
        backlinks.push({
          sourceId: entry.meta.id,
          sourceTitle: entry.meta.title,
          sourceFolder: entry.meta.folder,
          sourceFile: entry.meta.file,
          context: contextAround(entry.content, occurrence.start, occurrence.end),
          link
        })
      }
      for (const mention of findUnlinkedMentions(entry.content, terms, occurrences)) {
        unlinkedMentions.push({
          sourceId: entry.meta.id,
          sourceTitle: entry.meta.title,
          sourceFolder: entry.meta.folder,
          sourceFile: entry.meta.file,
          context: mention.context
        })
      }
    }
    return { noteId: id, outgoing, backlinks, unlinkedMentions }
  }

  getTagCounts(): NoteTagCount[] {
    const counts = new Map<string, NoteTagCount>()
    for (const entry of this.entries.values()) {
      for (const tag of entry.meta.tags) {
        const key = tag.toLowerCase()
        const existing = counts.get(key)
        if (existing) existing.count += 1
        else counts.set(key, { tag, count: 1 })
      }
    }
    return [...counts.values()].sort(
      (a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN')
    )
  }

  getGraph(): NoteGraphPayload {
    const entries = [...this.entries.values()]
    const resolve = createWikilinkResolver(this.resolvableNotes(entries))
    const nodes = new Map<string, NoteGraphNode>()
    for (const entry of entries) {
      nodes.set(entry.meta.id, {
        id: entry.meta.id,
        title: entry.meta.title,
        folder: entry.meta.folder,
        tags: [...entry.meta.tags],
        inDegree: 0,
        outDegree: 0,
        degree: 0
      })
    }
    const edges = new Map<string, NoteGraphEdge>()
    const unresolved = new Map<string, { target: string; sources: Set<string>; count: number }>()
    for (const entry of entries) {
      for (const occurrence of parseWikilinks(entry.content)) {
        const link = this.resolveLinkForEntry(occurrence, entry, resolve)
        if (link.resolvedId) {
          if (link.resolvedId === entry.meta.id) continue
          const sourceNode = nodes.get(entry.meta.id)
          const targetNode = nodes.get(link.resolvedId)
          if (!sourceNode || !targetNode) continue
          sourceNode.outDegree += 1
          targetNode.inDegree += 1
          const key = `${entry.meta.id}\u0000${link.resolvedId}`
          const existing = edges.get(key)
          if (existing) existing.count += 1
          else edges.set(key, { source: entry.meta.id, target: link.resolvedId, count: 1 })
          continue
        }
        const targetName = occurrence.target.trim()
        if (!targetName) continue
        const key = targetName.toLowerCase()
        let item = unresolved.get(key)
        if (!item) {
          item = { target: targetName, sources: new Set<string>(), count: 0 }
          unresolved.set(key, item)
        }
        item.sources.add(entry.meta.id)
        item.count += 1
      }
    }
    for (const node of nodes.values()) node.degree = node.inDegree + node.outDegree
    const unresolvedList: NoteGraphUnresolved[] = [...unresolved.values()]
      .map((item) => ({
        target: item.target,
        sources: [...item.sources].sort(),
        count: item.count
      }))
      .sort((a, b) => a.target.localeCompare(b.target, 'zh-CN'))
    return {
      nodes: [...nodes.values()],
      edges: [...edges.values()].sort(
        (a, b) => a.source.localeCompare(b.source) || a.target.localeCompare(b.target)
      ),
      unresolved: unresolvedList,
      tags: this.getTagCounts(),
      revision: this.revision
    }
  }



  async listHistory(id: string): Promise<NoteHistoryEntry[]> {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !this.entries.has(id)) return []
    const dir = join(this.root, META_DIR, 'history', id)
    let names: string[]
    try {
      names = (await readdir(dir)).filter((name) => /^\d+\.md$/.test(name))
    } catch {
      return []
    }
    const items: NoteHistoryEntry[] = []
    for (const file of names) {
      try {
        const absolute = join(dir, file)
        const [raw, info] = await Promise.all([readFile(absolute, 'utf8'), stat(absolute)])
        const parsed = parseNote(raw, file, info.mtimeMs, info.birthtimeMs)
        items.push({
          file,
          savedAt: Number(file.slice(0, -3)) || info.mtimeMs,
          size: info.size,
          title: parsed.title,
          excerpt: excerptOf(parsed.content, parsed.title)
        })
      } catch {
        // 忽略读取失败的损坏快照，其余历史仍可用。
      }
    }
    return items.sort((a, b) => b.savedAt - a.savedAt || b.file.localeCompare(a.file))
  }

  async restoreHistory(id: string, fileName: string): Promise<NoteRecord> {
    if (!/^\d+\.md$/.test(fileName)) throw new NoteVaultError('历史版本文件名不合法')
    const current = this.get(id)
    if (!current) throw new NoteVaultError('笔记不存在')
    const absolute = join(this.root, META_DIR, 'history', id, fileName)
    let raw: string
    let info: Awaited<ReturnType<typeof stat>>
    try {
      ;[raw, info] = await Promise.all([readFile(absolute, 'utf8'), stat(absolute)])
    } catch {
      throw new NoteVaultError('历史版本不存在')
    }
    const parsed = parseNote(raw, fileName, info.mtimeMs, info.birthtimeMs)
    const front = parseNoteFrontmatter(raw)
    const title = front.managed.title ? parsed.title : current.title
    const patch: Record<string, NotePropertyValue> = {}
    for (const key of Object.keys(current.properties)) {
      if (!(key in parsed.properties)) patch[key] = null
    }
    for (const [key, value] of Object.entries(parsed.properties)) {
      patch[key] = Array.isArray(value) ? [...value] : value
    }
    return this.update({ id, title, content: parsed.content, properties: patch, baseUpdatedAt: current.updatedAt })
  }

  /** 返回笔记 Markdown 文件的绝对路径，供「在文件夹中显示」等桌面操作使用。 */
  filePath(id: string): string | null {
    const entry = this.entries.get(id)
    if (!entry) return null
    return this.absNotePath(entry.meta.file)
  }

  /** 返回绝对路径对应的库内笔记 id；不在笔记库内或未被索引时返回 null。 */
  resolveIdByPath(filePath: string): string | null {
    if (!this.root) return null
    const absolute = resolve(filePath)
    const fold = process.platform === 'win32'
    const wanted = fold ? absolute.toLowerCase() : absolute
    for (const entry of this.entries.values()) {
      const candidate = resolve(this.root, entry.meta.file)
      if ((fold ? candidate.toLowerCase() : candidate) === wanted) return entry.meta.id
    }
    return null
  }

  async create(input: NoteCreateInput): Promise<NoteRecord> {
    return this.createInternal(input)
  }

  /**
   * 从外部 Markdown 导入为新笔记。resolveImportImage 由主进程绑定到 ExternalDocStore.assetPath，
   * 只返回已校验仍在原文档目录内且不超过大小限制的图片绝对路径；返回 null 时保留原链接不动。
   */
  async createFromExternal(
    input: NoteCreateInput,
    resolveImportImage: (relativePath: string) => Promise<string | null>
  ): Promise<NoteRecord> {
    return this.createInternal(input, resolveImportImage)
  }

  private async createInternal(
    input: NoteCreateInput,
    resolveImportImage?: (relativePath: string) => Promise<string | null>
  ): Promise<NoteRecord> {
    return this.enqueueWrite(async () => {
      const title = sanitizeTitle(input.title)
      const requestedFolder =
        input.folder === undefined ? await this.resolveDefaultFolder() : input.folder
      const folder = sanitizeFolder(requestedFolder)
      const source = input.copyAssetsFrom ? this.entries.get(input.copyAssetsFrom) : null
      if (input.copyAssetsFrom && !source) throw new NoteVaultError('源笔记不存在')
      const folderAbs = this.resolveFolder(folder)
      await mkdir(folderAbs, { recursive: true })
      const now = Date.now()
      const id = this.nextId()
      const targetBase = await this.uniqueFileStem(folderAbs, noteFileStem(title))
      const file = `${targetBase}.md`
      const absolute = join(folderAbs, file)
      let content = normalizeContent(input.content ?? '')
      let importedImages = new Map<string, Buffer>()
      if (source) {
        const sourceBase = basename(source.meta.file, extname(source.meta.file))
        content = retargetAssetLinks(content, sourceBase, targetBase)
      } else if (resolveImportImage) {
        const imported = await rewriteImportedImages(content, targetBase, resolveImportImage)
        content = imported.content
        importedImages = imported.files
      }
      const targetAssets = join(folderAbs, `${targetBase}.assets`)
      let assetsTouched = false
      let meta: NoteMeta
      try {
        if (source) {
          const sourceAssets = this.assetsDir(source)
          const sourceInfo = await lstat(sourceAssets).catch(() => null)
          if (sourceInfo?.isDirectory()) {
            assetsTouched = true
            await cp(sourceAssets, targetAssets, {
              recursive: true,
              force: false,
              errorOnExist: true
            })
          }
        }
        if (!source && importedImages.size > 0) {
          assetsTouched = true
          for (const [fileName, data] of importedImages) {
            await atomicWriteFile(join(targetAssets, fileName), data)
          }
        }
        const parsed: ParsedFile = {
          id,
          title,
          createdAt: now,
          updatedAt: now,
          content,
          properties: {},
          frontmatterRaw: null
        }
        const rendered = renderNote(parsed)
        await atomicWriteText(absolute, rendered.text)
        const info = await stat(absolute)
        parsed.updatedAt = Math.max(now, info.mtimeMs)
        const relFile = toPosix(relative(this.root, absolute))
        meta = this.metaFor(parsed, relFile)
        this.entries.set(id, {
          meta,
          content,
          properties: parsed.properties,
          frontmatterRaw: rendered.frontmatterRaw
        })
      } catch (err) {
        await rm(absolute, { force: true }).catch(() => undefined)
        if (assetsTouched) {
          await rm(targetAssets, { recursive: true, force: true }).catch(() => undefined)
        }
        throw err
      }
      this.touchFolders(folder)
      this.bumpRevision()
      return { ...meta, content, properties: {} }
    })
  }

  async update(input: NoteUpdateInput): Promise<NoteRecord> {
    return this.enqueueWrite(async () => {
      const entry = this.entries.get(input.id)
      if (!entry) throw new NoteVaultError('笔记不存在')
      if (
        input.baseUpdatedAt !== undefined &&
        Math.abs(input.baseUpdatedAt - entry.meta.updatedAt) >= 1
      ) {
        throw new NoteConflictError()
      }
      const previousMeta: NoteMeta = { ...entry.meta }
      const propertyUpdates = input.properties
      if (propertyUpdates !== undefined) validatePropertyUpdates(propertyUpdates)
      const nextProperties = propertyUpdates
        ? applyPropertyUpdates(entry.properties, propertyUpdates)
        : { ...entry.properties }
      await this.saveHistory(entry)
      const now = Date.now()
      const title = input.title === undefined ? entry.meta.title : sanitizeTitle(input.title)
      let content = input.content === undefined ? entry.content : sanitizeContent(input.content)
      const oldBase = basename(entry.meta.file, extname(entry.meta.file))
      let relFile = entry.meta.file
      // 文件名跟随文章标题；旧版按「日期-短编号」命名的笔记在首次保存时也迁移为标题名。
      if (title !== entry.meta.title || isLegacyAutoFileStem(oldBase)) {
        const folderAbs = dirname(this.absNotePath(entry.meta.file))
        const stem = await this.uniqueFileStem(folderAbs, noteFileStem(title), oldBase)
        if (stem !== oldBase) {
          const relDir = toPosix(dirname(entry.meta.file))
          relFile = relDir === '.' ? `${stem}.md` : `${relDir}/${stem}.md`
        }
      }
      const resolvableBefore =
        title !== previousMeta.title || relFile !== previousMeta.file ? this.resolvableNotes() : null
      let storage: { assetsMoved: boolean } | null = null
      if (relFile !== entry.meta.file) {
        const nextBase = basename(relFile, extname(relFile))
        content = retargetAssetLinks(content, oldBase, nextBase)
        storage = await this.renameEntryStorage(entry.meta.file, relFile)
      }
      const parsed: ParsedFile = {
        id: entry.meta.id,
        title,
        createdAt: entry.meta.createdAt,
        updatedAt: now,
        content,
        properties: nextProperties,
        frontmatterRaw: entry.frontmatterRaw
      }
      const rendered = renderNote(parsed, propertyUpdates)
      try {
        await atomicWriteText(this.absNotePath(relFile), rendered.text)
      } catch (err) {
        if (storage) await this.rollbackEntryStorage(entry.meta.file, relFile, storage.assetsMoved)
        throw err
      }
      const info = await stat(this.absNotePath(relFile))
      parsed.updatedAt = Math.max(now, info.mtimeMs)
      const meta = this.metaFor(parsed, relFile)
      entry.meta = meta
      entry.content = content
      entry.properties = nextProperties
      entry.frontmatterRaw = rendered.frontmatterRaw
      this.scanCache.delete(relFile)
      if (resolvableBefore) {
        await this.rewriteInboundLinks(previousMeta.id, previousMeta, meta, resolvableBefore, 'rename')
      }
      this.bumpRevision()
      return { ...meta, content, properties: { ...nextProperties } }
    })
  }

  async remove(id: string): Promise<boolean> {
    return this.enqueueWrite(async () => {
      const entry = this.entries.get(id)
      if (!entry) return false
      const absolute = join(this.root, entry.meta.file)
      const trashDir = join(this.root, META_DIR, 'trash', `${Date.now()}-${id}`)
      const trashNote = join(trashDir, 'note.md')
      const assetsDir = this.assetsDir(entry)
      const trashAssets = join(
        trashDir,
        `${basename(entry.meta.file, extname(entry.meta.file))}.assets`
      )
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
      let noteMoved = false
      let assetsMoved = false
      try {
        try {
          await rename(absolute, trashNote)
          noteMoved = true
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
        }
        const assetsInfo = await lstat(assetsDir).catch(() => null)
        if (assetsInfo) {
          await rename(assetsDir, trashAssets)
          assetsMoved = true
        }
      } catch (err) {
        // 任一步骤失败都尽量把已移动的内容放回原位，避免笔记从列表消失却打不开。
        let rollbackOk = true
        if (assetsMoved) {
          await rename(trashAssets, assetsDir).catch(() => {
            rollbackOk = false
          })
        }
        if (noteMoved) {
          await rename(trashNote, absolute).catch(() => {
            rollbackOk = false
          })
        }
        // 回滚不完整时保留回收站目录，绝不删掉唯一一份文件。
        if (rollbackOk) await rm(trashDir, { recursive: true, force: true }).catch(() => undefined)
        throw err
      }
      this.entries.delete(id)
      this.scanCache.delete(entry.meta.file)
      this.bumpRevision()
      return true
    })
  }

  async move(id: string, folderInput: string): Promise<NoteRecord> {
    return this.enqueueWrite(async () => {
      const entry = this.entries.get(id)
      if (!entry) throw new NoteVaultError('笔记不存在')
      const folder = sanitizeFolder(folderInput)
      if (folder === entry.meta.folder) {
        return { ...entry.meta, content: entry.content, properties: { ...entry.properties } }
      }
      const previousMeta: NoteMeta = { ...entry.meta }
      const resolvableBefore = this.resolvableNotes()
      const targetDir = this.resolveFolder(folder)
      await mkdir(targetDir, { recursive: true })
      const fileName = basename(entry.meta.file)
      const source = join(this.root, entry.meta.file)
      const target = join(targetDir, fileName)
      if (await pathExists(target)) {
        throw new NoteVaultError('目标文件夹已存在同名笔记')
      }
      const oldAssets = this.assetsDir(entry)
      const newAssets = join(targetDir, `${basename(fileName, extname(fileName))}.assets`)
      if (await pathExists(newAssets)) {
        throw new NoteVaultError('目标文件夹已存在同名附件目录')
      }
      await rename(source, target)
      let assetsMoved = false
      try {
        const assetsInfo = await lstat(oldAssets).catch(() => null)
        if (assetsInfo) {
          await rename(oldAssets, newAssets)
          assetsMoved = true
        }
      } catch (err) {
        if (assetsMoved) await rename(newAssets, oldAssets).catch(() => undefined)
        await rename(target, source).catch(() => undefined)
        throw err
      }
      const relFile = toPosix(relative(this.root, target))
      this.scanCache.delete(toPosix(relative(this.root, source)))
      this.scanCache.delete(relFile)
      const nextMeta: NoteMeta = { ...entry.meta, folder, file: relFile }
      entry.meta = nextMeta
      await this.rewriteInboundLinks(
        previousMeta.id,
        previousMeta,
        nextMeta,
        resolvableBefore,
        'move'
      )
      this.touchFolders(folder)
      this.bumpRevision()
      return { ...entry.meta, content: entry.content, properties: { ...entry.properties } }
    })
  }

  async createFolder(folderInput: string): Promise<NoteFolderNode[]> {
    return this.enqueueWrite(async () => {
      const folder = sanitizeFolder(folderInput)
      if (!folder) throw new NoteVaultError('文件夹名称不能为空')
      await mkdir(this.resolveFolder(folder), { recursive: true })
      this.touchFolders(folder)
      this.bumpRevision()
      return this.folderTree()
    })
  }

  search(query: string, limit = 30): NoteSearchHit[] {
    return this.searchPage(query, limit, 0).hits
  }

  /**
   * 全文检索分页：total 是截断前的全部命中数，hits 是当前页。
   * 供界面、MCP / DSH 诚实汇报是否还有更多结果，避免静默截断。
   */
  searchPage(query: string, limit = 30, offset = 0): { hits: NoteSearchHit[]; total: number } {
    const parsed = parseNoteQuery(query)
    if (parsed.clauses.length === 0) return { hits: [], total: 0 }
    const needle = querySnippetNeedle(parsed)
    const hits: NoteSearchHit[] = []
    for (const entry of this.entries.values()) {
      const doc = {
        title: entry.meta.title,
        folder: entry.meta.folder,
        file: entry.meta.file,
        content: entry.content,
        tags: entry.meta.tags,
        aliases: entry.meta.aliases,
        properties: entry.properties
      }
      if (!matchesNoteQuery(doc, parsed)) continue
      hits.push({
        note: entry.meta,
        snippet: needle ? snippetAround(entry.content, needle) : entry.meta.excerpt,
        score: scoreNoteQuery(doc, parsed)
      })
    }
    // 同分同时间时用笔记 id 兜底，保证同一库版本下翻页顺序稳定、不重不漏。
    hits.sort(
      (a, b) =>
        b.score - a.score ||
        b.note.updatedAt - a.note.updatedAt ||
        a.note.id.localeCompare(b.note.id)
    )
    const start = Math.max(0, offset)
    return { hits: hits.slice(start, start + Math.max(0, limit)), total: hits.length }
  }

  async grep(pattern: string, limit = 30): Promise<NoteSearchHit[]> {
    if (pattern.length > 500) throw new NoteVaultError('表达式过长')
    let regex: RegExp
    try {
      regex = new RegExp(pattern, 'i')
    } catch {
      throw new NoteVaultError('表达式不是合法的正则表达式')
    }
    const entries = [...this.entries.values()]
    if (mayBacktrack(pattern)) {
      const matches = await runGrepWorker(
        pattern,
        entries.map((entry) => entry.content),
        limit
      )
      return matches.map(({ index, match }) => {
        const entry = entries[index]!
        return {
          note: entry.meta,
          snippet: match ? snippetAround(entry.content, match) : entry.meta.excerpt,
          score: 0
        }
      })
    }
    const hits: NoteSearchHit[] = []
    for (const entry of entries) {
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
    return this.enqueueWrite(async () => {
      const items = await this.readTrash()
      const item = items.find((entry) => entry.id === id)
      if (!item) return false
      const trashDir = join(this.root, META_DIR, 'trash', item.file)
      let restoredFolder = DEFAULT_NOTE_FOLDER
      if (typeof item.folder === 'string') {
        try {
          restoredFolder = sanitizeFolder(item.folder)
        } catch {
          restoredFolder = DEFAULT_NOTE_FOLDER
        }
      }
      const targetFolder = this.resolveFolder(restoredFolder)
      await mkdir(targetFolder, { recursive: true })
      let originalName = ''
      let trashedTitle = item.title
      try {
        const meta = JSON.parse(await readFile(join(trashDir, 'meta.json'), 'utf8')) as TrashMeta
        if (typeof meta.title === 'string') trashedTitle = meta.title
        if (typeof meta.fileName === 'string' && /^[^\\/]+\.md$/i.test(meta.fileName)) {
          originalName = basename(meta.fileName)
        }
      } catch {
        // 旧版回收站可能缺少完整元数据，按标题重新生成文件名。
      }
      const originalStem = originalName ? basename(originalName, extname(originalName)) : ''
      const preferredStem =
        originalStem && !isLegacyAutoFileStem(originalStem)
          ? originalStem
          : noteFileStem(trashedTitle)
      // 笔记文件和同名 .assets 目录都要避开，否则恢复时可能覆盖已有图片目录。
      const stem = await this.uniqueFileStem(targetFolder, preferredStem)
      const targetFile = `${stem}.md`
      const targetPath = join(targetFolder, targetFile)
      const newBase = stem
      const trashNames = await readdir(trashDir)
      const assetDir = trashNames.find((name) => name.endsWith('.assets')) ?? null
      const oldBase = assetDir ? assetDir.slice(0, -'.assets'.length) : ''
      const sourceNotePath = join(trashDir, 'note.md')
      const markdown = await readFile(sourceNotePath, 'utf8')
      const rewritten =
        oldBase && oldBase !== newBase
          ? markdown.split(`./${oldBase}.assets/`).join(`./${newBase}.assets/`)
          : markdown
      const targetAssets = join(targetFolder, `${newBase}.assets`)
      await rename(sourceNotePath, targetPath)
      let movedAssets = false
      try {
        if (assetDir) {
          await rename(join(trashDir, assetDir), targetAssets)
          movedAssets = true
        }
        if (rewritten !== markdown) await atomicWriteText(targetPath, rewritten)
      } catch (err) {
        // 图片目录迁移失败时把笔记退回回收站；绝不能删掉回收站里的原图。
        if (movedAssets && assetDir) {
          await rename(targetAssets, join(trashDir, assetDir)).catch(() => undefined)
        }
        await rename(targetPath, sourceNotePath).catch(() => undefined)
        throw err
      }
      await rm(trashDir, { recursive: true, force: true })
      this.scanCache.clear()
      await this.scan()
      return true
    })
  }

  async purgeTrash(id: string): Promise<boolean> {
    return this.enqueueWrite(async () => {
      const items = await this.readTrash()
      const item = items.find((entry) => entry.id === id)
      if (!item) return false
      await rm(join(this.root, META_DIR, 'trash', item.file), { recursive: true, force: true })
      return true
    })
  }

  async saveImage(id: string, data: Buffer, extInput: string): Promise<NoteImageResult> {
    return this.enqueueWrite(async () => {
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
        await atomicWriteFile(target, data)
      }
      const noteBase = basename(entry.meta.file, extname(entry.meta.file))
      return {
        file,
        url: noteAssetUrl(id, file),
        markdown: `![图片](./${noteBase}.assets/${file})`
      }
    })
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
    await this.queue.catch(() => undefined)
    this.scanCache.clear()
    this.listeners.clear()
  }

  private absNotePath(relFile: string): string {
    return join(this.root, ...relFile.split('/'))
  }

  /** 在指定目录里找到不冲突的文件名主干，同时避开已有 .md 与同名 .assets 目录。 */
  private async uniqueFileStem(
    folderAbs: string,
    desiredStem: string,
    selfStem?: string
  ): Promise<string> {
    for (let attempt = 1; attempt <= 999; attempt += 1) {
      const stem = attempt === 1 ? desiredStem : `${desiredStem} (${attempt})`
      const isSelf = selfStem !== undefined && sameFileStem(stem, selfStem)
      const fileBlocked = !isSelf && (await pathExists(join(folderAbs, `${stem}.md`)))
      const assetsBlocked = !isSelf && (await pathExists(join(folderAbs, `${stem}.assets`)))
      if (!fileBlocked && !assetsBlocked) return stem
    }
    throw new NoteVaultError('无法生成不重复的笔记文件名')
  }

  /** 把笔记文件及其同名 .assets 目录一起改名；返回附件目录是否被移动，供失败时回滚。 */
  private async renameEntryStorage(
    oldRel: string,
    newRel: string
  ): Promise<{ assetsMoved: boolean }> {
    const oldAbs = this.absNotePath(oldRel)
    const newAbs = this.absNotePath(newRel)
    const oldBase = basename(oldRel, extname(oldRel))
    const newBase = basename(newRel, extname(newRel))
    const oldAssets = join(dirname(oldAbs), `${oldBase}.assets`)
    const newAssets = join(dirname(newAbs), `${newBase}.assets`)
    await renamePath(oldAbs, newAbs)
    this.scanCache.delete(oldRel)
    this.scanCache.delete(newRel)
    let assetsMoved = false
    try {
      if (await pathExists(oldAssets)) {
        await renamePath(oldAssets, newAssets)
        assetsMoved = true
      }
    } catch (err) {
      await renamePath(newAbs, oldAbs).catch(() => undefined)
      throw err
    }
    return { assetsMoved }
  }

  private async rollbackEntryStorage(
    oldRel: string,
    newRel: string,
    assetsMoved: boolean
  ): Promise<void> {
    const oldAbs = this.absNotePath(oldRel)
    const newAbs = this.absNotePath(newRel)
    const oldBase = basename(oldRel, extname(oldRel))
    const newBase = basename(newRel, extname(newRel))
    const oldAssets = join(dirname(oldAbs), `${oldBase}.assets`)
    const newAssets = join(dirname(newAbs), `${newBase}.assets`)
    if (assetsMoved) await renamePath(newAssets, oldAssets).catch(() => undefined)
    await renamePath(newAbs, oldAbs).catch(() => undefined)
    this.scanCache.delete(oldRel)
    this.scanCache.delete(newRel)
  }

  /** 旧版按「日期-短编号」命名的笔记在打开库时迁移为文章标题文件名。 */
  private async migrateLegacyFileNames(): Promise<void> {
    let changed = false
    for (const entry of [...this.entries.values()]) {
      const oldRel = entry.meta.file
      const oldBase = basename(oldRel, extname(oldRel))
      if (!isLegacyAutoFileStem(oldBase)) continue
      const desired = noteFileStem(entry.meta.title)
      if (desired === oldBase) continue
      try {
        const folderAbs = dirname(this.absNotePath(oldRel))
        const stem = await this.uniqueFileStem(folderAbs, desired, oldBase)
        if (stem === oldBase) continue
        const relDir = toPosix(dirname(oldRel))
        const newRel = relDir === '.' ? `${stem}.md` : `${relDir}/${stem}.md`
        const storage = await this.renameEntryStorage(oldRel, newRel)
        try {
          const nextContent = retargetAssetLinks(entry.content, oldBase, stem)
          if (nextContent !== entry.content) {
            const raw = await readFile(this.absNotePath(newRel), 'utf8')
            const rewritten = raw
              .split(`./${oldBase}.assets/`)
              .join(`./${stem}.assets/`)
            if (rewritten !== raw) await atomicWriteText(this.absNotePath(newRel), rewritten)
            entry.content = nextContent
          }
          entry.meta = { ...entry.meta, file: newRel }
          changed = true
        } catch (err) {
          await this.rollbackEntryStorage(oldRel, newRel, storage.assetsMoved)
          throw err
        }
      } catch (err) {
        console.warn(`[notes] 旧笔记按标题重命名失败: ${oldRel}`, err)
      }
    }
    if (changed && this.initialized) this.bumpRevision()
  }

  private async loadConfig(): Promise<{ root: string | null; defaultFolder: string }> {
    const fallback = { root: null, defaultFolder: DEFAULT_NOTE_FOLDER }
    try {
      const parsed: unknown = JSON.parse(await readFile(this.configPath, 'utf8'))
      if (typeof parsed !== 'object' || parsed === null) return fallback
      const record = parsed as Record<string, unknown>
      return {
        root: typeof record.root === 'string' ? record.root : null,
        defaultFolder:
          parseConfiguredDefaultFolder(record.defaultFolder) ?? DEFAULT_NOTE_FOLDER
      }
    } catch {
      return fallback
    }
  }

  private async readPersistedDefaultFolder(): Promise<string | null> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.configPath, 'utf8'))
      if (typeof parsed !== 'object' || parsed === null) return null
      return parseConfiguredDefaultFolder((parsed as Record<string, unknown>).defaultFolder)
    } catch {
      return null
    }
  }

  private async persistConfig(): Promise<void> {
    await atomicWriteJson(this.configPath, {
      version: 1,
      root: this.root || null,
      defaultFolder: this.defaultFolder
    } satisfies VaultConfig)
  }

  private async openRoot(nextRoot: string): Promise<void> {
    const target = resolve(nextRoot)
    this.watcher?.close()
    this.watcher = null
    this.root = target
    await mkdir(target, { recursive: true })
    await mkdir(join(target, META_DIR, 'history'), { recursive: true })
    await mkdir(join(target, META_DIR, 'trash'), { recursive: true })
    this.initialized = false
    this.entries.clear()
    this.folders.clear()
    this.scanCache.clear()
    await this.scan()
    await this.migrateLegacyFileNames()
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
          void this.enqueue(() => this.scan()).catch((err: unknown) => {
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
    const files: string[] = []
    // 先收集目录树（只有 readdir），再并发读取所有笔记元数据，最后按原顺序归并。
    await this.collectNoteFiles(this.root, '', files, folders)
    const scanned: Array<ScannedNote | null> = new Array(files.length).fill(null)
    await mapWithConcurrency(files, SCAN_CONCURRENCY, async (rel, index) => {
      const relPosix = toPosix(rel)
      const absolute = this.absNotePath(relPosix)
      try {
        const info = await stat(absolute)
        if (info.size > MAX_NOTE_BYTES) {
          console.warn(`[notes] 跳过超过 4MB 的笔记: ${rel}`)
          return
        }
        const cached = this.scanCache.get(relPosix)
        let baseMeta: NoteMeta
        let content: string
        let properties: NoteProperties
        let frontmatterRaw: string | null
        if (
          cached &&
          cached.size === info.size &&
          cached.mtimeMs === info.mtimeMs &&
          cached.ctimeMs === info.ctimeMs &&
          cached.birthtimeMs === info.birthtimeMs
        ) {
          // 未变化的笔记直接复用上次扫描结果，避免每次保存都把整个笔记库重新读一遍。
          baseMeta = cached.meta
          content = cached.content
          properties = cached.properties
          frontmatterRaw = cached.frontmatterRaw
        } else {
          const raw = await readFile(absolute, 'utf8')
          const parsed = parseNote(raw, relPosix, info.mtimeMs, info.birthtimeMs)
          baseMeta = this.metaFor(parsed, relPosix)
          content = parsed.content
          properties = parsed.properties
          frontmatterRaw = parsed.frontmatterRaw
        }
        scanned[index] = {
          rel: relPosix,
          cache: {
            size: info.size,
            mtimeMs: info.mtimeMs,
            ctimeMs: info.ctimeMs,
            birthtimeMs: info.birthtimeMs,
            meta: baseMeta,
            content,
            properties,
            frontmatterRaw
          }
        }
      } catch (err) {
        console.warn(`[notes] 读取笔记失败: ${rel}`, err)
      }
    })

    const nextCache = new Map<string, ScanCacheEntry>()
    for (const file of scanned) {
      if (!file) continue
      nextCache.set(file.rel, file.cache)
      let meta = file.cache.meta
      if (entries.has(meta.id)) {
        const id = `note_${createHash('sha1').update(file.rel).digest('hex').slice(0, 10)}`
        const image = firstImage(file.cache.content)
        meta = { ...meta, id, thumbnailUrl: image ? noteAssetUrl(id, image, 128) : null }
      }
      entries.set(meta.id, {
        meta,
        content: file.cache.content,
        properties: file.cache.properties,
        frontmatterRaw: file.cache.frontmatterRaw
      })
    }
    const changed = this.entriesChanged(entries)
    this.entries = entries
    this.folders = folders
    this.scanCache = nextCache
    if (this.initialized && changed) this.bumpRevision()
    this.initialized = true
  }

  private async collectNoteFiles(
    dir: string,
    relDir: string,
    files: string[],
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
        await this.collectNoteFiles(absolute, rel, files, folders)
        continue
      }
      if (!item.isFile() || !/\.md$/i.test(item.name)) continue
      files.push(rel)
    }
  }

  private resolvableNotes(
    entries: Iterable<NoteEntry> = this.entries.values()
  ): WikiResolvableNote[] {
    const notes: WikiResolvableNote[] = []
    for (const entry of entries) {
      notes.push({
        id: entry.meta.id,
        title: entry.meta.title,
        file: entry.meta.file,
        folder: entry.meta.folder,
        aliases: [...entry.meta.aliases]
      })
    }
    return notes
  }

  private resolveLinkForEntry(
    link: NoteLinkRef,
    source: NoteEntry,
    resolve: WikilinkResolver
  ): NoteLinkRef {
    const hit = link.target.trim()
      ? resolve(link.target, {
          id: source.meta.id,
          folder: source.meta.folder
        })
      : {
          id: source.meta.id,
          title: source.meta.title,
          file: source.meta.file,
          folder: source.meta.folder,
          aliases: source.meta.aliases
        }
    return {
      raw: link.raw,
      target: link.target,
      heading: link.heading,
      blockId: link.blockId,
      alias: link.alias,
      embed: link.embed,
      resolvedId: hit?.id ?? null,
      resolvedTitle: hit?.title ?? null
    }
  }

  /** 标题重命名或移动后回写库内其他笔记的 wikilink；单篇失败只告警，不破坏已保存目标。 */
  private async rewriteInboundLinks(
    sourceId: string,
    previousMeta: NoteMeta,
    nextMeta: NoteMeta,
    resolvableBefore: readonly WikiResolvableNote[],
    mode: 'rename' | 'move'
  ): Promise<number> {
    let changedCount = 0
    const previousStem = basename(previousMeta.file, extname(previousMeta.file))
    const nextStem = basename(nextMeta.file, extname(nextMeta.file))
    const nextPath = toPosix(nextMeta.file).replace(/\.md$/i, '')
    const oldStemDiffers = previousStem.toLowerCase() !== previousMeta.title.toLowerCase()
    const resolveBefore = createWikilinkResolver(resolvableBefore)
    for (const other of [...this.entries.values()]) {
      if (other.meta.id === sourceId) continue
      const nextContent = rewriteWikilinks(other.content, (link) => {
        if (!link.target.trim()) return null
        const hit = resolveBefore(link.target, {
          id: other.meta.id,
          folder: other.meta.folder
        })
        if (hit?.id !== sourceId) return null
        const rawTarget = link.target.trim().replace(/\\/g, '/').replace(/^\.\//, '')
        const explicitPath = rawTarget.includes('/')
        const withExt = (value: string): string => {
          const base = value.replace(/\.md$/i, '')
          return /\.md$/i.test(link.target.trim()) ? `${base}.md` : base
        }
        if (mode === 'move') {
          if (!explicitPath) return null
          return withExt(nextPath)
        }
        if (explicitPath) return withExt(nextPath)
        const targetNoExt = rawTarget.replace(/\.md$/i, '').toLowerCase()
        if (oldStemDiffers && targetNoExt === previousStem.toLowerCase()) return withExt(nextStem)
        return withExt(nextMeta.title)
      })
      if (nextContent === other.content) continue
      try {
        await this.saveHistory(other)
        const now = Date.now()
        const parsed: ParsedFile = {
          id: other.meta.id,
          title: other.meta.title,
          createdAt: other.meta.createdAt,
          updatedAt: now,
          content: nextContent,
          properties: other.properties,
          frontmatterRaw: other.frontmatterRaw
        }
        const rendered = renderNote(parsed)
        const absolute = this.absNotePath(other.meta.file)
        await atomicWriteText(absolute, rendered.text)
        const info = await stat(absolute)
        parsed.updatedAt = Math.max(now, info.mtimeMs)
        other.meta = this.metaFor(parsed, other.meta.file)
        other.content = nextContent
        other.frontmatterRaw = rendered.frontmatterRaw
        this.scanCache.delete(other.meta.file)
        changedCount += 1
      } catch (err) {
        console.warn(`[notes] 更新入链失败: ${other.meta.file}`, err)
      }
    }
    return changedCount
  }

  private metaFor(parsed: ParsedFile, relFile: string): NoteMeta {
    const image = firstImage(parsed.content)
    const folder = toPosix(dirname(relFile)) === '.' ? '' : toPosix(dirname(relFile))
    const yamlTags = Array.isArray(parsed.properties.tags)
      ? parsed.properties.tags.filter((item): item is string => typeof item === 'string')
      : []
    return {
      id: parsed.id,
      title: parsed.title,
      folder,
      file: relFile,
      excerpt: excerptOf(parsed.content, parsed.title),
      createdAt: parsed.createdAt,
      updatedAt: parsed.updatedAt,
      hasImage: image !== null,
      thumbnailUrl: image ? noteAssetUrl(parsed.id, image, 128) : null,
      tags: mergeTags(yamlTags, extractBodyTags(parsed.content)),
      aliases: normalizeAliases(parsed.properties.aliases)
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
      if (prev.frontmatterRaw !== entry.frontmatterRaw) return true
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

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const lockPath = join(this.root, META_DIR, 'write.lock')
    return this.enqueue(() =>
      withFileLock(lockPath, async () => {
        // 先读盘再修改，避免 EXE 与 DSH 插件各自持有旧快照时互相覆盖。
        await this.scan()
        return task()
      })
    )
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.then(
      () => undefined,
      () => undefined
    )
    return run
  }

  private async saveHistory(entry: NoteEntry): Promise<void> {
    try {
      const dir = join(this.root, META_DIR, 'history', entry.meta.id)
      await mkdir(dir, { recursive: true })
      let stamp = Date.now()
      let target = join(dir, `${stamp}.md`)
      while (await pathExists(target)) {
        stamp += 1
        target = join(dir, `${stamp}.md`)
      }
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
  const front = parseNoteFrontmatter(raw)
  const body = front.body
  const meta = front.managed
  const fallbackId = `note_${createHash('sha1').update(relFile).digest('hex').slice(0, 10)}`
  const id = /^[A-Za-z0-9_-]{4,80}$/.test(meta.id ?? '') ? meta.id! : fallbackId
  const title = parseYamlString(meta.title) || titleFromBody(body) || basename(relFile, extname(relFile))
  const createdAt = parseTimestamp(meta.created) ?? birthtimeMs
  // 外部编辑器只改正文时 frontmatter 不会更新，用文件时间兜底保证列表排序仍然正确。
  const updatedAt = Math.max(parseTimestamp(meta.updated) ?? 0, mtimeMs)
  return {
    id,
    title: sanitizeTitle(title),
    createdAt,
    updatedAt,
    content: body,
    properties: front.properties,
    frontmatterRaw: front.raw
  }
}

function renderNote(
  note: ParsedFile,
  propertyUpdates?: Record<string, NotePropertyValue>
): { text: string; frontmatterRaw: string } {
  const frontmatterRaw = serializeFrontmatter({
    raw: note.frontmatterRaw,
    managed: {
      id: note.id,
      title: note.title,
      created: new Date(note.createdAt).toISOString(),
      updated: new Date(note.updatedAt).toISOString()
    },
    propertyUpdates
  })
  return {
    frontmatterRaw,
    text: `---\n${frontmatterRaw}\n---\n${note.content}`
  }
}

function validatePropertyUpdates(updates: Record<string, NotePropertyValue>): void {
  if (typeof updates !== 'object' || updates === null || Array.isArray(updates)) {
    throw new NoteVaultError('属性补丁格式不正确')
  }
  const keys = Object.keys(updates)
  if (keys.length > 100) throw new NoteVaultError('单次最多更新 100 个属性')
  for (const key of keys) {
    if (!key || key.length > 80 || /[\r\n:]/.test(key) || /^[\-?]/.test(key)) {
      throw new NoteVaultError(`属性名「${key.slice(0, 40)}」不合法`)
    }
    if ((RESERVED_NOTE_KEYS as readonly string[]).includes(key)) {
      throw new NoteVaultError('保留字段不可通过 properties 修改')
    }
    const value = updates[key]
    if (value === null) continue
    if (typeof value === 'string') {
      if (Buffer.byteLength(value, 'utf8') > 100_000) {
        throw new NoteVaultError(`属性「${key}」的文本过长`)
      }
      continue
    }
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new NoteVaultError(`属性「${key}」的值不合法`)
      continue
    }
    if (typeof value === 'boolean') continue
    if (Array.isArray(value)) {
      if (value.length > 200 || value.some((item) => typeof item !== 'string')) {
        throw new NoteVaultError(`属性「${key}」的值不合法：列表只能包含字符串`)
      }
      continue
    }
    throw new NoteVaultError(
      `属性「${key}」的值不合法：只支持字符串、数字、布尔、字符串数组或 null`
    )
  }
}

function applyPropertyUpdates(
  current: NoteProperties,
  updates: Record<string, NotePropertyValue>
): NoteProperties {
  const next: NoteProperties = { ...current }
  for (const [key, raw] of Object.entries(updates)) {
    if (raw === null) {
      delete next[key]
      continue
    }
    const lower = key.toLowerCase()
    if (lower === 'tags') {
      const values = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : []
      next[key] = uniqueTags(values)
    } else if (lower === 'aliases') {
      next[key] = normalizeAliases(raw)
    } else if (Array.isArray(raw)) {
      next[key] = [...raw]
    } else {
      next[key] = raw
    }
  }
  return next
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

/** 只接受能通过文件夹规范化的持久化值；空字符串（根目录）是合法值。 */
function parseConfiguredDefaultFolder(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    return sanitizeFolder(value)
  } catch {
    return null
  }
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
  const regex = /!\[[^\]]*\]\(([^)]+?)(?:\s+"[^"]*")?\)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(content))) {
    const src = match[1]?.trim().replace(/[?#].*$/, '')
    if (!src || /^(https?:|data:|file:)/i.test(src)) continue
    const marker = '.assets/'
    const index = src.lastIndexOf(marker)
    if (index === -1) continue
    let file: string
    try {
      file = decodeURIComponent(src.slice(index + marker.length)).replace(/^\/+/, '')
    } catch {
      // 正文里的图片链接可能被手工输入了非法百分号编码，不能让整篇笔记因此无法读取。
      continue
    }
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
  let chars = 0
  const flush = (): void => {
    const text = buffer.join('\n').trim()
    if (text) chunks.push({ index: chunks.length, heading, text })
    buffer = []
    chars = 0
  }
  const push = (line: string): void => {
    if (buffer.length > 0) chars += 1
    chars += line.length
    buffer.push(line)
  }
  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/)
    if (headingMatch) {
      flush()
      heading = headingMatch[2]?.replace(/[*_`]/g, '').trim() ?? ''
      push(line)
      continue
    }
    if (!line.trim()) {
      push(line)
      if (chars > 700) flush()
      continue
    }
    push(line)
    if (chars > 1200) flush()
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

function retargetAssetLinks(content: string, fromBase: string, toBase: string): string {
  if (!fromBase || fromBase === toBase) return content
  return content.split(`./${fromBase}.assets/`).join(`./${toBase}.assets/`)
}

interface ImportedImageFiles {
  content: string
  files: Map<string, Buffer>
}

/** 仅处理正文内联 Markdown 图片；解析到新 assets 的图片按内容哈希命名，避免重名和特殊字符破坏链接。 */
async function rewriteImportedImages(
  markdown: string,
  targetBase: string,
  resolveImportImage: (relativePath: string) => Promise<string | null>
): Promise<ImportedImageFiles> {
  const pattern = /!\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)/g
  const files = new Map<string, Buffer>()
  const resolved = new Map<string, string | null>()
  let content = ''
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(markdown)) !== null) {
    const whole = match[0]
    const alt = match[1] ?? ''
    const destination = match[2] ?? ''
    const titlePart = match[3] ?? ''
    content += markdown.slice(lastIndex, match.index)
    lastIndex = match.index + whole.length
    const relativePath = normalizeRelativeImagePath(destination)
    if (!relativePath) {
      content += whole
      continue
    }
    let importedName: string | null
    if (resolved.has(relativePath)) {
      importedName = resolved.get(relativePath) ?? null
    } else {
      importedName = null
      let absolute: string | null = null
      try {
        absolute = await resolveImportImage(relativePath)
      } catch {
        absolute = null
      }
      if (absolute) {
        const ext = extname(absolute).toLowerCase()
        if (IMPORTABLE_IMAGE_EXTENSIONS.has(ext)) {
          try {
            const data = await readFile(absolute)
            if (data.length > 0 && data.length <= MAX_IMAGE_BYTES) {
              const hash = createHash('sha1').update(data).digest('hex').slice(0, 16)
              importedName = `${hash}${ext}`
              if (!files.has(importedName)) files.set(importedName, data)
            }
          } catch {
            importedName = null
          }
        }
      }
      resolved.set(relativePath, importedName)
    }
    content += importedName
      ? `![${alt}](./${targetBase}.assets/${importedName}${titlePart})`
      : whole
  }
  content += markdown.slice(lastIndex)
  return { content, files }
}

/** 外部 Markdown 相对路径解码并规范化；远程地址、绝对路径、越界路径都返回 null。 */
function normalizeRelativeImagePath(destination: string): string | null {
  if (
    !destination ||
    destination.startsWith('#') ||
    destination.startsWith('/') ||
    destination.startsWith('\\') ||
    /^[a-z][a-z0-9+.-]*:/i.test(destination)
  ) {
    return null
  }
  let decoded: string
  try {
    decoded = destination
      .split('/')
      .map((part) => decodeURIComponent(part))
      .join('/')
  } catch {
    return null
  }
  const normalized = decoded.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
  if (!normalized || normalized.includes('\0')) return null
  const rawSegments = normalized.split('/')
  if (rawSegments.includes('..')) return null
  const segments = rawSegments.filter((part) => part !== '' && part !== '.')
  if (segments.length === 0 || segments.some((part) => /^[a-z]:$/i.test(part))) return null
  return segments.join('/')
}

async function pathExists(file: string): Promise<boolean> {
  return lstat(file).then(
    () => true,
    () => false
  )
}

const GREP_TIMEOUT_MS = 350
const GREP_WORKER_SOURCE = `
import { parentPort, workerData } from 'node:worker_threads'
try {
  const regex = new RegExp(workerData.pattern, 'i')
  const hits = []
  for (let i = 0; i < workerData.texts.length; i += 1) {
    const text = workerData.texts[i]
    if (!regex.test(text)) continue
    const match = regex.exec(text)
    hits.push({ index: i, match: match ? match[0] : '' })
    if (hits.length >= workerData.limit) break
  }
  parentPort.postMessage({ ok: true, hits })
} catch (err) {
  parentPort.postMessage({ ok: false, message: String((err && err.message) || err) })
}
`

interface GrepWorkerMatch {
  index: number
  match: string
}

/** 可疑回溯模式放到独立线程并限时执行，避免阻塞主进程与界面。 */
function mayBacktrack(pattern: string): boolean {
  if (/\\[1-9]/.test(pattern)) return true
  if (/\)\s*(?:[+*]|\{\d+,?\d*\})/.test(pattern)) return true
  let inClass = false
  let quantifiers = 0
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i]
    if (ch === '\\') {
      i += 1
      continue
    }
    if (ch === '[') {
      inClass = true
      continue
    }
    if (ch === ']') {
      inClass = false
      continue
    }
    if (inClass) continue
    if (ch === '+' || ch === '*' || ch === '?') {
      quantifiers += 1
    } else if (ch === '{') {
      const close = pattern.indexOf('}', i + 1)
      if (close !== -1) {
        const body = pattern.slice(i + 1, close)
        const max = /^(\d+)(?:,\d*)?$/.exec(body)
        if (max && Number(max[1]) > 200) return true
        quantifiers += 1
        i = close
      }
    }
    if (quantifiers > 8) return true
  }
  return false
}

function runGrepWorker(
  pattern: string,
  texts: string[],
  limit: number
): Promise<GrepWorkerMatch[]> {
  return new Promise((resolve, reject) => {
    let settled = false
    let timer: NodeJS.Timeout | null = null
    let worker: Worker
    try {
      worker = new Worker(GREP_WORKER_SOURCE, {
        eval: true,
        workerData: { pattern, texts, limit }
      })
    } catch {
      reject(new NoteVaultError('表达式无法执行'))
      return
    }
    const finish = (action: () => void): void => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      action()
    }
    timer = setTimeout(() => {
      finish(() => reject(new NoteVaultError('表达式过于复杂，匹配超时')))
      void worker.terminate().catch(() => undefined)
    }, GREP_TIMEOUT_MS)
    worker.once('message', (message: unknown) => {
      const record =
        typeof message === 'object' && message !== null
          ? (message as { ok?: unknown; hits?: unknown })
          : null
      finish(() => {
        if (record?.ok === true && Array.isArray(record.hits)) {
          resolve(record.hits as GrepWorkerMatch[])
        } else {
          reject(new NoteVaultError('表达式无法执行'))
        }
      })
      void worker.terminate().catch(() => undefined)
    })
    worker.once('error', () => {
      finish(() => reject(new NoteVaultError('表达式无法执行')))
    })
    worker.once('exit', (code) => {
      if (!settled && code !== 0) {
        finish(() => reject(new NoteVaultError('表达式无法执行')))
      }
    })
  })
}

/** 把文章标题转换为适合各平台文件系统的文件名主干。 */
function noteFileStem(title: string): string {
  let stem = title
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>:"\\/|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .trim()
  if (stem.length > MAX_FILE_STEM_LENGTH) {
    stem = Array.from(stem)
      .slice(0, MAX_FILE_STEM_LENGTH)
      .join('')
      .replace(/[\s.]+$/g, '')
  }
  if (!stem || /^\.+$/.test(stem)) stem = '未命名笔记'
  // 保留名加前导下划线：仅在末尾追加下划线时，COM1.txt_ 仍会被 Windows 当作设备名。
  if (WINDOWS_RESERVED_NAME.test(stem)) stem = `_${stem}`
  return stem
}

function isLegacyAutoFileStem(stem: string): boolean {
  return LEGACY_FILE_STEM.test(stem)
}

function sameFileStem(a: string, b: string): boolean {
  return process.platform === 'win32' || process.platform === 'darwin'
    ? a.toLowerCase() === b.toLowerCase()
    : a === b
}

/** 仅大小写不同的改名在 Windows / macOS 上需要临时名中转，否则会被当成原路径。 */
async function renamePath(from: string, to: string): Promise<void> {
  if (from === to) return
  const caseOnly =
    (process.platform === 'win32' || process.platform === 'darwin') &&
    from.toLowerCase() === to.toLowerCase()
  if (!caseOnly) {
    await rename(from, to)
    return
  }
  const temp = join(dirname(from), `.weibai-rename-${randomUUID()}`)
  await rename(from, temp)
  try {
    await rename(temp, to)
  } catch (err) {
    await rename(temp, from).catch(() => undefined)
    throw err
  }
}

async function mapWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  task: (item: T, index: number) => Promise<void>
): Promise<void> {
  if (items.length === 0) return
  let cursor = 0
  const workerCount = Math.min(Math.max(1, limit), items.length)
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = cursor
      cursor += 1
      if (index >= items.length) return
      await task(items[index]!, index)
    }
  })
  await Promise.all(workers)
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
