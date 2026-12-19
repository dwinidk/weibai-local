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
  stripSize,
  type LayoutRect
} from './window-layout'
import { createShellWindow } from './window'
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
  private notesMode = false
  private notesBackup: { bounds: LayoutRect; mode: ShellMode } | null = null
  private allowWindowClose = false

  private constructor(win: BrowserWindow, prefs: ShellPrefs, prefsPath: string) {
    this.win = win
    this.prefs = prefs
    this.prefsPath = prefsPath

    win.on('blur', () => {
      // 图片查看或笔记管理（复用本窗口）获得焦点时面板不应自动收起，返回后即可回到原状态。
      if (
        this.mode === 'expanded' &&
        !this.notesMode &&
        !win.webContents.isDevToolsOpened() &&
        !isImageViewerOpen()
      ) {
        this.requestCollapse()
      }
    })

    win.on('close', (event) => {
      if (this.notesMode && !this.allowWindowClose) {
        event.preventDefault()
        this.win.webContents.send('notes:manager-before-close')
      }
    })

    // 笔记窗口进入/退出最大化时同步给渲染层，按钮图标与窗口实际状态保持一致。
    win.on('maximize', () => this.emitNotesWindowState())
    win.on('unmaximize', () => this.emitNotesWindowState())

    this.startTopmostWatch()
    this.registerIpc()
  }

  private startTopmostWatch(): void {
    this.topmostTimer = setInterval(() => {
      if (this.win.isDestroyed() || !this.win.isVisible()) return
      // 笔记管理复用外壳窗口时保持普通窗口行为，不再抢占置顶层级。
      if (this.notesMode) return
      // 图片查看窗口自身置顶，外壳停止抢占层级即可。
      if (isImageViewerOpen()) return
      // 拖动磁贴期间不要周期性重申置顶层级，避免 moveTop 打断拖动合成。
      if (this.tileDragBackup) return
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

  static async create(initialTheme: Theme = 'day'): Promise<ShellController> {
    const prefsPath =
      process.env.TODO_SHELL_PREFS ?? join(app.getPath('userData'), 'shell-prefs.json')
    const prefs = await loadPrefs(prefsPath)
    const display = resolveStartDisplay(prefs)
    if (prefs.pinned) prefs.displayId = display.id
    const win = createShellWindow(
      stripBounds(display.workArea, prefs.edge, prefs.offsetRatio),
      initialTheme
    )
    return new ShellController(win, prefs, prefsPath)
  }

  state(): ShellState {
    return { mode: this.mode, edge: this.prefs.edge, offsetRatio: this.prefs.offsetRatio }
  }

  openNotesManager(request: NotesManagerRequest): void {
    if (this.win.isDestroyed()) return
    if (this.notesMode) {
      if (this.win.isMinimized()) this.win.restore()
      this.win.webContents.send('notes:manager-request', request)
      this.win.show()
      this.win.focus()
      return
    }
    this.clearAnimTimers()
    this.notesBackup = { bounds: this.win.getBounds(), mode: this.mode }
    this.notesMode = true
    const display = screen.getDisplayMatching(this.win.getBounds())
    const bounds = notesManagerBounds(display.workArea)
    this.win.setOpacity(0)
    this.win.setAlwaysOnTop(false)
    this.win.setSkipTaskbar(false)
    this.win.setResizable(true)
    this.win.setMinimizable(true)
    this.win.setMaximizable(true)
    this.win.setTitle('未白 — 笔记')
    this.win.setBounds(bounds, false)
    this.win.setMinimumSize(Math.min(900, bounds.width), Math.min(600, bounds.height))
    this.win.show()
    this.win.focus()
    this.win.webContents.send('notes:manager-request', request)
    this.scheduleReveal(800)
  }

  closeNotesManager(): void {
    if (this.win.isDestroyed() || !this.notesMode) return
    const backup = this.notesBackup
    this.notesMode = false
    this.notesBackup = null
    this.clearAnimTimers()
    this.win.setOpacity(0)
    // 最大化或最小化状态下返回待办外壳前，先恢复普通窗口，避免把全屏尺寸带回去。
    if (this.win.isMaximized()) this.win.unmaximize()
    if (this.win.isMinimized()) this.win.restore()
    this.win.setMinimumSize(0, 0)
    this.win.setResizable(false)
    this.win.setMinimizable(false)
    this.win.setMaximizable(false)
    this.win.setSkipTaskbar(true)
    this.win.setTitle('未白')
    if (backup) this.mode = backup.mode
    const bounds =
      backup?.bounds ??
      expandedBounds(screen.getDisplayMatching(this.win.getBounds()).workArea, this.prefs.edge)
    this.win.setBounds(bounds, false)
    this.win.setAlwaysOnTop(true, 'screen-saver')
    this.win.moveTop()
    this.win.focus()
    this.emitState()
    this.win.webContents.send('notes:manager-closed')
    this.scheduleReveal(400)
  }

  private getNotesWindowState(): NotesWindowState {
    return { maximized: !this.win.isDestroyed() && this.win.isMaximized() }
  }

  private emitNotesWindowState(): void {
    if (this.win.isDestroyed() || !this.notesMode) return
    this.win.webContents.send('notes:window-state', this.getNotesWindowState())
  }

  private toggleNotesWindowMaximize(): NotesWindowState {
    if (this.win.isDestroyed() || !this.notesMode) return { maximized: false }
    if (this.win.isMaximized()) {
      this.win.unmaximize()
    } else {
      this.win.maximize()
    }
    return this.getNotesWindowState()
  }

  prepareQuit(): void {
    this.allowWindowClose = true
    this.notesMode = false
    this.notesBackup = null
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

    ipcMain.handle('notes:window-state', (event) => {
      this.assertSender(event.sender)
      return this.getNotesWindowState()
    })

    ipcMain.on('notes:window-minimize', (event) => {
      this.assertSender(event.sender)
      if (!this.notesMode || this.win.isDestroyed()) return
      this.win.minimize()
    })

    ipcMain.handle('notes:window-toggle-maximize', (event) => {
      this.assertSender(event.sender)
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

  private expand(): void {
    if (this.notesMode) return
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
    if (this.notesMode || this.mode !== 'expanded' || this.collapseTimer) return
    this.win.webContents.send('shell:collapse-start')
    this.collapseTimer = setTimeout(() => {
      this.collapseTimer = null
      this.applyCollapsed()
    }, COLLAPSE_ANIMATION_MS)
  }

  private applyCollapsed(): void {
    if (this.win.isDestroyed() || this.notesMode) return
    const display = screen.getDisplayMatching(this.win.getBounds())
    this.mode = 'collapsed'
    this.win.setBounds(stripBounds(display.workArea, this.prefs.edge, this.prefs.offsetRatio), false)
    this.emitState()
    this.persistPrefs()
  }

  private beginTileDrag(): TileDragSpace {
    if (this.notesMode) throw new Error('笔记窗口打开时无法拖动磁贴')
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