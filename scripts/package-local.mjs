import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 本机终端安全软件会实时锁住 Electron 解压出的 default_app.asar，
// 导致 electron-builder 的“解压 + 移动目录”失败。这里改用不含该文件的
// 本地 Electron 目录作为 electronDist（打包时本就会移除该兜底应用）。

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cacheDir = path.join(root, '.cache')
const electronDist = path.join(cacheDir, 'electron-dist')
// 终端安全软件可能锁住上一轮产物，固定输出目录会无法清理；每轮用独立目录。
const outDir = path.join(cacheDir, `dist-out-${Date.now()}`)
const electronVite = path.join(root, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')
const electronBuilder = path.join(root, 'node_modules', 'electron-builder', 'cli.js')

function run(cmd, args) {
  const result = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' })
  if (result.error) console.error(result.error)
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function ensureElectronRuntime() {
  const electronRoot = path.join(root, 'node_modules', 'electron')
  const sourceDist = path.join(electronRoot, 'dist')
  if (fs.existsSync(path.join(sourceDist, 'version'))) return sourceDist
  // electron 45 不再通过 postinstall 自动下载；首次打包或干净 CI 需要显式安装运行时。
  console.log('[dist:local] 未检测到 Electron 运行时，正在下载…')
  run(process.execPath, [path.join(electronRoot, 'install.js')])
  if (!fs.existsSync(path.join(sourceDist, 'version'))) {
    throw new Error('Electron 运行时安装后仍缺少 dist/version')
  }
  return sourceDist
}

function stageElectron() {
  const sourceDist = ensureElectronRuntime()
  fs.rmSync(electronDist, { recursive: true, force: true })
  fs.mkdirSync(cacheDir, { recursive: true })
  fs.cpSync(sourceDist, electronDist, {
    recursive: true,
    filter: (src) => path.basename(src) !== 'default_app.asar'
  })
  console.log(`[dist:local] Electron 目录已就绪：${electronDist}`)
}

run(process.execPath, [electronVite, 'build'])
run(process.execPath, [path.join(root, 'scripts', 'build-bridge.mjs')])
stageElectron()

run(process.execPath, [
  electronBuilder,
  '--win',
  'portable',
  `--config.directories.output=${path.relative(root, outDir)}`,
  `--config.electronDist=${path.relative(root, electronDist)}`
])

// 固定产物名：文件关联指向这个稳定路径，升级版本时不能改变文件名。
const exeName = '未白-portable.exe'
const built = path.join(outDir, exeName)
const target = path.join(root, 'release', exeName)

try {
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.copyFileSync(built, target)
} catch (err) {
  if (err.code === 'EBUSY' || err.code === 'EPERM') {
    console.error(`[dist:local] 覆盖失败：请先退出正在运行的未白（${target}）`)
  }
  throw err
}

try {
  fs.rmSync(outDir, { recursive: true, force: true })
} catch {
  // 被杀软占用时保留，位于 .cache 下，不影响使用。
}

console.log(`[dist:local] 完成：${target}`)

// 每次本地打包后自动同步稳定安装位置并校验桌面快捷方式。
// 在受限 / 低完整性终端里这一步可能没有写权限：此时 release 产物仍成功生成，只提示用户另行运行 deploy:local / update-installed。
if (process.env.WEIBAI_SKIP_DEPLOY !== '1') {
  console.log('[dist:local] 同步安装副本并校验桌面快捷方式...')
  const deployed = spawnSync('powershell.exe', [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    path.join(root, 'scripts', 'deploy-local.ps1'),
    '-Source',
    target
  ], { cwd: root, stdio: 'inherit' })
  if (deployed.error || deployed.status !== 0) {
    console.warn('[dist:local] release 产物已生成，但安装副本 / 桌面快捷方式没有自动更新。')
    console.warn('[dist:local] 请完全退出未白后双击 release\\update-installed.cmd，或在普通终端运行 npm run deploy:local。')
  }
}
