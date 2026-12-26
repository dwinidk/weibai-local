import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ChildProcess, spawn } from 'node:child_process'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildApplyUpdateScript,
  buildUpdateLauncherScript,
  encodeWscriptSource,
  preparePortableSwap,
  resolveInstallTarget
} from './installer'

const dirs: string[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-update-install-'))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

function sha256(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex')
}

class FakeChild extends EventEmitter {
  unref = vi.fn()
}

function mockSpawn(mode: 'spawn' | 'error' = 'spawn') {
  const calls: Array<{ command: string; args: string[]; options: unknown }> = []
  const children: FakeChild[] = []
  const impl = ((command: string, args: string[], options: unknown) => {
    calls.push({ command, args, options })
    const child = new FakeChild()
    children.push(child)
    queueMicrotask(() => {
      if (mode === 'spawn') child.emit('spawn')
      else child.emit('error', new Error('spawn EACCES'))
    })
    return child as unknown as ChildProcess
  }) as unknown as typeof spawn
  return { impl, calls, children }
}

describe('resolveInstallTarget', () => {
  it('开发模式不提供应用内替换', () => {
    const target = resolveInstallTarget({
      isPackaged: false,
      platform: 'win32',
      execPath: 'C:\\dev\\electron.exe',
      portableExeFile: 'C:\\Users\\me\\未白-portable.exe'
    })
    expect(target.mode).toBe('development')
    expect(target.targetPath).toBeNull()
    expect(target.hint).toContain('GitHub Releases')
  })

  it('Windows 便携版解析到原始 portable exe，而非临时解压目录', () => {
    const target = resolveInstallTarget({
      isPackaged: true,
      platform: 'win32',
      execPath: 'C:\\Users\\me\\AppData\\Local\\Temp\\1a2b\\未白.exe',
      portableExeFile: 'C:\\Users\\me\\AppData\\Local\\Programs\\weibai\\未白-portable.exe'
    })
    expect(target.mode).toBe('portable')
    expect(target.targetPath).toBe('C:\\Users\\me\\AppData\\Local\\Programs\\weibai\\未白-portable.exe')
  })

  it('没有 portable 环境变量或非 Windows 时标记为不支持应用内更新', () => {
    expect(
      resolveInstallTarget({ isPackaged: true, platform: 'win32', execPath: 'C:\\app.exe' }).mode
    ).toBe('unsupported')
    expect(
      resolveInstallTarget({
        isPackaged: true,
        platform: 'win32',
        execPath: 'C:\\app.exe',
        portableExeFile: 'C:\\app\\not-an-exe.txt'
      }).mode
    ).toBe('unsupported')
    expect(
      resolveInstallTarget({
        isPackaged: true,
        platform: 'darwin',
        execPath: '/Applications/Weibai.app'
      }).mode
    ).toBe('unsupported')
  })
})

describe('buildApplyUpdateScript', () => {
  it('生成的 PowerShell 脚本只含 ASCII，并具备等待、替换、启动和回滚步骤', () => {
    const script = buildApplyUpdateScript()
    expect(script).toMatch(/^[\x00-\x7F]*$/)
    expect(script).toContain('Wait-Process -Id $WaitPid')
    expect(script).toContain('helper started run=')
    expect(script).toContain('Wait-Process -Id $LauncherPid')
    expect(script).toContain('Move-Item -LiteralPath $Staged -Destination $Target -Force')
    expect(script).toContain('[System.Diagnostics.Process]::Start($psi)')
    expect(script).toContain('Start-UpdatedProcess -FilePath $Target -Arguments $LaunchArgs')
    expect(script).toContain('rolled back to previous version')
    expect(script).toContain('relaunched existing version after failure')
    expect(script).toContain("Remove-Item -LiteralPath $Staged -Force")
  })
})

describe('WScript launcher', () => {
  it('生成隐藏运行 PowerShell 的 VBScript，并按 UTF-16LE BOM 编码', () => {
    const script = buildUpdateLauncherScript(
      '"C:\\Program Files\\PowerShell.exe" -File "C:\\a\\b.ps1"'
    )
    expect(script).toContain(
      'sh.Run """C:\\Program Files\\PowerShell.exe"" -File ""C:\\a\\b.ps1""", 0, False'
    )
    expect(script).toContain('CreateObject("WScript.Shell")')
    const encoded = encodeWscriptSource(script)
    expect([...encoded.subarray(0, 2)]).toEqual([0xff, 0xfe])
    expect(encoded.subarray(2).toString('utf16le')).toBe(script)
    expect(() => buildUpdateLauncherScript('bad\nline')).toThrow('换行符')
  })
})

describe('preparePortableSwap', () => {
  async function setup(): Promise<{
    dir: string
    targetPath: string
    downloadedPath: string
    updatesDir: string
    bytes: Buffer
  }> {
    const dir = await tempDir()
    const installDir = join(dir, 'install')
    const updatesDir = join(dir, 'updates')
    await writeFile(join(dir, 'placeholder'), '')
    await rm(join(dir, 'placeholder'))
    const targetPath = join(installDir, '未白-portable.exe')
    const downloadedPath = join(updatesDir, 'weibai-0.2.0.exe')
    const bytes = Buffer.from('new-portable-binary')
    const { mkdir } = await import('node:fs/promises')
    await mkdir(installDir, { recursive: true })
    await mkdir(updatesDir, { recursive: true })
    await writeFile(targetPath, 'old-portable-binary')
    await writeFile(downloadedPath, bytes)
    return { dir, targetPath, downloadedPath, updatesDir, bytes }
  }

  it('复制并校验暂存文件后，用独立进程准备替换并保留中文路径参数', async () => {
    const { targetPath, downloadedPath, updatesDir, bytes } = await setup()
    const mock = mockSpawn('spawn')
    const result = await preparePortableSwap({
      targetPath,
      downloadedPath,
      expectedSha256: sha256(bytes),
      version: '0.2.0',
      fromVersion: '0.1.0',
      updatesDir,
      pid: 4321,
      launcherPid: 8765,
      systemRoot: 'C:\\Windows',
      spawnImpl: mock.impl
    })

    expect(await readFile(result.stagedPath)).toEqual(bytes)
    expect(await readFile(targetPath, 'utf8')).toBe('old-portable-binary')
    expect(result.helperPath).toBe(join(updatesDir, 'apply-update.ps1'))
    expect(result.launcherPath).toBe(join(updatesDir, 'launch-update.vbs'))
    expect(result.backupPath).toBe(`${targetPath}.bak`)
    expect(result.logPath).toBe(join(updatesDir, 'apply-update.log'))
    const helper = await readFile(result.helperPath, 'utf8')
    expect(helper).toMatch(/^[\x00-\x7F]*$/)
    const launcherBytes = await readFile(result.launcherPath)
    expect([...launcherBytes.subarray(0, 2)]).toEqual([0xff, 0xfe])
    const launcher = launcherBytes.subarray(2).toString('utf16le')
    expect(launcher).toContain('sh.Run ')
    expect(launcher).toContain('powershell.exe')
    expect(launcher).toContain(result.helperPath)
    expect(launcher).toContain(targetPath)
    expect(launcher).toContain(result.stagedPath)
    expect(launcher).toContain(result.backupPath)
    expect(launcher).toContain('--weibai-updated-from=0.1.0')
    expect(launcher).toContain(result.logPath)
    expect(launcher).toContain('4321')
    expect(launcher).toContain('-LauncherPid 8765')
    expect(launcher).toContain('-RunId')
    expect(launcher).toContain('-AbortFile')

    expect(mock.calls).toHaveLength(1)
    const call = mock.calls[0]!
    expect(call.command).toBe('C:\\Windows\\System32\\wscript.exe')
    expect(call.args).toEqual(['//B', '//Nologo', result.launcherPath])
    expect(call.options).toMatchObject({
      cwd: updatesDir,
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    })
    expect(mock.children[0]!.unref).toHaveBeenCalledTimes(1)
  })

  it('暂存副本哈希不符时中止，不启动替换进程', async () => {
    const { targetPath, downloadedPath, updatesDir } = await setup()
    const mock = mockSpawn('spawn')
    await expect(
      preparePortableSwap({
        targetPath,
        downloadedPath,
        expectedSha256: '0'.repeat(64),
        version: '0.2.0',
        fromVersion: '0.1.0',
        updatesDir,
        spawnImpl: mock.impl
      })
    ).rejects.toThrow('校验失败')
    expect(mock.calls).toHaveLength(0)
    expect(await readdir(join(updatesDir, '..', 'install'))).toEqual(['未白-portable.exe'])
  })

  it('替换进程启动失败时清理暂存文件并报告错误', async () => {
    const { targetPath, downloadedPath, updatesDir, bytes } = await setup()
    const mock = mockSpawn('error')
    await expect(
      preparePortableSwap({
        targetPath,
        downloadedPath,
        expectedSha256: sha256(bytes),
        version: '0.2.0',
        fromVersion: '0.1.0',
        updatesDir,
        spawnImpl: mock.impl
      })
    ).rejects.toThrow('无法启动更新替换进程')
    expect(await readdir(join(updatesDir, '..', 'install'))).toEqual(['未白-portable.exe'])
  })

  it('拒绝路径注入式的版本号', async () => {
    const { targetPath, downloadedPath, updatesDir, bytes } = await setup()
    await expect(
      preparePortableSwap({
        targetPath,
        downloadedPath,
        expectedSha256: sha256(bytes),
        version: '0.2.0; rm -rf',
        fromVersion: '0.1.0',
        updatesDir
      })
    ).rejects.toThrow('版本号格式不正确')
  })
})