/** 本地主进程 → 各窗口的云端同步公开状态。绝不包含 Token、poll_token 或本地正文全文。 */

export type SyncConnection = 'unbound' | 'pairing' | 'connected' | 'expired'
export type SyncRowStatus = '已同步' | '待同步' | '同步中' | '需处理' | '不同步'
export type SyncIssue = 'conflict' | 'failed' | 'missing'
export type SyncItemType = '待办' | '笔记'

export interface SyncUploadedSnapshot {
  title: string
  /** 已成功落点的目录；云端空目录显示为「未分类」。 */
  context: string
  bodyExcerpt: string
  bodyTruncated: boolean
  /** 云端规范化后的实际话题。 */
  topics: string[]
  /** 本地原始标签 → 云端规范话题；仅记录发生归并的项。 */
  topicMapping: Record<string, string>
  uploadedAt: number
}

export interface SyncRemotePreview {
  title: string
  bodyExcerpt: string
  bodyTruncated: boolean
  context: string
  topics: string[]
  updatedAt?: number
  status?: string
  startAt?: number
  endAt?: number
  dueAt?: number
}

export interface SyncReceiptView {
  uploadedRevision?: string
  uploadedAt?: number
  uploaded?: SyncUploadedSnapshot
  issue?: SyncIssue
  /** 面向用户的失败或冲突原因；不展示原始技术错误。 */
  issueMessage?: string
  /** 仅技术失败为 true；task_cancelled_unsupported 等不可重试项为 false。 */
  retryable?: boolean
  stopped?: boolean
  /** 已同步后云端又变化；不会回写本地。 */
  remoteChanged?: boolean
  remoteUpdatedAt?: number
  remotePreview?: SyncRemotePreview
}

export interface SyncRow {
  id: string
  type: SyncItemType
  title: string
  context: string
  bodyExcerpt: string
  bodyTruncated: boolean
  revision: string
  status: SyncRowStatus
  reason: string
  excludedReason?: string
  localOnly: string[]
  topics: string[]
  receipt?: SyncReceiptView
}

export interface SyncJobView {
  stopping: boolean
  /** 已处理条目数。 */
  cursor: number
  total: number
  currentId?: string
  currentType?: SyncItemType
}

export interface SyncResultView {
  text: string
  warning: boolean
}

export interface SyncPairingView {
  verificationUri: string
  userCode?: string
  expiresAt: number
}

export interface SyncUiState {
  connection: SyncConnection
  accountLabel: string
  deviceName: string
  firstPreview: boolean
  lastSyncAt?: number
  rows: SyncRow[]
  job: SyncJobView | null
  result: SyncResultView | null
  pairing: SyncPairingView | null
  pendingTodos: number
  pendingNotes: number
  attention: number
  /** 供菜单/云朵入口使用的轻量摘要。 */
  summary: '' | '等待确认' | '已同步' | '有更新' | '正在同步…' | '需处理' | '连接已失效'
  /** 上次运行未正常收尾；重启后提示仍有条目待同步。 */
  interrupted: boolean
}

export interface SyncCopyResult {
  ok: boolean
  message?: string
}