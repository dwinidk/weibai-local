export type WindowRole = 'shell' | 'notes' | 'sync'

export interface AppInfo {
  versions: {
    electron: string
    chrome: string
    node: string
  }
  platform: string
  mcpUrl: string
}

export type DockEdge = 'left' | 'right'

export type ShellMode = 'collapsed' | 'expanded'

export interface ShellState {
  mode: ShellMode
  edge: DockEdge
  /** 磁贴纵向位置占可移动范围的比例，展开态渲染层用它把磁贴放在原屏幕高度。 */
  offsetRatio: number
}

export interface NotesWindowState {
  maximized: boolean
}

export interface DragPoint {
  screenX: number
  screenY: number
}

export interface ScreenArea {
  x: number
  y: number
  width: number
  height: number
}

export interface TileDockTarget {
  edge: DockEdge
  screenX: number
  screenCenterY: number
}

export interface ScreenDisplay {
  bounds: ScreenArea
  workArea: ScreenArea
}

export interface TileDragSpace {
  origin: ScreenArea
  displays: ScreenDisplay[]
}

export type ThemeMode = 'system' | 'day' | 'night'

export type Theme = 'day' | 'night'

export type Skin = 'paper' | 'mist' | 'fluorite'

export type HomeView = 'day' | 'month' | 'inbox' | 'trash' | 'notes'

export interface AppPrefs {
  theme: ThemeMode
  view: HomeView
  skin: Skin
}

export interface PrefsPatch {
  theme?: ThemeMode
  view?: HomeView
  skin?: Skin
}

export type McpStatus = 'ready' | 'waiting' | 'connected' | 'error'

export type McpTransport = 'http' | 'stdio'

export type McpActivityAction =
  | 'connect'
  | 'list'
  | 'create'
  | 'update'
  | 'done'
  | 'reopen'
  | 'cancel'
  | 'delete'
  | 'restore'

export interface McpActivity {
  at: number
  action: McpActivityAction
  title: string
}

export type McpErrorCode =
  | 'NO_AVAILABLE_PORT'
  | 'PROCESS_START_FAILED'
  | 'DATABASE_UNAVAILABLE'
  | 'BRIDGE_MISSING'
  | 'UNKNOWN'

export interface McpServiceError {
  code: McpErrorCode
  message: string
}

export interface McpState {
  status: McpStatus
  port: number | null
  lastSyncAt: number | null
  hasEverConnected: boolean
  error: McpServiceError | null
  activities: McpActivity[]
}

export interface McpConfigPreview {
  transport: McpTransport
  displayPreview: string
  displayAddress: string
}

export type McpCopyResult = { ok: true } | { ok: false; message: string }

export type McpConfigPreviewResult =
  | { ok: true; preview: McpConfigPreview }
  | { ok: false; message: string }

export interface McpCalledEvent {
  calledAt: number
  activity: McpActivity
}