/** 新笔记未指定文件夹时的初始默认位置。空字符串表示笔记库根目录。 */
export const DEFAULT_NOTE_FOLDER = '未分类'

export type NotePropertyValue = string | number | boolean | string[] | null
export type NoteProperties = Record<string, NotePropertyValue>

export interface NoteMeta {
  id: string
  title: string
  folder: string
  file: string
  excerpt: string
  createdAt: number
  updatedAt: number
  hasImage: boolean
  thumbnailUrl: string | null
  /** YAML `tags` 与正文 `#tag` 的并集（大小写不敏感去重，保留首次写法）。 */
  tags: string[]
  /** 来自 YAML `aliases` 的别名，用于链接解析与检索。 */
  aliases: string[]
}

export interface NoteRecord extends NoteMeta {
  content: string
  /** 用户 YAML 属性（包含规范化后的 tags/aliases；不包含未白保留键 id/title/created/updated）。 */
  properties: NoteProperties
}

export interface NoteFolderNode {
  path: string
  name: string
  count: number
  children: NoteFolderNode[]
}

export interface NoteBook {
  id: string
  name: string
  noteCount: number
}

export interface NoteListPayload {
  notes: NoteMeta[]
  folders: NoteFolderNode[]
  books: NoteBook[]
  vaultPath: string
  /** 新笔记未指定文件夹时的默认位置；空字符串表示笔记库根目录。 */
  defaultFolder: string
  revision: number
}

export interface NoteSearchHit {
  note: NoteMeta
  snippet: string
  score: number
}

export interface NoteSearchOptions {
  /** 本页条数；缺省 30，主进程上限 200。 */
  limit?: number
  /** 从全部命中中的第几条开始；缺省 0。 */
  offset?: number
}

export interface NoteSearchPayload {
  query: string
  hits: NoteSearchHit[]
  /** 与同一查询、同一筛选条件对应的全部命中数（不是当前页数量）。 */
  total: number
  /** 本页起点；与请求的 offset 对应。 */
  offset: number
  /** 本页请求条数上限。 */
  limit: number
  hasMore: boolean
  nextOffset: number | null
  /** 返回这一页时主进程笔记库的版本；结合查询使用可丢弃跨版本旧页。 */
  revision: number
}

export interface NoteCreateInput {
  title?: string
  content?: string
  folder?: string
  /** 另存为副本时复制源笔记的图片附件目录。 */
  copyAssetsFrom?: string
  /** 从外部 Markdown 导入时，主进程用它定位原文档目录并复制相对图片；必须是有效的 ext_ 会话编号。 */
  fromExternalDocId?: string
}

export interface NoteUpdateInput {
  id: string
  title?: string
  content?: string
  baseUpdatedAt?: number
  /** 按顶层键合并用户 YAML 属性；值为 null 删除该键。保留键不可写。 */
  properties?: Record<string, NotePropertyValue>
}

export interface NoteMoveInput {
  id: string
  folder: string
}

export interface NoteImageResult {
  file: string
  url: string
  markdown: string
}

export interface NoteTrashItem {
  id: string
  title: string
  folder: string
  deletedAt: number
  file: string
}

export interface NoteChangesEvent {
  revision: number
}

export interface NotesManagerRequest {
  noteId: string | null
  create: boolean
  /** 由系统「打开方式」传入的外部 Markdown 文档（主进程已登记） */
  externalDocId?: string
}

/** 笔记库之外、由未白原地编辑的本地 Markdown 文档。 */
export interface ExternalDocRecord {
  id: string
  /** 原文件的绝对路径。 */
  path: string
  fileName: string
  title: string
  /** 可编辑正文；已剥离并另行保存的 frontmatter 不在此处。 */
  content: string
  createdAt: number
  updatedAt: number
  size: number
  readOnly: boolean
}

export interface ExternalDocSaveInput {
  id: string
  content: string
  baseUpdatedAt: number
}

export interface ExternalDocChangedEvent {
  id: string
  /** 文件最新修改时间；0 表示文件已不存在。 */
  updatedAt: number
}

export type MarkdownDefaultStatus =
  | 'default'
  | 'registered'
  | 'not-registered'
  | 'unsupported'
  | 'error'

export interface MarkdownDefaultState {
  status: MarkdownDefaultStatus
  /** 当前 Windows 中 .md 的 UserChoice ProgId（如有）。 */
  progId: string | null
  launcherPath: string | null
  message: string
}

export interface MarkdownRegistrationResult {
  state: MarkdownDefaultState
  settingsOpened: boolean
}

export interface NoteVaultState {
  vaultPath: string
  error: string | null
}

export interface NoteChunk {
  index: number
  heading: string
  text: string
}

export interface NoteReadPayload {
  note: NoteMeta
  chunks: NoteChunk[]
  content: string
  nextOffset: number | null
  totalChunks: number
}

export interface NoteLinkRef {
  /** 原始 wikilink 文本，例如 `[[目标#标题|别名]]`。 */
  raw: string
  /** 链接目标（不含锚点与别名；可为空表示本文标题锚点）。 */
  target: string
  heading: string | null
  blockId: string | null
  alias: string | null
  embed: boolean
  resolvedId: string | null
  resolvedTitle: string | null
}

export interface NoteBacklink {
  sourceId: string
  sourceTitle: string
  sourceFolder: string
  sourceFile: string
  context: string
  link: NoteLinkRef
}

export interface NoteMention {
  sourceId: string
  sourceTitle: string
  sourceFolder: string
  sourceFile: string
  context: string
}

export interface NoteConnections {
  noteId: string
  outgoing: NoteLinkRef[]
  backlinks: NoteBacklink[]
  unlinkedMentions: NoteMention[]
}

export interface NoteTagCount {
  tag: string
  count: number
}

export interface NoteGraphNode {
  id: string
  title: string
  folder: string
  tags: string[]
  inDegree: number
  outDegree: number
  degree: number
}

export interface NoteGraphEdge {
  source: string
  target: string
  count: number
}

export interface NoteGraphUnresolved {
  target: string
  sources: string[]
  count: number
}

export interface NoteGraphPayload {
  nodes: NoteGraphNode[]
  edges: NoteGraphEdge[]
  unresolved: NoteGraphUnresolved[]
  tags: NoteTagCount[]
  revision: number
}

export interface NoteHistoryEntry {
  file: string
  savedAt: number
  size: number
  title: string
  excerpt: string
}
