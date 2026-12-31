import { app, clipboard, dialog, ipcMain, nativeImage, nativeTheme, net, powerMonitor, protocol, safeStorage, shell as electronShell } from 'electron'
import { copyFile, mkdir, readFile, realpath } from 'node:fs/promises'
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { registerAppIpc, type AppIpcHandle } from './app-ipc'
import { ExternalDocStore } from '../core/external-docs'
import { NoteVault } from '../core/note-vault'
import { buildFixtureTodos } from '../core/fixtures'
import { TodoStore } from '../core/store'
import { resolveDataDir } from './data-paths'
import { registerExternalDocIpc, type ExternalDocIpcHandle } from './external-ipc'
import { registerIpcHandlers } from './ipc'
import { forwardMcpEvent, registerMcpIpc, type McpIpcHandle } from './mcp/ipc'
import { KeyStore, type KeyCipher } from './mcp/key-store'
import { McpService } from './mcp/service'
import { registerNoteIpc, type NoteIpcHandle } from './note-ipc'
import { PrefsStore, resolveTheme } from './prefs'
import { ReminderService } from './reminders'
import { registerPrefsIpc, type PrefsIpcHandle } from './prefs-ipc'
import { enableShotMode } from './shot'
import { primaryMarkdownPath } from './open-files'
import { ShellController } from './shell'
import { SyncApiClient } from '../core/sync-api'
import { SyncCredentialStore } from './sync/credential-store'
import { broadcastSyncState, registerSyncIpc, type SyncIpcHandle } from './sync/ipc'
import { SyncService } from './sync/service'
import { SyncStateStore } from './sync/state-store'
import { SyncWindowManager } from './sync/window'
import { surfaceWindow } from './window-activation'
import { registerTodoIpc, type TodoIpcHandle } from './todo-ipc'
import { flushNotesBeforeUpdate, registerUpdateIpc, type UpdateIpcHandle } from './update-ipc'
import { cleanupInstalledUpdateBackup, resolveInstallTarget } from './updater/installer'
import { UpdateService } from './updater/service'
import { registerImageViewerIpc, type ImageViewerIpcHandle } from './viewer'
import { parseUpdatedFromArg } from '../shared/update'

app.setPath('userData', join(app.getPath('appData'), 'weibai'))

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'weibai-asset',
    privileges: { standard: true, secure: true, supportFetchAPI: true }
  },
  {
    scheme: 'weibai-note',
    privileges: { standard: true, secure: true, supportFetchAPI: true }
  },
  {
    scheme: 'weibai-ext',
    privileges: { standard: true, secure: true, supportFetchAPI: true }
  }
])

let mcp: McpService | null = null
let mcpIpc: McpIpcHandle | null = null
let store: TodoStore | null = null
let noteVault: NoteVault | null = null
let noteIpc: NoteIpcHandle | null = null
let todoIpc: TodoIpcHandle | null = null
let reminders: ReminderService | null = null
let prefsIpc: PrefsIpcHandle | null = null
let appIpc: AppIpcHandle | null = null
let updates: UpdateService | null = null
let updateIpc: UpdateIpcHandle | null = null
let viewerIpc: ImageViewerIpcHandle | null = null
let externalDocs: ExternalDocStore | null = null
let externalIpc: ExternalDocIpcHandle | null = null
let syncIpc: SyncIpcHandle | null = null
let syncService: SyncService | null = null
let syncWindowManager: SyncWindowManager | null = null
let shell: ShellController | null = null
let rendererReady = false
let rendererReadyListener: ((event: Electron.IpcMainEvent) => void) | null = null
const pendingOpenPaths: string[] = []
let openingFile = false

// 冷启动参数在任何 second-instance 事件之前入队：先启动时双击的文件先处理，
// 启动过程中再次收到的文件请求排在后面，最终呈现最后一次请求的文档。
const launchMarkdownPath = primaryMarkdownPath(process.argv, {
  startIndex: app.isPackaged ? 1 : 2,
  cwd: process.cwd()
})
if (launchMarkdownPath) pendingOpenPaths.push(resolve(launchMarkdownPath))

async function bootstrap(): Promise<void> {
  await app.whenReady()

  const dataDir = await resolveDataDir()
  console.log(`[main] 数据目录: ${dataDir.dir}（${dataDir.mode}）`)

  const prefs = await PrefsStore.create(dataDir.dir)
  const currentTheme = () => resolveTheme(prefs.get().theme, nativeTheme.shouldUseDarkColors)
  store = new TodoStore(dataDir.dir)
  const storeState = await store.init()
  registerAttachmentProtocol(store)
  if (storeState.recoveredFromBackup) {
    console.warn('[main] 主数据文件不可用，已从备份恢复')
  }
  if (storeState.quarantinedFile) {
    console.warn(`[main] 损坏的数据文件已隔离: ${storeState.quarantinedFile}`)
  }
  if (process.env.TODO_SEED === '1') {
    await store.replaceAll(buildFixtureTodos())
    console.log('[main] 已写入示例数据')
  }
  console.log(`[main] 待办数据: ${store.list().length} 条`)
  store.startWatching()

  noteVault = new NoteVault(dataDir.dir)
  await noteVault.init()
  const vault = noteVault
  if (vault.lastError()) {
    console.error(`[main] 笔记库不可用: ${vault.lastError()}`)
  } else {
    console.log(`[main] 笔记库: ${vault.vaultPath()}（${vault.listMeta().length} 篇）`)
  }
  registerNoteAssetProtocol(vault)

  externalDocs = new ExternalDocStore(dataDir.dir)
  const docs = externalDocs
  registerExternalAssetProtocol(docs)

  const keyStore = new KeyStore(join(dataDir.dir, 'mcp-key.bin'), createKeyCipher())
  const keyState = await keyStore.init(process.env.TODO_MCP_KEY)
  if (!keyState.persisted) {
    console.warn('[main] 接入密钥未持久化，重启后需要重新复制配置')
  }

  mcp = await McpService.create({
    dataDir: dataDir.dir,
    appVersion: app.getVersion(),
    store,
    vault,
    keyStore,
    bridgePath: await prepareBridgePath(dataDir.dir),
    emit: (event) => forwardMcpEvent(shell?.win ?? null, event)
  })
  const started = await mcp.start()
  if (started.status === 'error') {
    console.error(`[main] MCP 服务不可用: ${started.error?.message ?? '未知原因'}`)
  } else {
    console.log(`[main] MCP 服务: http://127.0.0.1:${started.port}/mcp`)
  }

  const activeMcp = mcp
  mcpIpc = registerMcpIpc({
    service: activeMcp,
    getWindow: () => shell?.win ?? null,
    clipboard
  })

  registerIpcHandlers(() => ({ mcpUrl: `http://127.0.0.1:${activeMcp.state().port ?? 0}/mcp` }))

  shell = await ShellController.create(currentTheme(), currentTheme)

  // 云端同步：本地主数据、单向上传；Token 由主进程 safeStorage 加密，窗口只拿公开状态。
  const syncWindows = new SyncWindowManager(currentTheme)
  syncWindowManager = syncWindows
  const syncStateStore = await SyncStateStore.create(dataDir.dir)
  const syncCredentials = new SyncCredentialStore(join(dataDir.dir, 'sync-credential.bin'), createKeyCipher())
  const syncBaseUrl =
    process.env.WEIBAI_SYNC_BASE_URL?.trim() ||
    process.env.WEIBAI_CLOUD_URL?.trim() ||
    (app.isPackaged ? 'https://weibai.vip' : 'http://127.0.0.1:8123')
  const syncApi = new SyncApiClient(syncBaseUrl, (input, init) => net.fetch(input, init))
  const activeSync = new SyncService({
    stateStore: syncStateStore,
    credentials: syncCredentials,
    api: syncApi,
    todos: store,
    notes: vault,
    openExternal: (url) => electronShell.openExternal(url),
    copyText: (text) => clipboard.writeText(text),
    clientVersion: app.getVersion(),
    onState: (state) =>
      broadcastSyncState(state, [shell?.win ?? null, shell?.notesWindow ?? null, syncWindows.getWindow()])
  })
  await activeSync.init()
  syncService = activeSync
  syncIpc = registerSyncIpc({
    service: activeSync,
    windowManager: syncWindows,
    getShellWindow: () => shell?.win ?? null,
    getNotesWindow: () => shell?.notesWindow ?? null
  })
  appIpc = registerAppIpc(
    () => shell?.win ?? null,
    () => shell?.notesWindow ?? null
  )
  viewerIpc = registerImageViewerIpc(() => shell?.win ?? null, currentTheme)
  prefsIpc = registerPrefsIpc(
    prefs,
    () => shell?.win ?? null,
    () => shell?.notesWindow ?? null
  )
  const installTarget = resolveInstallTarget({
    isPackaged: app.isPackaged,
    platform: process.platform,
    portableExeFile: process.env.PORTABLE_EXECUTABLE_FILE,
    execPath: process.execPath
  })
  updates = new UpdateService({
    currentVersion: app.getVersion(),
    target: installTarget,
    updatesDir: join(app.getPath('userData'), 'updates'),
    fetchImpl: (input, init) => net.fetch(input, init),
    // 借鉴 Harness：自动检查版本，但大型安装包由用户确认后再下载，避免启动即占用带宽与磁盘。
    autoDownload: false,
    quit: () => app.quit(),
    beforeInstall: () => flushNotesBeforeUpdate(shell?.notesWindow ?? null),
    justUpdatedFrom: parseUpdatedFromArg(process.argv, app.getVersion()),
    // portable 版外层启动器在退出前会占用目标 exe，替换脚本需等它一并退出。
    launcherPid:
      installTarget.mode === 'portable' && Number.isInteger(process.ppid) && process.ppid > 0
        ? process.ppid
        : undefined
  })
  updateIpc = registerUpdateIpc(
    updates,
    () => shell?.win ?? null,
    () => shell?.notesWindow ?? null
  )
  // 休眠恢复或窗口回到前台时，仅在已经到达下一次检查时间后才补检。
  const checkUpdatesIfDue = (): void => {
    void updates?.checkIfDue().catch(() => undefined)
  }
  powerMonitor.on('resume', checkUpdatesIfDue)
  app.on('browser-window-focus', checkUpdatesIfDue)
  todoIpc = registerTodoIpc(store, () => shell?.win ?? null)
  reminders = new ReminderService({
    store,
    dataDir: dataDir.dir,
    getWindow: () => shell?.win ?? null
  })
  reminders.start()
  const activeShell = shell
  noteIpc = registerNoteIpc({
    vault,
    externalDocs: docs,
    getShellWindow: () => shell?.win ?? null,
    getNotesWindow: () => shell?.notesWindow ?? null,
    openNotesManager: (request) => activeShell.openNotesManager(request),
    closeNotesManager: () => activeShell.closeNotesManager()
  })
  externalIpc = registerExternalDocIpc({
    store: docs,
    getShellWindow: () => shell?.win ?? null,
    getNotesWindow: () => shell?.notesWindow ?? null
  })
  // 渲染层完成监听注册后会发 notes:renderer-ready，此时才能安全派发待打开文件。
  rendererReady = false
  rendererReadyListener = (event) => {
    if (event.sender !== shell?.win.webContents) return
    rendererReady = true
    void flushPendingOpen()
  }
  ipcMain.on('notes:renderer-ready', rendererReadyListener)
  shell.win.webContents.on('did-start-loading', () => {
    rendererReady = false
  })
  updates.start()
  const shotDir = process.env.TODO_SHOT_DIR
  if (shotDir) {
    enableShotMode(shell.win, shotDir, store)
  }
  // 主进程服务全部就绪后才删除更新器留下的旧版回滚副本；启动中途失败时保留，便于恢复。
  if (await cleanupInstalledUpdateBackup(process.env.PORTABLE_EXECUTABLE_FILE)) {
    console.log('[main] 已清理旧版更新备份')
  }
}

function createKeyCipher(): KeyCipher {
  return {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    encrypt: (plain) => safeStorage.encryptString(plain),
    decrypt: (payload) => safeStorage.decryptString(payload)
  }
}

const ATTACHMENT_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
}

// 渲染层通过 weibai-asset://local/images/<file> 读取附件，路径必须落在数据目录 images 内。
function registerAttachmentProtocol(store: TodoStore): void {
  protocol.handle('weibai-asset', async (request) => {
    let file: string
    try {
      const url = new URL(request.url)
      if (url.host !== 'local') return new Response('Not Found', { status: 404 })
      file = decodeURIComponent(url.pathname.replace(/^\//, ''))
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
    try {
      const absolute = store.attachmentPath(file)
      const body = await readFile(absolute)
      const type = ATTACHMENT_MIME[extname(absolute).toLowerCase()] ?? 'application/octet-stream'
      return new Response(new Uint8Array(body), {
        headers: { 'Content-Type': type, 'Cache-Control': 'no-cache' }
      })
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })
}

// weibai-note://note/<笔记编号>/<文件> 只映射到该笔记旁边的 .assets 目录。
const THUMB_CACHE_LIMIT = 128
const noteThumbCache = new Map<string, { body: Uint8Array; type: string }>()

function parseThumbWidth(url: URL): number | null {
  const raw = url.searchParams.get('w')
  if (!raw) return null
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 16 || value > 512) return null
  return value
}

function renderNoteThumbnail(
  absolute: string,
  width: number
): { body: Uint8Array; type: string } | null {
  const ext = extname(absolute).toLowerCase()
  if (ext !== '.png' && ext !== '.jpg' && ext !== '.jpeg') return null
  const key = `${absolute}::${width}`
  const cached = noteThumbCache.get(key)
  if (cached) {
    noteThumbCache.delete(key)
    noteThumbCache.set(key, cached)
    return cached
  }
  const image = nativeImage.createFromPath(absolute)
  if (image.isEmpty()) return null
  const { width: sourceWidth, height: sourceHeight } = image.getSize()
  if (sourceWidth <= 0 || sourceHeight <= 0) return null
  const scale = Math.min(1, width / Math.max(sourceWidth, sourceHeight))
  const resized =
    scale < 1
      ? image.resize(
          sourceWidth >= sourceHeight
            ? { width: Math.max(1, Math.round(sourceWidth * scale)), quality: 'good' }
            : { height: Math.max(1, Math.round(sourceHeight * scale)), quality: 'good' }
        )
      : image
  const type = ext === '.png' ? 'image/png' : 'image/jpeg'
  const entry = { body: ext === '.png' ? resized.toPNG() : resized.toJPEG(82), type }
  noteThumbCache.set(key, entry)
  if (noteThumbCache.size > THUMB_CACHE_LIMIT) {
    const oldest = noteThumbCache.keys().next().value
    if (oldest) noteThumbCache.delete(oldest)
  }
  return entry
}

function registerNoteAssetProtocol(vault: NoteVault): void {
  protocol.handle('weibai-note', async (request) => {
    let noteId: string
    let file: string
    let thumbWidth: number | null
    try {
      const url = new URL(request.url)
      if (url.host !== 'note') return new Response('Not Found', { status: 404 })
      const parts = url.pathname.replace(/^\//, '').split('/')
      if (parts.length < 2) return new Response('Not Found', { status: 404 })
      const notePart = parts[0]
      if (!notePart) return new Response('Not Found', { status: 404 })
      noteId = decodeURIComponent(notePart)
      file = parts.slice(1).join('/')
      thumbWidth = parseThumbWidth(url)
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
    try {
      const absolute = await vault.assetPath(noteId, file)
      if (thumbWidth !== null) {
        const thumbnail = renderNoteThumbnail(absolute, thumbWidth)
        if (!thumbnail) return new Response('Not Found', { status: 404 })
        return new Response(new Uint8Array(thumbnail.body), {
          headers: { 'Content-Type': thumbnail.type, 'Cache-Control': 'no-cache' }
        })
      }
      const body = await readFile(absolute)
      const type = ATTACHMENT_MIME[extname(absolute).toLowerCase()] ?? 'application/octet-stream'
      return new Response(new Uint8Array(body), {
        headers: { 'Content-Type': type, 'Cache-Control': 'no-cache' }
      })
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })
}

// weibai-ext://doc/<外部文档 id>/<相对路径> 只允许读取该文档所在目录内的图片。
function registerExternalAssetProtocol(store: ExternalDocStore): void {
  protocol.handle('weibai-ext', async (request) => {
    let docId: string
    let file: string
    try {
      const url = new URL(request.url)
      if (url.host !== 'doc') return new Response('Not Found', { status: 404 })
      const parts = url.pathname.replace(/^\//, '').split('/')
      if (parts.length < 2) return new Response('Not Found', { status: 404 })
      docId = decodeURIComponent(parts[0] ?? '')
      file = parts.slice(1).join('/')
      if (!docId || !file) return new Response('Not Found', { status: 404 })
    } catch {
      return new Response('Bad Request', { status: 400 })
    }
    try {
      const absolute = await store.assetPath(docId, file)
      const body = await readFile(absolute)
      const type = ATTACHMENT_MIME[extname(absolute).toLowerCase()] ?? 'application/octet-stream'
      return new Response(new Uint8Array(body), {
        headers: { 'Content-Type': type, 'Cache-Control': 'no-cache' }
      })
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })
}
// portable 版每次启动解压到新的临时目录，AI 客户端配置必须引用随数据目录的稳定路径。
async function prepareBridgePath(dataDir: string): Promise<string> {
  if (!app.isPackaged) {
    return join(app.getAppPath(), 'bin', 'mcp-stdio.mjs')
  }
  const source = join(process.resourcesPath, 'bin', 'mcp-stdio.mjs')
  const target = join(dataDir, 'bin', 'mcp-stdio.mjs')
  try {
    await mkdir(dirname(target), { recursive: true })
    await copyFile(source, target)
    return target
  } catch (err) {
    console.error('[main] 无法准备 stdio 桥接脚本，将使用资源目录路径', err)
    return source
  }
}

function queueOpenPath(filePath: string): void {
  const normalized = resolve(filePath)
  if (!pendingOpenPaths.includes(normalized)) pendingOpenPaths.push(normalized)
  void flushPendingOpen()
}

async function flushPendingOpen(): Promise<void> {
  if (openingFile || !rendererReady || !shell || shell.win.isDestroyed()) return
  openingFile = true
  try {
    while (rendererReady && pendingOpenPaths.length > 0) {
      if (!shell || shell.win.isDestroyed()) break
      const next = pendingOpenPaths.shift()
      if (!next) break
      try {
        await openLocalMarkdown(next)
      } catch (err) {
        // 单个文件失败不能卡住后续排队的打开请求。
        console.error(`[main] 处理待打开文件失败: ${next}`, err)
      }
    }
  } finally {
    openingFile = false
  }
}

async function openLocalMarkdown(filePath: string): Promise<void> {
  const activeShell = shell
  const vault = noteVault
  if (!activeShell || activeShell.win.isDestroyed() || !vault) return
  const requested = resolve(filePath)
  let target: string
  try {
    target = await realpath(requested)
  } catch {
    reportOpenError(filePath, new Error('文件不存在或无法访问'))
    return
  }

  // 1) 笔记库内的文件：直接按 id 打开现有笔记。
  const noteId = vault.resolveIdByPath(target) ?? vault.resolveIdByPath(requested)
  if (noteId) {
    try {
      activeShell.openNotesManager({ noteId, create: false })
    } catch (err) {
      reportOpenError(target, err)
    }
    return
  }

  // 库内但被扫描忽略的文件（隐藏文件、.weibai、符号链接或超大文件）不当作外部文档。
  const vaultRoot = vault.vaultPath()
  if (vaultRoot) {
    const rel = relative(vaultRoot, target)
    const insideVault = rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
    if (insideVault) {
      reportOpenError(
        target,
        new Error('该文件位于笔记库内部，但未被索引（隐藏文件、.weibai 目录、符号链接或超过 4MB）')
      )
      return
    }
  }

  // 2) 笔记库外的文件：登记为外部文档会话，原地读写原文件。
  if (!externalDocs) return
  try {
    const doc = await externalDocs.open(target)
    activeShell.openNotesManager({ noteId: null, create: false, externalDocId: doc.id })
  } catch (err) {
    reportOpenError(target, err)
  }
}

function reportOpenError(filePath: string, err: unknown): void {
  const reason = err instanceof Error ? err.message : '无法打开该文件'
  console.error(`[main] 打开 Markdown 失败: ${filePath}`, err)
  void dialog
    .showMessageBox({
      type: 'warning',
      title: '未白',
      message: '无法打开这个 Markdown 文件',
      detail: `${filePath}\n\n${reason}`
    })
    .catch(() => undefined)
}
let quitStarted = false

app.on('before-quit', (event) => {
  if (quitStarted) return
  quitStarted = true
  // Electron 不会等待 before-quit 里的异步清理；阻止这一次退出，等服务关闭并
  // 删除 mcp-connection.json 后再真正退出，避免下次启动读到过期端口。
  event.preventDefault()
  shell?.prepareQuit()
  syncIpc?.dispose()
  syncIpc = null
  syncService?.dispose()
  syncService = null
  syncWindowManager?.close()
  syncWindowManager = null
  mcpIpc?.dispose()
  prefsIpc?.dispose()
  todoIpc?.dispose()
  reminders?.dispose()
  reminders = null
  noteIpc?.dispose()
  appIpc?.dispose()
  updateIpc?.dispose()
  updates?.dispose()
  viewerIpc?.dispose()
  externalIpc?.dispose()
  if (rendererReadyListener) {
    ipcMain.removeListener('notes:renderer-ready', rendererReadyListener)
    rendererReadyListener = null
  }
  const cleanup = Promise.allSettled([
    shell ? shell.flush() : Promise.resolve(),
    noteVault ? noteVault.dispose() : Promise.resolve(),
    externalDocs ? Promise.resolve(externalDocs.dispose()) : Promise.resolve(),
    mcp ? mcp.dispose() : Promise.resolve()
  ])
  const timeout = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 1500)
    timer.unref()
  })
  void Promise.race([cleanup, timeout]).finally(() => app.quit())
})

app.on('window-all-closed', () => {
  app.quit()
})

// 打包版只允许一个实例：两个进程同时改写同一份 todos.json 会互相覆盖。
// 开发与脚本测试通过 TODO_DATA_DIR 使用独立数据目录，不参与该锁。
const hasSingleInstanceLock =
  !app.isPackaged || process.env.TODO_DATA_DIR !== undefined || app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.exit(0)
} else {
  if (app.isPackaged) {
    app.on('second-instance', (_event, commandLine, workingDirectory) => {
      const file = primaryMarkdownPath(commandLine, { startIndex: 1, cwd: workingDirectory })
      if (file) {
        queueOpenPath(file)
        // 打开请求会创建或恢复笔记窗口：已存在时立即从最小化 / 后台恢复，
        // 尚未创建时由新窗口的 ready-to-show 负责呈现，不能把焦点给到外壳磁贴。
        shell?.surfaceNotesWindow()
        return
      }
      if (shell?.surfaceNotesWindow()) return
      const win = shell?.win
      if (!win || win.isDestroyed()) return
      surfaceWindow(win)
    })
  }
  void bootstrap().catch((err: unknown) => {
    console.error('[main] 启动失败', err)
    app.exit(1)
  })
}
