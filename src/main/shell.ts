import { app, ipcMain, screen, type BrowserWindow, type Display } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  DockEdge,
  DragPoint,
  NotesWindowState,
  ScreenArea,
  ScreenDisplay,
  ShellMode,
  ShellState,
  Theme,
  TileDockTarget,
  TileDragSpace
} from '../shared/types'
import type { NotesManagerRequest } from '../shared/notes'
import { atomicWriteJson } from '../core/atomic'
import {
  DEFAULT_OFFSET_RATIO,
  clampRatio,
  expandedBounds,
  notesManagerBounds,
  pickOuterDisplay,
  ratioFromStripY,
  stripBounds,
  stripSize
} from './window-layout'
import { createNotesWindow, createShellWindow } from './window'
import { surfaceWindow } from './window-activation'
import { isImageViewerOpen } from './viewer'

// 与渲染层的收起动效（340ms）留出少量缓冲，等动画结束再缩小窗口。
const COLLAPSE_ANIMATION_MS = 360
const KEYBOARD_VERTICAL_STEP = 0.05
// 全屏程序激活后会把置顶窗口压到后面，只有定时重申层级才能保持可见。
const TOPMOST_REFRESH_MS = 1000

interface ShellPrefs {
  edge: DockEdge
  offsetRatio: number
  displayId: number | null
  pinned: boolean
}

const DEFAULT_PREFS: ShellPrefs = {
  edge: 'right',
  offsetRatio: DEFAULT_OFFSET_RATIO,
  displayId: null,
  pinned: false
}

export class ShellController {
  readonly win: BrowserWindow

  private mode: ShellMode = 'collapsed'
  private prefs: ShellPrefs
  private readonly prefsPath: string
  private collapseTimer: NodeJS.Timeout | null = null
  private revealTimer: NodeJS.Timeout | null = null
  private tileDragBackup: ShellPrefs | null = null
  private tileDragDisplayId: number | null = null
  private saveChain: Promise<void> = Promise.resolve()
  private topmostTimer: NodeJS.Timeout | null = null
  private notesWin: BrowserWindow | null = null
  private notesReady = false
  private pendingNotesRequest: NotesManagerRequest | null = null
  private allowNotesWindowClose = false
  /** 打开笔记管理前外壳是否为展开态；关闭笔记后据此恢复面板。 */
  private restoreExpandedAfterNotes = false
  private quitting = false
  private readonly getTheme: () => Theme

  private constructor(
    win: BrowserWindow,
    prefs: ShellPrefs,
    prefsPath: string,
    getTheme: () => Theme
  ) {
    this.win = win
    this.prefs = prefs
    this.prefsPath = prefsPath
    this.getTheme = getTheme

    win.on('blur', () => {
      // 磁贴常驻置顶；展开面板在焦点移到笔记窗口 / 其他应用时正常收回磁贴。
      if (
        this.mode === 'expanded' &&
        !win.webContents.isDevToolsOpened() &&
        !isImageViewerOpen()
      ) {
        this.requestCollapse()
      }
    })

    this.startTopmostWatch()
    this.registerIpc()
  }

  /** 独立的笔记管理窗口；未打开时为 null。 */
  get notesWindow(): BrowserWindow | null {
    return this.notesWin && !this.notesWin.isDestroyed() ? this.notesWin : null
  }

  /** 打开笔记窗口时把外壳立即收回 36×250 磁贴并保持置顶；不隐藏窗口、不抢焦点。 */
  private collapseToTileForNotes(): void {
    if (this.win.isDestroyed()) return
    this.clearAnimTimers()
    if (this.tileDragBackup) this.cancelTileDrag()
    const display = screen.getDisplayMatching(this.win.getBounds())
    this.mode = 'collapsed'
    this.win.setOpacity(1)
    this.win.setBounds(stripBounds(display.workArea, this.prefs.edge, this.prefs.offsetRatio), false)
    // Win+D / 最小化后磁贴也可能被系统最小化；showInactive 无焦点恢复，不抢笔记窗口焦点。
    if (this.win.isMinimized() || !this.win.isVisible()) this.win.showInactive()
    this.win.setAlwaysOnTop(true, 'screen-saver')
    this.win.moveTop()
    this.emitState()
  }

  /** 保证磁贴可见并压在普通窗口之上（不主动抢键盘焦点）。 */
  private showTileAbove(): void {
    if (this.win.isDestroyed()) return
    if (this.win.isMinimized() || !this.win.isVisible()) this.win.showInactive()
    this.win.setAlwaysOnTop(true, 'screen-saver')
    this.win.moveTop()
  }

  /** 笔记窗口 show / focus 后仅重排 Z 序，让磁贴继续位于笔记窗口上方。 */
  private reassertTileTopmost(): void {
    if (this.win.isDestroyed()) return
    if (this.win.isMinimized() || !this.win.isVisible()) this.win.showInactive()
    this.win.setAlwaysOnTop(true, 'screen-saver')
    this.win.moveTop()
  }

  private startTopmostWatch(): void {
    this.topmostTimer = setInterval(() => {
      if (this.win.isDestroyed() || !this.win.isVisible()) return
      // 笔记窗口打开期间磁贴仍常驻置顶；只跳过图片查看器（它自身需要置顶）。
      // 图片查看窗口自身置顶，外壳停止抢占层级即可。
      if (isImageViewerOpen()) return
      // 拖动磁贴期间不要周期性重申置顶层级，避免 moveTop 打断拖动合成。
      if (this.tileDragBackup) return
      // 用户正在使用外壳时窗口已经在前台，无需每秒重排 Z 序并唤醒合成器。
      if (this.win.isFocused()) return
      this.win.moveTop()
      this.win.setAlwaysOnTop(true, 'screen-saver')
    }, TOPMOST_REFRESH_MS)
    this.win.once('closed', () => {
      if (this.topmostTimer) clearInterval(this.topmostTimer)
      this.topmostTimer = null
      if (this.revealTimer) clearTimeout(this.revealTimer)
      this.revealTimer = null
    })
  }

  static async create(
    initialTheme: Theme = 'day',
    getTheme?: () => Theme
  ): Promise<ShellController> {
    const prefsPath =
      process.env.TODO_SHELL_PREFS ?? join(app.getPath('userData'), 'shell-prefs.json')
    const prefs = await loadPrefs(prefsPath)
    const display = resolveStartDisplay(prefs)
    if (prefs.pinned) prefs.displayId = display.id
    const win = createShellWindow(
      stripBounds(display.workArea, prefs.edge, prefs.offsetRatio),
      initialTheme
    )
    return new ShellController(win, prefs, prefsPath, getTheme ?? (() => initialTheme))
  }

  state(): ShellState {
    return { mode: this.mode, edge: this.prefs.edge, offsetRatio: this.prefs.offsetRatio }
  }

  /**
   * 把已经存在的笔记窗口从最小化 / 后台带到最前层。
   * 笔记窗口尚未创建时返回 false，由随后的打开流程在 ready-to-show 时呈现。
   */
  surfaceNotesWindow(): boolean {
    const win = this.notesWindow
    if (!win) return false
    surfaceWindow(win)
    this.reassertTileTopmost()
    return true
  }

  openNotesManager(request: NotesManagerRequest): void {
    if (this.win.isDestroyed()) return
    const existing = this.notesWindow
    if (existing) {
      // 再打开另一篇笔记时，把外壳收回磁贴并让它继续压在笔记窗口上方。
      if (this.mode === 'expanded') this.restoreExpandedAfterNotes = true
      this.collapseToTileForNotes()
      this.sendNotesRequest(existing, request)
      // 笔记窗口可能被最小化或在后台：恢复、提到最前并尽量取得焦点。
      surfaceWindow(existing)
      existing.once('focus', () => this.reassertTileTopmost())
      this.reassertTileTopmost()
      return
    }

    const display = screen.getDisplayMatching(this.win.getBounds())
    const bounds = notesManagerBounds(display.workArea)
    this.restoreExpandedAfterNotes = this.mode === 'expanded'
    // 笔记窗口启动时磁贴不隐藏：外壳立即收回 36×250 贴边磁贴，并保持 alwaysOnTop。
    this.collapseToTileForNotes()
    this.notesReady = false
    this.pendingNotesRequest = request
    this.allowNotesWindowClose = false

    let win: BrowserWindow
    try {
      win = createNotesWindow(bounds, this.getTheme())
    } catch (err) {
      const restoreExpanded = this.restoreExpandedAfterNotes
      this.restoreExpandedAfterNotes = false
      this.pendingNotesRequest = null
      if (!this.win.isDestroyed()) {
        this.revealWindow()
        if (restoreExpanded) this.expand()
        else this.showTileAbove()
      }
      throw err
    }
    this.notesWin = win
    // 笔记窗口 ready-to-show 时会 show + focus；等它抢到焦点后再把磁贴压回最上层。
    win.once('ready-to-show', () => this.reassertTileTopmost())

    // 笔记窗口进入/退出最大化时同步给渲染层，按钮图标与窗口实际状态保持一致。
    win.on('maximize', () => this.emitNotesWindowState(win))
    win.on('unmaximize', () => this.emitNotesWindowState(win))
    win.on('close', (event) => {
      if (this.quitting || this.allowNotesWindowClose) return
      event.preventDefault()
      if (!win.isDestroyed()) win.webContents.send('notes:manager-before-close')
    })
    win.webContents.on('did-start-loading', () => {
      if (this.notesWin === win) this.notesReady = false
    })
    win.on('closed', () => this.handleNotesWindowClosed(win))
  }

  closeNotesManager(): void {
    const win = this.notesWindow
    if (!win) return
    this.allowNotesWindowClose = true
    win.close()
  }

  private handleNotesWindowClosed(win: BrowserWindow): void {
    // 旧窗口的迟到 closed 事件不能影响已经重新打开的笔记窗口。
    if (this.notesWin !== win) return
    this.notesWin = null
    this.notesReady = false
    this.pendingNotesRequest = null
    this.allowNotesWindowClose = false
    if (this.quitting || this.win.isDestroyed()) return
    const restoreExpanded = this.restoreExpandedAfterNotes
    this.restoreExpandedAfterNotes = false
    this.revealWindow()
    if (restoreExpanded) {
      this.expand()
      this.reassertTileTopmost()
      return
    }
    this.showTileAbove()
    this.win.focus()
    this.emitState()
  }

  private sendNotesRequest(win: BrowserWindow, request: NotesManagerRequest): void {
    if (this.notesReady && !win.isDestroyed()) {
      win.webContents.send('notes:manager-request', request)
    } else {
      this.pendingNotesRequest = request
    }
  }

  private getNotesWindowState(): NotesWindowState {
    const win = this.notesWindow
    return { maximized: Boolean(win && win.isMaximized()) }
  }

  private emitNotesWindowState(win: BrowserWindow | null = this.notesWindow): void {
    if (!win || win.isDestroyed()) return
    win.webContents.send('notes:window-state', this.getNotesWindowState())
  }

  private toggleNotesWindowMaximize(): NotesWindowState {
    const win = this.notesWindow
    if (!win) return { maximized: false }
    if (win.isMaximized()) {
      win.unmaximize()
    } else {
      win.maximize()
    }
    return this.getNotesWindowState()
  }

  prepareQuit(): void {
    this.quitting = true
    this.allowNotesWindowClose = true
    this.restoreExpandedAfterNotes = false
    this.pendingNotesRequest = null
    this.clearAnimTimers()
  }

  async flush(): Promise<void> {
    await this.saveChain
  }

  private clearAnimTimers(): void {
    if (this.collapseTimer) {
      clearTimeout(this.collapseTimer)
      this.collapseTimer = null
    }
    if (this.revealTimer) {
      clearTimeout(this.revealTimer)
      this.revealTimer = null
    }
  }

  private registerIpc(): void {
    ipcMain.handle('shell:get-state', (event) => {
      this.assertSender(event.sender)
      return this.state()
    })

    ipcMain.on('shell:expand', (event) => {
      this.assertSender(event.sender)
      this.expand()
    })

    ipcMain.on('shell:collapse', (event) => {
      this.assertSender(event.sender)
      this.requestCollapse()
    })

    ipcMain.on('shell:layout-ready', (event) => {
      this.assertSender(event.sender)
      this.revealWindow()
    })

    ipcMain.on('notes:renderer-ready', (event) => {
      const win = this.notesWindow
      if (!win || event.sender !== win.webContents) return
      this.notesReady = true
      const pending = this.pendingNotesRequest
      this.pendingNotesRequest = null
      if (pending && !win.isDestroyed()) {
        win.webContents.send('notes:manager-request', pending)
      }
    })

    ipcMain.handle('notes:window-state', (event) => {
      this.assertNotesSender(event.sender)
      return this.getNotesWindowState()
    })

    ipcMain.on('notes:window-minimize', (event) => {
      this.assertNotesSender(event.sender)
      const win = this.notesWindow
      if (!win) return
      win.minimize()
    })

    ipcMain.handle('notes:window-toggle-maximize', (event) => {
      this.assertNotesSender(event.sender)
      return this.toggleNotesWindowMaximize()
    })

    ipcMain.handle('tile:drag-start', (event) => {
      this.assertSender(event.sender)
      return this.beginTileDrag()
    })

    ipcMain.handle('tile:drag-space', (event, point: unknown) => {
      this.assertSender(event.sender)
      if (!isDragPoint(point)) throw new Error('无效的拖动位置')
      return this.moveTileDragSpace(point)
    })

    ipcMain.handle('tile:drag-finish', (event, target: unknown) => {
      this.assertSender(event.sender)
      if (!isDockTarget(target)) throw new Error('无效的磁贴吸附位置')
      return this.finishTileDrag(target)
    })

    ipcMain.handle('tile:drag-cancel', (event) => {
      this.assertSender(event.sender)
      return this.cancelTileDrag()
    })

    ipcMain.handle('tile:set-edge', (event, edge: unknown) => {
      this.assertSender(event.sender)
      if (!isDockEdge(edge)) throw new Error('无效的吸附边')
      return this.setEdge(edge)
    })

    ipcMain.handle('tile:nudge', (event, delta: unknown) => {
      this.assertSender(event.sender)
      if (typeof delta !== 'number' || !Number.isFinite(delta)) {
        throw new Error('无效的纵向位移')
      }
      return this.nudgeVertical(delta)
    })
  }

  private assertSender(sender: Electron.WebContents): void {
    if (sender !== this.win.webContents) {
      throw new Error('unexpected ipc sender')
    }
  }

  private assertNotesSender(sender: Electron.WebContents): void {
    const win = this.notesWindow
    if (!win || sender !== win.webContents) {
      throw new Error('unexpected ipc sender')
    }
  }

  private expand(): void {
    if (this.collapseTimer) {
      clearTimeout(this.collapseTimer)
      this.collapseTimer = null
    }
    const display = screen.getDisplayMatching(this.win.getBounds())
    this.mode = 'expanded'
    // Windows 会把窄条的旧画面先画到新位置（左上角闪一下）再刷新；
    // 跳变期间保持全透明，等渲染层铺好展开布局后再显示。
    this.win.setOpacity(0)
    // 展开窗口只覆盖面板、磁贴与阴影净空；磁贴和面板在渲染层里整体平移，点击窗口外由 blur 收起。
    this.win.setBounds(expandedBounds(display.workArea, this.prefs.edge), false)
    this.emitState()
    this.win.show()
    this.win.focus()
    this.scheduleReveal()
  }

  private scheduleReveal(timeout = 150): void {
    if (this.revealTimer) clearTimeout(this.revealTimer)
    // 渲染层正常情况下会回传 layout-ready；超时兜底，避免窗口一直不可见。
    this.revealTimer = setTimeout(() => this.revealWindow(), timeout)
  }

  private revealWindow(): void {
    if (this.revealTimer) {
      clearTimeout(this.revealTimer)
      this.revealTimer = null
    }
    if (this.win.isDestroyed() || this.win.getOpacity() === 1) return
    this.win.setOpacity(1)
  }

  private requestCollapse(): void {
    if (this.mode !== 'expanded' || this.collapseTimer) return
    this.win.webContents.send('shell:collapse-start')
    this.collapseTimer = setTimeout(() => {
      this.collapseTimer = null
      this.applyCollapsed()
    }, COLLAPSE_ANIMATION_MS)
  }

  private applyCollapsed(): void {
    if (this.win.isDestroyed()) return
    const display = screen.getDisplayMatching(this.win.getBounds())
    this.mode = 'collapsed'
    this.win.setBounds(stripBounds(display.workArea, this.prefs.edge, this.prefs.offsetRatio), false)
    this.emitState()
    this.persistPrefs()
  }

  private beginTileDrag(): TileDragSpace {
    if (this.collapseTimer) {
      clearTimeout(this.collapseTimer)
      this.collapseTimer = null
    }
    if (this.mode !== 'collapsed' || this.tileDragBackup) {
      throw new Error('当前状态无法开始拖动磁贴')
    }
    const display = screen.getDisplayMatching(this.win.getBounds())
    const displays = listDisplays()
    // Windows 上透明窗口一旦覆盖多块屏幕的并集就会整屏变黑，只能逐屏铺满并在跨屏时迁移。
    const origin = { ...display.bounds }
    this.tileDragBackup = { ...this.prefs }
    this.tileDragDisplayId = display.id
    this.prefs.displayId = display.id
    this.prefs.pinned = true
    this.win.setBounds(origin, false)
    return { origin, displays }
  }

  private moveTileDragSpace(point: DragPoint): ScreenArea {
    if (!this.tileDragBackup) throw new Error('没有进行中的磁贴拖动')
    const display = screen.getDisplayNearestPoint({ x: point.screenX, y: point.screenY })
    if (display.id !== this.tileDragDisplayId) {
      this.tileDragDisplayId = display.id
      this.win.setBounds({ ...display.bounds }, false)
    }
    return { ...display.bounds }
  }

  private finishTileDrag(target: TileDockTarget): ShellState {
    if (!this.tileDragBackup) throw new Error('没有进行中的磁贴拖动')
    // 以松手时指针所在的显示器为准，窗口可能还没跟上最后一段移动。
    const display = screen.getDisplayNearestPoint({ x: target.screenX, y: target.screenCenterY })
    const { height } = stripSize(display.workArea)
    this.prefs.edge = target.edge
    this.prefs.offsetRatio = ratioFromStripY(
      display.workArea,
      target.screenCenterY - height / 2
    )
    this.prefs.displayId = display.id
    this.prefs.pinned = true
    this.tileDragBackup = null
    this.tileDragDisplayId = null
    this.mode = 'collapsed'
    this.win.setBounds(
      stripBounds(display.workArea, this.prefs.edge, this.prefs.offsetRatio),
      false
    )
    this.emitState()
    this.persistPrefs()
    return this.state()
  }

  private cancelTileDrag(): ShellState {
    if (this.tileDragBackup) {
      this.prefs = this.tileDragBackup
      this.tileDragBackup = null
    }
    this.tileDragDisplayId = null
    const display =
      findDisplay(this.prefs.displayId) ?? screen.getDisplayMatching(this.win.getBounds())
    this.mode = 'collapsed'
    this.win.setBounds(
      stripBounds(display.workArea, this.prefs.edge, this.prefs.offsetRatio),
      false
    )
    this.emitState()
    return this.state()
  }

  private setEdge(edge: DockEdge): ShellState {
    if (this.mode !== 'collapsed' || this.tileDragBackup) return this.state()
    const display = screen.getDisplayMatching(this.win.getBounds())
    this.prefs.edge = edge
    this.prefs.displayId = display.id
    this.prefs.pinned = true
    this.win.setBounds(
      stripBounds(display.workArea, this.prefs.edge, this.prefs.offsetRatio),
      false
    )
    this.emitState()
    this.persistPrefs()
    return this.state()
  }

  private nudgeVertical(delta: number): ShellState {
    if (this.mode !== 'collapsed' || this.tileDragBackup) return this.state()
    const display = screen.getDisplayMatching(this.win.getBounds())
    this.prefs.offsetRatio = clampRatio(
      this.prefs.offsetRatio + Math.sign(delta) * KEYBOARD_VERTICAL_STEP
    )
    this.prefs.displayId = display.id
    this.prefs.pinned = true
    this.win.setBounds(
      stripBounds(display.workArea, this.prefs.edge, this.prefs.offsetRatio),
      false
    )
    this.emitState()
    this.persistPrefs()
    return this.state()
  }

  private emitState(): void {
    if (!this.win.isDestroyed()) {
      this.win.webContents.send('shell:mode', this.state())
    }
  }

  private persistPrefs(): void {
    const snapshot: ShellPrefs = { ...this.prefs }
    this.saveChain = this.saveChain
      .then(() => atomicWriteJson(this.prefsPath, snapshot))
      .catch((err: unknown) => {
        console.error('[shell] 保存窗口位置失败', err)
      })
  }
}

async function loadPrefs(path: string): Promise<ShellPrefs> {
  try {
    const raw: unknown = JSON.parse(await readFile(path, 'utf8'))
    return sanitizePrefs(raw)
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

function sanitizePrefs(raw: unknown): ShellPrefs {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_PREFS }
  const record = raw as Record<string, unknown>
  return {
    edge: record.edge === 'left' ? 'left' : 'right',
    offsetRatio:
      typeof record.offsetRatio === 'number'
        ? clampRatio(record.offsetRatio)
        : DEFAULT_OFFSET_RATIO,
    displayId:
      typeof record.displayId === 'number' && Number.isInteger(record.displayId)
        ? record.displayId
        : null,
    pinned: record.pinned === true
  }
}

function resolveStartDisplay(prefs: ShellPrefs): Display {
  if (prefs.pinned) {
    const saved = findDisplay(prefs.displayId)
    if (saved) return saved
  }
  return pickOuterDisplay(screen.getAllDisplays(), prefs.edge) ?? screen.getPrimaryDisplay()
}

function findDisplay(displayId: number | null): Display | null {
  if (displayId === null) return null
  return screen.getAllDisplays().find((display) => display.id === displayId) ?? null
}

function listDisplays(): ScreenDisplay[] {
  return screen.getAllDisplays().map((display) => ({
    bounds: { ...display.bounds },
    workArea: { ...display.workArea }
  }))
}

function isDockEdge(value: unknown): value is DockEdge {
  return value === 'left' || value === 'right'
}

function isDockTarget(value: unknown): value is TileDockTarget {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    isDockEdge(record.edge) &&
    typeof record.screenX === 'number' &&
    Number.isFinite(record.screenX) &&
    typeof record.screenCenterY === 'number' &&
    Number.isFinite(record.screenCenterY)
  )
}

function isDragPoint(value: unknown): value is DragPoint {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return (
    typeof record.screenX === 'number' &&
    Number.isFinite(record.screenX) &&
    typeof record.screenY === 'number' &&
    Number.isFinite(record.screenY)
  )
}
