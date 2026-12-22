import { createHash } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  UpdateDownloadError,
  cleanupPartialDownloads,
  downloadVerifiedFile,
  verifyDownloadedFile
} from './download'
import type { FetchLike } from './release'

const dirs: string[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-update-download-'))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

function digest(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex')
}

function responseFor(data: Uint8Array, init: ResponseInit = {}): Response {
  return new Response(data, {
    status: 200,
    ...init,
    headers: { 'content-length': String(data.byteLength), ...(init.headers ?? {}) }
  })
}

describe('downloadVerifiedFile', () => {
  it('流式下载、报告进度并通过 SHA-256 校验', async () => {
    const dir = await tempDir()
    const destination = join(dir, 'nested', 'weibai.exe')
    const bytes = Buffer.alloc(256 * 1024 + 123)
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = index % 251
    const requests: string[] = []
    const progress: Array<[number, number]> = []
    const fetchImpl: FetchLike = async (url) => {
      requests.push(url)
      return responseFor(bytes)
    }

    const result = await downloadVerifiedFile({
      url: 'https://github.com/dwinidk/weibai-local/releases/download/v0.2.0/Weibai-portable.exe',
      destination,
      expectedSize: bytes.byteLength,
      expectedSha256: digest(bytes),
      fetchImpl,
      onProgress: (received, total) => progress.push([received, total])
    })

    expect(result).toMatchObject({
      path: destination,
      size: bytes.byteLength,
      sha256: digest(bytes),
      reused: false
    })
    expect(requests).toHaveLength(1)
    expect(progress.at(-1)).toEqual([bytes.byteLength, bytes.byteLength])
    expect(progress.length).toBeGreaterThan(1)
    expect(await readFile(destination)).toEqual(bytes)
    expect((await readdir(join(dir, 'nested'))).filter((name) => name.includes('.part-'))).toEqual([])
  })

  it('命中完整缓存时直接复用，不重复请求网络', async () => {
    const dir = await tempDir()
    const destination = join(dir, 'weibai.exe')
    const bytes = Buffer.from('cached-update-binary')
    await writeFile(destination, bytes)
    let requests = 0
    const fetchImpl: FetchLike = async () => {
      requests += 1
      return responseFor(Buffer.from('should-not-download'))
    }

    const result = await downloadVerifiedFile({
      url: 'https://example.test/update.exe',
      destination,
      expectedSize: bytes.byteLength,
      expectedSha256: digest(bytes),
      fetchImpl
    })

    expect(result.reused).toBe(true)
    expect(requests).toBe(0)
  })

  it('缓存损坏时会删除旧文件并重新下载', async () => {
    const dir = await tempDir()
    const destination = join(dir, 'weibai.exe')
    const bytes = Buffer.from('fresh-binary')
    await writeFile(destination, 'broken-old-file-with-wrong-size')

    const result = await downloadVerifiedFile({
      url: 'https://example.test/update.exe',
      destination,
      expectedSize: bytes.byteLength,
      expectedSha256: digest(bytes),
      fetchImpl: async () => responseFor(bytes)
    })

    expect(result.reused).toBe(false)
    expect(await readFile(destination)).toEqual(bytes)
  })

  it('哈希不匹配时拒绝落盘并清理临时文件', async () => {
    const dir = await tempDir()
    const destination = join(dir, 'weibai.exe')
    const bytes = Buffer.from('tampered-binary')
    await expect(
      downloadVerifiedFile({
        url: 'https://example.test/update.exe',
        destination,
        expectedSize: bytes.byteLength,
        expectedSha256: '0'.repeat(64),
        fetchImpl: async () => responseFor(bytes)
      })
    ).rejects.toThrow('SHA-256 校验失败')
    await expect(readFile(destination)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readdir(dir)).toEqual([])
  })

  it('响应体比清单短、比清单长或 Content-Length 不符都会失败', async () => {
    const dir = await tempDir()
    const destination = join(dir, 'weibai.exe')
    const bytes = Buffer.from('12345678')

    await expect(
      downloadVerifiedFile({
        url: 'https://example.test/update.exe',
        destination,
        expectedSize: bytes.byteLength + 4,
        expectedSha256: digest(bytes),
        fetchImpl: async () =>
          new Response(bytes, { status: 200 })
      })
    ).rejects.toThrow('更新包不完整')

    await expect(
      downloadVerifiedFile({
        url: 'https://example.test/update.exe',
        destination,
        expectedSize: 4,
        expectedSha256: digest(bytes.subarray(0, 4)),
        fetchImpl: async () => new Response(bytes, { status: 200 })
      })
    ).rejects.toThrow('大小与发布清单不一致')

    await expect(
      downloadVerifiedFile({
        url: 'https://example.test/update.exe',
        destination,
        expectedSize: bytes.byteLength,
        expectedSha256: digest(bytes),
        fetchImpl: async () =>
          new Response(bytes, { status: 200, headers: { 'content-length': '99' } })
      })
    ).rejects.toThrow('大小与发布清单不一致')
    expect(await readdir(dir)).toEqual([])
  })

  it('把 HTTP、网络与取消错误转成可读文案', async () => {
    const destination = join(await tempDir(), 'weibai.exe')
    const base = {
      destination,
      expectedSize: 10,
      expectedSha256: 'a'.repeat(64)
    }
    await expect(
      downloadVerifiedFile({
        ...base,
        url: 'https://example.test/a.exe',
        fetchImpl: async () => new Response('missing', { status: 404 })
      })
    ).rejects.toThrow('找不到更新包')
    await expect(
      downloadVerifiedFile({
        ...base,
        url: 'https://example.test/a.exe',
        fetchImpl: async () => new Response('missing', { status: 404 })
      })
    ).rejects.toBeInstanceOf(UpdateDownloadError)

    await expect(
      downloadVerifiedFile({
        ...base,
        url: 'https://example.test/a.exe',
        fetchImpl: async () => new Response('busy', { status: 429 })
      })
    ).rejects.toThrow('限制了下载')

    await expect(
      downloadVerifiedFile({
        ...base,
        url: 'https://example.test/a.exe',
        fetchImpl: async () => {
          throw new TypeError('network down')
        }
      })
    ).rejects.toThrow('无法连接 GitHub 下载更新包')

    const controller = new AbortController()
    controller.abort()
    await expect(
      downloadVerifiedFile({
        ...base,
        url: 'https://example.test/a.exe',
        signal: controller.signal,
        fetchImpl: async () => {
          throw Object.assign(new Error('aborted'), { name: 'AbortError' })
        }
      })
    ).rejects.toThrow('更新下载已取消')
  })

  it('启动清理只删除未完成分片，保留完整缓存和无关文件', async () => {
    const dir = await tempDir()
    await writeFile(join(dir, 'weibai-0.2.0-win-x64-portable.exe.part-123-abc'), 'partial')
    await writeFile(join(dir, 'weibai-0.2.0-win-x64-portable.exe.part-456-def'), 'partial-2')
    await writeFile(join(dir, 'weibai-0.2.0-win-x64-portable.exe'), 'complete-cache')
    await writeFile(join(dir, 'keep.txt'), 'keep')
    await expect(cleanupPartialDownloads(dir)).resolves.toBe(2)
    expect((await readdir(dir)).sort()).toEqual([
      'keep.txt',
      'weibai-0.2.0-win-x64-portable.exe'
    ])
    await expect(cleanupPartialDownloads(join(dir, 'missing'))).resolves.toBe(0)
  })

  it('校验已有文件的大小与哈希', async () => {
    const dir = await tempDir()
    const file = join(dir, 'cached.exe')
    const bytes = Buffer.from('verified-file')
    await writeFile(file, bytes)
    await expect(verifyDownloadedFile(file, bytes.byteLength, digest(bytes))).resolves.toMatchObject({
      ok: true,
      reason: null
    })
    await expect(verifyDownloadedFile(file, bytes.byteLength + 1, digest(bytes))).resolves.toMatchObject({
      ok: false,
      reason: 'size'
    })
    await expect(verifyDownloadedFile(file, bytes.byteLength, 'f'.repeat(64))).resolves.toMatchObject({
      ok: false,
      reason: 'hash'
    })
    await expect(verifyDownloadedFile(join(dir, 'missing'), 1, digest(bytes))).resolves.toMatchObject({
      ok: false,
      reason: 'missing'
    })
  })
})