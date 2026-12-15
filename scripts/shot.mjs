import { spawn } from 'node:child_process'
import { access, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import electronPath from 'electron'

const projectRoot = process.cwd()
const shotsDir = join(projectRoot, 'shots')
const dataDir = join(shotsDir, 'data')
const prefsFile = join(shotsDir, 'shell-prefs.json')
const expectedFiles = [
  '01-collapsed.png',
  '02-expanding.png',
  '03-expanded.png',
  '04-live-update.png',
  '05-dragged.png',
  '06-left-expanded.png',
  '07-collapsed-after-drag.png',
  '08-night.png',
  '09-date-nav.png',
  '10-calendar.png',
  '11-complete.png',
  '12-empty.png',
  '13-menu.png',
  '14-connect-step1.png',
  '15-connect-step2.png',
  '16-copied.png',
  '17-waiting.png',
  '18-connected.png',
  '19-footer-connected.png',
  '20-detail.png',
  '21-reset-confirm.png',
  '22-night-menu.png',
  '23-night-guide.png',
  '24-tile-drag-night.png',
  '25-month-view.png',
  '26-search.png',
  '27-search-empty.png',
  '28-mist.png',
  '29-mist-menu.png',
  '30-mist-night.png',
  '31-mist-strip.png',
  '32-fluorite.png',
  '33-fluorite-menu.png',
  '34-fluorite-night.png',
  '35-fluorite-strip.png',
  '36-fluorite-month.png',
  '37-fluorite-search.png',
  '38-fluorite-mcp.png'
].map((name) => join(shotsDir, name))
const TIMEOUT_MS = 120_000

const env = {
  ...process.env,
  TODO_SHOT_DIR: shotsDir,
  TODO_SHELL_PREFS: prefsFile,
  TODO_DATA_DIR: dataDir,
  TODO_SEED: '1'
}
delete env.ELECTRON_RUN_AS_NODE

await mkdir(shotsDir, { recursive: true })
await Promise.all([
  ...expectedFiles.map((file) => rm(file, { force: true })),
  rm(prefsFile, { force: true }),
  rm(dataDir, { recursive: true, force: true })
])

await mkdir(dataDir, { recursive: true })
await writeFile(join(dataDir, 'prefs.json'), JSON.stringify({ version: 1, theme: 'day' }))

const child = spawn(electronPath, [projectRoot], { env, stdio: 'inherit' })

const timeout = setTimeout(() => {
  console.error('[shot] 超时，强制结束应用')
  child.kill()
}, TIMEOUT_MS)

child.on('error', (err) => {
  clearTimeout(timeout)
  console.error('[shot] 启动失败', err)
  process.exit(1)
})

child.on('exit', async (code) => {
  clearTimeout(timeout)
  try {
    await Promise.all(expectedFiles.map((file) => access(file)))
    console.log(`[shot] 截图已生成: ${expectedFiles.join(' / ')}`)
    process.exit(code === 0 ? 0 : 1)
  } catch {
    console.error(`[shot] 未生成全部截图，应用退出码: ${code ?? 'unknown'}`)
    process.exit(1)
  }
})