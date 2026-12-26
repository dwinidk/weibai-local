import { createHash } from 'node:crypto'
import { SyncApiClient, SyncApiError, type PairPollApproved, type SyncRunCounts, type SyncRunPayload, type SyncUpsertResponse } from '../../core/sync-api'
import {
  collectSyncRows,
  countSyncRows,
  formatSyncDate,
  localTimezoneName,
  startOfLocalDay,
  type CollectSyncRowsResult,
  type SyncDraft
} from '../../core/sync-policy'
import type { NoteVault } from '../../core/note-vault'
import type { TodoStore } from '../../core/store'
import type { NoteRecord, NoteTrashItem } from '../../shared/notes'
import type { TodoListQuery } from '../../shared/todo'
import type {
  SyncConnection,
  SyncCopyResult,
  SyncIssue,
  SyncReceiptView,
  SyncRemotePreview,
  SyncUiState,
  SyncUploadedSnapshot
} from '../../shared/sync'
import type { SyncCredentialStore } from './credential-store'
import type { SyncStateStore } from './state-store'

export interface SyncServiceOptions {
  stateStore: SyncStateStore
  credentials: SyncCredentialStore
  api: SyncApiClient
  todos: Pick<TodoStore, 'list' | 'subscribe'>
  notes: Pick<NoteVault, 'listMeta' | 'get' | 'readTrash' | 'subscribe'>
  openExternal: (url: string) => Promise<void> | void
  copyText: (text: string) => void
  clientVersion: string
  platformLabel?: string
  now?: () => number
  pollIntervalMs?: number
  timeZone?: string
  onState?: (state: SyncUiState) => void
}

interface PendingPairing {
  requestId: string
  pollToken: string
  verificationUri: string
  userCode: string
  expiresAtMs: number
  generation: number
  timer: ReturnType<typeof setTimeout> | null
}

interface QueueEntry {
  rowId: string
  draft: SyncDraft
  force: boolean
}

interface InternalJob {
  entries: QueueEntry[]
  cursor: number
  current: QueueEntry | null
  stop: null | 'cancel' | 'network' | 'auth'
  startedAt: number
  skipped: number
  counts: SyncRunCounts
}

function freshCounts(): SyncRunCounts {
  return { created: 0, updated: 0, unchanged: 0, conflict: 0, remote_missing: 0, skipped: 0, failed: 0 }
}

export function platformLabel(platform: string = process.platform): string {
  if (platform === 'win32') return 'Windows'
  if (platform === 'darwin') return 'macOS'
  if (platform === 'linux') return 'Linux'
  return 'Desktop'
}

export function safeDeviceName(installId: string, platform: string = process.platform): string {
  const suffix = createHash('sha256').update(installId).digest('hex').slice(0, 4).toUpperCase()
  return `未白本地版 · ${platformLabel(platform)} · ${suffix}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function positiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function mapRemotePreview(raw: unknown, fallbackUpdatedAt?: number): SyncRemotePreview | undefined {
  if (!isRecord(raw)) return undefined
  const kind = typeof raw.kind === 'string' ? raw.kind : ''
  const title = typeof raw.title === 'string' ? raw.title : ''
  const body = typeof raw.body_excerpt === 'string' ? raw.body_excerpt : ''
  const truncated = raw.body_truncated === true
  const updatedAt = positiveNumber(raw.updated_at) ?? positiveNumber(fallbackUpdatedAt)
  const status = typeof raw.status === 'string' ? raw.status : undefined
  if (kind === 'note' || typeof raw.folder === 'string') {
    return {
      title,
      bodyExcerpt: body,
      bodyTruncated: truncated,
      context: typeof raw.folder === 'string' && raw.folder ? raw.folder : '未分类',
      topics: stringArray(raw.topics),
      updatedAt,
      status
    }
  }
  if (kind === 'event' || typeof raw.start_at === 'number') {
    const startAt = positiveNumber(raw.start_at)
    const endAt = positiveNumber(raw.end_at)
    return {
      title,
      bodyExcerpt: body,
      bodyTruncated: truncated,
      context: startAt ? formatSyncDate(startAt, true) : '时间未定',
      topics: [],
      updatedAt,
      status,
      startAt,
      endAt
    }
  }
  const dueAt = positiveNumber(raw.due_at)
  return {
    title,
    bodyExcerpt: body,
    bodyTruncated: truncated,
    context: dueAt ? formatSyncDate(dueAt) : '未排期',
    topics: [],
    updatedAt,
    status,
    dueAt
  }
}

function friendlyItemError(err: unknown): { message: string; retryable: boolean } {
  if (err instanceof SyncApiError) {
    if (err.code === 'task_cancelled_unsupported') {
      return {
        message: '云端暂不支持已取消的待办；本地仍保留取消状态，云端保留之前版本。',
        retryable: false
      }
    }
    if (err.code === 'invalid_response') {
      return { message: '云端返回了无法识别的同步结果，请稍后重试。', retryable: true }
    }
    if (err.status === 429) return { message: '云端请求过于频繁，请稍后重试。', retryable: true }
    if (err.status >= 500) return { message: '云端暂时不可用，请稍后重试。', retryable: true }
    if (err.message && err.message.length <= 160 && !/^云端请求失败（HTTP/.test(err.message)) {
      // 除「Task 取消不支持」外，失败项都允许用户修正后手动重试；重试永远不会携带 force，
      // 因而不会覆盖冲突，也不会重建远端已删除的记录。
      return { message: err.message, retryable: true }
    }
    return { message: '上次上传失败，请稍后重试。', retryable: true }
  }
  return { message: '上次上传失败，请稍后重试。', retryable: true }
}

function pairStartError(err: unknown): string {
  if (err instanceof SyncApiError) {
    if (err.network) return err.message
    if (err.status === 429) return '连接请求过于频繁，请稍后再试。'
    if (err.status >= 500) return '云端暂时不可用，请稍后再试。'
    if (err.message && err.message.length <= 160) return err.message
  }
  return '无法发起云端连接，请稍后重试。'
}

function pairingFinishedMessage(status: string): string {
  if (status === 'expired') return '连接请求已过期，请重新获取配对链接。'
  if (status === 'denied') return '已在浏览器取消连接，本地版未获得任何权限。'
  if (status === 'cancelled') return '已取消连接，本地版未获得任何权限。'
  if (status === 'consumed') return '连接请求已被使用，请重新发起连接。'
  return '连接请求已失效，请重新发起。'
}

/**
 * 本地同步引擎：窗口关闭不取消任务；每次只记录本次真正上传成功的快照回执；
 * 完成后用当前本地内容重新对比回执，因此上传期间再次编辑会回到「待同步」。
 */
export class SyncService {
  private pairing: PendingPairing | null = null
  private job: InternalJob | null = null
  private jobPromise: Promise<void> | null = null
  private refreshing: Promise<SyncUiState> | null = null
  private interrupted = false
  private offTodos: (() => void) | null = null
  private offNotes: (() => void) | null = null
  private publishTimer: ReturnType<typeof setTimeout> | null = null
  private publishChain: Promise<void> = Promise.resolve()
  private disposed = false
  private generation = 0

  constructor(private readonly options: SyncServiceOptions) {}

  async init(): Promise<void> {
    const state = this.options.stateStore.get()
    const credential = await this.options.credentials.init()
    this.interrupted = state.running === true
    state.running = false
    if (state.connection === 'connected' && (!credential.persisted || !this.options.credentials.current())) {
      state.connection = 'unbound'
    }
    if (state.connection !== 'connected' && this.options.credentials.current()) {
      await this.options.credentials.clear()
    }
    if (this.interrupted) state.result = null
    if (!state.deviceName) state.deviceName = safeDeviceName(state.installId)
    await this.options.stateStore.save()
    this.offTodos = this.options.todos.subscribe(() => this.schedulePublish())
    this.offNotes = this.options.notes.subscribe(() => this.schedulePublish())
  }

  dispose(): void {
    this.disposed = true
    if (this.publishTimer) clearTimeout(this.publishTimer)
    this.publishTimer = null
    if (this.pairing?.timer) clearTimeout(this.pairing.timer)
    this.pairing = null
    this.offTodos?.()
    this.offNotes?.()
    this.offTodos = null
    this.offNotes = null
  }

  async whenIdle(): Promise<void> {
    if (this.jobPromise) await this.jobPromise
  }

  private now(): number {
    return this.options.now ? this.options.now() : Date.now()
  }

  private timeZone(): string {
    return this.options.timeZone ?? localTimezoneName()
  }

  private pollInterval(): number {
    return this.options.pollIntervalMs ?? 1500
  }

  private currentConnection(): SyncConnection {
    return this.pairing ? 'pairing' : this.options.stateStore.get().connection
  }

  private accountState(create = false) {
    const state = this.options.stateStore.get()
    if (!state.accountId) return undefined
    let account = state.accounts[state.accountId]
    if (!account && create) {
      account = { receipts: {}, hasStartedSync: false, previewDismissed: false }
      state.accounts[state.accountId] = account
    }
    return account
  }

  private async collect(): Promise<CollectSyncRowsResult & { skipped: number; receipts: Record<string, SyncReceiptView> }> {
    const todos = this.options.todos.list({ includeDeleted: true } as TodoListQuery)
    const activeNotes: NoteRecord[] = []
    for (const meta of this.options.notes.listMeta()) {
      const record = this.options.notes.get(meta.id)
      if (record) activeNotes.push(record)
    }
    let trashNotes: NoteTrashItem[] = []
    try {
      trashNotes = await this.options.notes.readTrash()
    } catch {
      trashNotes = []
    }
    const account = this.accountState()
    const receipts = account?.receipts ?? {}
    const collected = collectSyncRows({
      todos,
      activeNotes,
      trashNotes,
      receipts,
      todayStart: startOfLocalDay(this.now()),
      timeZone: this.timeZone(),
      currentId: this.job?.current?.rowId
    })
    return {
      ...collected,
      skipped: collected.rows.filter((row) => row.status === '不同步').length,
      receipts
    }
  }

  private async buildState(): Promise<SyncUiState> {
    const state = this.options.stateStore.get()
    const collected = await this.collect()
    const counts = countSyncRows(collected.rows)
    const account = this.accountState()
    const connection = this.currentConnection()
    const pending = counts.pendingTodos + counts.pendingNotes
    let summary: SyncUiState['summary'] = ''
    if (connection === 'pairing') summary = '等待确认'
    else if (connection === 'expired') summary = '连接已失效'
    else if (connection === 'connected') {
      if (this.job) summary = '正在同步…'
      else if (counts.attention > 0) summary = '需处理'
      else if (pending > 0) summary = '有更新'
      else summary = '已同步'
    }
    return {
      connection,
      accountLabel: connection === 'connected' || connection === 'expired' ? state.accountLabel ?? '' : '',
      deviceName: state.deviceName || safeDeviceName(state.installId),
      firstPreview:
        connection === 'connected' &&
        Boolean(account) &&
        !account!.hasStartedSync &&
        !account!.previewDismissed,
      lastSyncAt: account?.lastSyncAt ?? state.lastSyncAt,
      rows: collected.rows,
      job: this.job
        ? {
            stopping: this.job.stop !== null,
            cursor: this.job.cursor,
            total: this.job.entries.length,
            currentId: this.job.current?.rowId,
            currentType: this.job.current?.draft.type
          }
        : null,
      result: state.result ? { ...state.result } : null,
      pairing: this.pairing
        ? {
            verificationUri: this.pairing.verificationUri,
            userCode: this.pairing.userCode,
            expiresAt: this.pairing.expiresAtMs
          }
        : null,
      pendingTodos: counts.pendingTodos,
      pendingNotes: counts.pendingNotes,
      attention: counts.attention,
      summary,
      interrupted: this.interrupted && !this.job
    }
  }

  private publish(): Promise<void> {
    this.publishChain = this.publishChain
      .then(async () => {
        if (this.disposed) return
        const state = await this.buildState()
        this.options.onState?.(state)
      })
      .catch((err: unknown) => {
        console.error('[sync] 发布同步状态失败:', err instanceof Error ? err.message : '未知错误')
      })
    return this.publishChain
  }

  private schedulePublish(): void {
    if (this.disposed || this.publishTimer) return
    this.publishTimer = setTimeout(() => {
      this.publishTimer = null
      void this.publish()
    }, 80)
    this.publishTimer.unref?.()
  }

  async state(): Promise<SyncUiState> {
    await this.publishChain
    await this.options.stateStore.flush()
    return this.buildState()
  }

  async refreshConnection(): Promise<SyncUiState> {
    if (this.refreshing) return this.refreshing
    this.refreshing = (async () => {
      if (this.pairing || this.job) return this.buildState()
      const state = this.options.stateStore.get()
      if (state.connection === 'unbound') return this.buildState()
      const token = this.options.credentials.current()
      if (!token) {
        await this.expireConnection()
        return this.buildState()
      }
      const wasExpired = state.connection === 'expired'
      try {
        const me = await this.options.api.getMe(token)
        if (!me.ok || !me.account?.id) throw new SyncApiError('invalid_response', '云端账号信息无效。')
        state.connection = 'connected'
        state.accountId = me.account.id
        state.accountLabel = me.account.label || ''
        state.deviceId = me.device?.id || state.deviceId
        state.deviceName = me.device?.name || state.deviceName || safeDeviceName(state.installId)
        state.scopes = stringArray(me.scopes ?? me.device?.scopes)
        this.accountState(true)
        if (wasExpired) {
          await this.options.credentials.clear()
          state.connection = 'unbound'
        }
        await this.options.stateStore.save()
      } catch (err) {
        if (err instanceof SyncApiError && err.authExpired) await this.expireConnection()
      }
      await this.publish()
      return this.buildState()
    })()
    try {
      return await this.refreshing
    } finally {
      this.refreshing = null
    }
  }

  private async expireConnection(): Promise<void> {
    await this.options.credentials.clear()
    const state = this.options.stateStore.get()
    state.connection = 'expired'
    if (!this.job) {
      state.running = false
      state.result = { text: '云端连接已失效，本地内容与已有记录都没有被删除。请重新连接。', warning: true }
      await this.options.stateStore.save()
    }
    await this.publish()
  }

  private clearPairing(): PendingPairing | null {
    const pairing = this.pairing
    if (!pairing) return null
    if (pairing.timer) clearTimeout(pairing.timer)
    this.pairing = null
    return pairing
  }

  async beginPairing(): Promise<SyncUiState> {
    if (this.job) return this.state()
    if (this.pairing) return this.state()
    const state = this.options.stateStore.get()
    if (state.connection === 'connected' && this.options.credentials.current()) return this.state()
    state.result = null
    try {
      const response = await this.options.api.pairStart({
        install_id: state.installId,
        device_name: state.deviceName || safeDeviceName(state.installId),
        platform: this.options.platformLabel ?? platformLabel()
      })
      const expiresAtMs = positiveNumber(response.expires_at)
      if (
        typeof response.request_id !== 'string' ||
        typeof response.poll_token !== 'string' ||
        typeof response.verification_uri !== 'string' ||
        !isHttpUrl(response.verification_uri) ||
        !expiresAtMs
      ) {
        throw new Error('invalid pair start response')
      }
      const gen = ++this.generation
      this.pairing = {
        requestId: response.request_id,
        pollToken: response.poll_token,
        verificationUri: response.verification_uri,
        userCode: typeof response.user_code === 'string' ? response.user_code : '',
        expiresAtMs: expiresAtMs * 1000,
        generation: gen,
        timer: null
      }
      await this.options.stateStore.save()
      try {
        await this.options.openExternal(response.verification_uri)
      } catch {
        state.result = { text: '无法自动打开浏览器，请复制配对链接后手动打开。', warning: true }
      }
      await this.publish()
      this.schedulePoll(gen)
    } catch (err) {
      this.pairing = null
      state.result = { text: pairStartError(err), warning: true }
      await this.options.stateStore.save()
      await this.publish()
    }
    return this.buildState()
  }

  private schedulePoll(generation: number): void {
    const pairing = this.pairing
    if (!pairing || pairing.generation !== generation) return
    pairing.timer = setTimeout(() => {
      if (this.pairing?.generation === generation) {
        this.pairing.timer = null
        void this.pollPairing(generation)
      }
    }, this.pollInterval())
    pairing.timer.unref?.()
  }

  private async finishPairing(status: string): Promise<void> {
    const pairing = this.clearPairing()
    if (!pairing) return
    const state = this.options.stateStore.get()
    state.result = { text: pairingFinishedMessage(status), warning: true }
    await this.options.stateStore.save()
    await this.publish()
  }

  private async completePairing(response: PairPollApproved): Promise<void> {
    const pairing = this.clearPairing()
    if (!pairing) return
    const state = this.options.stateStore.get()
    try {
      if (!response.token || !response.device?.id || !response.account?.id) {
        throw new Error('invalid approved pairing response')
      }
      await this.options.credentials.set(response.token)
      const previousAccount = state.accountId
      state.connection = 'connected'
      state.accountId = response.account.id
      state.accountLabel = response.account.label || ''
      state.deviceId = response.device.id
      state.deviceName = response.device.name || state.deviceName || safeDeviceName(state.installId)
      state.scopes = stringArray(response.scopes ?? response.device.scopes)
      const account = this.accountState(true)
      if (account) {
        state.lastSyncAt = account.lastSyncAt
        if (previousAccount !== response.account.id) this.interrupted = false
      }
      state.result = null
      await this.options.stateStore.save()
    } catch (err) {
      await this.options.credentials.clear()
      state.connection = state.connection === 'connected' ? 'unbound' : state.connection
      state.result = {
        text: err instanceof Error && err.message.includes('format') ? err.message : '浏览器已确认，但本地无法保存连接凭据，请重试。',
        warning: true
      }
      await this.options.stateStore.save()
    }
    await this.publish()
  }

  private async pollPairing(generation: number): Promise<void> {
    const pairing = this.pairing
    if (!pairing || pairing.generation !== generation) return
    if (this.now() >= pairing.expiresAtMs) {
      await this.finishPairing('expired')
      return
    }
    let response
    try {
      response = await this.options.api.pairPoll(pairing.requestId, pairing.pollToken)
    } catch (err) {
      if (this.pairing?.generation !== generation) return
      if (err instanceof SyncApiError && (err.status === 404 || err.status === 410 || err.code === 'pair_not_found')) {
        await this.finishPairing('expired')
        return
      }
      // 临时网络错误不立即终止：在配对码 TTL 内继续轮询。
      if (this.now() < pairing.expiresAtMs) this.schedulePoll(generation)
      else await this.finishPairing('expired')
      return
    }
    if (this.pairing?.generation !== generation) return
    if (response.status === 'pending') {
      if (this.now() >= pairing.expiresAtMs) await this.finishPairing('expired')
      else this.schedulePoll(generation)
      return
    }
    if (response.status === 'approved') {
      await this.completePairing(response)
      return
    }
    await this.finishPairing(response.status)
  }

  async reopenPairingPage(): Promise<SyncUiState> {
    const pairing = this.pairing
    if (!pairing) return this.state()
    try {
      await this.options.openExternal(pairing.verificationUri)
    } catch {
      const state = this.options.stateStore.get()
      state.result = { text: '无法打开浏览器，请复制配对链接后手动打开。', warning: true }
      await this.options.stateStore.save()
    }
    await this.publish()
    return this.buildState()
  }

  copyPairingLink(): SyncCopyResult {
    const pairing = this.pairing
    if (!pairing) return { ok: false, message: '没有可复制的配对链接。' }
    try {
      // 只复制给浏览器确认页的短链；poll_token 永不进入剪贴板。
      this.options.copyText(pairing.verificationUri)
      return { ok: true }
    } catch {
      return { ok: false, message: '无法写入剪贴板，请检查系统权限。' }
    }
  }

  async cancelPairing(): Promise<SyncUiState> {
    const pairing = this.clearPairing()
    if (!pairing) return this.state()
    try {
      await this.options.api.pairCancel(pairing.requestId, pairing.pollToken)
    } catch {
      // 本地已丢弃 poll_token；服务端请求会按 TTL 自动过期。
    }
    const state = this.options.stateStore.get()
    state.result = { text: '已取消连接，本地版未获得任何权限。', warning: false }
    await this.options.stateStore.save()
    await this.publish()
    return this.buildState()
  }

  async startSync(): Promise<SyncUiState> {
    if (this.job) return this.state()
    if (this.currentConnection() !== 'connected' || !this.options.credentials.current()) return this.state()
    const collected = await this.collect()
    const account = this.accountState(true)
    if (account) account.hasStartedSync = true
    this.interrupted = false
    const chosen = collected.rows.filter((row) => row.status === '待同步' && collected.drafts.has(row.id))
    if (chosen.length === 0) {
      const state = this.options.stateStore.get()
      state.result = { text: '没有需要同步的变化。', warning: false }
      await this.options.stateStore.save()
      await this.publish()
      return this.buildState()
    }
    const entries: QueueEntry[] = chosen.map((row) => ({
      rowId: row.id,
      draft: collected.drafts.get(row.id)!,
      force: false
    }))
    await this.beginJob(entries, collected.skipped)
    return this.buildState()
  }

  async retryFailed(): Promise<SyncUiState> {
    if (this.job) return this.state()
    if (this.currentConnection() !== 'connected' || !this.options.credentials.current()) return this.state()
    const collected = await this.collect()
    const chosen = collected.rows.filter(
      (row) =>
        row.status === '需处理' &&
        row.receipt?.issue === 'failed' &&
        row.receipt.retryable !== false &&
        collected.drafts.has(row.id)
    )
    if (chosen.length === 0) return this.buildState()
    this.interrupted = false
    const account = this.accountState(true)
    if (account) account.hasStartedSync = true
    await this.beginJob(
      chosen.map((row) => ({ rowId: row.id, draft: collected.drafts.get(row.id)!, force: false })),
      collected.skipped
    )
    return this.buildState()
  }

  /** 只重试一条明确的技术失败；不会把冲突或远端缺失带进队列。 */
  async retryItem(rowId: string): Promise<SyncUiState> {
    if (this.job) return this.state()
    if (this.currentConnection() !== 'connected' || !this.options.credentials.current()) return this.state()
    const collected = await this.collect()
    const row = collected.rows.find((item) => item.id === rowId)
    const draft = collected.drafts.get(rowId)
    if (
      !row ||
      !draft ||
      row.status !== '需处理' ||
      row.receipt?.issue !== 'failed' ||
      row.receipt.retryable === false
    ) {
      return this.buildState()
    }
    this.interrupted = false
    const account = this.accountState(true)
    if (account) account.hasStartedSync = true
    await this.beginJob([{ rowId, draft, force: false }], collected.skipped)
    return this.buildState()
  }

  async forceOverwrite(rowId: string): Promise<SyncUiState> {
    return this.startForced(rowId, 'conflict')
  }

  async reuploadMissing(rowId: string): Promise<SyncUiState> {
    return this.startForced(rowId, 'missing')
  }

  private async startForced(rowId: string, issue: SyncIssue): Promise<SyncUiState> {
    if (this.job) return this.state()
    if (this.currentConnection() !== 'connected' || !this.options.credentials.current()) return this.state()
    const collected = await this.collect()
    const row = collected.rows.find((item) => item.id === rowId)
    const draft = collected.drafts.get(rowId)
    if (!row || !draft || row.status !== '需处理' || row.receipt?.issue !== issue) return this.buildState()
    this.interrupted = false
    const account = this.accountState(true)
    if (account) account.hasStartedSync = true
    // force 只由这一条明确操作携带；后续普通同步永远不会带上它。
    await this.beginJob([{ rowId, draft: { ...draft, payload: { ...draft.payload } }, force: true }], collected.skipped)
    return this.buildState()
  }

  private async beginJob(entries: QueueEntry[], skipped: number): Promise<void> {
    const job: InternalJob = {
      entries,
      cursor: 0,
      current: null,
      stop: null,
      startedAt: this.now(),
      skipped,
      counts: freshCounts()
    }
    this.job = job
    const state = this.options.stateStore.get()
    state.running = true
    state.result = null
    await this.options.stateStore.save()
    await this.publish()
    const promise = this.runJob(job).finally(() => {
      if (this.jobPromise === promise) this.jobPromise = null
    })
    this.jobPromise = promise
  }

  private async applyUpsert(job: InternalJob, entry: QueueEntry, response: SyncUpsertResponse): Promise<void> {
    const state = this.options.stateStore.get()
    const account = this.accountState(true)
    if (!account) throw new SyncApiError('not_connected', '云端连接已失效。', 401)
    const receipt: SyncReceiptView = { ...(account.receipts[entry.rowId] ?? {}) }
    const at = this.now()
    const remoteUpdatedAt = positiveNumber(response.remote_updated_at)
    if (response.action === 'created') {
      job.counts.created += 1
      this.markUploaded(receipt, entry.draft, response, at, false)
    } else if (response.action === 'updated') {
      job.counts.updated += 1
      this.markUploaded(receipt, entry.draft, response, at, false)
    } else if (response.action === 'unchanged') {
      job.counts.unchanged += 1
      this.markUploaded(receipt, entry.draft, response, at, response.remote_changed === true)
    } else if (response.action === 'conflict') {
      job.counts.conflict += 1
      receipt.issue = 'conflict'
      receipt.issueMessage = response.conflict?.message || '本地和云端在上次同步后都发生了变化。'
      receipt.retryable = false
      delete receipt.stopped
      receipt.remoteChanged = true
      receipt.remoteUpdatedAt = remoteUpdatedAt ?? response.conflict?.remote_updated_at
      const preview = mapRemotePreview(response.remote_preview, remoteUpdatedAt)
      if (preview) receipt.remotePreview = preview
      else delete receipt.remotePreview
      account.receipts[entry.rowId] = receipt
      await this.options.stateStore.save()
      return
    } else if (response.action === 'remote_missing') {
      job.counts.remote_missing += 1
      receipt.issue = 'missing'
      receipt.issueMessage = '云端记录可能已在网页版被删除或归档，本地内容仍在。'
      receipt.retryable = false
      delete receipt.stopped
      delete receipt.remotePreview
      account.receipts[entry.rowId] = receipt
      await this.options.stateStore.save()
      return
    } else {
      throw new SyncApiError('invalid_response', '云端返回了无法识别的同步结果。', 502, { retryable: true })
    }
    account.receipts[entry.rowId] = receipt
    account.hasStartedSync = true
    account.lastSyncAt = at
    state.lastSyncAt = at
    await this.options.stateStore.save()
  }

  private markUploaded(
    receipt: SyncReceiptView,
    draft: SyncDraft,
    response: SyncUpsertResponse,
    at: number,
    remoteChanged: boolean
  ): void {
    receipt.uploadedRevision = draft.revision
    receipt.uploadedAt = at
    receipt.uploaded = this.uploadedSnapshot(draft, response, at)
    delete receipt.issue
    delete receipt.issueMessage
    delete receipt.retryable
    delete receipt.stopped
    delete receipt.remotePreview
    delete receipt.remoteUpdatedAt
    if (remoteChanged) {
      receipt.remoteChanged = true
      receipt.remoteUpdatedAt = positiveNumber(response.remote_updated_at)
      const preview = mapRemotePreview(response.remote_preview, receipt.remoteUpdatedAt)
      if (preview) receipt.remotePreview = preview
    } else {
      delete receipt.remoteChanged
    }
  }

  private uploadedSnapshot(
    draft: SyncDraft,
    response: SyncUpsertResponse,
    at: number
  ): SyncUploadedSnapshot {
    const canonical = isRecord(response.canonical) ? response.canonical : {}
    let context = draft.context
    let topics = [...draft.topics]
    let topicMapping: Record<string, string> = {}
    if (draft.entity === 'note') {
      if (typeof canonical.folder === 'string') context = canonical.folder || '未分类'
      const canonicalTopics = stringArray(canonical.topics)
      if (canonicalTopics.length > 0 || Array.isArray(canonical.topics)) topics = canonicalTopics
      if (isRecord(canonical.topic_mapping)) {
        topicMapping = {}
        for (const [from, to] of Object.entries(canonical.topic_mapping)) {
          if (typeof to === 'string') topicMapping[from] = to
        }
      }
    }
    return {
      title: draft.title,
      context,
      bodyExcerpt: draft.bodyExcerpt,
      bodyTruncated: draft.bodyTruncated,
      topics,
      topicMapping,
      uploadedAt: at
    }
  }

  private async recordItemFailure(entry: QueueEntry, err: unknown): Promise<void> {
    const account = this.accountState(true)
    if (!account) return
    const receipt: SyncReceiptView = { ...(account.receipts[entry.rowId] ?? {}) }
    const friendly = friendlyItemError(err)
    receipt.issue = 'failed'
    receipt.issueMessage = friendly.message
    receipt.retryable = friendly.retryable
    delete receipt.stopped
    account.receipts[entry.rowId] = receipt
    await this.options.stateStore.save()
  }

  private async runJob(job: InternalJob): Promise<void> {
    for (const entry of job.entries) {
      if (job.stop) break
      const token = this.options.credentials.current()
      if (!token) {
        job.stop = 'auth'
        await this.expireConnection()
        break
      }
      job.current = entry
      await this.publish()
      try {
        const payload = { ...entry.draft.payload, force: entry.force }
        const response =
          entry.draft.entity === 'note'
            ? await this.options.api.upsertNote(token, payload)
            : await this.options.api.upsertTodo(token, payload)
        if (!response || response.ok !== true || typeof response.action !== 'string') {
          throw new SyncApiError('invalid_response', '云端返回了无法识别的同步结果。', 502, { retryable: true })
        }
        await this.applyUpsert(job, entry, response)
        job.cursor += 1
      } catch (err) {
        if (err instanceof SyncApiError && err.authExpired) {
          job.stop = 'auth'
          await this.expireConnection()
          break
        }
        if (err instanceof SyncApiError && err.network) {
          // 网络整体断开：当前项结果未知且不回执、不计失败，避免制造一串假失败。
          job.stop = 'network'
          break
        }
        await this.recordItemFailure(entry, err)
        job.counts.failed += 1
        job.cursor += 1
      }
      job.current = null
      await this.publish()
      if (job.stop) break
    }
    await this.finalizeJob(job)
  }

  private async finalizeJob(job: InternalJob): Promise<void> {
    if (this.job !== job) return
    this.job = null
    job.current = null
    const state = this.options.stateStore.get()
    const c = job.counts
    const uploaded = c.created + c.updated
    const needs = c.conflict + c.remote_missing + c.failed
    const outstanding = job.entries.length - job.cursor
    let status: SyncRunPayload['status']
    let text: string
    let warning: boolean
    if (job.stop === 'auth') {
      status = 'failed'
      warning = true
      text = `云端连接已失效：已上传 ${uploaded} 项，队列中还有 ${outstanding} 项未处理。本地内容都保留，请重新连接后继续。`
      state.connection = 'expired'
      await this.options.credentials.clear()
    } else if (job.stop === 'network') {
      status = uploaded > 0 ? 'partial' : 'failed'
      warning = true
      text = `网络已断开：已上传 ${uploaded} 项，队列中还有 ${outstanding} 项未处理${needs ? `，${needs} 项需处理` : ''}。`
    } else if (job.stop === 'cancel') {
      status = 'cancelled'
      warning = true
      text = `已取消同步：已上传 ${uploaded} 项，队列中还有 ${outstanding} 项未处理${needs ? `，${needs} 项需处理` : ''}。`
    } else if (needs > 0) {
      status = 'partial'
      warning = true
      text = `本次已上传 ${uploaded} 项，${needs} 项需要处理。`
    } else {
      status = 'completed'
      warning = false
      text = `同步完成：上传 ${uploaded} 项（新增 ${c.created}、更新 ${c.updated}）。`
    }
    state.running = false
    state.result = { text, warning }
    this.interrupted = false
    const account = this.accountState()
    if (account?.lastSyncAt) state.lastSyncAt = account.lastSyncAt
    await this.options.stateStore.save()
    await this.publish()

    const token = this.options.credentials.current()
    if (!token) return
    try {
      const response = await this.options.api.recordRun(token, {
        status,
        started_at_ms: job.startedAt,
        finished_at_ms: this.now(),
        client_version: this.options.clientVersion,
        counts: { ...c, skipped: job.skipped }
      })
      const seconds = positiveNumber(response.last_sync_at)
      if (seconds) {
        const ms = seconds * 1000
        state.lastSyncAt = ms
        const current = this.accountState()
        if (current) current.lastSyncAt = ms
        await this.options.stateStore.save()
        await this.publish()
      }
    } catch (err) {
      if (err instanceof SyncApiError && err.authExpired && state.connection === 'connected') {
        await this.expireConnection()
      }
    }
  }

  async stopSync(): Promise<SyncUiState> {
    if (this.job && this.job.stop === null) {
      this.job.stop = 'cancel'
      await this.publish()
    }
    return this.buildState()
  }

  async pauseItem(rowId: string, stopped: boolean): Promise<SyncUiState> {
    if (this.job) return this.state()
    const account = this.accountState()
    if (!account || !account.receipts[rowId]) return this.buildState()
    const receipt = account.receipts[rowId]
    if (stopped) receipt.stopped = true
    else delete receipt.stopped
    await this.options.stateStore.save()
    await this.publish()
    return this.buildState()
  }

  async dismissFirstPreview(): Promise<SyncUiState> {
    const account = this.accountState(true)
    if (account) {
      account.previewDismissed = true
      await this.options.stateStore.save()
      await this.publish()
    }
    return this.buildState()
  }

  async disconnect(): Promise<SyncUiState> {
    if (this.job) return this.state()
    const token = this.options.credentials.current()
    if (token) {
      try {
        await this.options.api.disconnect(token)
      } catch {
        // 断开是本地决定：云端短暂不可达也删除本地凭据，云端已有内容不会删除。
      }
    }
    await this.options.credentials.clear()
    const state = this.options.stateStore.get()
    state.connection = 'unbound'
    state.running = false
    state.result = null
    this.interrupted = false
    await this.options.stateStore.save()
    await this.publish()
    return this.buildState()
  }
}