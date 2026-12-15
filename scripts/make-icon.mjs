import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'

const outDir = join(process.cwd(), 'build')
const outFile = join(outDir, 'icon.png')
const SIZE = 512

const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; width: ${SIZE}px; height: ${SIZE}px; overflow: hidden; background: #3f5a50; }
      svg { display: block; width: 100%; height: 100%; }
    </style>
  </head>
  <body>
    <svg viewBox="0 0 32 32" fill="none">
      <g stroke="#f4f1e9" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2.75" y="2.75" width="26.5" height="26.5" rx="1.5" stroke-width="1.7" />
        <path d="M14 7H7v7h7v-4h-4v1.5" />
        <path d="M18 7h7v7h-7v-4h4v1.5" />
        <path d="M14 25H7v-7h7v4h-4v-1.5" />
        <path d="M18 25h7v-7h-7v4h4v-1.5" />
      </g>
      <path d="m16 12.5 3.5 3.5-3.5 3.5-3.5-3.5 3.5-3.5Z" fill="#f4f1e9" />
    </svg>
  </body>
</html>`

// 顶层 await 在 Electron ESM 主进程里不会继续执行，统一放进 main()
async function main() {
  app.disableHardwareAcceleration()
  await app.whenReady()

  const win = new BrowserWindow({
    show: false,
    width: SIZE,
    height: SIZE,
    frame: false,
    backgroundColor: '#3f5a50',
    webPreferences: { offscreen: true }
  })

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  await new Promise((resolve) => setTimeout(resolve, 400))

  const image = await win.webContents.capturePage()
  if (image.isEmpty()) throw new Error('图标截图为空')
  await mkdir(outDir, { recursive: true })
  await writeFile(outFile, image.toPNG())
  console.log(`[icon] 已生成 ${outFile} (${image.getSize().width}x${image.getSize().height})`)
  app.quit()
}

main().catch((err) => {
  console.error('[icon] 生成失败', err)
  app.exit(1)
})