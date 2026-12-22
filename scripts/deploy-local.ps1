# 将 release 产物同步到稳定安装位置，并重建 / 校验桌面快捷方式。
# 每次本地打包后由 scripts/package-local.mjs 自动调用；也可单独运行 npm run deploy:local。
param(
  [string]$Source = '',
  [switch]$ShortcutOnly,
  [switch]$Launch
)
$ErrorActionPreference = 'Stop'
$name = ([string][char]0x672A) + ([char]0x767D)
$root = Split-Path -Parent $PSScriptRoot
if (-not $Source) { $Source = Join-Path $root ('release\' + $name + '-portable.exe') }
$installedDir = Join-Path $env:LOCALAPPDATA 'Programs\weibai'
$target = Join-Path $installedDir ($name + '-portable.exe')

if (-not $ShortcutOnly) {
  if (-not (Test-Path -LiteralPath $Source)) { throw ('找不到打包产物：' + $Source) }
  if (-not (Test-Path -LiteralPath $installedDir)) { New-Item -ItemType Directory -Path $installedDir -Force | Out-Null }
  $tmp = Join-Path $installedDir ('.' + $name + '-portable.exe.new')
  try {
    Copy-Item -LiteralPath $Source -Destination $tmp -Force -ErrorAction Stop
    try {
      Move-Item -LiteralPath $tmp -Destination $target -Force -ErrorAction Stop
    } catch {
      throw ('无法替换安装副本（未白可能正在运行）。请从托盘 / 任务管理器完全退出未白后重试。' + $_.Exception.Message)
    }
  } finally {
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
  }
  $srcLen = (Get-Item -LiteralPath $Source).Length
  $dstLen = (Get-Item -LiteralPath $target).Length
  if ($srcLen -ne $dstLen) { throw ('安装副本校验失败：长度 ' + $dstLen + ' 与产物 ' + $srcLen + ' 不一致') }
}

if (-not (Test-Path -LiteralPath $target)) { throw ('找不到已安装的未白：' + $target) }
try { Unblock-File -LiteralPath $target -ErrorAction SilentlyContinue } catch {}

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
Write-Host ('安装副本：' + $target) -ForegroundColor Green
Write-Host ('桌面快捷方式：' + $newLnk + ' -> ' + $check.TargetPath) -ForegroundColor Green
if ($removed -gt 0) { Write-Host ('已清理旧快捷方式：' + $removed + ' 个') }
if ($Launch) { Start-Process -FilePath $target }
