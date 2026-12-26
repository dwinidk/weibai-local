import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export type SharedDataDirSource = 'config' | 'env' | 'installed' | 'appdata' | 'home'

export interface SharedDataDirOptions {
  dataDir?: string
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
}

export interface SharedDataDirInfo {
  dir: string
  source: SharedDataDirSource
}

function hasSharedData(dir: string): boolean {
  return (
    existsSync(join(dir, 'todos.json')) ||
    existsSync(join(dir, 'notes')) ||
    existsSync(join(dir, 'notes-config.json'))
  )
}

function installedDataFromPointer(env: NodeJS.ProcessEnv): string | null {
  const appData = env.APPDATA?.trim()
  if (!appData) return null
  try {
    const raw = readFileSync(join(appData, 'weibai', 'install-dir.txt'), 'utf8')
    const installDir = raw.replace(/^\uFEFF/, '').trim()
    return installDir ? join(resolve(installDir), 'data') : null
  } catch {
    return null
  }
}

/**
 * DSH 插件和独立 EXE 共用的数据目录定位规则。
 * 优先显式配置与环境变量，其次探测已安装的未白 EXE 数据目录，最后回退到用户数据目录。
 */
export function resolveSharedDataDir(options: SharedDataDirOptions = {}): SharedDataDirInfo {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const explicit = options.dataDir?.trim()
  if (explicit) return { dir: resolve(explicit), source: 'config' }

  const envDir = env.WEIBAI_DATA_DIR?.trim() || env.TODO_DATA_DIR?.trim()
  if (envDir) return { dir: resolve(envDir), source: 'env' }

  if (platform === 'win32') {
    const installDir = env.WEIBAI_INSTALL_DIR?.trim()
    if (installDir) {
      const installed = join(resolve(installDir), 'data')
      if (hasSharedData(installed)) return { dir: installed, source: 'installed' }
    }
    // 本地版默认安装在 <test1>/未白本地版，deploy-local.ps1 会把安装目录写进
    // APPDATA\weibai\install-dir.txt；DSH 插件通过这个只读指针找到相邻 data。
    const pointerData = installedDataFromPointer(env)
    if (pointerData && hasSharedData(pointerData)) {
      return { dir: pointerData, source: 'installed' }
    }
    // 兼容旧版安装在 %LOCALAPPDATA%\Programs\weibai 的数据目录。
    const localAppData = env.LOCALAPPDATA?.trim()
    if (localAppData) {
      const installed = join(localAppData, 'Programs', 'weibai', 'data')
      if (hasSharedData(installed)) return { dir: installed, source: 'installed' }
    }
    const appData = env.APPDATA?.trim()
    if (appData) return { dir: join(appData, 'weibai'), source: 'appdata' }
  }

  return { dir: join(homedir(), '.weibai', 'data'), source: 'home' }
}
