import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import {
  UPDATE_CHECK_INTERVAL_MS,
  UPDATE_INITIAL_DELAY_MS,
  UPDATE_LATEST_METADATA_URL,
  isNewerVersion,
  normalizeVersion,
  type UpdateRestartResult,
  type UpdateState
} from '../../shared/update'
import { cleanupPartialDownloads, downloadVerifiedFile, verifyDownloadedFile } from './download'
import {
  preparePortableSwap,
  type InstallTarget,
  type PreparePortableSwapOptions
} from './installer'
import {
  fetchLatestRelease,
  updateErrorMessage,
  type FetchLike,
  type LatestRelease
} from './release'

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
  checkTimeoutMs?: number
  justUpdatedFrom?: string | null
  beforeInstall?: () => Promise<BeforeInstallResult>
  pid?: number
  launcherPid?: number
  spawnImpl?: PreparePortableSwapOptions['spawnImpl']
  prepareSwapImpl?: typeof preparePortableSwap
}

type UpdateListener = (state: UpdateState) => void

export class UpdateService {
  private current: UpdateState
  private latest: LatestRelease | null = null
  private downloadedPath: string | null = null
  private checkTask: Promise<UpdateState> | null = null
  private downloadTask: Promise<void> | null = null
  private checkAbort: AbortController | null = null
  private downloadAbort: AbortController | null = null
  private initialTimer: ReturnType<typeof setTimeout> | null = null
  private intervalTimer: ReturnType<typeof setInterval> | null = null
  private quitTimer: ReturnType<typeof setTimeout> | null = null
  private started = false
  private restarting = false
  private disposed = false
  private readonly listeners = new Set<UpdateListener>()
  private readonly now: () => number

  constructor(private readonly options: UpdateServiceOptions) {
    const currentVersion = normalizeVersion(options.currentVersion) ?? options.currentVersion
    this.now = options.now ?? (() => Date.now())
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
    void cleanupPartialDownloads(this.options.updatesDir)
      .then((removed) => {
        if (removed > 0) console.log(`[updates] 已清理 ${removed} 个未完成的下载临时文件`)
      })
      .catch(() => undefined)
    if (this.options.autoCheck === false || this.current.installMode !== 'portable') return

    const delay = this.options.autoCheckDelayMs ?? UPDATE_INITIAL_DELAY_MS
    this.initialTimer = setTimeout(() => {
      this.initialTimer = null
      void this.autoCheck()
    }, Math.max(0, delay))
    this.initialTimer.unref?.()

    const interval = this.options.autoCheckIntervalMs ?? UPDATE_CHECK_INTERVAL_MS
    if (interval > 0) {
      this.intervalTimer = setInterval(() => {
        void this.autoCheck()
      }, interval)
      this.intervalTimer.unref?.()
    }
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
      errorStage: null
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
      this.update({ status: 'installing', error: null, errorStage: null })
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
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer)
      this.intervalTimer = null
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
      return
    }
    if (status === 'available' && this.current.installMode !== 'portable') return
    await this.checkForUpdates()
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
    this.update({ status: 'checking', error: null, errorStage: null })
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
          errorStage: null
        })
        return
      }

      this.update({
        status: 'downloading',
        progress: 0,
        downloadedBytes: 0,
        error: null,
        errorStage: null
      })
      let lastProgressAt = Number.NEGATIVE_INFINITY
      await downloadVerifiedFile({
        url: release.downloadUrl,
        destination,
        expectedSize,
        expectedSha256,
        signal,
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
        errorStage: null
      })
    } catch (err) {
      if (this.disposed || signal.aborted) return
      this.update({
        status: 'error',
        error: updateErrorMessage(err, '下载更新失败，请检查网络和磁盘空间后重试'),
        errorStage: 'download',
        progress: null
      })
    }
  }
}