import { spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, lstat, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { UpdateInstallMode } from '../../shared/update'
import { verifyDownloadedFile } from './download'

export interface InstallTarget {
  mode: UpdateInstallMode
  targetPath: string | null
  hint: string | null
}

export interface ResolveInstallTargetInput {
  isPackaged: boolean
  platform: NodeJS.Platform
  portableExeFile?: string
  execPath: string
  systemRoot?: string
}

export interface PreparePortableSwapOptions {
  targetPath: string
  downloadedPath: string
  expectedSha256: string
  version: string
  fromVersion: string
  updatesDir: string
  pid?: number
  /** portable 外层启动器的 PID；它退出前会一直占用目标 exe。 */
  launcherPid?: number
  systemRoot?: string
  spawnImpl?: typeof spawn
}

export interface PreparedPortableSwap {
  helperPath: string
  launcherPath: string
  stagedPath: string
  backupPath: string
  logPath: string
  launchLogPath: string
}

const VERSION_RE = /^\d{1,9}\.\d{1,9}\.\d{1,9}(?:-[0-9A-Za-z.-]+)?$/

export function resolveInstallTarget(input: ResolveInstallTargetInput): InstallTarget {
  if (!input.isPackaged) {
    return {
      mode: 'development',
      targetPath: null,
      hint: '开发模式不会自动替换程序；打包后的 Windows 便携版会在应用内更新，也可前往 GitHub Releases 手动下载。'
    }
  }
  if (input.platform !== 'win32') {
    return {
      mode: 'unsupported',
      targetPath: null,
      hint: '应用内自动更新目前仅支持 Windows 便携版，请前往 GitHub Releases 下载新版。'
    }
  }
  const portable = input.portableExeFile?.trim()
  if (!portable) {
    return {
      mode: 'unsupported',
      targetPath: null,
      hint: '当前安装方式不支持自动替换程序，请前往 GitHub Releases 下载新版。'
    }
  }
  const targetPath = resolve(portable)
  if (!targetPath.toLowerCase().endsWith('.exe')) {
    return {
      mode: 'unsupported',
      targetPath: null,
      hint: '当前安装方式不支持自动替换程序，请前往 GitHub Releases 下载新版。'
    }
  }
  return { mode: 'portable', targetPath, hint: null }
}

/**
 * 新版本主进程完整启动后，清理更新器保留的旧版回滚副本。
 * 只处理当前启动器同路径的 `<launcher>.bak`，且当前程序必须存在且非空；
 * 任何检查或删除失败都安静返回 false，不影响本次运行。
 */
export async function cleanupInstalledUpdateBackup(
  portableExeFile: string | undefined
): Promise<boolean> {
  const portable = portableExeFile?.trim()
  if (!portable || !portable.toLowerCase().endsWith('.exe')) return false
  const targetPath = resolve(portable)
  const backupPath = `${targetPath}.bak`
  try {
    const current = await stat(targetPath)
    if (!current.isFile() || current.size <= 0) return false
    const backup = await lstat(backupPath)
    if (!backup.isFile() || backup.isSymbolicLink()) return false
    await rm(backupPath, { force: true })
    return true
  } catch {
    return false
  }
}

/**
 * 由独立 PowerShell 进程在当前便携版退出后替换 exe 并重新启动。
 * 脚本只包含 ASCII，路径全部从参数传入，避免中文安装路径在不同代码页下被误读。
 */
export function buildApplyUpdateScript(): string {
  return [
    "param(",
    "  [Parameter(Mandatory = $true)][int]$WaitPid,",
    "  [Parameter(Mandatory = $true)][string]$Target,",
    "  [Parameter(Mandatory = $true)][string]$Staged,",
    "  [Parameter(Mandatory = $true)][string]$Backup,",
    "  [string]$LaunchArgs = '',",
    "  [string]$LogPath = '',",
    "  [int]$LauncherPid = 0,",
    "  [string]$RunId = '',",
    "  [string]$AbortFile = ''",
    ")",
    "",
    "$ErrorActionPreference = 'Stop'",
    "",
    "function Write-UpdateLog([string]$Message) {",
    "  if ([string]::IsNullOrEmpty($LogPath)) { return }",
    "  try {",
    "    Add-Content -LiteralPath $LogPath -Value ((Get-Date).ToString('yyyy-MM-ddTHH:mm:ss.fffK') + ' ' + $Message) -Encoding UTF8",
    "  } catch { }",
    "}",
    "",
    "function Start-UpdatedProcess([string]$FilePath, [string]$Arguments, [string]$WorkingDirectory) {",
    "  $psi = New-Object System.Diagnostics.ProcessStartInfo",
    "  $psi.FileName = $FilePath",
    "  $psi.WorkingDirectory = $WorkingDirectory",
    "  if (-not [string]::IsNullOrWhiteSpace($Arguments)) { $psi.Arguments = $Arguments }",
    "  $psi.UseShellExecute = $false",
    "  $psi.CreateNoWindow = $true",
    "  $process = [System.Diagnostics.Process]::Start($psi)",
    "  if ($process) { $process.Dispose() }",
    "}",
    "",
    "try {",
    "  Write-UpdateLog ('helper started run=' + $RunId + ' pid=' + $WaitPid)",
    "  if (-not [string]::IsNullOrEmpty($AbortFile) -and (Test-Path -LiteralPath $AbortFile -PathType Leaf)) {",
    "    Write-UpdateLog 'update cancelled before waiting'",
    "    return",
    "  }",
    "  Write-UpdateLog ('waiting for pid ' + $WaitPid)",
    "  try { Wait-Process -Id $WaitPid -Timeout 40 -ErrorAction SilentlyContinue } catch { }",
    "  if ($LauncherPid -gt 0 -and $LauncherPid -ne $PID) {",
    "    Write-UpdateLog ('waiting for launcher pid ' + $LauncherPid)",
    "    try { Wait-Process -Id $LauncherPid -Timeout 60 -ErrorAction SilentlyContinue } catch { }",
    "  }",
    "  Start-Sleep -Milliseconds 250",
    "  if (-not [string]::IsNullOrEmpty($AbortFile) -and (Test-Path -LiteralPath $AbortFile -PathType Leaf)) {",
    "    Write-UpdateLog 'update cancelled before replacement'",
    "    return",
    "  }",
    "",
    "  $installed = $false",
    "  for ($attempt = 0; $attempt -lt 160 -and -not $installed; $attempt++) {",
    "    if (-not (Test-Path -LiteralPath $Staged -PathType Leaf)) { break }",
    "    $hadTarget = Test-Path -LiteralPath $Target -PathType Leaf",
    "    if ($hadTarget) {",
    "      try {",
    "        if (Test-Path -LiteralPath $Backup -PathType Leaf) {",
    "          Remove-Item -LiteralPath $Backup -Force -ErrorAction Stop",
    "        }",
    "        Move-Item -LiteralPath $Target -Destination $Backup -Force -ErrorAction Stop",
    "      } catch {",
    "        Start-Sleep -Milliseconds 250",
    "        continue",
    "      }",
    "    }",
    "    try {",
    "      Move-Item -LiteralPath $Staged -Destination $Target -Force -ErrorAction Stop",
    "      $installed = $true",
    "    } catch {",
    "      if ($hadTarget -and -not (Test-Path -LiteralPath $Target -PathType Leaf) -and (Test-Path -LiteralPath $Backup -PathType Leaf)) {",
    "        try { Move-Item -LiteralPath $Backup -Destination $Target -Force -ErrorAction Stop } catch { }",
    "      }",
    "      Start-Sleep -Milliseconds 250",
    "    }",
    "  }",
    "  if (-not $installed) { throw 'target exe is still in use or update file is unavailable' }",
    "",
    "  try { Unblock-File -LiteralPath $Target -ErrorAction SilentlyContinue } catch { }",
    "  Write-UpdateLog 'target replaced'",
    "",
    "  $launched = $false",
    "  try {",
    "    Write-UpdateLog 'starting new version'",
    "    $parent = Split-Path -Parent $Target",
    "    Start-UpdatedProcess -FilePath $Target -Arguments $LaunchArgs -WorkingDirectory $parent",
    "    $launched = $true",
    "    Write-UpdateLog 'new version launched'",
    "  } catch {",
    "    Write-UpdateLog ('launch failed: ' + $_.Exception.Message)",
    "  }",
    "",
    "  if (-not $launched) {",
    "    try {",
    "      if (Test-Path -LiteralPath $Backup -PathType Leaf) {",
    "        if (Test-Path -LiteralPath $Target -PathType Leaf) {",
    "          Remove-Item -LiteralPath $Target -Force -ErrorAction Stop",
    "        }",
    "        Move-Item -LiteralPath $Backup -Destination $Target -Force -ErrorAction Stop",
    "        Start-UpdatedProcess -FilePath $Target -Arguments '' -WorkingDirectory (Split-Path -Parent $Target)",
    "        Write-UpdateLog 'rolled back to previous version'",
    "      }",
    "    } catch {",
    "      Write-UpdateLog ('rollback failed: ' + $_.Exception.Message)",
    "    }",
    "  }",
    "} catch {",
    "  Write-UpdateLog ('update failed: ' + $_.Exception.Message)",
    "  try {",
    "    if (-not (Test-Path -LiteralPath $Target -PathType Leaf) -and (Test-Path -LiteralPath $Backup -PathType Leaf)) {",
    "      Move-Item -LiteralPath $Backup -Destination $Target -Force -ErrorAction Stop",
    "      Write-UpdateLog 'restored previous version after failure'",
    "    }",
    "    if (Test-Path -LiteralPath $Target -PathType Leaf) {",
    "      Start-UpdatedProcess -FilePath $Target -Arguments '' -WorkingDirectory (Split-Path -Parent $Target)",
    "      Write-UpdateLog 'relaunched existing version after failure'",
    "    }",
    "  } catch {",
    "    Write-UpdateLog ('recovery failed: ' + $_.Exception.Message)",
    "  }",
    "} finally {",
    "  if (Test-Path -LiteralPath $Staged -PathType Leaf) {",
    "    Remove-Item -LiteralPath $Staged -Force -ErrorAction SilentlyContinue",
    "  }",
    "}",
    ""
  ].join('\r\n')
}

/**
 * Windows PowerShell 5.1 在 DETACHED_PROCESS 下会直接退出而不执行脚本；
 * 因此用 GUI 子系统的 wscript.exe 作为独立启动器。部分终端安全策略会拦截
 * WScript.Shell.Run 直接拉起 powershell.exe，所以命令再经 cmd.exe /d /s /c 中转。
 * 启动失败时写入 launch-update.log，避免等待超时后没有任何诊断线索。
 * 启动器以 UTF-16LE + BOM 写入，确保中文安装路径不依赖系统代码页。
 */
function quoteCommandArg(value: string): string {
  if (/["\r\n]/.test(value)) throw new Error('更新路径包含非法字符')
  return `"${value}"`
}

function escapeVbsLiteral(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error('更新启动器参数包含换行符')
  return value.replace(/"/g, '""')
}

/**
 * cmd.exe /S 会剥掉 /C 后命令首尾的一对引号；给整段 PowerShell 命令再套一层引号，
 * 这样内部可执行文件与参数各自的引号会被保留，空格和中文路径都能正常传递。
 */
export function wrapCommandForCmdRelay(commandLine: string): string {
  if (!commandLine.trim()) throw new Error('更新启动命令为空')
  if (/[\r\n]/.test(commandLine)) throw new Error('更新启动命令包含换行符')
  return `"${commandLine}"`
}

export function buildUpdateLauncherScript(commandLine: string, launchLogPath = ''): string {
  if (/[\r\n]/.test(commandLine)) throw new Error('更新启动命令包含换行符')
  if (/[\r\n]/.test(launchLogPath)) throw new Error('更新启动日志路径包含换行符')
  const escaped = escapeVbsLiteral(commandLine)
  const escapedLogPath = escapeVbsLiteral(launchLogPath)
  return [
    'Option Explicit',
    'On Error Resume Next',
    'Dim sh, rc, errNumber, errDescription, fso, logFile',
    'rc = 0',
    'Set sh = CreateObject("WScript.Shell")',
    'If Err.Number = 0 Then',
    `  rc = sh.Run("${escaped}", 0, False)`,
    'End If',
    'errNumber = Err.Number',
    'errDescription = Err.Description',
    'If errNumber <> 0 Or rc <> 0 Then',
    '  Err.Clear',
    '  Set fso = CreateObject("Scripting.FileSystemObject")',
    '  If Err.Number = 0 Then',
    `    If "${escapedLogPath}" <> "" Then`,
    `      Set logFile = fso.CreateTextFile("${escapedLogPath}", True)`,
    '      If Err.Number = 0 Then',
    '        logFile.WriteLine "update launcher failed: rc=" & rc & " err=" & errNumber & " " & errDescription',
    '        logFile.Close',
    '      End If',
    '    End If',
    '  End If',
    'End If',
    ''
  ].join('\r\n')
}

export function encodeWscriptSource(source: string): Buffer {
  // Windows Script Host 通过 BOM 识别 Unicode（UTF-16LE）VBScript。
  return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(source, 'utf16le')])
}

function waitForSpawn(child: ChildProcess): Promise<void> {
  return new Promise((resolvePromise, rejectPromise) => {
    child.once('error', rejectPromise)
    child.once('spawn', () => {
      child.unref()
      resolvePromise()
    })
  })
}

/** 等到替换脚本真正写出启动标记，避免仅 spawn 成功但 WSH/策略拦截时静默退出。 */
async function waitForHelperStart(logPath: string, runId: string, timeoutMs: number): Promise<void> {
  const marker = `helper started run=${runId}`
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const text = await readFile(logPath, 'utf8')
      if (text.includes(marker)) return
    } catch {
      // 日志尚未创建，继续等待替换脚本启动
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100))
  }
  throw new Error('更新辅助进程启动超时')
}

export async function preparePortableSwap(
  options: PreparePortableSwapOptions
): Promise<PreparedPortableSwap> {
  if (!VERSION_RE.test(options.version) || !VERSION_RE.test(options.fromVersion)) {
    throw new Error('版本号格式不正确，无法准备更新')
  }
  if (!options.targetPath.toLowerCase().endsWith('.exe')) {
    throw new Error('目标程序不是 Windows 可执行文件')
  }

  let targetInfo
  try {
    targetInfo = await stat(options.targetPath)
  } catch {
    throw new Error('找不到当前安装的未白程序，无法自动替换')
  }
  if (!targetInfo.isFile()) throw new Error('当前安装路径不是有效的程序文件')

  let downloadedInfo
  try {
    downloadedInfo = await stat(options.downloadedPath)
  } catch {
    throw new Error('下载的更新包不存在，请重新下载')
  }
  if (!downloadedInfo.isFile() || downloadedInfo.size <= 0) {
    throw new Error('下载的更新包无效，请重新下载')
  }

  const stagedPath = `${options.targetPath}.update.new`
  const backupPath = `${options.targetPath}.bak`
  const helperPath = join(options.updatesDir, 'apply-update.ps1')
  const launcherPath = join(options.updatesDir, 'launch-update.vbs')
  const logPath = join(options.updatesDir, 'apply-update.log')
  const launchLogPath = join(options.updatesDir, 'launch-update.log')
  const abortPath = join(options.updatesDir, 'apply-update.abort')
  await mkdir(options.updatesDir, { recursive: true })
  await rm(abortPath, { force: true })
  await rm(launchLogPath, { force: true }).catch(() => undefined)
  await rm(`${logPath}.prev`, { force: true }).catch(() => undefined)
  try {
    await rename(logPath, `${logPath}.prev`)
  } catch {
    // 首次更新时还没有历史日志
  }
  await rm(stagedPath, { force: true })
  await copyFile(options.downloadedPath, stagedPath)

  const stagedCheck = await verifyDownloadedFile(
    stagedPath,
    downloadedInfo.size,
    options.expectedSha256
  )
  if (!stagedCheck.ok) {
    await rm(stagedPath, { force: true }).catch(() => undefined)
    throw new Error('更新包在复制到安装目录后校验失败，请重试')
  }

  const systemRoot = options.systemRoot ?? process.env.SystemRoot ?? 'C:\\Windows'
  const powershell = join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const wscript = join(systemRoot, 'System32', 'wscript.exe')
  const cmd = join(systemRoot, 'System32', 'cmd.exe')
  if (!existsSync(wscript)) {
    await rm(stagedPath, { force: true }).catch(() => undefined)
    throw new Error('系统缺少 Windows Script Host（wscript.exe），无法启动更新程序')
  }
  if (!existsSync(cmd)) {
    await rm(stagedPath, { force: true }).catch(() => undefined)
    throw new Error('系统缺少命令解释器（cmd.exe），无法启动更新程序')
  }

  await writeFile(helperPath, buildApplyUpdateScript(), 'utf8')
  const spawnImpl = options.spawnImpl ?? spawn
  const runId = randomUUID()
  const launcherPid =
    typeof options.launcherPid === 'number' && Number.isInteger(options.launcherPid) && options.launcherPid > 0
      ? options.launcherPid
      : 0
  const launchArgs = `--weibai-updated-from=${options.fromVersion}`
  const powershellCommand = [
    quoteCommandArg(powershell),
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-WindowStyle',
    'Hidden',
    '-File',
    quoteCommandArg(helperPath),
    '-WaitPid',
    String(options.pid ?? process.pid),
    '-Target',
    quoteCommandArg(options.targetPath),
    '-Staged',
    quoteCommandArg(stagedPath),
    '-Backup',
    quoteCommandArg(backupPath),
    '-LauncherPid',
    String(launcherPid),
    '-RunId',
    quoteCommandArg(runId),
    '-AbortFile',
    quoteCommandArg(abortPath),
    '-LaunchArgs',
    quoteCommandArg(launchArgs),
    '-LogPath',
    quoteCommandArg(logPath)
  ].join(' ')
  const commandLine = [
    quoteCommandArg(cmd),
    '/d',
    '/s',
    '/c',
    wrapCommandForCmdRelay(powershellCommand)
  ].join(' ')
  await writeFile(
    launcherPath,
    encodeWscriptSource(buildUpdateLauncherScript(commandLine, launchLogPath))
  )

  try {
    const child = spawnImpl(wscript, ['//B', '//Nologo', launcherPath], {
      cwd: options.updatesDir,
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    })
    await waitForSpawn(child)
  } catch (err) {
    await rm(stagedPath, { force: true }).catch(() => undefined)
    const reason = err instanceof Error ? err.message : '无法启动更新程序'
    throw new Error(`无法启动更新替换进程：${reason}`)
  }

  // 真实启动时等脚本写出握手标记；测试注入 spawnImpl 时不会执行真实辅助进程。
  if (!options.spawnImpl) {
    try {
      await waitForHelperStart(logPath, runId, 12_000)
    } catch {
      let launcherDetail = ''
      try {
        const launchLog = await readFile(launchLogPath, 'utf8')
        const firstLine = launchLog.split(/\r?\n/).find((line) => line.trim())
        if (firstLine) launcherDetail = `；启动器报告：${firstLine.trim()}`
      } catch {
        // 启动器未写出日志时保持原有超时提示。
      }
      await writeFile(abortPath, 'aborted\n', 'utf8').catch(() => undefined)
      await rm(stagedPath, { force: true }).catch(() => undefined)
      throw new Error(
        `无法启动更新替换进程：辅助脚本未响应${launcherDetail}，请查看日志 ${logPath}`
      )
    }
  }

  return { helperPath, launcherPath, stagedPath, backupPath, logPath, launchLogPath }
}
