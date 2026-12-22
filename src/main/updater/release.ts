import {
  UPDATE_ASSET_KEY,
  UPDATE_LATEST_METADATA_URL,
  UPDATE_RELEASES_URL,
  UPDATE_REPOSITORY,
  UPDATE_SCHEMA_VERSION,
  normalizeVersion
} from '../../shared/update'

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export type UpdateFailureKind = 'network' | 'timeout' | 'http' | 'invalid'

export class UpdateFailure extends Error {
  constructor(
    message: string,
    readonly kind: UpdateFailureKind,
    readonly status?: number
  ) {
    super(message)
    this.name = 'UpdateFailure'
  }
}

export interface LatestReleaseAsset {
  name: string
  size: number
  sha256: string
}

export interface LatestRelease {
  version: string
  tag: string
  title: string
  notes: string
  publishedAt: number | null
  releaseUrl: string
  asset: LatestReleaseAsset
  downloadUrl: string
}

export interface FetchLatestReleaseOptions {
  fetchImpl?: FetchLike
  metadataUrl?: string
  userAgent?: string
  signal?: AbortSignal
  timeoutMs?: number
}

const TAG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
const ASSET_NAME_RE = /^[^<>:"/\\|?*\u0000-\u001f]+\.exe$/i
const SHA256_RE = /^[0-9a-f]{64}$/i
const MAX_METADATA_BYTES = 256 * 1024
const MAX_ASSET_BYTES = 1024 * 1024 * 1024
const MAX_NOTES_CHARS = 12_000
const DEFAULT_CHECK_TIMEOUT_MS = 45_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function invalid(message: string): UpdateFailure {
  return new UpdateFailure(message, 'invalid')
}

export function parseLatestReleaseMetadata(value: unknown): LatestRelease {
  if (!isRecord(value)) throw invalid('更新清单格式不正确')
  if (value.schemaVersion !== UPDATE_SCHEMA_VERSION) {
    throw invalid('更新清单版本不受支持，请升级到更新的版本')
  }
  if (typeof value.version !== 'string') throw invalid('更新清单缺少版本号')
  const version = normalizeVersion(value.version)
  if (!version) throw invalid('更新清单中的版本号无效')
  if (typeof value.tag !== 'string' || !TAG_RE.test(value.tag)) {
    throw invalid('更新清单中的标签无效')
  }
  if (value.tag !== version && value.tag !== `v${version}`) {
    throw invalid('更新清单中的版本号与标签不一致')
  }

  const assets = isRecord(value.assets) ? value.assets : null
  const rawAsset = assets && isRecord(assets[UPDATE_ASSET_KEY]) ? assets[UPDATE_ASSET_KEY] : null
  if (!isRecord(rawAsset)) throw invalid('更新清单中没有适用于当前系统的安装包')

  const name = typeof rawAsset.name === 'string' ? rawAsset.name : ''
  if (name.length === 0 || name.length > 200 || !ASSET_NAME_RE.test(name)) {
    throw invalid('更新清单中的安装包名称无效')
  }
  const size = rawAsset.size
  if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0 || size > MAX_ASSET_BYTES) {
    throw invalid('更新清单中的安装包大小无效')
  }
  const sha256 = typeof rawAsset.sha256 === 'string' ? rawAsset.sha256.toLowerCase() : ''
  if (!SHA256_RE.test(sha256)) throw invalid('更新清单中的安装包校验值无效')

  const title =
    typeof value.title === 'string' && value.title.trim()
      ? value.title.trim().slice(0, 120)
      : `未白 v${version}`
  const notes = typeof value.notes === 'string' ? value.notes.trim().slice(0, MAX_NOTES_CHARS) : ''
  let publishedAt: number | null = null
  if (typeof value.publishedAt === 'string') {
    const timestamp = Date.parse(value.publishedAt)
    if (Number.isFinite(timestamp)) publishedAt = timestamp
  }

  const releaseUrl = `${UPDATE_RELEASES_URL}/tag/${encodeURIComponent(value.tag)}`
  const downloadUrl = `https://github.com/${UPDATE_REPOSITORY}/releases/download/${encodeURIComponent(value.tag)}/${encodeURIComponent(name)}`
  return {
    version,
    tag: value.tag,
    title,
    notes,
    publishedAt,
    releaseUrl,
    asset: { name, size, sha256 },
    downloadUrl
  }
}

function httpFailure(status: number): UpdateFailure {
  if (status === 404) return new UpdateFailure('GitHub 上还没有可用的正式版本', 'http', status)
  if (status === 403 || status === 429) {
    return new UpdateFailure('GitHub 暂时限制了访问，请稍后再试', 'http', status)
  }
  if (status >= 500) {
    return new UpdateFailure(`GitHub 服务暂时不可用（HTTP ${status}）`, 'http', status)
  }
  return new UpdateFailure(`检查更新失败（HTTP ${status}）`, 'http', status)
}

export async function fetchLatestRelease(
  options: FetchLatestReleaseOptions = {}
): Promise<LatestRelease> {
  const fetchImpl = options.fetchImpl ?? fetch
  const controller = new AbortController()
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, options.timeoutMs ?? DEFAULT_CHECK_TIMEOUT_MS)
  timeout.unref?.()

  const cancel = (): void => controller.abort()
  if (options.signal?.aborted) cancel()
  else options.signal?.addEventListener('abort', cancel, { once: true })

  const describeTransportError = (err: unknown): never => {
    if (options.signal?.aborted && !timedOut) {
      if (err instanceof Error) throw err
      throw new UpdateFailure('检查更新已取消', 'network')
    }
    if (timedOut) throw new UpdateFailure('连接 GitHub 超时，请稍后重试', 'timeout')
    throw new UpdateFailure('无法连接 GitHub，请检查网络后重试', 'network')
  }

  try {
    let response: Response
    try {
      response = await fetchImpl(options.metadataUrl ?? UPDATE_LATEST_METADATA_URL, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
          'User-Agent': options.userAgent ?? 'WeibaiLocal-Updater'
        },
        signal: controller.signal
      })
    } catch (err) {
      return describeTransportError(err)
    }

    if (!response.ok) throw httpFailure(response.status)

    let text: string
    try {
      text = await response.text()
    } catch (err) {
      return describeTransportError(err)
    }
    if (text.length > MAX_METADATA_BYTES) throw invalid('更新清单过大，已停止检查')
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      throw invalid('更新清单不是有效的 JSON')
    }
    return parseLatestReleaseMetadata(parsed)
  } finally {
    clearTimeout(timeout)
    options.signal?.removeEventListener('abort', cancel)
  }
}

export function updateErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof UpdateFailure) return err.message
  if (err instanceof Error && err.name === 'AbortError') return '操作已取消'
  if (err instanceof Error && err.message) return err.message
  return fallback
}

