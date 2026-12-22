import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, open, readdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { FileHandle } from 'node:fs/promises'
import type { FetchLike } from './release'

const SHA256_RE = /^[0-9a-f]{64}$/
const MAX_ASSET_BYTES = 1024 * 1024 * 1024

export class UpdateDownloadError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'UpdateDownloadError'
  }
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
export interface DownloadVerifiedFileOptions {
  url: string
  destination: string
  expectedSize: number
  expectedSha256: string
  fetchImpl?: FetchLike
  signal?: AbortSignal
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
    throw new UpdateDownloadError('更新包校验信息无效')
  }
  if (
    !Number.isSafeInteger(options.expectedSize) ||
    options.expectedSize <= 0 ||
    options.expectedSize > MAX_ASSET_BYTES
  ) {
    throw new UpdateDownloadError('更新包大小信息无效')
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
  let handle: FileHandle | null = null

  try {
    let response: Response
    try {
      response = await fetchImpl(options.url, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: 'application/octet-stream',
          'User-Agent': 'WeibaiLocal-Updater'
        },
        signal: options.signal
      })
    } catch (err) {
      if (isAbortError(err) || options.signal?.aborted) {
        throw new UpdateDownloadError('更新下载已取消', { cause: err })
      }
      throw new UpdateDownloadError('无法连接 GitHub 下载更新包，请检查网络后重试', {
        cause: err
      })
    }

    if (!response.ok) {
      if (response.status === 404) {
        throw new UpdateDownloadError('GitHub 上找不到更新包，可能发布已被撤回')
      }
      if (response.status === 403 || response.status === 429) {
        throw new UpdateDownloadError('GitHub 暂时限制了下载，请稍后再试')
      }
      throw new UpdateDownloadError(`下载更新失败（HTTP ${response.status}）`)
    }

    const headerSize = Number(response.headers.get('content-length'))
    if (Number.isFinite(headerSize) && headerSize > 0 && headerSize !== options.expectedSize) {
      throw new UpdateDownloadError('更新包大小与发布清单不一致，已停止下载')
    }

    const body = response.body
    if (!body) {
      throw new UpdateDownloadError('GitHub 返回了空的更新包')
    }

    handle = await open(partPath, 'w')
    const hash = createHash('sha256')
    let received = 0
    const reader = body.getReader()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.byteLength === 0) continue
      received += value.byteLength
      if (received > options.expectedSize) {
        try {
          await reader.cancel()
        } catch {
          // 取消失败不影响后面的错误处理
        }
        throw new UpdateDownloadError('更新包大小与发布清单不一致，已停止下载')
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
        `更新包不完整（应为 ${options.expectedSize} 字节，实际收到 ${received} 字节）`
      )
    }
    const digest = hash.digest('hex')
    if (digest !== expectedSha256) {
      throw new UpdateDownloadError('更新包 SHA-256 校验失败，文件可能不完整或已被篡改')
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
    await rm(partPath, { force: true }).catch(() => undefined)
    if (err instanceof UpdateDownloadError) throw err
    if (isAbortError(err) || options.signal?.aborted) {
      throw new UpdateDownloadError('更新下载已取消', { cause: err })
    }
    throw new UpdateDownloadError('下载更新包时发生错误，请检查磁盘空间后重试', {
      cause: err
    })
  }
}