import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import {
  UPDATE_CHECK_INTERVAL_MS,
  UPDATE_INITIAL_DELAY_MS,
  UPDATE_LATEST_METADATA_URL,
  isNewerVersion,
  normalizeVersion,
  type UpdateErrorKind,
  type UpdateRestartResult,
  type UpdateState
} from '../../shared/update'
import {
  classifyDownloadFailure,
  cleanupOldUpdatePackages,
  cleanupPartialDownloads,
  downloadVerifiedFile,
  verifyDownloadedFile
} from './download'
import {
  preparePortableSwap,
  type InstallTarget,
  type PreparePortableSwapOptions
} from './installer'
import {
  UpdateFailure,
  fetchLatestRelease,
  updateErrorMessage,
  type FetchLike,
  type LatestRelease
} from './release'

const DEFAULT_UPDATE_MAX_BACKOFF_MS = 24 * 60 * 60 * 1000
const DEFAULT_UPDATE_CHECK_JITTER = 0.2

export interface BeforeInstallResult {
  ok: boolean
  message?: string
}

export interface UpdateServiceOptions {
  currentVersion: string
  target: InstallTarget
  updatesDir: string
  quit: () => void
  fetchImpl?: FetchLike
  now?: () => number
  metadataUrl?: string
  autoCheck?: boolean
  autoDownload?: boolean
  autoCheckDelayMs?: number
  autoCheckIntervalMs?: number
  /** 连续检查失败时的最大退避间隔；默认至少为 24 小时。 */
  autoCheckMaxBackoffMs?: number
  /** 0–1 的随机抖动比例；默认 ±20%，避免所有设备在同一秒请求更新源。 */
  autoCheckJitter?: number
  random?: () => number
  checkTimeoutMs?: number
  /** 下载等待响应头/相邻数据块的最大静默时间；默认由 downloadVerifiedFile 使用 60 秒。 */
  downloadIdleTimeoutMs?: number
  justUpdatedFrom?: string | null
  beforeInstall?: () => Promise<BeforeInstallResult>
  pid?: number
  launcherPid?: number
  spawnImpl?: PreparePortableSwapOptions['spawnImpl']
  prepareSwapImpl?: typeof preparePortableSwap
}

type UpdateListener = (state: UpdateState) => void

function classifyCheckFailure(error: unknown): UpdateErrorKind {
  if (error instanceof UpdateFailure) return error.kind
  return classifyDownloadFailure(error)
}

export class UpdateService {
  private current: UpdateState
  private latest: LatestRelease | null = null
  private downloadedPath: string | null = null
  private checkTask: Promise<UpdateState> | null = null
  private downloadTask: Promise<void> | null = null
  private checkAbort: AbortController | null = null
  private downloadAbort: AbortController | null = null
  private initialTimer: ReturnType<typeof setTimeout> | null = null
  private autoTimer: ReturnType<typeof setTimeout> | null = null
  private quitTimer: ReturnType<typeof setTimeout> | null = null
  private started = false
  private restarting = false
  private disposed = false
  private readonly listeners = new Set<UpdateListener>()
  private readonly now: () => number
  private readonly random: () => number
  private autoBackoffMs = 0
  private nextAutoCheckAt = Number.POSITIVE_INFINITY

  constructor(private readonly options: UpdateServiceOptions) {
    const currentVersion = normalizeVersion(options.currentVersion) ?? options.currentVersion
    this.now = options.now ?? (() => Date.now())
    this.random = options.random ?? Math.random
    this.autoBackoffMs = Math.max(0, options.autoCheckIntervalMs ?? UPDATE_CHECK_INTERVAL_MS)
    this.current = {
      status: 'idle',
      installMode: options.target.mode,
      installHint: options.target.hint,
      currentVersion,
      latestVersion: null,
      releaseName: null,
      releaseNotes: null,
      releaseUrl: null,
      publishedAt: null,
      assetName: null,
      assetSize: null,
      downloadedBytes: 0,
      progress: null,
      checkedAt: null,
      error: null,
      errorStage: null,
      errorKind: null,
      canCheck: true,
      canInstall: false,
      justUpdatedFrom: options.justUpdatedFrom ?? null
    }
  }

  getState(): UpdateState {
    return { ...this.current }
  }

  subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  start(): void {
    if (this.started || this.disposed) return
    this.started = true
    void Promise.all([
      cleanupPartialDownloads(this.options.updatesDir),
      cleanupOldUpdatePackages(this.options.updatesDir, this.current.currentVersion)
    ])
      .then(([partials, obsolete]) => {
        if (partials > 0) console.log(`[updates] 已清理 ${partials} 个未完成的下载临时文件`)
        if (obsolete > 0) console.log(`[updates] 已清理 ${obsolete} 个旧版本更新包`)
      })
      .catch(() => undefined)
    if (this.options.autoCheck === false || this.current.installMode !== 'portable') {
      this.nextAutoCheckAt = Number.POSITIVE_INFINITY
      return
    }

    const interval = Math.max(0, this.options.autoCheckIntervalMs ?? UPDATE_CHECK_INTERVAL_MS)
    this.autoBackoffMs = interval
    const delay = Math.max(0, this.options.autoCheckDelayMs ?? UPDATE_INITIAL_DELAY_MS)
    this.nextAutoCheckAt = this.now() + delay
    this.initialTimer = setTimeout(() => {
      this.initialTimer = null
      void this.autoCheck()
    }, delay)
    this.initialTimer.unref?.()
  }

  /**
   * 系统从休眠恢复或窗口重新获得焦点时调用：只有到达下一次检查时间才真正联网。
   * 这样长时间挂着应用也会在有网络时补检，而不会每次切窗都请求 GitHub。
   */
  async checkIfDue(): Promise<UpdateState> {
    if (
      this.disposed ||
      this.options.autoCheck === false ||
      this.current.installMode !== 'portable' ||
      this.now() < this.nextAutoCheckAt ||
      this.checkTask ||
      this.downloadTask
    ) {
      return this.getState()
    }
    if (this.autoTimer) {
      clearTimeout(this.autoTimer)
      this.autoTimer = null
    }
    if (this.initialTimer) {
      clearTimeout(this.initialTimer)
      this.initialTimer = null
    }
    const state = await this.checkForUpdates()
    if (!this.disposed) {
      this.scheduleNextAutoCheck(state.status === 'error' && state.errorStage === 'check')
    }
    return state
  }

  async checkForUpdates(): Promise<UpdateState> {
    if (this.disposed) return this.getState()
    if (this.current.status === 'installing') return this.getState()
    if (this.checkTask) return this.checkTask
    if (this.downloadTask) return this.getState()
    if (this.current.status === 'ready') return this.getState()
    return this.startCheck()
  }

  async retryDownload(): Promise<UpdateState> {
    if (this.disposed) return this.getState()
    if (this.downloadTask) {
      await this.downloadTask.catch(() => undefined)
      return this.getState()
    }
    if (this.current.status === 'ready' || this.current.status === 'downloading') {
      return this.getState()
    }
    if (!this.latest || this.current.installMode !== 'portable') {
      return this.startCheck()
    }
    this.update({
      status: 'downloading',
      progress: 0,
      downloadedBytes: 0,
      error: null,
      errorStage: null,
      errorKind: null
    })
    this.startDownload(this.latest)
    return this.getState()
  }

  async restartToUpdate(): Promise<UpdateRestartResult> {
    if (this.disposed) return { ok: false, message: '应用正在退出，请稍后重试' }
    if (this.current.status === 'installing') return { ok: true }
    if (this.current.status !== 'ready' || !this.downloadedPath || !this.latest) {
      return { ok: false, message: '更新尚未下载完成，请稍候再试' }
    }
    const targetPath = this.options.target.targetPath
    if (this.current.installMode !== 'portable' || !targetPath) {
      return {
        ok: false,
        message: this.options.target.hint ?? '当前运行方式不支持应用内更新'
      }
    }
    if (this.restarting) return { ok: true }
    this.restarting = true

    try {
      if (this.options.beforeInstall) {
        const guard = await this.options.beforeInstall()
        if (!guard.ok) {
          this.restarting = false
          return {
            ok: false,
            message: guard.message ?? '还有未保存的内容，请先处理后再更新。'
          }
        }
      }
      if (this.disposed) return { ok: false, message: '应用正在退出，请稍后重试' }
      if (this.current.status !== 'ready' || !this.downloadedPath || !this.latest) {
        this.restarting = false
        return { ok: false, message: '更新状态已变化，请重新检查更新' }
      }

      const version = normalizeVersion(this.latest.version) ?? this.latest.version
      const prepareSwap = this.options.prepareSwapImpl ?? preparePortableSwap
      await prepareSwap({
        targetPath,
        downloadedPath: this.downloadedPath,
        expectedSha256: this.latest.asset.sha256,
        version,
        fromVersion: this.current.currentVersion,
        updatesDir: this.options.updatesDir,
        pid: this.options.pid,
        launcherPid: this.options.launcherPid,
        spawnImpl: this.options.spawnImpl
      })
      this.update({ status: 'installing', error: null, errorStage: null, errorKind: null })
      this.quitTimer = setTimeout(() => {
        this.quitTimer = null
        this.options.quit()
      }, 150)
      this.quitTimer.unref?.()
      return { ok: true }
    } catch (err) {
      this.restarting = false
      return {
        ok: false,
        message: updateErrorMessage(err, '无法准备更新，请稍后重试')
      }
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.initialTimer) {
      clearTimeout(this.initialTimer)
      this.initialTimer = null
    }
    if (this.autoTimer) {
      clearTimeout(this.autoTimer)
      this.autoTimer = null
    }
    if (this.quitTimer) {
      clearTimeout(this.quitTimer)
      this.quitTimer = null
    }
    this.checkAbort?.abort()
    this.downloadAbort?.abort()
    this.listeners.clear()
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.getState())
      } catch {
        // 某个订阅者失败不能影响其他窗口收到更新状态
      }
    }
  }

  private update(patch: Partial<UpdateState>): void {
    const next: UpdateState = { ...this.current, ...patch }
    next.canCheck =
      next.status !== 'checking' &&
      next.status !== 'downloading' &&
      next.status !== 'installing' &&
      next.status !== 'ready'
    next.canInstall = next.status === 'ready' && next.installMode === 'portable'
    this.current = next
    this.emit()
  }

  private async autoCheck(): Promise<void> {
    if (this.disposed) return
    const status = this.current.status
    if (status === 'checking' || status === 'downloading' || status === 'ready' || status === 'installing') {
      this.scheduleNextAutoCheck(false)
      return
    }
    if (status === 'available' && this.current.installMode !== 'portable') {
      this.scheduleNextAutoCheck(false)
      return
    }
    let failed = false
    try {
      const state = await this.checkForUpdates()
      failed = state.status === 'error' && state.errorStage === 'check'
    } catch {
      failed = true
    }
    this.scheduleNextAutoCheck(failed)
  }

  /** 以上一次完成时间而非固定墙钟点调度；检查失败指数退避，成功恢复标准间隔。 */
  private scheduleNextAutoCheck(failed: boolean): void {
    if (this.disposed) return
    if (this.autoTimer) {
      clearTimeout(this.autoTimer)
      this.autoTimer = null
    }
    const interval = Math.max(0, this.options.autoCheckIntervalMs ?? UPDATE_CHECK_INTERVAL_MS)
    if (interval <= 0) {
      this.nextAutoCheckAt = Number.POSITIVE_INFINITY
      return
    }
    const maxBackoff = Math.max(
      interval,
      this.options.autoCheckMaxBackoffMs ?? Math.max(interval, DEFAULT_UPDATE_MAX_BACKOFF_MS)
    )
    const previous = this.autoBackoffMs > 0 ? this.autoBackoffMs : interval
    this.autoBackoffMs = failed ? Math.min(maxBackoff, previous * 2) : interval
    const jitter = Math.min(1, Math.max(0, this.options.autoCheckJitter ?? DEFAULT_UPDATE_CHECK_JITTER))
    const lower = Math.max(1000, this.autoBackoffMs * (1 - jitter))
    const upper = Math.max(lower, Math.min(maxBackoff, this.autoBackoffMs * (1 + jitter)))
    const delay = Math.round(lower + (upper - lower) * this.random())
    this.nextAutoCheckAt = this.now() + delay
    this.autoTimer = setTimeout(() => {
      this.autoTimer = null
      void this.autoCheck()
    }, delay)
    this.autoTimer.unref?.()
  }

  private startCheck(): Promise<UpdateState> {
    if (this.checkTask) return this.checkTask
    const abort = new AbortController()
    this.checkAbort = abort
    const task = this.performCheck(abort.signal).finally(() => {
      if (this.checkTask === task) this.checkTask = null
      if (this.checkAbort === abort) this.checkAbort = null
    })
    this.checkTask = task
    return task
  }

  private async performCheck(signal: AbortSignal): Promise<UpdateState> {
    this.update({ status: 'checking', error: null, errorStage: null, errorKind: null })
    try {
      const release = await fetchLatestRelease({
        fetchImpl: this.options.fetchImpl,
        metadataUrl: this.options.metadataUrl ?? UPDATE_LATEST_METADATA_URL,
        userAgent: `WeibaiLocal/${this.current.currentVersion}`,
        signal,
        timeoutMs: this.options.checkTimeoutMs
      })
      if (this.disposed || signal.aborted) return this.getState()
      this.latest = release
      const checkedAt = this.now()
      const base: Partial<UpdateState> = {
        latestVersion: release.version,
        releaseName: release.title,
        releaseNotes: release.notes,
        releaseUrl: release.releaseUrl,
        publishedAt: release.publishedAt,
        assetName: release.asset.name,
        assetSize: release.asset.size,
        checkedAt,
        error: null,
        errorStage: null,
        errorKind: null,
        downloadedBytes: 0,
        progress: null
      }

      if (!isNewerVersion(release.version, this.current.currentVersion)) {
        this.update({ ...base, status: 'up-to-date' })
        return this.getState()
      }

      if (this.current.installMode !== 'portable' || this.options.autoDownload === false) {
        this.update({ ...base, status: 'available' })
        return this.getState()
      }

      this.update({ ...base, status: 'downloading', progress: 0 })
      this.startDownload(release)
      return this.getState()
    } catch (err) {
      if (this.disposed || signal.aborted) return this.getState()
      this.update({
        status: 'error',
        error: updateErrorMessage(err, '检查更新失败，请稍后重试'),
        errorStage: 'check',
        errorKind: classifyCheckFailure(err),
        checkedAt: this.now(),
        progress: null
      })
      return this.getState()
    }
  }

  private startDownload(release: LatestRelease): void {
    if (this.downloadTask || this.disposed) return
    const abort = new AbortController()
    this.downloadAbort = abort
    const task = this.performDownload(release, abort.signal).finally(() => {
      if (this.downloadTask === task) this.downloadTask = null
      if (this.downloadAbort === abort) this.downloadAbort = null
    })
    this.downloadTask = task
  }

  private async performDownload(release: LatestRelease, signal: AbortSignal): Promise<void> {
    const version = normalizeVersion(release.version) ?? release.version
    const safeVersion = version.replace(/[^0-9A-Za-z.+-]/g, '_')
    const destination = join(
      this.options.updatesDir,
      `weibai-${safeVersion}-win-x64-portable.exe`
    )
    const expectedSize = release.asset.size
    const expectedSha256 = release.asset.sha256

    try {
      await mkdir(this.options.updatesDir, { recursive: true })
      const cached = await verifyDownloadedFile(destination, expectedSize, expectedSha256)
      if (this.disposed || signal.aborted) return
      if (cached.ok) {
        this.downloadedPath = destination
        this.update({
          status: 'ready',
          progress: 100,
          downloadedBytes: expectedSize,
          error: null,
          errorStage: null,
          errorKind: null
        })
        return
      }

      this.update({
        status: 'downloading',
        progress: 0,
        downloadedBytes: 0,
        error: null,
        errorStage: null,
        errorKind: null
      })
      let lastProgressAt = Number.NEGATIVE_INFINITY
      await downloadVerifiedFile({
        url: release.downloadUrl,
        destination,
        expectedSize,
        expectedSha256,
        signal,
        idleTimeoutMs: this.options.downloadIdleTimeoutMs,
        fetchImpl: this.options.fetchImpl,
        onProgress: (received, total) => {
          if (this.disposed || signal.aborted) return
          const at = this.now()
          if (received < total && at - lastProgressAt < 100) return
          lastProgressAt = at
          const progress = total > 0 ? Math.min(99.9, Math.round((received / total) * 1000) / 10) : 0
          this.update({ downloadedBytes: received, progress })
        }
      })
      if (this.disposed || signal.aborted) return
      this.downloadedPath = destination
      this.update({
        status: 'ready',
        progress: 100,
        downloadedBytes: expectedSize,
        error: null,
        errorStage: null,
        errorKind: null
      })
    } catch (err) {
      if (this.disposed || signal.aborted) return
      this.update({
        status: 'error',
        error: updateErrorMessage(err, '下载更新失败，请检查网络和磁盘空间后重试'),
        errorStage: 'download',
        errorKind: classifyDownloadFailure(err),
        progress: null
      })
    }
  }
}