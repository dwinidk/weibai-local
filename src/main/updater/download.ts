import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, open, readdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { FileHandle } from 'node:fs/promises'
import { compareSemver, normalizeVersion, type UpdateErrorKind } from '../../shared/update'
import type { FetchLike } from './release'

const SHA256_RE = /^[0-9a-f]{64}$/
const MAX_ASSET_BYTES = 1024 * 1024 * 1024
const DEFAULT_DOWNLOAD_IDLE_TIMEOUT_MS = 60_000
const UPDATE_PACKAGE_RE = /^weibai-(.+)-win-x64-portable\.exe$/

export class UpdateDownloadError extends Error {
  readonly kind: UpdateErrorKind

  constructor(message: string, options?: ErrorOptions & { kind?: UpdateErrorKind }) {
    super(message, options)
    this.name = 'UpdateDownloadError'
    this.kind = options?.kind ?? 'unknown'
  }
}

function errorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null
  const code = (error as { code?: unknown }).code
  return typeof code === 'string' ? code : null
}

/** 把网络、磁盘与权限错误归一化为稳定分类，界面据此给恢复建议。 */
export function classifyDownloadFailure(error: unknown): UpdateErrorKind {
  if (error instanceof UpdateDownloadError) return error.kind
  if (error instanceof Error && error.name === 'AbortError') return 'aborted'
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout'
  const code = errorCode(error)
  if (code === 'ENOSPC') return 'disk-full'
  if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') return 'permission'
  if (code === 'EBUSY') return 'busy'
  if (code === 'ETIMEDOUT') return 'timeout'
  if (
    code === 'ECONNRESET' ||
    code === 'ECONNREFUSED' ||
    code === 'ENETUNREACH' ||
    code === 'EHOSTUNREACH' ||
    code === 'ERR_NETWORK'
  ) {
    return 'network'
  }
  return 'unknown'
}

function filesystemDownloadError(error: unknown): UpdateDownloadError | null {
  const kind = classifyDownloadFailure(error)
  if (kind === 'disk-full') {
    return new UpdateDownloadError('磁盘空间不足，无法保存更新包，请清理磁盘后重试', {
      cause: error,
      kind
    })
  }
  if (kind === 'permission') {
    return new UpdateDownloadError('没有写入更新目录的权限，请检查目录权限或安全软件后重试', {
      cause: error,
      kind
    })
  }
  if (kind === 'busy') {
    return new UpdateDownloadError('更新文件正被占用，请关闭占用它的程序后重试', {
      cause: error,
      kind
    })
  }
  return null
}

export interface VerifyFileResult {
  ok: boolean
  reason: 'missing' | 'size' | 'hash' | null
  sha256: string | null
}

async function hashFile(filePath: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk as Buffer)
  }
  return hash.digest('hex')
}

export async function verifyDownloadedFile(
  filePath: string,
  expectedSize: number,
  expectedSha256: string
): Promise<VerifyFileResult> {
  try {
    const info = await stat(filePath)
    if (!info.isFile() || info.size !== expectedSize) {
      return { ok: false, reason: 'size', sha256: null }
    }
  } catch {
    return { ok: false, reason: 'missing', sha256: null }
  }
  const digest = await hashFile(filePath)
  if (digest !== expectedSha256.toLowerCase()) {
    return { ok: false, reason: 'hash', sha256: digest }
  }
  return { ok: true, reason: null, sha256: digest }
}

/**
 * 清理上次异常退出留下的未完成分片；已完成并通过校验的缓存文件不在此列。
 */
export async function cleanupPartialDownloads(updatesDir: string): Promise<number> {
  let entries
  try {
    entries = await readdir(updatesDir, { withFileTypes: true })
  } catch {
    return 0
  }
  let removed = 0
  for (const entry of entries) {
    if (!entry.isFile()) continue
    if (!entry.name.startsWith('weibai-') || !entry.name.includes('.exe.part-')) continue
    try {
      await rm(join(updatesDir, entry.name), { force: true })
      removed += 1
    } catch {
      // 临时文件正被占用时留到下次清理
    }
  }
  return removed
}
/**
 * 升级完成后清理已经安装过或更旧的安装包，保留比当前版本新的完整缓存供离线重试。
 * 不触碰更新辅助脚本和日志，也不删除未完成分片（由 cleanupPartialDownloads 处理）。
 */
export async function cleanupOldUpdatePackages(
  updatesDir: string,
  currentVersion: string
): Promise<number> {
  const current = normalizeVersion(currentVersion)
  if (!current) return 0
  let entries
  try {
    entries = await readdir(updatesDir, { withFileTypes: true })
  } catch {
    return 0
  }
  let removed = 0
  for (const entry of entries) {
    if (!entry.isFile()) continue
    const match = UPDATE_PACKAGE_RE.exec(entry.name)
    if (!match) continue
    const version = normalizeVersion(match[1] ?? '')
    if (!version) continue
    const compared = compareSemver(version, current)
    if (compared === null || compared > 0) continue
    try {
      await rm(join(updatesDir, entry.name), { force: true })
      removed += 1
    } catch {
      // 文件被占用时留到下次启动再清理
    }
  }
  return removed
}

export interface DownloadVerifiedFileOptions {
  url: string
  destination: string
  expectedSize: number
  expectedSha256: string
  fetchImpl?: FetchLike
  signal?: AbortSignal
  /** 仅约束等待响应头与相邻响应块之间的静默时间，不是下载总时长。 */
  idleTimeoutMs?: number
  onProgress?: (receivedBytes: number, totalBytes: number) => void
}

export interface DownloadVerifiedFileResult {
  path: string
  size: number
  sha256: string
  reused: boolean
}

function isAbortError(value: unknown): boolean {
  return value instanceof Error && value.name === 'AbortError'
}

export async function downloadVerifiedFile(
  options: DownloadVerifiedFileOptions
): Promise<DownloadVerifiedFileResult> {
  const expectedSha256 = options.expectedSha256.toLowerCase()
  if (!SHA256_RE.test(expectedSha256)) {
    throw new UpdateDownloadError('更新包校验信息无效', { kind: 'invalid' })
  }
  if (
    !Number.isSafeInteger(options.expectedSize) ||
    options.expectedSize <= 0 ||
    options.expectedSize > MAX_ASSET_BYTES
  ) {
    throw new UpdateDownloadError('更新包大小信息无效', { kind: 'invalid' })
  }

  const cached = await verifyDownloadedFile(
    options.destination,
    options.expectedSize,
    expectedSha256
  )
  if (cached.ok) {
    options.onProgress?.(options.expectedSize, options.expectedSize)
    return {
      path: options.destination,
      size: options.expectedSize,
      sha256: expectedSha256,
      reused: true
    }
  }

  const fetchImpl = options.fetchImpl ?? fetch
  await mkdir(dirname(options.destination), { recursive: true })
  const partPath = `${options.destination}.part-${process.pid}-${Date.now().toString(36)}`
  const outerSignal = options.signal
  const controller = new AbortController()
  const abortFromOuter = (): void => controller.abort()
  if (outerSignal?.aborted) controller.abort()
  else outerSignal?.addEventListener('abort', abortFromOuter, { once: true })
  const idleTimeoutMs =
    typeof options.idleTimeoutMs === 'number' && Number.isFinite(options.idleTimeoutMs)
      ? Math.max(10, Math.trunc(options.idleTimeoutMs))
      : DEFAULT_DOWNLOAD_IDLE_TIMEOUT_MS
  // 每次等待响应头或读下一块时重新计时；慢但持续有数据的下载不会因总时长被误杀。
  const awaitWithIdleTimeout = <T>(promise: Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      let settled = false
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        controller.abort()
        reject(
          new UpdateDownloadError('下载更新超时，连接长时间没有响应，请检查网络后重试', {
            kind: 'timeout'
          })
        )
      }, idleTimeoutMs)
      timer.unref?.()
      promise.then(
        (value) => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          resolve(value)
        },
        (error) => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          reject(error)
        }
      )
    })
  let handle: FileHandle | null = null
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null

  try {
    if (outerSignal?.aborted) {
      throw new UpdateDownloadError('更新下载已取消', { kind: 'aborted' })
    }
    let response: Response
    try {
      response = await awaitWithIdleTimeout(
        Promise.resolve(
          fetchImpl(options.url, {
            method: 'GET',
            redirect: 'follow',
            headers: {
              Accept: 'application/octet-stream',
              'User-Agent': 'WeibaiLocal-Updater'
            },
            signal: controller.signal
          })
        )
      )
    } catch (err) {
      if (err instanceof UpdateDownloadError) throw err
      if (isAbortError(err) || outerSignal?.aborted || controller.signal.aborted) {
        throw new UpdateDownloadError('更新下载已取消', { cause: err, kind: 'aborted' })
      }
      throw new UpdateDownloadError('无法连接 GitHub 下载更新包，请检查网络后重试', {
        cause: err,
        kind: 'network'
      })
    }

    if (!response.ok) {
      if (response.status === 404) {
        throw new UpdateDownloadError('GitHub 上找不到更新包，可能发布已被撤回', { kind: 'http' })
      }
      if (response.status === 403 || response.status === 429) {
        throw new UpdateDownloadError('GitHub 暂时限制了下载，请稍后再试', { kind: 'http' })
      }
      throw new UpdateDownloadError(`下载更新失败（HTTP ${response.status}）`, { kind: 'http' })
    }

    const headerSize = Number(response.headers.get('content-length'))
    if (Number.isFinite(headerSize) && headerSize > 0 && headerSize !== options.expectedSize) {
      throw new UpdateDownloadError('更新包大小与发布清单不一致，已停止下载', { kind: 'invalid' })
    }

    const body = response.body
    if (!body) {
      throw new UpdateDownloadError('GitHub 返回了空的更新包', { kind: 'invalid' })
    }

    handle = await open(partPath, 'w')
    const hash = createHash('sha256')
    let received = 0
    reader = body.getReader()
    while (true) {
      const { done, value } = await awaitWithIdleTimeout(reader.read())
      if (done) break
      if (!value || value.byteLength === 0) continue
      received += value.byteLength
      if (received > options.expectedSize) {
        try {
          await reader.cancel()
        } catch {
          // 取消失败不影响后面的错误处理
        }
        throw new UpdateDownloadError('更新包大小与发布清单不一致，已停止下载', { kind: 'invalid' })
      }
      hash.update(value)
      await handle.write(value)
      options.onProgress?.(received, options.expectedSize)
    }

    await handle.sync()
    await handle.close()
    handle = null

    if (received !== options.expectedSize) {
      throw new UpdateDownloadError(
        `更新包不完整（应为 ${options.expectedSize} 字节，实际收到 ${received} 字节）`,
        { kind: 'invalid' }
      )
    }
    const digest = hash.digest('hex')
    if (digest !== expectedSha256) {
      throw new UpdateDownloadError('更新包 SHA-256 校验失败，文件可能不完整或已被篡改', {
        kind: 'checksum'
      })
    }

    await rm(options.destination, { force: true })
    await rename(partPath, options.destination)
    options.onProgress?.(options.expectedSize, options.expectedSize)
    return {
      path: options.destination,
      size: options.expectedSize,
      sha256: digest,
      reused: false
    }
  } catch (err) {
    if (handle) {
      try {
        await handle.close()
      } catch {
        // ignore close errors while cleaning up
      }
    }
    void reader?.cancel().catch(() => undefined)
    await rm(partPath, { force: true }).catch(() => undefined)
    if (err instanceof UpdateDownloadError) throw err
    if (isAbortError(err) || outerSignal?.aborted || controller.signal.aborted) {
      throw new UpdateDownloadError('更新下载已取消', { cause: err, kind: 'aborted' })
    }
    const filesystemFailure = filesystemDownloadError(err)
    if (filesystemFailure) throw filesystemFailure
    throw new UpdateDownloadError('下载更新包时发生错误，请检查磁盘空间后重试', {
      cause: err,
      kind: 'unknown'
    })
  } finally {
    outerSignal?.removeEventListener('abort', abortFromOuter)
  }
}