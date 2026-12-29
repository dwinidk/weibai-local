import { contextBridge, ipcRenderer } from 'electron'
import type { AppApi, ImageViewerRequest, TodoAttachmentUpload } from '../shared/api'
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
} from '../shared/notes'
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
} from '../shared/todo'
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
} from '../shared/types'
import type { UpdateRestartResult, UpdateState } from '../shared/update'
import type { SyncCopyResult, SyncUiState } from '../shared/sync'

const THEME_ARG_PREFIX = '--weibai-theme='
const VIEWER_ARG_PREFIX = '--weibai-viewer='
const WINDOW_ARG_PREFIX = '--weibai-window='

function readInitialTheme(): Theme {
  const arg = process.argv.find((value) => value.startsWith(THEME_ARG_PREFIX))
  return arg?.slice(THEME_ARG_PREFIX.length) === 'night' ? 'night' : 'day'
}

function readWindowRole(): WindowRole {
  const arg = process.argv.find((value) => value.startsWith(WINDOW_ARG_PREFIX))
  const role = arg?.slice(WINDOW_ARG_PREFIX.length)
  return role === 'notes' || role === 'sync' ? role : 'shell'
}

function readViewerRequest(): ImageViewerRequest | null {
  const arg = process.argv.find((value) => value.startsWith(VIEWER_ARG_PREFIX))
  if (!arg) return null
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(arg.slice(VIEWER_ARG_PREFIX.length)))
    if (typeof parsed !== 'object' || parsed === null) return null
    const record = parsed as Record<string, unknown>
    if (!Array.isArray(record.images) || record.images.length === 0) return null
    if (!record.images.every((item) => typeof item === 'string')) return null
    if (typeof record.index !== 'number' || !Number.isInteger(record.index)) return null
    return {
      images: record.images as string[],
      index: record.index,
      title: typeof record.title === 'string' ? record.title : ''
    }
  } catch {
    return null
  }
}

const api: AppApi = {
  windowRole: readWindowRole(),
  initialTheme: readInitialTheme(),
  viewerRequest: readViewerRequest(),
  openImageViewer: (request: ImageViewerRequest) => {
    ipcRenderer.send('viewer:open', request)
  },
  closeImageViewer: () => {
    ipcRenderer.send('viewer:close')
  },
  openNotesManager: (request: NotesManagerRequest) => {
    ipcRenderer.send('notes:open-manager', request)
  },
  closeNotesManager: () => {
    ipcRenderer.send('notes:close-manager')
  },
  minimizeNotesWindow: () => {
    ipcRenderer.send('notes:window-minimize')
  },
  toggleMaximizeNotesWindow: () =>
    ipcRenderer.invoke('notes:window-toggle-maximize') as Promise<NotesWindowState>,
  getNotesWindowState: () =>
    ipcRenderer.invoke('notes:window-state') as Promise<NotesWindowState>,
  getNotes: () => ipcRenderer.invoke('notes:list') as Promise<NoteListPayload>,
  getNote: (id: string) => ipcRenderer.invoke('notes:get', id) as Promise<NoteRecord | null>,
  createNote: (input: NoteCreateInput) =>
    ipcRenderer.invoke('notes:create', input) as Promise<NoteRecord>,
  updateNote: (input: NoteUpdateInput) =>
    ipcRenderer.invoke('notes:update', input) as Promise<NoteRecord>,
  deleteNote: (id: string) => ipcRenderer.invoke('notes:delete', id) as Promise<boolean>,
  moveNote: (id: string, folder: string) =>
    ipcRenderer.invoke('notes:move', { id, folder }) as Promise<NoteRecord>,
  createNoteFolder: (folder: string) =>
    ipcRenderer.invoke('notes:folder-create', folder) as Promise<NoteFolderNode[]>,
  searchNotes: (query: string, options?: NoteSearchOptions) =>
    ipcRenderer.invoke(
      'notes:search',
      options ? { query, limit: options.limit, offset: options.offset } : query
    ) as Promise<NoteSearchPayload>,
  getNoteConnections: (id: string) =>
    ipcRenderer.invoke('notes:connections', id) as Promise<NoteConnections | null>,
  getNoteGraph: () => ipcRenderer.invoke('notes:graph') as Promise<NoteGraphPayload>,
  listNoteHistory: (id: string) =>
    ipcRenderer.invoke('notes:history-list', id) as Promise<NoteHistoryEntry[]>,
  restoreNoteHistory: (id: string, file: string) =>
    ipcRenderer.invoke('notes:history-restore', { id, file }) as Promise<NoteRecord>,
  listNoteTrash: () => ipcRenderer.invoke('notes:trash-list') as Promise<NoteTrashItem[]>,
  restoreNote: (id: string) => ipcRenderer.invoke('notes:trash-restore', id) as Promise<boolean>,
  purgeNote: (id: string) => ipcRenderer.invoke('notes:trash-purge', id) as Promise<boolean>,
  saveNoteImage: (id: string, data: Uint8Array, ext: string) =>
    ipcRenderer.invoke('notes:image-save', { id, data, ext }) as Promise<NoteImageResult>,
  pickNoteImage: (id: string) =>
    ipcRenderer.invoke('notes:image-pick', id) as Promise<NoteImageResult | null>,
  getNoteVaultState: () => ipcRenderer.invoke('notes:vault-state') as Promise<NoteVaultState>,
  chooseNoteVault: () => ipcRenderer.invoke('notes:vault-choose') as Promise<NoteVaultState | null>,
  setDefaultNoteFolder: (folder: string) =>
    ipcRenderer.invoke('notes:default-folder-set', folder) as Promise<string>,
  getExternalDoc: (id: string) =>
    ipcRenderer.invoke('external-doc:get', id) as Promise<ExternalDocRecord | null>,
  saveExternalDoc: (input: ExternalDocSaveInput) =>
    ipcRenderer.invoke('external-doc:save', input) as Promise<ExternalDocRecord>,
  revealNoteInFolder: (id: string) =>
    ipcRenderer.invoke('notes:reveal-note', id) as Promise<boolean>,
  revealExternalDocInFolder: (id: string) =>
    ipcRenderer.invoke('external-doc:reveal-in-folder', id) as Promise<boolean>,
  openNoteVaultFolder: () =>
    ipcRenderer.invoke('notes:open-vault-folder') as Promise<boolean>,
  onExternalDocChanged: (listener: (event: ExternalDocChangedEvent) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: ExternalDocChangedEvent): void =>
      listener(payload)
    ipcRenderer.on('external-doc:changed', handler)
    return () => {
      ipcRenderer.off('external-doc:changed', handler)
    }
  },
  onNotesChanged: (listener: (event: NoteChangesEvent) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: NoteChangesEvent): void =>
      listener(payload)
    ipcRenderer.on('notes:changed', handler)
    return () => {
      ipcRenderer.off('notes:changed', handler)
    }
  },
  onNotesManagerRequest: (listener: (request: NotesManagerRequest) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: NotesManagerRequest): void =>
      listener(payload)
    ipcRenderer.on('notes:manager-request', handler)
    return () => {
      ipcRenderer.off('notes:manager-request', handler)
    }
  },
  onNotesManagerClosed: (listener: () => void) => {
    const handler = (): void => listener()
    ipcRenderer.on('notes:manager-closed', handler)
    return () => {
      ipcRenderer.off('notes:manager-closed', handler)
    }
  },
  onNotesManagerBeforeClose: (listener: () => void) => {
    const handler = (): void => listener()
    ipcRenderer.on('notes:manager-before-close', handler)
    return () => {
      ipcRenderer.off('notes:manager-before-close', handler)
    }
  },
  onNotesWindowState: (listener: (state: NotesWindowState) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: NotesWindowState): void =>
      listener(state)
    ipcRenderer.on('notes:window-state', handler)
    return () => {
      ipcRenderer.off('notes:window-state', handler)
    }
  },
  getPrefs: () => ipcRenderer.invoke('prefs:get') as Promise<AppPrefs>,
  setPrefs: (patch: PrefsPatch) => ipcRenderer.invoke('prefs:set', patch) as Promise<AppPrefs>,
  getAppInfo: () => ipcRenderer.invoke('app:get-info') as Promise<AppInfo>,
  getUpdateState: () => ipcRenderer.invoke('updates:get-state') as Promise<UpdateState>,
  checkForUpdates: () => ipcRenderer.invoke('updates:check') as Promise<UpdateState>,
  retryUpdateDownload: () =>
    ipcRenderer.invoke('updates:retry-download') as Promise<UpdateState>,
  restartToUpdate: () =>
    ipcRenderer.invoke('updates:restart') as Promise<UpdateRestartResult>,
  onUpdateState: (listener: (state: UpdateState) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: UpdateState): void =>
      listener(state)
    ipcRenderer.on('updates:state', handler)
    return () => {
      ipcRenderer.off('updates:state', handler)
    }
  },
  onFlushBeforeUpdate: (listener: () => Promise<boolean>) => {
    const handler = (_event: Electron.IpcRendererEvent, requestId: unknown): void => {
      if (typeof requestId !== 'string') return
      void Promise.resolve()
        .then(listener)
        .then((ok) => ipcRenderer.send('notes:flush-before-update-result', requestId, ok === true))
        .catch(() => ipcRenderer.send('notes:flush-before-update-result', requestId, false))
    }
    ipcRenderer.on('notes:flush-before-update', handler)
    return () => {
      ipcRenderer.off('notes:flush-before-update', handler)
    }
  },
  getMarkdownDefaultState: () =>
    ipcRenderer.invoke('app:markdown-default-state') as Promise<MarkdownDefaultState>,
  registerMarkdownAssociation: () =>
    ipcRenderer.invoke('app:register-markdown') as Promise<MarkdownRegistrationResult>,
  quitApp: () => {
    ipcRenderer.send('app:quit')
  },
  getMcpState: () => ipcRenderer.invoke('mcp:get-state') as Promise<McpState>,
  getMcpConfigPreview: (transport: McpTransport) =>
    ipcRenderer.invoke('mcp:get-config-preview', transport) as Promise<McpConfigPreviewResult>,
  copyMcpConfig: (transport: McpTransport) =>
    ipcRenderer.invoke('mcp:copy-config', transport) as Promise<McpCopyResult>,
  resetMcpKey: () => ipcRenderer.invoke('mcp:reset-key') as Promise<McpState>,
  retryMcp: () => ipcRenderer.invoke('mcp:retry') as Promise<McpState>,
  setMcpWaiting: () => ipcRenderer.invoke('mcp:set-waiting') as Promise<McpState>,
  onMcpServiceReady: (listener: (payload: { port: number }) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: { port: number }): void =>
      listener(payload)
    ipcRenderer.on('mcp:service-ready', handler)
    return () => {
      ipcRenderer.off('mcp:service-ready', handler)
    }
  },
  onMcpCalled: (listener: (event: McpCalledEvent) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: McpCalledEvent): void =>
      listener(payload)
    ipcRenderer.on('mcp:called', handler)
    return () => {
      ipcRenderer.off('mcp:called', handler)
    }
  },
  onMcpError: (listener: (error: McpServiceError) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: McpServiceError): void =>
      listener(payload)
    ipcRenderer.on('mcp:error', handler)
    return () => {
      ipcRenderer.off('mcp:error', handler)
    }
  },
  onMcpKeyReset: (listener: () => void) => {
    const handler = (): void => listener()
    ipcRenderer.on('mcp:key-reset', handler)
    return () => {
      ipcRenderer.off('mcp:key-reset', handler)
    }
  },
  getShellState: () => ipcRenderer.invoke('shell:get-state') as Promise<ShellState>,
  expandShell: () => {
    ipcRenderer.send('shell:expand')
  },
  collapseShell: () => {
    ipcRenderer.send('shell:collapse')
  },
  notifyShellLayoutReady: () => {
    ipcRenderer.send('shell:layout-ready')
  },
  notifyNotesReady: () => {
    ipcRenderer.send('notes:renderer-ready')
  },
  beginTileDrag: () => ipcRenderer.invoke('tile:drag-start') as Promise<TileDragSpace>,
  moveTileDragSpace: (point: DragPoint) =>
    ipcRenderer.invoke('tile:drag-space', point) as Promise<ScreenArea>,
  finishTileDrag: (target: TileDockTarget) =>
    ipcRenderer.invoke('tile:drag-finish', target) as Promise<ShellState>,
  cancelTileDrag: () => ipcRenderer.invoke('tile:drag-cancel') as Promise<ShellState>,
  setTileEdge: (edge: DockEdge) =>
    ipcRenderer.invoke('tile:set-edge', edge) as Promise<ShellState>,
  nudgeTileVertical: (delta: number) =>
    ipcRenderer.invoke('tile:nudge', delta) as Promise<ShellState>,
  getDay: (day: string) => ipcRenderer.invoke('todos:get-day', day) as Promise<TodoDayPayload>,
  getMonth: (year: number, month: number) =>
    ipcRenderer.invoke('todos:get-month', { year, month }) as Promise<TodoRangePayload>,
  searchTodos: (query: string) =>
    ipcRenderer.invoke('todos:search', query) as Promise<TodoSearchPayload>,
  getTodoOverview: () => ipcRenderer.invoke('todos:overview') as Promise<TodoOverview>,
  listTrashTodos: () => ipcRenderer.invoke('todos:list-trash') as Promise<Todo[]>,
  queryTodos: (query: TodoListQuery) =>
    ipcRenderer.invoke('todos:query', query) as Promise<TodoQueryResult>,
  createTodo: (input: CreateTodoInput, uploads: TodoAttachmentUpload[] = []) =>
    ipcRenderer.invoke('todos:create', { input, uploads }) as Promise<Todo>,
  updateTodo: (
    id: string,
    patch: UpdateTodoPatch,
    uploads: TodoAttachmentUpload[] = [],
    expectedVersion?: number
  ) =>
    ipcRenderer.invoke('todos:update', { id, patch, uploads, expectedVersion }) as Promise<Todo>,
  deleteTodo: (id: string) => ipcRenderer.invoke('todos:delete', id) as Promise<boolean>,
  restoreTodo: (id: string) => ipcRenderer.invoke('todos:restore', id) as Promise<boolean>,
  purgeTodo: (id: string) => ipcRenderer.invoke('todos:purge', id) as Promise<boolean>,
  setTodoStatus: (id: string, status: TodoStatus, expectedVersion?: number) =>
    ipcRenderer.invoke('todos:set-status', { id, status, expectedVersion }) as Promise<Todo>,
  onShellMode: (listener: (state: ShellState) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: ShellState): void => listener(state)
    ipcRenderer.on('shell:mode', handler)
    return () => {
      ipcRenderer.off('shell:mode', handler)
    }
  },
  onShellCollapseStart: (listener: () => void) => {
    const handler = (): void => listener()
    ipcRenderer.on('shell:collapse-start', handler)
    return () => {
      ipcRenderer.off('shell:collapse-start', handler)
    }
  },
  openSyncWindow: () => {
    ipcRenderer.send('sync:open-window')
  },
  closeSyncWindow: () => {
    ipcRenderer.send('sync:window-close')
  },
  getSyncState: () => ipcRenderer.invoke('sync:get-state') as Promise<SyncUiState>,
  refreshSync: () => ipcRenderer.invoke('sync:refresh') as Promise<SyncUiState>,
  beginSyncPairing: () => ipcRenderer.invoke('sync:begin-pairing') as Promise<SyncUiState>,
  reopenSyncPairing: () => ipcRenderer.invoke('sync:reopen-pairing') as Promise<SyncUiState>,
  copySyncPairLink: () => ipcRenderer.invoke('sync:copy-pair-link') as Promise<SyncCopyResult>,
  cancelSyncPairing: () => ipcRenderer.invoke('sync:cancel-pairing') as Promise<SyncUiState>,
  startSync: () => ipcRenderer.invoke('sync:start') as Promise<SyncUiState>,
  retryFailedSync: () => ipcRenderer.invoke('sync:retry-failed') as Promise<SyncUiState>,
  retrySyncItem: (rowId: string) =>
    ipcRenderer.invoke('sync:retry-item', rowId) as Promise<SyncUiState>,
  forceOverwriteSync: (rowId: string) =>
    ipcRenderer.invoke('sync:force-overwrite', rowId) as Promise<SyncUiState>,
  reuploadMissingSync: (rowId: string) =>
    ipcRenderer.invoke('sync:reupload-missing', rowId) as Promise<SyncUiState>,
  stopSync: () => ipcRenderer.invoke('sync:stop') as Promise<SyncUiState>,
  pauseSyncItem: (rowId: string, stopped: boolean) =>
    ipcRenderer.invoke('sync:pause-item', rowId, stopped) as Promise<SyncUiState>,
  dismissSyncPreview: () => ipcRenderer.invoke('sync:dismiss-preview') as Promise<SyncUiState>,
  disconnectSync: () => ipcRenderer.invoke('sync:disconnect') as Promise<SyncUiState>,
  onSyncState: (listener: (state: SyncUiState) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: SyncUiState): void => listener(state)
    ipcRenderer.on('sync:state', handler)
    return () => {
      ipcRenderer.off('sync:state', handler)
    }
  },
  onTodosChanged: (listener: (event: TodoChangesEvent) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: TodoChangesEvent): void =>
      listener(payload)
    ipcRenderer.on('todos:changed', handler)
    return () => {
      ipcRenderer.off('todos:changed', handler)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
