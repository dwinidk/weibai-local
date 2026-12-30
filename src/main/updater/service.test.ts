import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  UPDATE_ASSET_KEY,
  UPDATE_LATEST_METADATA_URL,
  type UpdateState
} from '../../shared/update'
import type { PreparePortableSwapOptions } from './installer'
import type { FetchLike } from './release'
import { UpdateService, type UpdateServiceOptions } from './service'

const dirs: string[] = []
const services: UpdateService[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-update-service-'))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  for (const service of services.splice(0)) service.dispose()
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

function sha256(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex')
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForState(
  service: UpdateService,
  predicate: (state: UpdateState) => boolean,
  timeoutMs = 5000
): Promise<UpdateState> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const state = service.getState()
    if (predicate(state)) return state
    await delay(10)
  }
  throw new Error(`等待更新状态超时，当前状态：${JSON.stringify(service.getState())}`)
}

interface Feed {
  fetchImpl: FetchLike
  metadataRequests: () => number
  assetRequests: () => number
  setMetadataStatus: (status: number) => void
  setAssetStatus: (status: number) => void
}

function createFeed(version: string, bytes: Buffer, notes = '本次更新\n- 自动更新'): Feed {
  const sha = sha256(bytes)
  const tag = `v${version}`
  const assetName = 'Weibai-portable.exe'
  const metadata = {
    schemaVersion: 1,
    version,
    tag,
    title: `未白 v${version}`,
    publishedAt: '2026-12-22T08:00:00.000Z',
    notes,
    assets: {
      [UPDATE_ASSET_KEY]: { name: assetName, size: bytes.byteLength, sha256: sha }
    }
  }
  const downloadUrl = `https://github.com/dwinidk/weibai-local/releases/download/${tag}/${assetName}`
  let metadataStatus = 200
  let assetStatus = 200
  let metadataRequests = 0
  let assetRequests = 0
  const fetchImpl: FetchLike = async (url) => {
    if (url === UPDATE_LATEST_METADATA_URL) {
      metadataRequests += 1
      if (metadataStatus !== 200) return new Response('error', { status: metadataStatus })
      return new Response(JSON.stringify(metadata), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    }
    if (url === downloadUrl) {
      assetRequests += 1
      if (assetStatus !== 200) return new Response('error', { status: assetStatus })
      return new Response(bytes, {
        status: 200,
        headers: { 'content-length': String(bytes.byteLength) }
      })
    }
    return new Response('not found', { status: 404 })
  }
  return {
    fetchImpl,
    metadataRequests: () => metadataRequests,
    assetRequests: () => assetRequests,
    setMetadataStatus: (status) => {
      metadataStatus = status
    },
    setAssetStatus: (status) => {
      assetStatus = status
    }
  }
}

function createService(
  dir: string,
  options: Partial<UpdateServiceOptions> & { currentVersion?: string } = {}
): UpdateService {
  const service = new UpdateService({
    currentVersion: options.currentVersion ?? '0.1.0',
    target: {
      mode: 'portable',
      targetPath: 'C:\\Users\\me\\AppData\\Local\\Programs\\weibai\\未白-portable.exe',
      hint: null
    },
    updatesDir: join(dir, 'updates'),
    quit: vi.fn(),
    ...options
  })
  services.push(service)
  return service
}

describe('UpdateService', () => {
  it('发现新版本后自动下载、校验并进入 ready 状态', async () => {
    const dir = await tempDir()
    const bytes = Buffer.alloc(48 * 1024 + 7, 0x5a)
    const feed = createFeed('0.2.0', bytes)
    const service = createService(dir, { fetchImpl: feed.fetchImpl })

    const initial = await service.checkForUpdates()
    expect(['downloading', 'ready']).toContain(initial.status)
    const ready = await waitForState(service, (state) => state.status === 'ready')

    expect(ready).toMatchObject({
      status: 'ready',
      currentVersion: '0.1.0',
      latestVersion: '0.2.0',
      releaseName: '未白 v0.2.0',
      releaseUrl: 'https://github.com/dwinidk/weibai-local/releases/tag/v0.2.0',
      assetName: 'Weibai-portable.exe',
      assetSize: bytes.byteLength,
      downloadedBytes: bytes.byteLength,
      progress: 100,
      error: null,
      errorStage: null,
      errorKind: null,
      installMode: 'portable',
      canCheck: false,
      canInstall: true
    })
    expect(ready.releaseNotes).toContain('自动更新')
    expect(feed.metadataRequests()).toBe(1)
    expect(feed.assetRequests()).toBe(1)
    const downloaded = await readFile(join(dir, 'updates', 'weibai-0.2.0-win-x64-portable.exe'))
    expect(downloaded).toEqual(bytes)
  })

  it('当前版本等于或高于最新正式版时保持 up-to-date，不下载文件', async () => {
    const dir = await tempDir()
    const bytes = Buffer.from('binary')
    const feed = createFeed('0.2.0', bytes)
    const same = createService(dir, { currentVersion: '0.2.0', fetchImpl: feed.fetchImpl })
    const upToDate = await same.checkForUpdates()
    expect(upToDate).toMatchObject({
      status: 'up-to-date',
      currentVersion: '0.2.0',
      latestVersion: '0.2.0',
      canInstall: false,
      downloadedBytes: 0,
      progress: null
    })
    expect(upToDate.checkedAt).toEqual(expect.any(Number))
    expect(feed.assetRequests()).toBe(0)

    const newer = createService(dir, { currentVersion: '0.3.0', fetchImpl: feed.fetchImpl })
    expect((await newer.checkForUpdates()).status).toBe('up-to-date')
    expect(feed.assetRequests()).toBe(0)
  })

  it('开发模式只报告新版本并给出说明，不自动下载或安装', async () => {
    const dir = await tempDir()
    const feed = createFeed('0.2.0', Buffer.from('binary'))
    const service = createService(dir, {
      fetchImpl: feed.fetchImpl,
      target: {
        mode: 'development',
        targetPath: null,
        hint: '开发模式不会自动替换程序'
      }
    })
    const state = await service.checkForUpdates()
    expect(state).toMatchObject({
      status: 'available',
      latestVersion: '0.2.0',
      installMode: 'development',
      installHint: '开发模式不会自动替换程序',
      canInstall: false
    })
    expect(feed.assetRequests()).toBe(0)
    expect(await service.restartToUpdate()).toMatchObject({ ok: false })
  })

  it('检查失败后保留错误阶段并可再次检查恢复', async () => {
    const dir = await tempDir()
    const feed = createFeed('0.2.0', Buffer.from('binary'))
    feed.setMetadataStatus(503)
    const service = createService(dir, {
      currentVersion: '0.2.0',
      fetchImpl: feed.fetchImpl
    })

    const failed = await service.checkForUpdates()
    expect(failed).toMatchObject({
      status: 'error',
      errorStage: 'check',
      errorKind: 'http',
      canCheck: true,
      canInstall: false
    })
    expect(failed.error).toContain('GitHub 服务暂时不可用')

    feed.setMetadataStatus(200)
    const recovered = await service.checkForUpdates()
    expect(recovered).toMatchObject({ status: 'up-to-date', error: null, errorStage: null })
    expect(feed.metadataRequests()).toBe(2)
  })

  it('下载失败后可通过 retryDownload 重试并完成', async () => {
    const dir = await tempDir()
    const bytes = Buffer.from('retry-download-binary')
    const feed = createFeed('0.2.0', bytes)
    feed.setAssetStatus(500)
    const service = createService(dir, { fetchImpl: feed.fetchImpl })

    await service.checkForUpdates()
    const failed = await waitForState(service, (state) => state.status === 'error')
    expect(failed).toMatchObject({ errorStage: 'download', errorKind: 'http', canCheck: true })
    expect(failed.error).toContain('下载更新失败（HTTP 500）')
    expect(failed.latestVersion).toBe('0.2.0')

    feed.setAssetStatus(200)
    const retry = await service.retryDownload()
    expect(['downloading', 'ready']).toContain(retry.status)
    const ready = await waitForState(service, (state) => state.status === 'ready')
    expect(ready.error).toBeNull()
    expect(ready.errorKind).toBeNull()
    expect(ready.progress).toBe(100)
    expect(feed.metadataRequests()).toBe(1)
    expect(feed.assetRequests()).toBe(2)
  })

  it('重启后复用已校验的缓存更新包，不重复下载', async () => {
    const dir = await tempDir()
    const bytes = Buffer.from('cached-update-package')
    const firstFeed = createFeed('0.2.0', bytes)
    const first = createService(dir, { fetchImpl: firstFeed.fetchImpl })
    await first.checkForUpdates()
    await waitForState(first, (state) => state.status === 'ready')
    expect(firstFeed.assetRequests()).toBe(1)
    first.dispose()

    const secondFeed = createFeed('0.2.0', bytes)
    secondFeed.setAssetStatus(500)
    const second = createService(dir, { fetchImpl: secondFeed.fetchImpl })
    await second.checkForUpdates()
    const ready = await waitForState(second, (state) => state.status === 'ready')
    expect(ready.progress).toBe(100)
    expect(secondFeed.assetRequests()).toBe(0)
  })

  it('笔记未保存时中止重启；保存就绪后准备替换、进入 installing 并退出重启', async () => {
    const dir = await tempDir()
    const bytes = Buffer.from('ready-update-package')
    const feed = createFeed('0.2.0', bytes)
    let guardOk = false
    const prepareSwapImpl = vi.fn(async (_options: PreparePortableSwapOptions) => ({
      helperPath: 'helper.ps1',
      launcherPath: 'launch-update.vbs',
      stagedPath: 'staged.exe',
      backupPath: 'backup.exe',
      logPath: 'apply-update.log',
      launchLogPath: 'launch-update.log'
    }))
    const quit = vi.fn()
    const service = createService(dir, {
      fetchImpl: feed.fetchImpl,
      prepareSwapImpl,
      quit,
      beforeInstall: async () =>
        guardOk ? { ok: true } : { ok: false, message: '笔记还有未保存的修改' }
    })

    expect(await service.restartToUpdate()).toMatchObject({ ok: false })
    await service.checkForUpdates()
    const ready = await waitForState(service, (state) => state.status === 'ready')
    expect(ready.canInstall).toBe(true)

    const blocked = await service.restartToUpdate()
    expect(blocked).toEqual({ ok: false, message: '笔记还有未保存的修改' })
    expect(prepareSwapImpl).not.toHaveBeenCalled()
    expect(quit).not.toHaveBeenCalled()
    expect(service.getState().status).toBe('ready')

    guardOk = true
    const started = await service.restartToUpdate()
    expect(started).toEqual({ ok: true })
    expect(service.getState().status).toBe('installing')
    expect(prepareSwapImpl).toHaveBeenCalledTimes(1)
    expect(prepareSwapImpl.mock.calls[0]?.[0]).toMatchObject({
      targetPath: 'C:\\Users\\me\\AppData\\Local\\Programs\\weibai\\未白-portable.exe',
      downloadedPath: join(dir, 'updates', 'weibai-0.2.0-win-x64-portable.exe'),
      expectedSha256: sha256(bytes),
      version: '0.2.0',
      fromVersion: '0.1.0',
      updatesDir: join(dir, 'updates')
    })
    expect(quit).not.toHaveBeenCalled()
    await delay(220)
    expect(quit).toHaveBeenCalledTimes(1)
  })

  it('替换进程准备失败时回到可重试状态，不退出应用', async () => {
    const dir = await tempDir()
    const feed = createFeed('0.2.0', Buffer.from('binary'))
    const quit = vi.fn()
    const service = createService(dir, {
      fetchImpl: feed.fetchImpl,
      quit,
      prepareSwapImpl: async () => {
        throw new Error('安装目录不可写')
      }
    })
    await service.checkForUpdates()
    await waitForState(service, (state) => state.status === 'ready')
    expect(await service.restartToUpdate()).toEqual({ ok: false, message: '安装目录不可写' })
    expect(service.getState().status).toBe('ready')
    await delay(200)
    expect(quit).not.toHaveBeenCalled()
  })

  it('start 会按配置延迟自动检查；已 ready 时不重复检查', async () => {
    const dir = await tempDir()
    const feed = createFeed('0.2.0', Buffer.from('binary'))
    const service = createService(dir, {
      currentVersion: '0.2.0',
      fetchImpl: feed.fetchImpl,
      autoCheckDelayMs: 10,
      autoCheckIntervalMs: 0
    })
    service.start()
    await waitForState(service, (state) => state.status === 'up-to-date')
    expect(feed.metadataRequests()).toBe(1)

    const secondFeed = createFeed('0.3.0', Buffer.from('new-binary'))
    const readyService = createService(await tempDir(), {
      fetchImpl: secondFeed.fetchImpl,
      autoCheckDelayMs: 10,
      autoCheckIntervalMs: 0
    })
    readyService.start()
    await waitForState(readyService, (state) => state.status === 'ready')
    await readyService.checkForUpdates()
    expect(secondFeed.metadataRequests()).toBe(1)
  })

  it('justUpdatedFrom 会原样进入初始状态供界面展示', () => {
    const service = createService('C:\\not-used', { justUpdatedFrom: '0.1.0' })
    expect(service.getState().justUpdatedFrom).toBe('0.1.0')
    expect(service.getState().status).toBe('idle')
  })

  it('autoDownload:false 时自动检查只报告 available，用户确认后才开始下载', async () => {
    const dir = await tempDir()
    const bytes = Buffer.from('manual-download-binary')
    const feed = createFeed('0.2.0', bytes)
    const service = createService(dir, { fetchImpl: feed.fetchImpl, autoDownload: false })

    const available = await service.checkForUpdates()
    expect(available).toMatchObject({
      status: 'available',
      currentVersion: '0.1.0',
      latestVersion: '0.2.0',
      progress: null,
      downloadedBytes: 0,
      canCheck: true,
      canInstall: false
    })
    expect(feed.metadataRequests()).toBe(1)
    expect(feed.assetRequests()).toBe(0)

    const started = await service.retryDownload()
    expect(['downloading', 'ready']).toContain(started.status)
    const ready = await waitForState(service, (state) => state.status === 'ready')
    expect(ready).toMatchObject({ progress: 100, canInstall: true, error: null, errorKind: null })
    expect(feed.assetRequests()).toBe(1)
  })

  it('checkIfDue 只在到达下一次检查时间后才联网，可用于恢复/前台补检', async () => {
    const dir = await tempDir()
    let now = 1_000
    const feed = createFeed('0.2.0', Buffer.from('due-binary'))
    const service = createService(dir, {
      currentVersion: '0.2.0',
      fetchImpl: feed.fetchImpl,
      autoCheckDelayMs: 60_000,
      autoCheckIntervalMs: 60_000,
      autoCheckJitter: 0,
      now: () => now
    })
    service.start()
    expect(await service.checkIfDue()).toMatchObject({ status: 'idle' })
    expect(feed.metadataRequests()).toBe(0)

    now += 60_001
    const checked = await service.checkIfDue()
    expect(checked.status).toBe('up-to-date')
    expect(feed.metadataRequests()).toBe(1)

    // 刚检查完，马上再次前台聚焦不会重复请求。
    await service.checkIfDue()
    expect(feed.metadataRequests()).toBe(1)
  })

  it('自动检查失败后按指数退避推迟下一次检查，成功后恢复正常间隔', async () => {
    const dir = await tempDir()
    let now = 0
    const feed = createFeed('0.2.0', Buffer.from('backoff-binary'))
    feed.setMetadataStatus(503)
    const service = createService(dir, {
      currentVersion: '0.2.0',
      fetchImpl: feed.fetchImpl,
      autoCheckDelayMs: 1,
      autoCheckIntervalMs: 1_000,
      autoCheckMaxBackoffMs: 4_000,
      autoCheckJitter: 0,
      now: () => now
    })
    service.start()
    await waitForState(service, (state) => state.status === 'error')
    expect(feed.metadataRequests()).toBe(1)

    // 第一次失败把间隔翻倍为 2s；超过普通 1s 间隔但未到退避期限时不补检。
    now = 1_500
    await service.checkIfDue()
    expect(feed.metadataRequests()).toBe(1)

    feed.setMetadataStatus(200)
    now = 2_001
    const recovered = await service.checkIfDue()
    expect(recovered.status).toBe('up-to-date')
    expect(feed.metadataRequests()).toBe(2)

    // 成功后回到 1s 标准间隔。
    now = 3_002
    await service.checkIfDue()
    expect(feed.metadataRequests()).toBe(3)
  })

  it('下载中途长时间无响应会超时进入可重试错误，而不是让界面永久停在 downloading', async () => {
    const dir = await tempDir()
    const bytes = Buffer.from('stalled-then-recovered-binary')
    const feed = createFeed('0.2.0', bytes)
    let firstAssetAttempt = true
    const fetchImpl: FetchLike = async (url, init) => {
      if (url !== UPDATE_LATEST_METADATA_URL && firstAssetAttempt) {
        firstAssetAttempt = false
        return new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new Uint8Array([1]))
            }
          }),
          { status: 200, headers: { 'content-length': String(bytes.byteLength) } }
        )
      }
      return feed.fetchImpl(url, init)
    }
    const service = createService(dir, {
      currentVersion: '0.1.0',
      fetchImpl,
      downloadIdleTimeoutMs: 25
    })

    await service.checkForUpdates()
    const failed = await waitForState(service, (state) => state.status === 'error')
    expect(failed).toMatchObject({
      errorStage: 'download',
      errorKind: 'timeout',
      canCheck: true,
      canInstall: false
    })
    expect(failed.error).toContain('超时')

    const retry = await service.retryDownload()
    expect(['downloading', 'ready']).toContain(retry.status)
    const ready = await waitForState(service, (state) => state.status === 'ready')
    expect(ready).toMatchObject({ error: null, errorKind: null, progress: 100, canInstall: true })
    expect(firstAssetAttempt).toBe(false)
  })
})
