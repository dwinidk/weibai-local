import { describe, expect, it } from 'vitest'
import {
  UPDATE_ARG_PREFIX,
  UPDATE_LATEST_METADATA_URL,
  compareSemver,
  isNewerVersion,
  normalizeVersion,
  parseSemver,
  parseUpdatedFromArg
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