import { app, BrowserWindow, desktopCapturer, screen } from 'electron'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function stats(image, x0, y0, x1, y1) {
  const { width } = image.getSize()
  const bmp = image.toBitmap() // BGRA
  let black = 0
  let green = 0
  let total = 0
  for (let y = y0; y < y1; y += 4) {
    for (let x = x0; x < x1; x += 4) {
      const i = (y * width + x) * 4
      const b = bmp[i]
      const g = bmp[i + 1]
      const r = bmp[i + 2]
      total += 1
      if (r < 12 && g < 12 && b < 12) black += 1
      if (g > 70 && g > r + 25 && g > b + 10) green += 1
    }
  }
  return {
    black: +(black / total * 100).toFixed(1),
    green: +(green / total * 100).toFixed(1)
  }
}

async function shot(label) {
  const display = screen.getPrimaryDisplay()
  const scale = display.scaleFactor
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: {
      width: Math.round(display.bounds.width * scale),
      height: Math.round(display.bounds.height * scale)
    }
  })
  const image = sources[0].thumbnail
  const { width, height } = image.getSize()
  const x0 = Math.round(width * 0.25)
  const x1 = Math.round(width * 0.55)
  const y0 = Math.round(height * 0.3)
  const y1 = Math.round(height * 0.6)
  const r = stats(image, x0, y0, x1, y1)
  console.log(`[probe] ${label}: ${width}x${height} black=${r.black}% green=${r.green}%`)
  return r
}

app.whenReady().then(async () => {
  const primary = screen.getPrimaryDisplay()
  const all = screen.getAllDisplays()
  const union = all.reduce(
    (acc, d) => ({
      x: Math.min(acc.x, d.bounds.x),
      y: Math.min(acc.y, d.bounds.y),
      r: Math.max(acc.r, d.bounds.x + d.bounds.width),
      b: Math.max(acc.b, d.bounds.y + d.bounds.height)
    }),
    { x: Infinity, y: Infinity, r: -Infinity, b: -Infinity }
  )
  const unionBounds = { x: union.x, y: union.y, width: union.r - union.x, height: union.b - union.y }
  console.log('[probe] displays', all.map((d) => ({ ...d.bounds, scale: d.scaleFactor })))
  console.log('[probe] union', unionBounds)

  await sleep(600)
  const baseline = await shot('desktop-baseline')

  const win = new BrowserWindow({
    x: primary.bounds.x + primary.bounds.width - 419,
    y: primary.bounds.y,
    width: 419,
    height: primary.bounds.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    show: true,
    webPreferences: { sandbox: false, backgroundThrottling: false }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.loadURL(
    'data:text/html,' +
      encodeURIComponent(
        '<html><body style="margin:0;background:transparent"><div style="position:fixed;right:0;top:0;width:36px;height:250px;background:#2f8f4f"></div></body></html>'
      )
  )
  await sleep(1400)
  console.log('[probe] bounds panel', win.getBounds())
  const panel = await shot('panel-size-419')

  win.setBounds(unionBounds, false)
  await sleep(1400)
  console.log('[probe] bounds union', win.getBounds())
  const big = await shot('union-size')

  win.setBounds(primary.workArea, false)
  await sleep(1400)
  console.log('[probe] bounds workarea', win.getBounds())
  const full = await shot('full-workarea')

  win.setBounds(primary.bounds, false)
  await sleep(1400)
  console.log('[probe] bounds fullscreen-bounds', win.getBounds())
  const fullBounds = await shot('full-bounds')

  // 还原后再次放大，模拟真实拖动结束时的往返
  win.setBounds({ x: primary.bounds.x + primary.bounds.width - 36, y: primary.bounds.y, width: 36, height: 250 }, false)
  await sleep(1200)
  console.log('[probe] bounds restored', win.getBounds())
  const restored = await shot('restored-36x250')

  win.setBounds(unionBounds, false)
  await sleep(1400)
  console.log('[probe] bounds union-again', win.getBounds())
  const bigAgain = await shot('union-again')

  console.log('[probe] RESULT', JSON.stringify({ baseline, panel, big, full, fullBounds, restored, bigAgain }))
  win.destroy()
  app.quit()
})