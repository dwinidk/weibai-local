import { describe, expect, it } from 'vitest'
import {
  UPDATE_ARG_PREFIX,
  UPDATE_LATEST_METADATA_URL,
  compareSemver,
  isNewerVersion,
  normalizeVersion,
  parseSemver,
  parseUpdatedFromArg,
  presentUpdateState,
  type UpdateState
} from './update'

describe('semver helpers', () => {
  it('解析并归一化版本号', () => {
    expect(normalizeVersion('v0.2.0')).toBe('0.2.0')
    expect(normalizeVersion(' 1.2.3-beta.1+build.7 ')).toBe('1.2.3-beta.1')
    expect(parseSemver('1.2.3')).toMatchObject({
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: []
    })
    expect(normalizeVersion('1.2')).toBeNull()
    expect(normalizeVersion('latest')).toBeNull()
    expect(normalizeVersion('../1.2.3')).toBeNull()
  })

  it('按 semver 比较主版本、次版本、补丁和预发布', () => {
    expect(compareSemver('0.2.0', '0.1.0')).toBeGreaterThan(0)
    expect(compareSemver('1.0.0', '0.99.99')).toBeGreaterThan(0)
    expect(compareSemver('0.2.0', '0.2.0+build.1')).toBe(0)
    expect(compareSemver('0.2.0-beta.2', '0.2.0-beta.10')).toBeLessThan(0)
    expect(compareSemver('0.2.0-beta.1', '0.2.0')).toBeLessThan(0)
    expect(compareSemver('1.0.0-alpha', '1.0.0-beta')).toBeLessThan(0)
    expect(compareSemver('1.0.0-1', '1.0.0-alpha')).toBeLessThan(0)
    expect(compareSemver('bad', '0.1.0')).toBeNull()
  })

  it('只把真正更新的版本视为可用更新', () => {
    expect(isNewerVersion('0.2.0', '0.1.0')).toBe(true)
    expect(isNewerVersion('v0.2.0', '0.2.0')).toBe(false)
    expect(isNewerVersion('0.1.9', '0.1.10')).toBe(false)
    expect(isNewerVersion('invalid', '0.1.0')).toBe(false)
  })

  it('解析更新后启动参数并拒绝伪造值', () => {
    expect(parseUpdatedFromArg([`${UPDATE_ARG_PREFIX}0.1.0`], '0.2.0')).toBe('0.1.0')
    expect(parseUpdatedFromArg([`${UPDATE_ARG_PREFIX}v0.1.0`], '0.2.0-beta.1')).toBe('0.1.0')
    expect(parseUpdatedFromArg([`${UPDATE_ARG_PREFIX}0.2.0`], '0.2.0')).toBeNull()
    expect(parseUpdatedFromArg([`${UPDATE_ARG_PREFIX}0.3.0`], '0.2.0')).toBeNull()
    expect(parseUpdatedFromArg([`${UPDATE_ARG_PREFIX}not-a-version`], '0.2.0')).toBeNull()
    expect(parseUpdatedFromArg([], '0.2.0')).toBeNull()
  })

  it('更新清单地址指向 dwinidk/weibai-local', () => {
    expect(UPDATE_LATEST_METADATA_URL).toBe(
      'https://github.com/dwinidk/weibai-local/releases/latest/download/latest.json'
    )
  })
})
describe('presentUpdateState', () => {
  const base: UpdateState = {
    status: 'idle',
    installMode: 'portable',
    installHint: null,
    currentVersion: '0.9.1',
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
    errorKind: null,
    canCheck: true,
    canInstall: false,
    justUpdatedFrom: null
  }

  it('发现新版、下载中、就绪分别生成可操作的常驻提示', () => {
    const available = presentUpdateState({ ...base, status: 'available', latestVersion: '0.9.2' })
    expect(available).toMatchObject({
      attention: true,
      tone: 'available',
      label: '更新 v0.9.2',
      menuLabel: '发现新版本 · 查看',
      busy: false
    })
    const downloading = presentUpdateState({
      ...base,
      status: 'downloading',
      latestVersion: '0.9.2',
      progress: 42.6
    })
    expect(downloading).toMatchObject({
      attention: true,
      tone: 'progress',
      label: '下载 43%',
      busy: true
    })
    expect(downloading.detail).toContain('v0.9.2')
    const ready = presentUpdateState({ ...base, status: 'ready', latestVersion: '0.9.2' })
    expect(ready).toMatchObject({ attention: true, tone: 'ready', label: '重启更新', busy: false })
  })

  it('下载失败需要提示；自动检查失败保持安静但菜单仍是诚实文案', () => {
    const failedDownload = presentUpdateState({
      ...base,
      status: 'error',
      errorStage: 'download',
      errorKind: 'disk-full',
      error: '磁盘空间不足'
    })
    expect(failedDownload).toMatchObject({
      attention: true,
      tone: 'error',
      label: '下载失败',
      menuLabel: '更新下载失败 · 重试',
      detail: '磁盘空间不足'
    })
    const failedCheck = presentUpdateState({
      ...base,
      status: 'error',
      errorStage: 'check',
      errorKind: 'network',
      error: '无法连接 GitHub'
    })
    expect(failedCheck).toMatchObject({
      attention: false,
      tone: 'error',
      label: '检查失败',
      menuLabel: '检查更新失败 · 重试'
    })
  })

  it('空闲、检查中与已是最新不触发常驻提醒', () => {
    expect(presentUpdateState(null).attention).toBe(false)
    expect(presentUpdateState({ ...base, status: 'checking' })).toMatchObject({
      attention: false,
      busy: true,
      menuLabel: '正在检查更新…'
    })
    expect(presentUpdateState({ ...base, status: 'up-to-date', latestVersion: '0.9.1' })).toMatchObject({
      attention: false,
      tone: 'neutral',
      label: '已是最新',
      busy: false
    })
  })
})
