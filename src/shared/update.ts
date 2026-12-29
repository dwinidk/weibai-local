export const UPDATE_SCHEMA_VERSION = 1
export const UPDATE_REPOSITORY = 'dwinidk/weibai-local'
export const UPDATE_RELEASES_URL = `https://github.com/${UPDATE_REPOSITORY}/releases`
export const UPDATE_LATEST_METADATA_URL = `${UPDATE_RELEASES_URL}/latest/download/latest.json`
export const UPDATE_ASSET_KEY = 'windows-x64-portable'
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000
export const UPDATE_INITIAL_DELAY_MS = 2500
export const UPDATE_ARG_PREFIX = '--weibai-updated-from='

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'error'

export type UpdateInstallMode = 'portable' | 'development' | 'unsupported'

export type UpdateErrorStage = 'check' | 'download' | null

/** 稳定的失败分类，供界面选择恢复建议；不把底层原始错误或地址直接带给用户。 */
export type UpdateErrorKind =
  | 'network'
  | 'timeout'
  | 'http'
  | 'invalid'
  | 'disk-full'
  | 'permission'
  | 'busy'
  | 'checksum'
  | 'aborted'
  | 'unknown'

export interface UpdateState {
  status: UpdateStatus
  installMode: UpdateInstallMode
  installHint: string | null
  currentVersion: string
  latestVersion: string | null
  releaseName: string | null
  releaseNotes: string | null
  releaseUrl: string | null
  publishedAt: number | null
  assetName: string | null
  assetSize: number | null
  downloadedBytes: number
  progress: number | null
  checkedAt: number | null
  error: string | null
  errorStage: UpdateErrorStage
  /** 可选失败分类；旧调用方或历史状态可以缺省。 */
  errorKind?: UpdateErrorKind | null
  canCheck: boolean
  canInstall: boolean
  justUpdatedFrom: string | null
}

export interface UpdateRestartResult {
  ok: boolean
  message?: string
}

export interface LatestReleaseAssetMetadata {
  name: string
  size: number
  sha256: string
}

export interface LatestReleaseMetadata {
  schemaVersion: typeof UPDATE_SCHEMA_VERSION
  version: string
  tag: string
  title?: string
  publishedAt?: string
  notes?: string
  assets: Record<string, LatestReleaseAssetMetadata>
}

export interface Semver {
  major: number
  minor: number
  patch: number
  prerelease: string[]
  normalized: string
}

const SEMVER_RE =
  /^v?(\d{1,9})\.(\d{1,9})\.(\d{1,9})(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

export function parseSemver(input: string): Semver | null {
  if (typeof input !== 'string') return null
  const match = SEMVER_RE.exec(input.trim())
  if (!match) return null
  const major = Number(match[1])
  const minor = Number(match[2])
  const patch = Number(match[3])
  if (![major, minor, patch].every(Number.isSafeInteger)) return null
  const prerelease = match[4] ? match[4].split('.') : []
  const normalized = `${major}.${minor}.${patch}${prerelease.length > 0 ? `-${prerelease.join('.')}` : ''}`
  return { major, minor, patch, prerelease, normalized }
}

export function normalizeVersion(input: string): string | null {
  return parseSemver(input)?.normalized ?? null
}

function comparePrerelease(left: string[], right: string[]): number {
  if (left.length === 0 && right.length === 0) return 0
  if (left.length === 0) return 1
  if (right.length === 0) return -1
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const a = left[index]
    const b = right[index]
    if (a === undefined) return -1
    if (b === undefined) return 1
    if (a === b) continue
    const aNumeric = /^\d+$/.test(a)
    const bNumeric = /^\d+$/.test(b)
    if (aNumeric && bNumeric) {
      const aNum = Number(a)
      const bNum = Number(b)
      if (aNum !== bNum) return aNum < bNum ? -1 : 1
      continue
    }
    if (aNumeric !== bNumeric) return aNumeric ? -1 : 1
    return a < b ? -1 : 1
  }
  return 0
}

/** 返回负数表示 left < right，0 相等，正数 left > right；版本无效时返回 null。 */
export function compareSemver(left: string, right: string): number | null {
  const a = parseSemver(left)
  const b = parseSemver(right)
  if (!a || !b) return null
  if (a.major !== b.major) return a.major < b.major ? -1 : 1
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1
  return comparePrerelease(a.prerelease, b.prerelease)
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const compared = compareSemver(candidate, current)
  return compared !== null && compared > 0
}

/** 只接受确实比当前版本更旧的 --weibai-updated-from 参数，避免把任意文本带进界面。 */
export function parseUpdatedFromArg(
  argv: readonly string[],
  currentVersion: string
): string | null {
  const arg = argv.find((value) => value.startsWith(UPDATE_ARG_PREFIX))
  if (!arg) return null
  const from = normalizeVersion(arg.slice(UPDATE_ARG_PREFIX.length))
  const current = normalizeVersion(currentVersion)
  if (!from || !current) return null
  const compared = compareSemver(current, from)
  return compared !== null && compared > 0 ? from : null
}
export type UpdatePresentationTone = 'neutral' | 'available' | 'progress' | 'ready' | 'error'

export interface UpdatePresentation {
  /** 是否值得在常驻位置提示用户；自动检查失败保持安静，避免离线启动时制造红点。 */
  attention: boolean
  tone: UpdatePresentationTone
  /** 顶部常驻更新按钮的短标签。 */
  label: string
  /** 「更多」菜单中的动作文案。 */
  menuLabel: string
  /** 供 title / aria-label / 提示文案使用的说明。 */
  detail: string
  busy: boolean
}

/**
 * 把主进程状态映射为界面可消费的展示模型（借鉴 DeepSeek Harness 的 presentation 分层）。
 * 所有阶段都由这一处决定，避免顶栏、菜单与更新页各自推断导致文案和注意力漂移。
 */
export function presentUpdateState(state: UpdateState | null): UpdatePresentation {
  if (!state) {
    return {
      attention: false,
      tone: 'neutral',
      label: '检查更新',
      menuLabel: '检查更新',
      detail: '正在读取更新状态…',
      busy: false
    }
  }
  const version = state.latestVersion ? `v${state.latestVersion}` : ''
  switch (state.status) {
    case 'checking':
      return {
        attention: false,
        tone: 'progress',
        label: '检查中…',
        menuLabel: '正在检查更新…',
        detail: '正在读取 GitHub 上的最新发布信息。',
        busy: true
      }
    case 'up-to-date':
      return {
        attention: false,
        tone: 'neutral',
        label: '已是最新',
        menuLabel: '检查更新',
        detail: `未白 v${state.currentVersion} 已是最新正式版。`,
        busy: false
      }
    case 'available':
      return {
        attention: true,
        tone: 'available',
        label: state.latestVersion ? `更新 ${version}` : '发现新版',
        menuLabel: '发现新版本 · 查看',
        detail: state.latestVersion
          ? `发现新版本 ${version}，打开更新页确认是否下载。`
          : '发现新版本，打开更新页确认是否下载。',
        busy: false
      }
    case 'downloading': {
      const percent = Math.max(0, Math.min(100, Math.round(state.progress ?? 0)))
      return {
        attention: true,
        tone: 'progress',
        label: `下载 ${percent}%`,
        menuLabel: '正在下载更新',
        detail: state.latestVersion
          ? `正在下载 ${version}（${percent}%），期间可以继续使用未白。`
          : `正在下载更新包（${percent}%）。`,
        busy: true
      }
    }
    case 'ready':
      return {
        attention: true,
        tone: 'ready',
        label: '重启更新',
        menuLabel: '重启并更新',
        detail: state.latestVersion
          ? `${version} 已下载并校验完成，打开更新页确认重启安装。`
          : '更新已下载并校验完成，打开更新页确认重启安装。',
        busy: false
      }
    case 'installing':
      return {
        attention: true,
        tone: 'progress',
        label: '更新中…',
        menuLabel: '正在重启更新…',
        detail: '正在准备重启并替换程序，请不要关闭未白。',
        busy: true
      }
    case 'error': {
      const downloadError = state.errorStage === 'download'
      return {
        attention: downloadError,
        tone: 'error',
        label: downloadError ? '下载失败' : '检查失败',
        menuLabel: downloadError ? '更新下载失败 · 重试' : '检查更新失败 · 重试',
        detail: state.error ?? (downloadError ? '下载更新失败，请重试。' : '检查更新失败，请稍后重试。'),
        busy: false
      }
    }
    case 'idle':
    default:
      return {
        attention: false,
        tone: 'neutral',
        label: '检查更新',
        menuLabel: '检查更新',
        detail: `未白 v${state.currentVersion}：从 GitHub Releases 检查新版本。`,
        busy: false
      }
  }
}
