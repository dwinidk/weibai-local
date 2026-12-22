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