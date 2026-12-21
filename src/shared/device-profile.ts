export interface DeviceProfile {
  readonly cores: number
  readonly memoryGB: number
  /** 低配机器：关闭昂贵的装饰动画与滤镜，降低持续刷新频率。 */
  readonly lowPower: boolean
  /** 主流机器：保留视觉动画，但适当降低 React 帧率并移除高成本 SVG 滤镜。 */
  readonly balanced: boolean
}

/**
 * 只读取浏览器公开的粗略硬件信息，用于自动选择轻量渲染档位。
 * 不写入任何偏好，也不会改变业务判定；对手动改过硬件参数的设备最坏只是保守一点。
 */
export function readDeviceProfile(): DeviceProfile {
  const hasDomWindow = typeof (globalThis as { window?: unknown }).window !== 'undefined'
  if (!hasDomWindow || typeof navigator === 'undefined') {
    return { cores: 8, memoryGB: 8, lowPower: false, balanced: false }
  }
  const cores = Math.max(1, Math.floor(navigator.hardwareConcurrency || 8))
  const rawMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const memoryKnown = typeof rawMemory === 'number' && Number.isFinite(rawMemory) && rawMemory > 0
  const memoryGB = memoryKnown ? rawMemory : 8
  // 浏览器通常把 deviceMemory 上限截到 8GB，所以只把 <=4GB 当作低配信号，
  // 主流档位主要依据逻辑核心数判断，避免 16GB 台式机被误判。
  const lowPower = cores <= 4 || (memoryKnown && rawMemory <= 4)
  const balanced = !lowPower && cores <= 8
  return { cores, memoryGB, lowPower, balanced }
}
