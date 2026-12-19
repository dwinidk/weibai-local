import { existsSync } from 'node:fs'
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
    const localAppData = env.LOCALAPPDATA?.trim()
    if (localAppData) {
      const installed = join(localAppData, 'Programs', 'weibai', 'data')
      if (
        existsSync(join(installed, 'todos.json')) ||
        existsSync(join(installed, 'notes')) ||
        existsSync(join(installed, 'notes-config.json'))
      ) {
        return { dir: installed, source: 'installed' }
      }
    }
    const appData = env.APPDATA?.trim()
    if (appData) return { dir: join(appData, 'weibai'), source: 'appdata' }
  }

  return { dir: join(homedir(), '.weibai', 'data'), source: 'home' }
}
