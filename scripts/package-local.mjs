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

function stageElectron() {
  fs.rmSync(electronDist, { recursive: true, force: true })
  fs.mkdirSync(cacheDir, { recursive: true })
  fs.cpSync(path.join(root, 'node_modules', 'electron', 'dist'), electronDist, {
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

const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const exeName = `未白-${version}-portable.exe`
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