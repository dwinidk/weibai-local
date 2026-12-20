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
}

export interface NoteRecord extends NoteMeta {
  content: string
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
  revision: number
}

export interface NoteSearchHit {
  note: NoteMeta
  snippet: string
  score: number
}

export interface NoteSearchPayload {
  query: string
  hits: NoteSearchHit[]
}

export interface NoteCreateInput {
  title?: string
  content?: string
  folder?: string
  /** 另存为副本时复制源笔记的图片附件目录。 */
  copyAssetsFrom?: string
}

export interface NoteUpdateInput {
  id: string
  title?: string
  content?: string
  baseUpdatedAt?: number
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
