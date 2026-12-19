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