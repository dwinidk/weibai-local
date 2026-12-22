import { describe, expect, it } from 'vitest'
import type { FetchLike } from './release'
import {
  UpdateFailure,
  fetchLatestRelease,
  parseLatestReleaseMetadata,
  updateErrorMessage
} from './release'

const SHA = 'a'.repeat(64)

function validMetadata(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    version: '0.2.0',
    tag: 'v0.2.0',
    title: '未白 v0.2.0',
    publishedAt: '2026-12-22T08:00:00.000Z',
    notes: '本次更新\n- 支持从 GitHub 自动更新',
    assets: {
      'windows-x64-portable': {
        name: 'Weibai-portable.exe',
        size: 123456,
        sha256: SHA
      }
    },
    ...overrides
  }
}

describe('parseLatestReleaseMetadata', () => {
  it('解析合法清单并生成受信任的 GitHub 下载地址', () => {
    const release = parseLatestReleaseMetadata(
      validMetadata({
        assets: {
          'windows-x64-portable': {
            name: '未白-portable.exe',
            size: 123456,
            sha256: SHA.toUpperCase()
          }
        }
      })
    )
    expect(release).toMatchObject({
      version: '0.2.0',
      tag: 'v0.2.0',
      title: '未白 v0.2.0',
      notes: '本次更新\n- 支持从 GitHub 自动更新',
      asset: { name: '未白-portable.exe', size: 123456, sha256: SHA },
      releaseUrl: 'https://github.com/dwinidk/weibai-local/releases/tag/v0.2.0',
      downloadUrl:
        'https://github.com/dwinidk/weibai-local/releases/download/v0.2.0/%E6%9C%AA%E7%99%BD-portable.exe'
    })
    expect(release.publishedAt).toBe(Date.parse('2026-12-22T08:00:00.000Z'))
  })

  it.each([
    ['不是对象', null, '更新清单格式不正确'],
    ['schema 不支持', validMetadata({ schemaVersion: 2 }), '更新清单版本不受支持'],
    ['版本号非法', validMetadata({ version: 'latest' }), '版本号无效'],
    ['标签非法', validMetadata({ tag: '../escape' }), '标签无效'],
    ['标签与版本不一致', validMetadata({ tag: 'v0.3.0' }), '版本号与标签不一致'],
    ['缺少当前平台安装包', validMetadata({ assets: {} }), '没有适用于当前系统的安装包'],
    [
      '文件名带路径',
      validMetadata({
        assets: { 'windows-x64-portable': { name: '../evil.exe', size: 1, sha256: SHA } }
      }),
      '安装包名称无效'
    ],
    [
      '不是 exe',
      validMetadata({
        assets: { 'windows-x64-portable': { name: 'update.zip', size: 1, sha256: SHA } }
      }),
      '安装包名称无效'
    ],
    [
      '大小非法',
      validMetadata({
        assets: { 'windows-x64-portable': { name: 'Weibai.exe', size: 0, sha256: SHA } }
      }),
      '安装包大小无效'
    ],
    [
      '哈希非法',
      validMetadata({
        assets: { 'windows-x64-portable': { name: 'Weibai.exe', size: 10, sha256: 'xyz' } }
      }),
      '校验值无效'
    ]
  ])('%s 被拒绝', (_label, input, message) => {
    expect(() => parseLatestReleaseMetadata(input)).toThrow(message)
  })

  it('允许 tag 省略 v 前缀', () => {
    const release = parseLatestReleaseMetadata(
      validMetadata({
        tag: '0.2.0',
        assets: {
          'windows-x64-portable': { name: 'Weibai.exe', size: 10, sha256: SHA }
        }
      })
    )
    expect(release.tag).toBe('0.2.0')
  })
})

describe('fetchLatestRelease', () => {
  it('向固定 GitHub Releases 地址发起请求并解析响应', async () => {
    let seenUrl = ''
    let seenInit: RequestInit | undefined
    const fetchImpl: FetchLike = async (url, init) => {
      seenUrl = url
      seenInit = init
      return new Response(JSON.stringify(validMetadata()), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    }
    const release = await fetchLatestRelease({
      fetchImpl,
      metadataUrl: 'https://example.test/latest.json',
      userAgent: 'WeibaiLocal/0.1.0'
    })
    expect(seenUrl).toBe('https://example.test/latest.json')
    expect(seenInit?.method).toBe('GET')
    expect(seenInit?.redirect).toBe('follow')
    expect((seenInit?.headers as Record<string, string>)['User-Agent']).toBe(
      'WeibaiLocal/0.1.0'
    )
    expect(release.version).toBe('0.2.0')
  })

  it.each([
    [404, '还没有可用的正式版本'],
    [403, '暂时限制了访问'],
    [429, '暂时限制了访问'],
    [502, 'GitHub 服务暂时不可用']
  ])('HTTP %i 转为可读错误', async (status, expected) => {
    const fetchImpl: FetchLike = async () => new Response('error', { status })
    await expect(fetchLatestRelease({ fetchImpl })).rejects.toThrow(expected)
  })

  it('网络失败、非 JSON 与格式错误都不会返回可安装更新', async () => {
    const offline: FetchLike = async () => {
      throw new TypeError('fetch failed')
    }
    await expect(fetchLatestRelease({ fetchImpl: offline })).rejects.toMatchObject({
      kind: 'network',
      message: '无法连接 GitHub，请检查网络后重试'
    })

    const notJson: FetchLike = async () => new Response('<html>oops</html>', { status: 200 })
    await expect(fetchLatestRelease({ fetchImpl: notJson })).rejects.toMatchObject({
      kind: 'invalid',
      message: '更新清单不是有效的 JSON'
    })

    const wrongSchema: FetchLike = async () =>
      new Response(JSON.stringify({ schemaVersion: 99 }), { status: 200 })
    await expect(fetchLatestRelease({ fetchImpl: wrongSchema })).rejects.toBeInstanceOf(
      UpdateFailure
    )
  })

  it('超时会中止请求并报告超时', async () => {
    const hanging: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          { once: true }
        )
      })
    await expect(fetchLatestRelease({ fetchImpl: hanging, timeoutMs: 15 })).rejects.toMatchObject({
      kind: 'timeout',
      message: '连接 GitHub 超时，请稍后重试'
    })
  })

  it('调用方取消时保留 AbortError，供服务静默退出', async () => {
    const controller = new AbortController()
    const hanging: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          { once: true }
        )
      })
    const task = fetchLatestRelease({ fetchImpl: hanging, signal: controller.signal })
    controller.abort()
    await expect(task).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('允许清单里带少量更新说明但拒绝超长响应体', async () => {
    const huge: FetchLike = async () => new Response('x'.repeat(300 * 1024), { status: 200 })
    await expect(fetchLatestRelease({ fetchImpl: huge })).rejects.toThrow('更新清单过大')
  })

  it('错误转换为用户可读文案并保留回退值', () => {
    expect(updateErrorMessage(new UpdateFailure('原因', 'http'), '回退')).toBe('原因')
    expect(updateErrorMessage(new Error('文件不可写'), '回退')).toBe('文件不可写')
    expect(updateErrorMessage(null, '回退')).toBe('回退')
  })
})