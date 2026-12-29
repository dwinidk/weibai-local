import type {
  CreateTodoInput,
  Todo,
  TodoChangesEvent,
  TodoDayPayload,
  TodoListQuery,
  TodoOverview,
  TodoQueryResult,
  TodoRangePayload,
  TodoSearchPayload,
  TodoStatus,
  UpdateTodoPatch
} from './todo'
import type {
  NoteChangesEvent,
  NoteConnections,
  NoteCreateInput,
  NoteFolderNode,
  NoteGraphPayload,
  NoteHistoryEntry,
  NoteImageResult,
  NoteListPayload,
  NoteRecord,
  NoteSearchOptions,
  NoteSearchPayload,
  NoteTrashItem,
  NoteUpdateInput,
  NoteVaultState,
  NotesManagerRequest,
  ExternalDocChangedEvent,
  ExternalDocRecord,
  ExternalDocSaveInput,
  MarkdownDefaultState,
  MarkdownRegistrationResult
} from './notes'
import type {
  AppInfo,
  AppPrefs,
  DockEdge,
  DragPoint,
  McpCalledEvent,
  McpConfigPreviewResult,
  McpCopyResult,
  McpServiceError,
  McpState,
  McpTransport,
  NotesWindowState,
  PrefsPatch,
  ScreenArea,
  ShellState,
  Theme,
  TileDockTarget,
  TileDragSpace,
  WindowRole
} from './types'
import type { UpdateRestartResult, UpdateState } from './update'
import type { SyncCopyResult, SyncUiState } from './sync'

export interface ImageViewerRequest {
  images: string[]
  index: number
  title: string
}

export interface TodoAttachmentUpload {
  name: string
  data: Uint8Array
}

export interface AppApi {
  readonly windowRole: WindowRole
  readonly initialTheme: Theme
  readonly viewerRequest: ImageViewerRequest | null
  openImageViewer(request: ImageViewerRequest): void
  closeImageViewer(): void
  openNotesManager(request: NotesManagerRequest): void
  closeNotesManager(): void
  minimizeNotesWindow(): void
  toggleMaximizeNotesWindow(): Promise<NotesWindowState>
  getNotesWindowState(): Promise<NotesWindowState>
  onNotesWindowState(listener: (state: NotesWindowState) => void): () => void
  getNotes(): Promise<NoteListPayload>
  getNote(id: string): Promise<NoteRecord | null>
  createNote(input: NoteCreateInput): Promise<NoteRecord>
  updateNote(input: NoteUpdateInput): Promise<NoteRecord>
  deleteNote(id: string): Promise<boolean>
  moveNote(id: string, folder: string): Promise<NoteRecord>
  createNoteFolder(folder: string): Promise<NoteFolderNode[]>
  searchNotes(query: string, options?: NoteSearchOptions): Promise<NoteSearchPayload>
  getNoteConnections(id: string): Promise<NoteConnections | null>
  getNoteGraph(): Promise<NoteGraphPayload>
  listNoteHistory(id: string): Promise<NoteHistoryEntry[]>
  restoreNoteHistory(id: string, file: string): Promise<NoteRecord>
  listNoteTrash(): Promise<NoteTrashItem[]>
  restoreNote(id: string): Promise<boolean>
  purgeNote(id: string): Promise<boolean>
  saveNoteImage(id: string, data: Uint8Array, ext: string): Promise<NoteImageResult>
  pickNoteImage(id: string): Promise<NoteImageResult | null>
  getNoteVaultState(): Promise<NoteVaultState>
  chooseNoteVault(): Promise<NoteVaultState | null>
  /** 设置新笔记未指定文件夹时的默认位置；空字符串表示笔记库根目录。 */
  setDefaultNoteFolder(folder: string): Promise<string>
  getExternalDoc(id: string): Promise<ExternalDocRecord | null>
  saveExternalDoc(input: ExternalDocSaveInput): Promise<ExternalDocRecord>
  revealNoteInFolder(id: string): Promise<boolean>
  revealExternalDocInFolder(id: string): Promise<boolean>
  openNoteVaultFolder(): Promise<boolean>
  onExternalDocChanged(listener: (event: ExternalDocChangedEvent) => void): () => void
  onNotesChanged(listener: (event: NoteChangesEvent) => void): () => void
  onNotesManagerRequest(listener: (request: NotesManagerRequest) => void): () => void
  onNotesManagerClosed(listener: () => void): () => void
  onNotesManagerBeforeClose(listener: () => void): () => void
  getPrefs(): Promise<AppPrefs>
  setPrefs(patch: PrefsPatch): Promise<AppPrefs>
  getMcpState(): Promise<McpState>
  getMcpConfigPreview(transport: McpTransport): Promise<McpConfigPreviewResult>
  copyMcpConfig(transport: McpTransport): Promise<McpCopyResult>
  resetMcpKey(): Promise<McpState>
  retryMcp(): Promise<McpState>
  setMcpWaiting(): Promise<McpState>
  onMcpServiceReady(listener: (payload: { port: number }) => void): () => void
  onMcpCalled(listener: (event: McpCalledEvent) => void): () => void
  onMcpError(listener: (error: McpServiceError) => void): () => void
  onMcpKeyReset(listener: () => void): () => void
  getAppInfo(): Promise<AppInfo>
  getUpdateState(): Promise<UpdateState>
  checkForUpdates(): Promise<UpdateState>
  retryUpdateDownload(): Promise<UpdateState>
  restartToUpdate(): Promise<UpdateRestartResult>
  onUpdateState(listener: (state: UpdateState) => void): () => void
  onFlushBeforeUpdate(listener: () => Promise<boolean>): () => void
  getMarkdownDefaultState(): Promise<MarkdownDefaultState>
  registerMarkdownAssociation(): Promise<MarkdownRegistrationResult>
  quitApp(): void
  getShellState(): Promise<ShellState>
  expandShell(): void
  collapseShell(): void
  notifyShellLayoutReady(): void
  notifyNotesReady(): void
  beginTileDrag(): Promise<TileDragSpace>
  moveTileDragSpace(point: DragPoint): Promise<ScreenArea>
  finishTileDrag(target: TileDockTarget): Promise<ShellState>
  cancelTileDrag(): Promise<ShellState>
  setTileEdge(edge: DockEdge): Promise<ShellState>
  nudgeTileVertical(delta: number): Promise<ShellState>
  getDay(day: string): Promise<TodoDayPayload>
  getMonth(year: number, month: number): Promise<TodoRangePayload>
  searchTodos(query: string): Promise<TodoSearchPayload>
  getTodoOverview(): Promise<TodoOverview>
  listTrashTodos(): Promise<Todo[]>
  queryTodos(query: TodoListQuery): Promise<TodoQueryResult>
  createTodo(input: CreateTodoInput, uploads?: TodoAttachmentUpload[]): Promise<Todo>
  updateTodo(
    id: string,
    patch: UpdateTodoPatch,
    uploads?: TodoAttachmentUpload[],
    expectedVersion?: number
  ): Promise<Todo>
  deleteTodo(id: string): Promise<boolean>
  restoreTodo(id: string): Promise<boolean>
  purgeTodo(id: string): Promise<boolean>
  setTodoStatus(id: string, status: TodoStatus, expectedVersion?: number): Promise<Todo>
  onShellMode(listener: (state: ShellState) => void): () => void
  onShellCollapseStart(listener: () => void): () => void
  onTodosChanged(listener: (event: TodoChangesEvent) => void): () => void
  openSyncWindow(): void
  closeSyncWindow(): void
  getSyncState(): Promise<SyncUiState>
  refreshSync(): Promise<SyncUiState>
  beginSyncPairing(): Promise<SyncUiState>
  reopenSyncPairing(): Promise<SyncUiState>
  copySyncPairLink(): Promise<SyncCopyResult>
  cancelSyncPairing(): Promise<SyncUiState>
  startSync(): Promise<SyncUiState>
  retryFailedSync(): Promise<SyncUiState>
  retrySyncItem(rowId: string): Promise<SyncUiState>
  forceOverwriteSync(rowId: string): Promise<SyncUiState>
  reuploadMissingSync(rowId: string): Promise<SyncUiState>
  stopSync(): Promise<SyncUiState>
  pauseSyncItem(rowId: string, stopped: boolean): Promise<SyncUiState>
  dismissSyncPreview(): Promise<SyncUiState>
  disconnectSync(): Promise<SyncUiState>
  onSyncState(listener: (state: SyncUiState) => void): () => void
}
