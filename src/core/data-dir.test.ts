import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveSharedDataDir } from './data-dir'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

describe('resolveSharedDataDir', () => {
  it('显式配置与环境变量优先', () => {
    expect(resolveSharedDataDir({ dataDir: './custom', env: { WEIBAI_DATA_DIR: './env' } })).toEqual({
      dir: expect.stringContaining('custom'),
      source: 'config'
    })
    expect(resolveSharedDataDir({ env: { WEIBAI_DATA_DIR: './env-data' } })).toEqual({
      dir: expect.stringContaining('env-data'),
      source: 'env'
    })
    expect(resolveSharedDataDir({ env: { TODO_DATA_DIR: './todo-data' } }).source).toBe('env')
  })

  it('Windows 下探测已安装未白数据目录并回退 APPDATA', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-data-dir-'))
    roots.push(root)
    const local = join(root, 'Local')
    const roaming = join(root, 'Roaming')
    const installed = join(local, 'Programs', 'weibai', 'data')
    await mkdir(join(installed, 'notes'), { recursive: true })
    await mkdir(roaming, { recursive: true })
    const env = { LOCALAPPDATA: local, APPDATA: roaming }
    expect(resolveSharedDataDir({ env, platform: 'win32' })).toEqual({
      dir: installed,
      source: 'installed'
    })
    await rm(join(installed, 'notes'), { recursive: true, force: true })
    expect(resolveSharedDataDir({ env, platform: 'win32' })).toEqual({
      dir: join(roaming, 'weibai'),
      source: 'appdata'
    })
  })

  it('优先读取 install-dir.txt 指针，定位 test1 安装空间里的 data', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-data-dir-pointer-'))
    roots.push(root)
    const appData = join(root, 'Roaming')
    const local = join(root, 'Local')
    const installDir = join(root, '未白本地版')
    const installed = join(installDir, 'data')
    await mkdir(join(installed, 'notes'), { recursive: true })
    await mkdir(join(appData, 'weibai'), { recursive: true })
    await writeFile(join(appData, 'weibai', 'install-dir.txt'), '\uFEFF' + installDir, 'utf8')
    const env = { APPDATA: appData, LOCALAPPDATA: local }
    expect(resolveSharedDataDir({ env, platform: 'win32' })).toEqual({
      dir: installed,
      source: 'installed'
    })
    const overrideDir = join(root, 'custom-install')
    await mkdir(join(overrideDir, 'data', 'notes'), { recursive: true })
    expect(resolveSharedDataDir({
      env: { ...env, WEIBAI_INSTALL_DIR: overrideDir },
      platform: 'win32'
    })).toEqual({
      dir: join(overrideDir, 'data'),
      source: 'installed'
    })
  })
})
