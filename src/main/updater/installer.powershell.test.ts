import { spawn } from 'node:child_process'
import { access, copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApplyUpdateScript } from './installer'

const dirs: string[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-update-pwsh-'))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }))
  )
})

function runHelper(args: string[]): Promise<number | null> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', args[0]!, ...args.slice(1)],
      { windowsHide: true, stdio: 'ignore' }
    )
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error('等待 PowerShell 更新脚本超时'))
    }, 20_000)
    child.once('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
    child.once('exit', (code) => {
      clearTimeout(timer)
      resolve(code)
    })
  })
}

describe.skipIf(process.platform !== 'win32')('apply-update.ps1（真实 Windows PowerShell）', () => {
  it('等待旧进程退出后替换文件、启动新程序并保留可回滚备份', async () => {
    const dir = await tempDir()
    const target = join(dir, 'target.exe')
    const staged = `${target}.update.new`
    const backup = `${target}.bak`
    const helper = join(dir, 'apply-update.ps1')
    const log = join(dir, 'apply-update.log')
    const system32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')

    await copyFile(join(system32, 'whoami.exe'), target)
    await copyFile(join(system32, 'where.exe'), staged)
    await writeFile(helper, buildApplyUpdateScript(), 'utf8')

    const shortLived = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 120)'], {
      stdio: 'ignore'
    })
    const code = await runHelper([
      helper,
      '-WaitPid',
      String(shortLived.pid),
      '-Target',
      target,
      '-Staged',
      staged,
      '-Backup',
      backup,
      '-LogPath',
      log,
      '-LaunchArgs',
      '--weibai-updated-from=0.1.0'
    ])
    expect(code).toBe(0)
    expect(await readFile(target)).toEqual(await readFile(join(system32, 'where.exe')))
    expect(await readFile(backup)).toEqual(await readFile(join(system32, 'whoami.exe')))
    await expect(access(staged)).rejects.toMatchObject({ code: 'ENOENT' })
    const logText = await readFile(log, 'utf8')
    expect(logText).toContain('target replaced')
    expect(logText).toContain('new version launched')
  }, 15_000)

  it('新程序无法启动时恢复旧文件', async () => {
    const dir = await tempDir()
    const target = join(dir, 'target.exe')
    const staged = `${target}.update.new`
    const backup = `${target}.bak`
    const helper = join(dir, 'apply-update.ps1')
    const log = join(dir, 'apply-update.log')
    const system32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')

    await copyFile(join(system32, 'whoami.exe'), target)
    await writeFile(staged, 'not-a-valid-win32-executable', 'utf8')
    await writeFile(helper, buildApplyUpdateScript(), 'utf8')

    const code = await runHelper([
      helper,
      '-WaitPid',
      '2147483646',
      '-Target',
      target,
      '-Staged',
      staged,
      '-Backup',
      backup,
      '-LogPath',
      log
    ])
    expect(code).toBe(0)
    expect(await readFile(target)).toEqual(await readFile(join(system32, 'whoami.exe')))
    await expect(access(staged)).rejects.toMatchObject({ code: 'ENOENT' })
    const logText = await readFile(log, 'utf8')
    expect(logText).toContain('launch failed')
    expect(logText).toContain('rolled back to previous version')
  }, 15_000)

  it('替换前等待便携外层启动器退出，并在取消标记存在时放弃替换', async () => {
    const dir = await tempDir()
    const target = join(dir, 'target.exe')
    const staged = `${target}.update.new`
    const backup = `${target}.bak`
    const helper = join(dir, 'apply-update.ps1')
    const log = join(dir, 'apply-update.log')
    const system32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32')

    await copyFile(join(system32, 'whoami.exe'), target)
    await copyFile(join(system32, 'where.exe'), staged)
    await writeFile(helper, buildApplyUpdateScript(), 'utf8')

    const shortLived = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 80)'], { stdio: 'ignore' })
    const launcher = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 650)'], { stdio: 'ignore' })
    const startedAt = Date.now()
    const code = await runHelper([
      helper,
      '-WaitPid',
      String(shortLived.pid),
      '-LauncherPid',
      String(launcher.pid),
      '-Target',
      target,
      '-Staged',
      staged,
      '-Backup',
      backup,
      '-LogPath',
      log
    ])
    const elapsed = Date.now() - startedAt
    expect(code).toBe(0)
    expect(elapsed).toBeGreaterThanOrEqual(850)
    expect(await readFile(target)).toEqual(await readFile(join(system32, 'where.exe')))
    expect(await readFile(log, 'utf8')).toContain('waiting for launcher pid')

    // 外部取消标记存在时，脚本应在等待旧进程前就退出，且 finally 清理暂存文件
    const abortDir = await tempDir()
    const abortTarget = join(abortDir, 'target.exe')
    const abortStaged = `${abortTarget}.update.new`
    const abortHelper = join(abortDir, 'apply-update.ps1')
    const abortLog = join(abortDir, 'apply-update.log')
    const abortBackup = abortTarget + '.bak'
    const abortFile = join(abortDir, 'apply-update.abort')
    await copyFile(join(system32, 'whoami.exe'), abortTarget)
    await copyFile(join(system32, 'where.exe'), abortStaged)
    await writeFile(abortHelper, buildApplyUpdateScript(), 'utf8')
    await writeFile(abortFile, 'aborted', 'utf8')
    const abortCode = await runHelper([
      abortHelper,
      '-WaitPid',
      '2147483646',
      '-Target',
      abortTarget,
      '-Backup',
      abortBackup,
      '-Staged',
      abortStaged,
      '-AbortFile',
      abortFile,
      '-LogPath',
      abortLog
    ])
    expect(abortCode).toBe(0)
    expect(await readFile(abortTarget)).toEqual(await readFile(join(system32, 'whoami.exe')))
    await expect(access(abortStaged)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(await readFile(abortLog, 'utf8')).toContain('update cancelled before waiting')
  }, 15_000)
})