import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildApplyUpdateScript,
  buildUpdateLauncherScript,
  cleanupInstalledUpdateBackup,
  encodeWscriptSource,
  preparePortableSwap,
  resolveInstallTarget,
  wrapCommandForCmdRelay
} from './installer'

const dirs: string[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-update-install-'))
  dirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) =>
      rm(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    )
  )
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
  it('生成经 cmd.exe /d /s /c 中转、带启动错误日志的 VBScript，并按 UTF-16LE BOM 编码', () => {
    const powershellCommand =
      '"C:\\Program Files\\PowerShell.exe" -File "C:\\a\\b.ps1"'
    expect(wrapCommandForCmdRelay(powershellCommand)).toBe(`"${powershellCommand}"`)
    expect(() => wrapCommandForCmdRelay('   ')).toThrow('为空')
    expect(() => wrapCommandForCmdRelay('bad\nline')).toThrow('换行符')

    const commandLine = `"C:\\Windows\\System32\\cmd.exe" /d /s /c ${wrapCommandForCmdRelay(powershellCommand)}`
    const launchLogPath = 'C:\\updates\\launch-update.log'
    const script = buildUpdateLauncherScript(commandLine, launchLogPath)
    const escaped = commandLine.replace(/"/g, '""')
    expect(script).toContain(`  rc = sh.Run("${escaped}", 0, False)`)
    expect(script).toContain('On Error Resume Next')
    expect(script).toContain('CreateObject("WScript.Shell")')
    expect(script).toContain('CreateObject("Scripting.FileSystemObject")')
    expect(script).toContain('CreateTextFile("C:\\updates\\launch-update.log", True)')
    expect(script).toContain('update launcher failed: rc=')
    const encoded = encodeWscriptSource(script)
    expect([...encoded.subarray(0, 2)]).toEqual([0xff, 0xfe])
    expect(encoded.subarray(2).toString('utf16le')).toBe(script)
    expect(() => buildUpdateLauncherScript('bad\nline')).toThrow('换行符')
    expect(() => buildUpdateLauncherScript('ok', 'bad\nlog')).toThrow('换行符')
  })

  it('启动命令失败时 VBScript 会把错误写入 launch-update.log', async () => {
    if (process.platform !== 'win32') return
    const dir = await tempDir()
    const launcherPath = join(dir, 'launch-update.vbs')
    const launchLogPath = join(dir, 'launch-update.log')
    await writeFile(
      launcherPath,
      encodeWscriptSource(
        buildUpdateLauncherScript('"C:\\__weibai_missing_update_cmd__.exe"', launchLogPath)
      )
    )
    const child = spawn('C:\\Windows\\System32\\wscript.exe', ['//B', '//Nologo', launcherPath], {
      windowsHide: true,
      stdio: 'ignore'
    })
    await new Promise<void>((resolvePromise, rejectPromise) => {
      child.once('error', rejectPromise)
      child.once('exit', () => resolvePromise())
    })
    let launchLog = ''
    for (let i = 0; i < 50; i += 1) {
      try {
        launchLog = await readFile(launchLogPath, 'utf8')
        if (launchLog.includes('update launcher failed:')) break
      } catch {
        // 启动器正在写日志，继续等待。
      }
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 100))
    }
    expect(launchLog).toContain('update launcher failed:')
  }, 10_000)

  it('Windows 下经 wscript → cmd /d /s /c 可启动含空格和中文路径的 PowerShell 脚本', async () => {
    if (process.platform !== 'win32') return
    const dir = await mkdtemp(join(tmpdir(), 'weibai-update-launch-'))
    dirs.push(dir)
    const spacedDir = join(dir, '更新 & 测试 (x)')
    await mkdir(spacedDir, { recursive: true })
    const scriptPath = join(spacedDir, 'probe.ps1')
    const outputPath = join(spacedDir, 'helper-ready.log')
    const launchLogPath = join(dir, 'launch-update.log')
    const launcherPath = join(dir, 'launch-update.vbs')
    await writeFile(
      scriptPath,
      [
        'param([string]$Out)',
        "Set-Content -LiteralPath $Out -Value 'helper started run=probe' -Encoding UTF8"
      ].join('\r\n'),
      'utf8'
    )
    const systemRoot = process.env.SystemRoot ?? 'C:\\Windows'
    const powershell = join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const cmd = join(systemRoot, 'System32', 'cmd.exe')
    const powershellCommand = `"${powershell}" -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "${scriptPath}" -Out "${outputPath}"`
    const commandLine = `"${cmd}" /d /s /c ${wrapCommandForCmdRelay(powershellCommand)}`
    await writeFile(
      launcherPath,
      encodeWscriptSource(buildUpdateLauncherScript(commandLine, launchLogPath))
    )
    const child = spawn(join(systemRoot, 'System32', 'wscript.exe'), ['//B', '//Nologo', launcherPath], {
      windowsHide: true,
      stdio: 'ignore'
    })
    await new Promise<void>((resolvePromise, rejectPromise) => {
      child.once('error', rejectPromise)
      child.once('exit', () => resolvePromise())
    })
    let output = ''
    for (let i = 0; i < 80; i += 1) {
      try {
        output = await readFile(outputPath, 'utf8')
        if (output.includes('helper started run=probe')) break
      } catch {
        // PowerShell 尚未写出结果，继续等待。
      }
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 100))
    }
    expect(output).toContain('helper started run=probe')
  }, 15_000)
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
    expect(result.launchLogPath).toBe(join(updatesDir, 'launch-update.log'))
    const helper = await readFile(result.helperPath, 'utf8')
    expect(helper).toMatch(/^[\x00-\x7F]*$/)
    const launcherBytes = await readFile(result.launcherPath)
    expect([...launcherBytes.subarray(0, 2)]).toEqual([0xff, 0xfe])
    const launcher = launcherBytes.subarray(2).toString('utf16le')
    expect(launcher).toContain('sh.Run(')
    expect(launcher).toContain('On Error Resume Next')
    expect(launcher).toContain('cmd.exe')
    expect(launcher).toContain('/d /s /c')
    expect(launcher).toContain('launch-update.log')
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

  it('真实 launcher 经 cmd.exe 中转可启动完整替换参数中的辅助脚本', async () => {
    if (process.platform !== 'win32') return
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
    // 用探针脚本替换真实替换脚本：仍然由生产代码生成的 launcher/VBS 和完整参数启动。
    await writeFile(
      result.helperPath,
      [
        'param(',
        '  [int]$WaitPid,',
        '  [string]$Target,',
        '  [string]$Staged,',
        '  [string]$Backup,',
        '  [int]$LauncherPid,',
        '  [string]$RunId,',
        '  [string]$AbortFile,',
        '  [string]$LaunchArgs,',
        '  [string]$LogPath',
        ')',
        "Set-Content -LiteralPath $LogPath -Value ('helper started run=' + $RunId + ' target=' + $Target + ' args=' + $LaunchArgs) -Encoding UTF8"
      ].join('\r\n'),
      'utf8'
    )
    const child = spawn('C:\\Windows\\System32\\wscript.exe', ['//B', '//Nologo', result.launcherPath], {
      // 不让异步的 PowerShell 探针继承测试临时目录作为工作目录，避免清理时 EBUSY。
      cwd: tmpdir(),
      windowsHide: true,
      stdio: 'ignore'
    })
    await new Promise<void>((resolvePromise, rejectPromise) => {
      child.once('error', rejectPromise)
      child.once('exit', () => resolvePromise())
    })
    let helperLog = ''
    for (let i = 0; i < 80; i += 1) {
      try {
        helperLog = await readFile(result.logPath, 'utf8')
        if (helperLog.includes('helper started run=')) break
      } catch {
        // 辅助脚本尚未启动，继续等待。
      }
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 100))
    }
    expect(helperLog).toContain('helper started run=')
    expect(helperLog).toContain('target=' + targetPath)
    expect(helperLog).toContain('--weibai-updated-from=0.1.0')
    const launchLog = await readFile(result.launchLogPath, 'utf8').catch(() => null)
    expect(launchLog).toBeNull()
  }, 15_000)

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

  it('新版本健康启动后只清理当前启动器旁的旧版回滚副本', async () => {
    const dir = await tempDir()
    const target = join(dir, '未白-portable.exe')
    const backup = `${target}.bak`
    const keep = join(dir, 'data.txt')
    await writeFile(target, 'new-version')
    await writeFile(backup, 'old-version')
    await writeFile(keep, 'keep-me')
    await expect(cleanupInstalledUpdateBackup(target)).resolves.toBe(true)
    expect(await readFile(target, 'utf8')).toBe('new-version')
    expect(await readFile(keep, 'utf8')).toBe('keep-me')
    await expect(readFile(backup, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('没有备份、路径非法或当前程序不存在时不误删', async () => {
    const dir = await tempDir()
    const target = join(dir, '未白-portable.exe')
    const note = join(dir, 'notes.md')
    await writeFile(note, 'note')
    await expect(cleanupInstalledUpdateBackup(target)).resolves.toBe(false)
    await expect(cleanupInstalledUpdateBackup(note)).resolves.toBe(false)
    await expect(cleanupInstalledUpdateBackup(undefined)).resolves.toBe(false)
    expect(await readFile(note, 'utf8')).toBe('note')
  })
})
