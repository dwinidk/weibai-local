import { afterEach, describe, expect, it, vi } from 'vitest'
import { readDeviceProfile } from './device-profile'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readDeviceProfile', () => {
  it('服务端渲染环境默认中性档，不误报低配', () => {
    expect(readDeviceProfile()).toEqual({ cores: 8, memoryGB: 8, lowPower: false, balanced: false })
  })

  it('少量核心或 4GB 内存进入低配档，主流 6-8 核进入平衡档', () => {
    vi.stubGlobal('window', {})
    vi.stubGlobal('navigator', { hardwareConcurrency: 2, deviceMemory: 16 })
    expect(readDeviceProfile()).toMatchObject({ lowPower: true, balanced: false })
    vi.stubGlobal('navigator', { hardwareConcurrency: 6, deviceMemory: 16 })
    expect(readDeviceProfile()).toMatchObject({ lowPower: false, balanced: true })
    vi.stubGlobal('navigator', { hardwareConcurrency: 12, deviceMemory: 4 })
    expect(readDeviceProfile()).toMatchObject({ lowPower: true, balanced: false })
  })

  it('高核数且内存充足保持完整动效档位', () => {
    vi.stubGlobal('window', {})
    vi.stubGlobal('navigator', { hardwareConcurrency: 12, deviceMemory: 16 })
    expect(readDeviceProfile()).toMatchObject({ cores: 12, memoryGB: 16, lowPower: false, balanced: false })
  })
})
