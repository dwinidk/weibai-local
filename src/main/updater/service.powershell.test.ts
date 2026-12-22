import { createHash } from 'node:crypto'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  UPDATE_ASSET_KEY,
  UPDATE_LATEST_METADATA_URL,
  type UpdateState
} from '../../shared/update'
import type { FetchLike } from './release'
import { UpdateService } from './service'

const dirs: string[] = []
const services: UpdateService[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-update-pipeline-'))
  dirs.push(dir)
  return dir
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
    await delay(15)
  }
  throw new Error(`等待状态超时：${JSON.stringify(service.getState())}`)
}

async function waitForFile(path: string, expected: Buffer, timeoutMs = 30_000): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const actual = await readFile(path)
      if (actual.equals(expected)) return
    } catch {
      // 替换窗口期内目标文件可能短暂不存在
    }
    await delay(25)
  }
  throw new Error(`等待文件替换超时：${path}`)
}

async function waitForText(path: string, expected: string, timeoutMs = 30_000): Promise<string> {
  const started = Date.now()
  let last = ''
  while (Date.now() - started < timeoutMs) {
    try {
      last = await readFile(path, 'utf8')
      if (last.includes(expected)) return last
    } catch {
      // 日志文件可能尚未创建
    }
    await delay(30)
  }
  throw new Error(`等待日志内容超时：${expected}\n${last}`)
}

afterEach(async () => {
  for (const service of services.splice(0)) service.dispose()
  await Promise.all(
    dirs.splice(0).map((dir) =>
      rm(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    )
  )
})

describe.skipIf(process.platform !== 'win32')('更新完整管线（真实 PowerShell 替换）', () => {
  it('从模拟 GitHub 下载并校验，再由独立进程替换中文路径程序并启动', async () => {
    const dir = await tempDir()
    const installDir = join(dir, 'install')
    const updatesDir = join(dir, 'updates')
    await mkdir(installDir, { recursive: true })
    await mkdir(updatesDir, { recursive: true })

    const system32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')
    const target = join(installDir, '未白-portable.exe')
    const backup = `${target}.bak`
    await copyFile(join(system32, 'whoami.exe'), target)
    const oldBytes = await readFile(target)
    const newBytes = await readFile(join(system32, 'where.exe'))
    const sha256 = createHash('sha256').update(newBytes).digest('hex')

    const version = '0.2.1'
    const tag = 'v0.2.1'
    const assetName = 'Weibai-portable.exe'
    const metadata = {
      schemaVersion: 1,
      version,
      tag,
      title: `未白 v${version}`,
      publishedAt: '2026-12-22T14:00:00.000Z',
      notes: '本次更新\n- 端到端更新管线测试',
      assets: {
        [UPDATE_ASSET_KEY]: {
          name: assetName,
          size: newBytes.byteLength,
          sha256
        }
      }
    }
    const downloadUrl =
      `https://github.com/dwinidk/weibai-local/releases/download/${tag}/${assetName}`
    let downloadRequests = 0
    const fetchImpl: FetchLike = async (url) => {
      if (url === UPDATE_LATEST_METADATA_URL) {
        return new Response(JSON.stringify(metadata), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
      }
      if (url === downloadUrl) {
        downloadRequests += 1
        return new Response(newBytes, {
          status: 200,
          headers: { 'content-length': String(newBytes.byteLength) }
        })
      }
      return new Response('not found', { status: 404 })
    }

    const quit = vi.fn()
    const service = new UpdateService({
      currentVersion: '0.2.0',
      target: { mode: 'portable', targetPath: target, hint: null },
      updatesDir,
      quit,
      fetchImpl,
      pid: 2147483646
    })
    services.push(service)

    const initial = await service.checkForUpdates()
    expect(['downloading', 'ready']).toContain(initial.status)
    const ready = await waitForState(service, (state) => state.status === 'ready')
    expect(ready).toMatchObject({
      currentVersion: '0.2.0',
      latestVersion: version,
      progress: 100,
      downloadedBytes: newBytes.byteLength,
      canInstall: true
    })
    expect(downloadRequests).toBe(1)
    const downloaded = join(updatesDir, `weibai-${version}-win-x64-portable.exe`)
    expect(await readFile(downloaded)).toEqual(newBytes)

    const restart = await service.restartToUpdate()
    expect(restart).toEqual({ ok: true })
    expect(service.getState().status).toBe('installing')

    await waitForFile(target, newBytes)
    expect(await readFile(backup)).toEqual(oldBytes)
    const log = await waitForText(join(updatesDir, 'apply-update.log'), 'new version launched')
    expect(log).toContain('target replaced')

    await delay(260)
    expect(quit).toHaveBeenCalledTimes(1)
  }, 45_000)

  it('损坏更新包不会进入 ready，也不会准备替换或退出应用', async () => {
    const dir = await tempDir()
    const installDir = join(dir, 'install')
    const updatesDir = join(dir, 'updates')
    await mkdir(installDir, { recursive: true })
    await mkdir(updatesDir, { recursive: true })
    const system32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')
    const target = join(installDir, '未白-portable.exe')
    await copyFile(join(system32, 'whoami.exe'), target)
    const original = await readFile(target)
    const validBytes = await readFile(join(system32, 'where.exe'))
    const corruptedBytes = Buffer.from(validBytes)
    corruptedBytes[0] = (corruptedBytes[0] ?? 0) ^ 0xff

    const metadata = {
      schemaVersion: 1,
      version: '0.2.1',
      tag: 'v0.2.1',
      assets: {
        [UPDATE_ASSET_KEY]: {
          name: 'Weibai-portable.exe',
          size: validBytes.byteLength,
          sha256: createHash('sha256').update(validBytes).digest('hex')
        }
      }
    }
    const fetchImpl: FetchLike = async (url) => {
      if (url === UPDATE_LATEST_METADATA_URL) {
        return new Response(JSON.stringify(metadata), { status: 200 })
      }
      return new Response(corruptedBytes, { status: 200 })
    }
    const quit = vi.fn()
    const service = new UpdateService({
      currentVersion: '0.2.0',
      target: { mode: 'portable', targetPath: target, hint: null },
      updatesDir,
      quit,
      fetchImpl,
      pid: 2147483646
    })
    services.push(service)

    await service.checkForUpdates()
    const failed = await waitForState(service, (state) => state.status === 'error')
    expect(failed).toMatchObject({ errorStage: 'download', canInstall: false })
    expect(failed.error).toContain('SHA-256 校验失败')
    expect(await service.restartToUpdate()).toMatchObject({ ok: false })
    expect(await readFile(target)).toEqual(original)
    await delay(220)
    expect(quit).not.toHaveBeenCalled()
  }, 15_000)
})