import { app } from 'electron'
import { constants } from 'node:fs'
import { access, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

export type DataDirMode = 'install' | 'dev' | 'fallback' | 'override'

export interface DataDirInfo {
  dir: string
  mode: DataDirMode
}

export async function resolveDataDir(): Promise<DataDirInfo> {
  const override = process.env.TODO_DATA_DIR
  if (override) {
    const dir = resolve(override)
    await mkdir(dir, { recursive: true })
    await access(dir, constants.W_OK)
    return { dir, mode: 'override' }
  }

  // portable 版运行时自解压到临时目录，PORTABLE_EXECUTABLE_DIR 才是用户放置 exe 的目录
  const exeDir = process.env.PORTABLE_EXECUTABLE_DIR ?? dirname(process.execPath)
  const preferred: DataDirInfo = app.isPackaged
    ? { dir: join(exeDir, 'data'), mode: 'install' }
    : { dir: join(app.getPath('appData'), 'weibai-dev'), mode: 'dev' }

  try {
    await mkdir(preferred.dir, { recursive: true })
    await access(preferred.dir, constants.W_OK)
    return preferred
  } catch (err) {
    const fallbackDir = join(app.getPath('appData'), 'weibai')
    await mkdir(fallbackDir, { recursive: true })
    console.warn(`[main] 数据目录不可写（${preferred.dir}），已回退到 ${fallbackDir}`, err)
    return { dir: fallbackDir, mode: 'fallback' }
  }
}