# 将 release 产物同步到本机工作区内的稳定安装空间，并重建 / 校验桌面快捷方式。
# 默认安装空间：<test1>/未白本地版/（不再写入 C 盘的 LOCALAPPDATA）。
# 每次本地打包后由 scripts/package-local.mjs 自动调用；也可单独运行 npm run deploy:local。
# 可用 -InstallDir 或环境变量 WEIBAI_INSTALL_DIR 覆盖安装空间。
# 安装副本经同卷中转目录落盘，避免继承 test1 的 Low 完整性标签（否则 Electron 会降权崩溃）。
param(
  [string]$Source = '',
  [string]$InstallDir = '',
  [switch]$ShortcutOnly,
  [switch]$Launch
)
$ErrorActionPreference = 'Stop'
$name = ([string][char]0x672A) + ([char]0x767D)
$root = Split-Path -Parent $PSScriptRoot
if (-not $Source) { $Source = Join-Path $root ('release\' + $name + '-portable.exe') }
if (-not $InstallDir) {
  if ($env:WEIBAI_INSTALL_DIR) { $InstallDir = $env:WEIBAI_INSTALL_DIR }
  else {
    $workspace = Split-Path -Parent $root
    $InstallDir = Join-Path $workspace (([string][char]0x672A) + ([char]0x767D) + ([string][char]0x672C) + ([string][char]0x5730) + ([string][char]0x7248))
  }
}
$installedDir = [System.IO.Path]::GetFullPath($InstallDir)
$target = Join-Path $installedDir ($name + '-portable.exe')

if (-not $ShortcutOnly) {
  if (-not (Test-Path -LiteralPath $Source)) { throw ('找不到打包产物：' + $Source) }
  if (-not (Test-Path -LiteralPath $installedDir)) { New-Item -ItemType Directory -Path $installedDir -Force | Out-Null }

  # test1 工作区带 Low 完整性标签：直接 Copy-Item 到安装目录，exe 会继承 Low；
  # 启动时 Windows 会把进程降为低完整性，Electron 沙箱和 Roaming 单实例锁都会失败。
  # 先在“同卷、但不在低标签工作区内”的中转目录复制（新文件获得正常的 Medium 标签），
  # 再用同卷 Move-Item 替换安装副本；NTFS 同卷移动会保留文件的安全描述符/标签。
  $targetRoot = [System.IO.Path]::GetPathRoot($installedDir)
  # 重要：中转目录必须在 Low 完整性工作区之外。不能只按脚本自身位置推断：
  # 从 .tmp 下的干净快照/工作树执行打包时，旧算法会把中转目录也放进 test1（Low），
  # 复制出的 exe 仍带 Low 标签，启动即被 Electron/Chromium 以 0x80000003 终止。
  # 以稳定安装空间为准：<test1>/未白本地版 → 它的祖父目录 <test1 的父目录> 为正常 Medium。
  $installedParent = Split-Path -Parent $installedDir
  $installGrandParent = if ($installedParent) { Split-Path -Parent $installedParent } else { $null }
  $workspaceParent = Split-Path -Parent (Split-Path -Parent $root)
  $stageCandidates = @()
  if ($env:WEIBAI_DEPLOY_STAGE_ROOT) { $stageCandidates += $env:WEIBAI_DEPLOY_STAGE_ROOT }
  if ($installGrandParent) { $stageCandidates += (Join-Path $installGrandParent '.weibai-deploy-stage') }
  if ($workspaceParent) { $stageCandidates += (Join-Path $workspaceParent '.weibai-deploy-stage') }
  if ($env:TEMP) { $stageCandidates += (Join-Path $env:TEMP 'weibai-deploy-stage') }
  $stageRoot = $null
  foreach ($candidate in $stageCandidates) {
    if (-not $candidate) { continue }
    if ([System.IO.Path]::GetPathRoot($candidate) -ne $targetRoot) { continue }
    try {
      if (-not (Test-Path -LiteralPath $candidate)) { New-Item -ItemType Directory -Path $candidate -Force -ErrorAction Stop | Out-Null }
      # icacls 在英文系统显示 Low Mandatory Level；中文系统可能显示本地化名称。命中任一即跳过。
      $aclText = (& icacls.exe $candidate 2>$null | Out-String)
      if ($aclText -match 'Low Mandatory Level|低强制级别|低完整性|S-1-16-4096') { continue }
      $stageRoot = $candidate
      break
    } catch {}
  }
  if (-not $stageRoot) {
    throw '找不到与安装空间同卷且非 Low 完整性的中转目录。请把 WEIBAI_DEPLOY_STAGE_ROOT 设到工作区外的正常目录后重试。'
  }

  $stageDir = Join-Path $stageRoot ('.deploy-' + [Guid]::NewGuid().ToString('N'))
  $staged = Join-Path $stageDir ($name + '-portable.exe')
  try {
    New-Item -ItemType Directory -Path $stageDir -Force -ErrorAction Stop | Out-Null
    Copy-Item -LiteralPath $Source -Destination $staged -Force -ErrorAction Stop
    $srcLen = (Get-Item -LiteralPath $Source).Length
    $stageLen = (Get-Item -LiteralPath $staged).Length
    if ($srcLen -ne $stageLen) { throw ('安装中转副本校验失败：长度 ' + $stageLen + ' 与产物 ' + $srcLen + ' 不一致') }
    try {
      Move-Item -LiteralPath $staged -Destination $target -Force -ErrorAction Stop
    } catch {
      throw ('无法替换安装副本（未白可能正在运行）。请从托盘 / 任务管理器完全退出未白后重试。' + $_.Exception.Message)
    }
  } finally {
    if (Test-Path -LiteralPath $stageDir) { Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue }
    if ($stageRoot -ne $installedDir -and (Test-Path -LiteralPath $stageRoot)) {
      try {
        if ((Get-ChildItem -LiteralPath $stageRoot -Force -ErrorAction Stop | Measure-Object).Count -eq 0) {
          Remove-Item -LiteralPath $stageRoot -Force -ErrorAction SilentlyContinue
        }
      } catch {}
    }
  }
  $srcLen = (Get-Item -LiteralPath $Source).Length
  $dstLen = (Get-Item -LiteralPath $target).Length
  if ($srcLen -ne $dstLen) { throw ('安装副本校验失败：长度 ' + $dstLen + ' 与产物 ' + $srcLen + ' 不一致') }

  # 新安装副本已校验成功：清理更新器可能遗留的旧版回滚副本，安装目录只保留当前版本。
  $legacyBackup = $target + '.bak'
  if (Test-Path -LiteralPath $legacyBackup -PathType Leaf) {
    try { Remove-Item -LiteralPath $legacyBackup -Force -ErrorAction Stop }
    catch { Write-Warning ('旧版回滚副本暂未清理：' + $_.Exception.Message) }
  }
}

if (-not (Test-Path -LiteralPath $target)) { throw ('找不到已安装的未白：' + $target) }
try { Unblock-File -LiteralPath $target -ErrorAction SilentlyContinue } catch {}

# 写入 DSH 插件 / 本机工具共用的数据定位指针；应用数据仍在 <安装空间>\data，不写 C 盘。
if ($env:APPDATA) {
  try {
    $pointerDir = Join-Path $env:APPDATA 'weibai'
    if (-not (Test-Path -LiteralPath $pointerDir)) { New-Item -ItemType Directory -Path $pointerDir -Force | Out-Null }
    $pointerFile = Join-Path $pointerDir 'install-dir.txt'
    [System.IO.File]::WriteAllText($pointerFile, $installedDir, (New-Object System.Text.UTF8Encoding($false)))
  } catch {
    Write-Warning ('无法写入 DSH 数据定位文件：' + $_.Exception.Message)
  }
}

$desktop = [Environment]::GetFolderPath('Desktop')
if (-not (Test-Path -LiteralPath $desktop)) { throw ('找不到桌面目录：' + $desktop) }
$newLnk = Join-Path $desktop ($name + '.lnk')
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($newLnk)
$shortcut.TargetPath = $target
$shortcut.WorkingDirectory = $installedDir
$shortcut.IconLocation = $target + ',0'
$shortcut.Description = $name
$shortcut.Save()

$removed = 0
Get-ChildItem -LiteralPath $desktop -Filter '*.lnk' -ErrorAction SilentlyContinue | ForEach-Object {
  if ($_.FullName -eq $newLnk) { return }
  try {
    $other = $shell.CreateShortcut($_.FullName)
    $leaf = if ($other.TargetPath) { Split-Path -Leaf $other.TargetPath } else { '' }
    $versionedPattern = '^' + [regex]::Escape($name) + '-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?-portable\.exe$'
    $isWeibaiExe = ($leaf -eq ($name + '-portable.exe')) -or ($leaf -eq ($name + '.exe')) -or ($leaf -match $versionedPattern)
    $pointsToReleaseBuild = $other.TargetPath -like '*\weibai-local\release\*'
    if (($isWeibaiExe -or $pointsToReleaseBuild) -and $_.Name.StartsWith($name)) { Remove-Item -LiteralPath $_.FullName -Force; $removed += 1 }
  } catch {}
}

$check = $shell.CreateShortcut($newLnk)
if ($check.TargetPath -ne $target) { throw ('快捷方式校验失败：' + $check.TargetPath) }
if (-not (Test-Path -LiteralPath $check.TargetPath)) { throw ('快捷方式指向的文件不存在：' + $check.TargetPath) }
Write-Host ('安装空间：' + $installedDir) -ForegroundColor Green
Write-Host ('安装副本：' + $target) -ForegroundColor Green
Write-Host ('数据目录：' + (Join-Path $installedDir 'data')) -ForegroundColor Green
Write-Host ('桌面快捷方式：' + $newLnk + ' -> ' + $check.TargetPath) -ForegroundColor Green
if ($removed -gt 0) { Write-Host ('已清理旧快捷方式：' + $removed + ' 个') }
if ($Launch) { Start-Process -FilePath $target }
