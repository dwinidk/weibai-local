import { app, BrowserWindow, screen } from 'electron'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import dayjs from 'dayjs'
import { endOfLocalDay } from '../shared/time'
import type { TodoStore } from '../core/store'
import { expandedBounds } from './window-layout'

const INITIAL_DELAY_MS = 900
const COLLAPSE_SETTLE_MS = 700
const EXPAND_SETTLE_MS = 700

export function enableShotMode(win: BrowserWindow, outputDir: string, store: TodoStore): void {
  win.webContents.once('did-finish-load', () => {
    void runStages(win, outputDir, store)
  })
}

async function runStages(
  win: BrowserWindow,
  outputDir: string,
  store: TodoStore
): Promise<void> {
  try {
    await delay(INITIAL_DELAY_MS)
    await capture(win, outputDir, '01-collapsed.png')
    check((await rendererWidth(win)) === 36, '收起态窗口宽度应为 36')

    await expand(win)
    await delay(50)
    await capture(win, outputDir, '02-expanding.png', false)
    await delay(EXPAND_SETTLE_MS)
    await capture(win, outputDir, '03-expanded.png')
    const expandedArea = screen.getDisplayMatching(win.getBounds()).workArea
    const expectedExpanded = expandedBounds(expandedArea, 'right')
    check(
      win.getBounds().width === expectedExpanded.width &&
        (await rendererWidth(win)) === expectedExpanded.width,
      `展开态窗口应覆盖面板与阴影净空（期望 ${expectedExpanded.width}px）`
    )
    check(await hasClass(win, 'is-open'), '展开后应带 is-open')
    await delay(200)
    check(win.getOpacity() === 1, '展开后窗口应恢复显示')

    await waitFor(
      win,
      "document.querySelectorAll('.day-list .row').length >= 4",
      '今日列表渲染'
    )
    const initialProgress = await textContent(win, '.progress')
    check(initialProgress.includes('2/5'), `初始进度应来自数据层：${initialProgress}`)

    const dueAt = Math.min(Date.now() + 45 * 60_000, endOfLocalDay(Date.now()) - 60_000)
    const created = await store.create({
      kind: 'task',
      title: 'MCP 新增：检查今日清单',
      dueAt,
      source: 'mcp'
    })
    await waitFor(
      win,
      "document.querySelector('.day-list')?.textContent.includes('MCP 新增：检查今日清单') === true",
      '增量新增渲染'
    )
    check((await textContent(win, '.progress')).includes('2/6'), '新增后进度应为 2/6')
    await capture(win, outputDir, '04-live-update.png')

    await store.setStatus(created.id, 'done')
    await waitFor(
      win,
      "document.querySelector('.progress')?.textContent.includes('3/6') === true",
      '增量更新进度'
    )
    check(
      (await textContent(win, '.day-list')).includes('MCP 新增：检查今日清单'),
      '完成后条目仍保留在列表'
    )
    console.log('[shot] 行为检查：数据首屏 / 增量新增 / 增量更新 通过')

    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'night'", '夜间主题')
    await delay(600)
    const nightPrefs = JSON.parse(await readFile(join(store.dataDir, 'prefs.json'), 'utf8')) as {
      theme?: string
    }
    check(nightPrefs.theme === 'night', '主题选择应持久化为 night')
    await capture(win, outputDir, '08-night.png')

    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'day'", '恢复白天主题')
    await delay(600)
    const dayPrefs = JSON.parse(await readFile(join(store.dataDir, 'prefs.json'), 'utf8')) as {
      theme?: string
    }
    check(dayPrefs.theme === 'day', '主题选择应持久化为 day')
    console.log('[shot] 行为检查：日夜主题切换与持久化 通过')

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '皮肤菜单')
    await win.webContents.executeJavaScript(
      "Array.from(document.querySelectorAll('.app-menu__item--choice')).find((el) => el.textContent.includes('雾蓝'))?.click()"
    )
    await waitFor(win, "document.documentElement.dataset.skin === 'mist'", '雾蓝皮肤')
    await delay(600)
    const skinPrefs = JSON.parse(await readFile(join(store.dataDir, 'prefs.json'), 'utf8')) as {
      skin?: string
    }
    check(skinPrefs.skin === 'mist', '皮肤选择应持久化为 mist')
    await win.webContents.executeJavaScript('window.api.expandShell()')
    await waitFor(
      win,
      "document.querySelector('.shell')?.classList.contains('is-open') === true",
      '雾蓝面板展开'
    )
    await delay(160)
    await capture(win, outputDir, '28-mist.png')

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '雾蓝皮肤菜单')
    await delay(180)
    await capture(win, outputDir, '29-mist-menu.png')
    await pressEscape(win)
    await waitFor(win, "document.querySelector('.app-menu') === null", 'Esc 关闭皮肤菜单')

    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'night'", '雾蓝夜间')
    await delay(250)
    await capture(win, outputDir, '30-mist-night.png')
    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'day'", '雾蓝白天')

    await win.webContents.executeJavaScript('window.api.collapseShell()')
    await waitFor(
      win,
      "document.querySelector('.shell')?.classList.contains('is-collapsed') === true",
      '雾蓝收起'
    )
    await delay(600)
    await capture(win, outputDir, '31-mist-strip.png')
    await win.webContents.executeJavaScript('window.api.expandShell()')
    await waitFor(
      win,
      "document.querySelector('.shell')?.classList.contains('is-open') === true",
      '雾蓝重新展开'
    )
    await delay(200)

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '荧石皮肤菜单')
    await win.webContents.executeJavaScript(
      "Array.from(document.querySelectorAll('.app-menu__item--choice')).find((el) => el.textContent.includes('荧石'))?.click()"
    )
    await waitFor(win, "document.documentElement.dataset.skin === 'fluorite'", '荧石皮肤')
    await delay(600)
    const fluoritePrefs = JSON.parse(await readFile(join(store.dataDir, 'prefs.json'), 'utf8')) as {
      skin?: string
    }
    check(fluoritePrefs.skin === 'fluorite', '皮肤选择应持久化为 fluorite')
    await delay(160)
    await capture(win, outputDir, '32-fluorite.png')

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '荧石皮肤菜单展开')
    await delay(180)
    await capture(win, outputDir, '33-fluorite-menu.png')
    await pressEscape(win)
    await waitFor(win, "document.querySelector('.app-menu') === null", 'Esc 关闭荧石菜单')

    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'night'", '荧石夜间')
    await delay(250)
    await capture(win, outputDir, '34-fluorite-night.png')
    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'day'", '荧石白天')

    await win.webContents.executeJavaScript('window.api.collapseShell()')
    await waitFor(
      win,
      "document.querySelector('.shell')?.classList.contains('is-collapsed') === true",
      '荧石收起'
    )
    await delay(600)
    await capture(win, outputDir, '35-fluorite-strip.png')
    await win.webContents.executeJavaScript('window.api.expandShell()')
    await waitFor(
      win,
      "document.querySelector('.shell')?.classList.contains('is-open') === true",
      '荧石重新展开'
    )
    await delay(200)

    await click(win, '.view-tabs .view-tab:nth-child(2)')
    await waitFor(win, "document.querySelector('.month-view') !== null", '荧石月视图')
    await delay(250)
    await capture(win, outputDir, '36-fluorite-month.png')
    await click(win, '.view-tabs .view-tab:nth-child(1)')
    await waitFor(win, "document.querySelector('.week-strip') !== null", '荧石恢复日视图')
    await delay(200)

    await click(win, '.search-button')
    await waitFor(win, "document.querySelector('.search-panel') !== null", '荧石搜索面板')
    await win.webContents.executeJavaScript(
      `(() => {
        const input = document.querySelector('.search-field input')
        if (!input) return
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
        setter.call(input, 'MCP')
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })()`
    )
    await waitFor(
      win,
      "document.querySelector('.search-result')?.textContent.includes('MCP 新增：检查今日清单') === true",
      '荧石搜索结果'
    )
    await delay(200)
    await capture(win, outputDir, '37-fluorite-search.png')
    await pressEscape(win)
    await waitFor(win, "document.querySelector('.search-panel') === null", 'Esc 关闭荧石搜索')

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '荧石接入菜单')
    await click(win, '.app-menu__item')
    await waitFor(win, "document.querySelector('.mcp-page') !== null", '荧石接入页')
    await delay(250)
    await capture(win, outputDir, '38-fluorite-mcp.png')
    await pressEscape(win)
    await waitFor(win, "document.querySelector('.mcp-page') === null", 'Esc 关闭荧石接入页')
    await delay(200)

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '恢复纸张菜单')
    await win.webContents.executeJavaScript(
      "Array.from(document.querySelectorAll('.app-menu__item--choice')).find((el) => el.textContent.includes('纸张'))?.click()"
    )
    await waitFor(win, "document.documentElement.dataset.skin === 'paper'", '恢复纸张皮肤')
    console.log('[shot] 行为检查：皮肤切换与持久化 通过')

    const yesterdayLabel = dayjs().subtract(1, 'day').format('M月D日')
    await click(win, '.date-nav__btn--prev')
    await waitFor(
      win,
      `document.querySelector('.date-title__main')?.textContent.includes(${JSON.stringify(yesterdayLabel)}) === true`,
      '前一天标题'
    )
    await capture(win, outputDir, '09-date-nav.png')

    await click(win, '.date-title')
    await waitFor(win, "document.querySelector('.mini-calendar') !== null", '小日历浮层')
    await capture(win, outputDir, '10-calendar.png')
    await pressEscape(win)
    await waitFor(win, "document.querySelector('.mini-calendar') === null", 'Esc 关闭小日历')
    check((await rendererWidth(win)) > 36, 'Esc 关闭小日历不应收起面板')
    check(await hasClass(win, 'is-open'), '关闭小日历后面板应保持展开')

    const todayLabel = dayjs().format('M月D日')
    await click(win, '.date-nav__btn--today')
    await waitFor(
      win,
      `document.querySelector('.date-title__main')?.textContent.includes(${JSON.stringify(todayLabel)}) === true`,
      '回到今天'
    )
    await waitFor(
      win,
      "document.querySelector('.progress')?.textContent.includes('3/6') === true",
      '回到今天后进度'
    )

    const today = dayjs()
    const weekStart = today.subtract((today.day() + 6) % 7, 'day')
    const stripTarget =
      weekStart.format('YYYY-MM-DD') === today.format('YYYY-MM-DD')
        ? weekStart.add(1, 'day')
        : weekStart
    const stripKey = stripTarget.format('YYYY-MM-DD')
    await click(win, `.week-strip__day[data-date="${stripKey}"]`)
    await waitFor(
      win,
      `document.querySelector('.week-strip__day.is-selected')?.getAttribute('data-date') === ${JSON.stringify(stripKey)}`,
      '周条选中日期'
    )
    await waitFor(
      win,
      `document.querySelector('.date-title__main')?.textContent.includes(${JSON.stringify(stripTarget.format('M月D日'))}) === true`,
      '周条切换标题'
    )
    await click(win, '.date-nav__btn--today')
    await waitFor(
      win,
      `document.querySelector('.date-title__main')?.textContent.includes(${JSON.stringify(todayLabel)}) === true`,
      '周条后回到今天'
    )
    console.log('[shot] 行为检查：日期切换 / 周条 / 小日历 / Esc 分层 通过')

    await pressEscape(win)
    await delay(COLLAPSE_SETTLE_MS)
    check((await rendererWidth(win)) === 36, 'Esc 后应收回窄条')
    check(await hasClass(win, 'is-collapsed'), 'Esc 后应带 is-collapsed')

    await expand(win)
    await delay(EXPAND_SETTLE_MS)
    await transferFocusAway(win)
    await delay(COLLAPSE_SETTLE_MS)
    check((await rendererWidth(win)) === 36, '失焦后应收起')
    console.log('[shot] 行为检查：展开 / Esc / 失焦收起 通过')

    const beforeDrag = win.getBounds()
    const area = screen.getDisplayMatching(beforeDrag).workArea
    win.focus()
    win.webContents.focus()
    await delay(120)
    await mouseDown(win, 18, 60)
    await delay(30)
    await mouseMove(win, 28, 68)
    await delay(250)
    await waitFor(win, "window.innerWidth > 100", '磁贴拖动展开为工作区')
    await waitFor(
      win,
      "document.querySelector('.tile-floating')?.dataset.phase === 'dragging'",
      '磁贴进入拖动圆形'
    )
    await dispatchPointer(
      win,
      'pointermove',
      area.x + Math.round(area.width / 2) - 220,
      area.y + Math.round(area.height / 2)
    )
    await delay(120)
    await finishAnimations(win)
    check(
      (await win.webContents.executeJavaScript(
        "getComputedStyle(document.querySelector('.tile-floating')).width"
      )) === '60px',
      '拖动态磁贴宽度应为 60px'
    )
    check(
      (await win.webContents.executeJavaScript(
        "document.querySelectorAll('.edge-drop-zone').length"
      )) === 2,
      '拖动时应显示左右两条吸附轨道'
    )
    check(
      await hoverRail(win, 'left'),
      '中线左侧应高亮左侧轨道'
    )
    await capture(win, outputDir, '05-dragged.png')

    await dispatchPointer(win, 'pointermove', area.x + 120, area.y + Math.round(area.height / 2))
    await dispatchPointer(win, 'pointerup', area.x + 120, area.y + Math.round(area.height / 2))
    await mouseUp(win, area.x + 120, area.y + Math.round(area.height / 2))
    await waitFor(
      win,
      "document.querySelector('.tile-floating')?.dataset.phase === 'snapping'",
      '松手进入吸附'
    )
    await waitFor(
      win,
      "document.querySelector('.tile-floating') === null",
      '吸附完成后回到贴边磁贴',
      2500
    )
    const afterDrag = win.getBounds()
    check(afterDrag.width === 36, '吸附完成后应恢复 36px 磁贴')
    check(afterDrag.x === area.x, '拖到左侧后应吸附左边')
    check(await hasClass(win, 'shell--left'), '吸附左侧后渲染层应使用左侧样式')
    await delay(150)
    const dragPrefs = JSON.parse(await readFile(prefsPath(), 'utf8')) as {
      edge?: string
      offsetRatio?: number
    }
    check(dragPrefs.edge === 'left', '磁贴吸附应持久化吸附边')
    check(typeof dragPrefs.offsetRatio === 'number', '磁贴吸附应持久化纵向比例')
    console.log('[shot] 行为检查：磁贴圆形拖动 / 轨道高亮 / 吸附回位 通过')

    await expand(win)
    await delay(EXPAND_SETTLE_MS)
    await capture(win, outputDir, '06-left-expanded.png')
    await rendererDrag(win, 'panel', area.x + 200, area.y + 42, area.x + 60, area.y + 42)
    await delay(COLLAPSE_SETTLE_MS)
    check((await rendererWidth(win)) === 36, '面板向外拖后应收起')
    check((await rendererWidth(win)) === 36 && win.getBounds().x === area.x, '收起后仍贴左侧')
    check((await panelOffsetX(win)) <= -35, '收起后面板应完全移出窗口')
    await capture(win, outputDir, '07-collapsed-after-drag.png')

    const prefs = JSON.parse(await readFile(prefsPath(), 'utf8')) as {
      edge?: string
      offsetRatio?: number
    }
    check(prefs.edge === 'left', '窗口位置偏好应持久化吸附边')
    check(typeof prefs.offsetRatio === 'number', '窗口位置偏好应持久化纵向比例')
    console.log('[shot] 行为检查：面板外拖收起 / 位置持久化 通过')

    await expand(win)
    await delay(EXPAND_SETTLE_MS)
    await click(win, '.date-nav__btn--today')
    const todayKey = dayjs().format('YYYY-MM-DD')
    const todayPayload = store.getDayPayload(todayKey)
    for (const todo of todayPayload.todos) {
      if (todo.status !== 'cancelled' && todo.status !== 'done') {
        await store.setStatus(todo.id, 'done')
      }
    }
    await waitFor(
      win,
      "document.querySelector('.progress')?.textContent.includes('全部完成 · 100%') === true",
      '全部完成进度'
    )
    await waitFor(
      win,
      "document.querySelector('.day-list')?.textContent.includes('今天的安排都完成了') === true",
      '全部完成提示'
    )
    await capture(win, outputDir, '11-complete.png')
    check(
      (await win.webContents.executeJavaScript(
        "document.querySelector('details.archive')?.open === false"
      )) === true,
      '已完成与已取消应默认折叠'
    )
    await click(win, '.archive__summary')
    await waitFor(win, "document.querySelector('details.archive')?.open === true", '归档展开')
    await click(win, '.archive__summary')
    await waitFor(win, "document.querySelector('details.archive')?.open === false", '归档收起')
    console.log('[shot] 行为检查：100% 完成态 / 归档折叠 通过')

    const tomorrowLabel = dayjs().add(1, 'day').format('M月D日')
    await click(win, '.date-nav__btn--next')
    await waitFor(
      win,
      `document.querySelector('.date-title__main')?.textContent.includes(${JSON.stringify(tomorrowLabel)}) === true`,
      '后一天标题'
    )
    const emptyLabel = dayjs().add(2, 'day').format('M月D日')
    await click(win, '.date-nav__btn--next')
    await waitFor(
      win,
      `document.querySelector('.date-title__main')?.textContent.includes(${JSON.stringify(emptyLabel)}) === true`,
      '空状态日期标题'
    )
    await waitFor(
      win,
      "document.querySelector('.empty-state__title')?.textContent === '这一天还没有待办'",
      '空状态'
    )
    check(
      (await textContent(win, '.day-list__head')).includes('0 项待办'),
      '空状态应保留列表标题与 0 项计数'
    )
    await capture(win, outputDir, '12-empty.png')
    await click(win, '.date-nav__btn--today')
    await waitFor(
      win,
      "document.querySelector('.progress')?.textContent.includes('全部完成 · 100%') === true",
      '空状态后回到今天'
    )
    console.log('[shot] 行为检查：空状态 通过')

    const monthLabel = dayjs().format('YYYY年M月')
    await click(win, '.view-tabs .view-tab:nth-child(2)')
    await waitFor(win, "document.querySelector('.month-view') !== null", '月视图')
    await waitFor(
      win,
      `document.querySelector('.month-view__title')?.textContent === ${JSON.stringify(monthLabel)}`,
      '月视图标题'
    )
    check(
      (await textContent(win, '.progress')).includes('本月完成'),
      '月视图进度应显示本月完成统计'
    )
    check(
      (await win.webContents.executeJavaScript(
        "document.querySelectorAll('.month-grid__days .month-day').length % 7 === 0"
      )) === true,
      '月视图日期格应按 7 列排布'
    )
    check(
      (await win.webContents.executeJavaScript(
        `document.querySelector('.month-day.is-today')?.querySelector('.month-day__num')?.textContent === ${JSON.stringify(String(dayjs().date()))}`
      )) === true,
      '月视图应高亮今天'
    )
    await waitFor(
      win,
      "document.querySelectorAll('.month-day.is-today .month-day__dot').length > 0",
      '月视图今天负荷圆点'
    )
    await delay(200)
    await capture(win, outputDir, '25-month-view.png')

    const monthPrefs = JSON.parse(await readFile(join(store.dataDir, 'prefs.json'), 'utf8')) as {
      view?: string
    }
    check(monthPrefs.view === 'month', '月视图选择应持久化为 month')

    await click(win, '.month-day.is-today')
    await waitFor(win, "document.querySelector('.month-view') === null", '日期格点击回到日视图')
    await waitFor(win, "document.querySelector('.week-strip') !== null", '日视图恢复七日排班')
    await waitFor(
      win,
      `document.querySelector('.date-title__main')?.textContent.includes(${JSON.stringify(todayLabel)}) === true`,
      '日期格点击选中该日期'
    )
    await delay(250)
    const selectionPrefs = JSON.parse(
      await readFile(join(store.dataDir, 'prefs.json'), 'utf8')
    ) as { view?: string }
    check(selectionPrefs.view === 'day', '从月视图选日应回到日视图并持久化')

    await click(win, '.search-button')
    await waitFor(win, "document.querySelector('.search-panel') !== null", '搜索面板')
    await waitFor(
      win,
      "document.activeElement?.matches('.search-field input') === true",
      '搜索输入框自动聚焦'
    )
    await win.webContents.executeJavaScript(
      `(() => {
        const input = document.querySelector('.search-field input')
        if (!input) return
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
        setter.call(input, 'MCP')
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })()`
    )
    await waitFor(
      win,
      "document.querySelector('.search-result')?.textContent.includes('MCP 新增：检查今日清单') === true",
      '搜索结果命中标题'
    )
    check(
      (await textContent(win, '.search-count')).includes('个结果'),
      '搜索结果数量'
    )
    await delay(200)
    await capture(win, outputDir, '26-search.png')

    await click(win, '.search-result')
    await waitFor(win, "document.querySelector('.search-panel') === null", '点击结果关闭搜索')
    await waitFor(win, "document.querySelector('.week-strip') !== null", '结果跳转回日视图')

    await click(win, '.search-button')
    await waitFor(win, "document.querySelector('.search-panel') !== null", '再次打开搜索')
    await win.webContents.executeJavaScript(
      `(() => {
        const input = document.querySelector('.search-field input')
        if (!input) return
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
        setter.call(input, '不存在关键词')
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })()`
    )
    await waitFor(
      win,
      "document.querySelector('.search-empty')?.textContent.includes('没有找到相关待办') === true",
      '搜索空结果'
    )
    await capture(win, outputDir, '27-search-empty.png')
    await pressEscape(win)
    await waitFor(win, "document.querySelector('.search-panel') === null", 'Esc 关闭搜索')
    await waitFor(
      win,
      "document.activeElement?.classList.contains('search-button') === true",
      'Esc 关闭搜索后焦点回到搜索按钮'
    )
    check((await rendererWidth(win)) > 36, 'Esc 关闭搜索不应收起面板')
    console.log('[shot] 行为检查：日/月切换 / 月视图 / 搜索 通过')

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '三点菜单')
    check(
      (await win.webContents.executeJavaScript(
        "getComputedStyle(document.querySelector('.app-menu')).width"
      )) === '232px',
      '菜单宽度应为 232px'
    )
    await delay(180)
    await capture(win, outputDir, '13-menu.png')
    await win.webContents.executeJavaScript(
      "document.querySelector('.app-menu')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))"
    )
    await delay(80)
    check(
      (await win.webContents.executeJavaScript(
        "document.activeElement?.textContent?.includes('刷新数据') === true"
      )) === true,
      '菜单方向键应在条目间移动焦点'
    )
    await win.webContents.executeJavaScript(
      "document.querySelector('.app-menu')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))"
    )
    await waitFor(win, "document.querySelector('.app-menu') === null", 'Esc 关闭菜单')
    await waitFor(
      win,
      "document.activeElement?.classList.contains('more-toggle') === true",
      'Esc 关闭菜单后焦点回到更多按钮'
    )

    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '再次打开菜单')
    await win.webContents.executeJavaScript(
      "document.querySelectorAll('.app-menu__item')[1]?.click()"
    )
    await waitFor(
      win,
      "document.querySelector('.mcp-status')?.textContent.includes('数据已刷新') === true",
      '刷新数据反馈'
    )
    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '刷新后打开菜单')
    await click(win, '.app-menu__item')
    await waitFor(win, "document.querySelector('.mcp-page') !== null", '接入 AI 页面')
    await waitFor(
      win,
      "document.querySelector('.guide-step__title')?.textContent.includes('让 AI 接入未白') === true",
      '接入步骤一'
    )
    await waitFor(
      win,
      "document.querySelector('.method-card__code')?.textContent.includes('••••••') === true",
      '脱敏配置预览'
    )
    const guideText = await textContent(win, '.mcp-page')
    check(!guideText.includes('pb_'), '接入页不应出现明文密钥')
    check(
      (await win.webContents.executeJavaScript(
        "document.querySelectorAll('.guide-progress__seg.is-active').length"
      )) === 1,
      '步骤一应高亮首段进度'
    )
    await capture(win, outputDir, '14-connect-step1.png')

    await click(win, '.primary-wide')
    await waitFor(
      win,
      "document.querySelector('.guide-step__title')?.textContent.includes('粘贴到 AI 客户端') === true",
      '接入步骤二'
    )
    await waitFor(
      win,
      "document.querySelector('.config-code')?.textContent.includes('••••••') === true",
      '步骤二配置预览'
    )
    const stepTwoText = await textContent(win, '.mcp-page')
    check(!stepTwoText.includes('pb_'), '步骤二不应出现明文密钥')
    check(
      (await win.webContents.executeJavaScript(
        "document.querySelectorAll('.guide-progress__seg.is-active').length"
      )) === 2,
      '步骤二应高亮两段进度'
    )
    await capture(win, outputDir, '15-connect-step2.png')

    await click(win, '.secondary-wide')
    await waitFor(
      win,
      "document.querySelector('.secondary-wide')?.classList.contains('is-copied') === true",
      '复制成功反馈'
    )
    await capture(win, outputDir, '16-copied.png')

    await click(win, '.primary-wide')
    await waitFor(
      win,
      "document.querySelector('.guide-step__title')?.textContent.includes('等待 AI 连接') === true",
      '等待连接'
    )
    await capture(win, outputDir, '17-waiting.png')

    const calledAt = Date.now()
    win.webContents.send('mcp:called', {
      calledAt,
      activity: { at: calledAt, action: 'list', title: '今日安排' }
    })
    await waitFor(
      win,
      "document.querySelector('.guide-step__title')?.textContent.includes('接入成功') === true",
      '接入成功'
    )
    await capture(win, outputDir, '18-connected.png')
    await click(win, '.primary-wide')
    await waitFor(win, "document.querySelector('.mcp-page') === null", '完成接入后关闭页面')
    await waitFor(
      win,
      "document.querySelector('.mcp-status')?.textContent.includes('MCP 已连接') === true",
      '底栏连接状态'
    )
    await waitFor(
      win,
      "document.activeElement?.classList.contains('more-toggle') === true",
      '关闭接入页后焦点回到更多按钮'
    )
    await win.webContents.executeJavaScript(
      "document.activeElement instanceof HTMLElement && document.activeElement.blur()"
    )
    await capture(win, outputDir, '19-footer-connected.png')

    await click(win, '.mcp-status')
    await waitFor(win, "document.querySelector('.service-hero') !== null", '连接详情页')
    await waitFor(
      win,
      "document.querySelector('.activity-list')?.textContent.includes('AI 读取「今日安排」') === true",
      '调用记录'
    )
    check(
      (await textContent(win, '.connection-facts')).includes('127.0.0.1'),
      '连接详情应展示本机监听地址'
    )
    await capture(win, outputDir, '20-detail.png')

    await click(win, '.reset-button')
    await waitFor(win, "document.querySelector('.reset-key.is-confirming') !== null", '重置确认')
    await capture(win, outputDir, '21-reset-confirm.png')
    await click(win, '.reset-button--quiet')
    await waitFor(win, "document.querySelector('.reset-key.is-confirming') === null", '取消重置')
    await click(win, '.mcp-header-btn[aria-label="关闭"]')
    await waitFor(win, "document.querySelector('.mcp-page') === null", '关闭连接详情')
    console.log('[shot] 行为检查：三点菜单 / 接入引导 / 复制反馈 / 等待与成功 / 连接详情 通过')

    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'night'", '夜间主题复查')
    await delay(250)
    await click(win, '.more-toggle')
    await waitFor(win, "document.querySelector('.app-menu') !== null", '夜间菜单')
    await delay(180)
    await capture(win, outputDir, '22-night-menu.png')
    await click(win, '.app-menu__item')
    await waitFor(
      win,
      "document.querySelector('.guide-step__title')?.textContent.includes('让 AI 接入未白') === true",
      '夜间接入页'
    )
    await delay(150)
    await capture(win, outputDir, '23-night-guide.png')
    await pressEscape(win)
    await waitFor(win, "document.querySelector('.mcp-page') === null", 'Esc 关闭接入页')
    await pressEscape(win)
    await delay(COLLAPSE_SETTLE_MS)
    check((await rendererWidth(win)) === 36, '夜间拖动前应收起窄条')
    check(
      (await win.webContents.executeJavaScript(
        "document.documentElement.dataset.theme === 'night'"
      )) === true,
      '夜间拖动前主题应为 night'
    )

    const nightArea = screen.getDisplayMatching(win.getBounds()).workArea
    win.focus()
    win.webContents.focus()
    await delay(120)
    await mouseDown(win, 18, 70)
    await delay(30)
    await mouseMove(win, 32, 82)
    await waitFor(win, "window.innerWidth > 100", '夜间磁贴拖动展开')
    await waitFor(
      win,
      "document.querySelector('.tile-floating')?.dataset.phase === 'dragging'",
      '夜间磁贴拖动圆形'
    )
    await dispatchPointer(
      win,
      'pointermove',
      nightArea.x + Math.round(nightArea.width / 2) + 220,
      nightArea.y + Math.round(nightArea.height / 2)
    )
    await delay(120)
    await finishAnimations(win)
    check(
      (await win.webContents.executeJavaScript(
        "getComputedStyle(document.querySelector('.tile-floating')).backgroundColor"
      )) === 'rgb(120, 145, 135)',
      '夜间拖动态应使用更明亮的灰绿色'
    )
    check(
      await hoverRail(win, 'right'),
      '中线右侧应高亮右侧轨道'
    )
    await capture(win, outputDir, '24-tile-drag-night.png')

    await pressEscape(win)
    await dispatchPointer(
      win,
      'pointerup',
      nightArea.x + Math.round(nightArea.width / 2) + 220,
      nightArea.y + Math.round(nightArea.height / 2)
    )
    await mouseUp(
      win,
      nightArea.x + Math.round(nightArea.width / 2) + 220,
      nightArea.y + Math.round(nightArea.height / 2)
    )
    await waitFor(
      win,
      "document.querySelector('.tile-floating') === null",
      'Esc 取消拖动并回到原吸附边',
      2500
    )
    const cancelled = win.getBounds()
    check(cancelled.width === 36 && cancelled.x === nightArea.x, '取消拖动应回到原吸附边')
    check(
      (await win.webContents.executeJavaScript(
        "document.documentElement.dataset.theme === 'night'"
      )) === true,
      '取消拖动不应改变主题'
    )

    await mouseDown(win, 18, 70)
    await delay(30)
    await mouseUp(win, 18, 70)
    await waitFor(
      win,
      "document.querySelector('.shell')?.classList.contains('is-open') === true",
      '点击磁贴展开面板'
    )
    check(await hasClass(win, 'is-open'), '未移动的点击应展开面板')
    await delay(200)
    check(win.getOpacity() === 1, '点击展开后窗口应恢复显示')
    await click(win, '.theme-toggle')
    await waitFor(win, "document.documentElement.dataset.theme === 'day'", '恢复白天主题')
    console.log('[shot] 行为检查：夜间拖动 / Esc 取消 / 点击展开 通过')
  } catch (err) {
    console.error('[shot] 截图或行为检查失败', err)
    try {
      const state = (await win.webContents.executeJavaScript(
        `JSON.stringify({
          title: document.querySelector('.date-title__main')?.textContent ?? '',
          progress: document.querySelector('.progress')?.textContent ?? '',
          empty: document.querySelector('.empty__title')?.textContent ?? '',
          selected: document.querySelector('.week-strip__day.is-selected')?.getAttribute('data-date') ?? ''
        })`
      )) as string
      console.error('[shot] 当前界面', state)
    } catch {
      console.error('[shot] 无法读取当前界面状态')
    }
    process.exitCode = 1
  } finally {
    app.quit()
  }
}

async function capture(
  win: BrowserWindow,
  outputDir: string,
  name: string,
  fresh = true
): Promise<void> {
  if (win.isDestroyed()) throw new Error('窗口已销毁')
  if (!win.isVisible()) {
    win.show()
    await delay(250)
  }
  if (fresh) {
    win.webContents.invalidate()
    await delay(100)
    await win.webContents.capturePage()
    await delay(60)
  }
  const image = await win.webContents.capturePage()
  await mkdir(outputDir, { recursive: true })
  const file = join(outputDir, name)
  await writeFile(file, image.toPNG())
  console.log(`[shot] 已保存 ${file}`)
}

async function expand(win: BrowserWindow): Promise<void> {
  await win.webContents.executeJavaScript('window.api.expandShell()')
}

async function transferFocusAway(win: BrowserWindow): Promise<void> {
  const other = new BrowserWindow({
    x: 40,
    y: 40,
    width: 160,
    height: 100,
    frame: false,
    skipTaskbar: true
  })
  other.show()
  other.focus()
  await delay(250)
  console.log('[shot] 焦点转移后主窗口是否仍聚焦:', win.isFocused())
  other.destroy()
}

async function pressEscape(win: BrowserWindow): Promise<void> {
  await win.webContents.executeJavaScript(
    "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))"
  )
}

async function mouseDown(win: BrowserWindow, x: number, y: number): Promise<void> {
  win.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 })
}

async function mouseMove(win: BrowserWindow, x: number, y: number): Promise<void> {
  win.webContents.sendInputEvent({
    type: 'mouseMove',
    x: Math.round(x),
    y: Math.round(y),
    button: 'left',
    modifiers: ['leftbuttondown']
  })
}

async function mouseUp(win: BrowserWindow, x: number, y: number): Promise<void> {
  win.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 })
}

async function dispatchPointer(
  win: BrowserWindow,
  type: 'pointermove' | 'pointerup',
  x: number,
  y: number
): Promise<void> {
  await win.webContents.executeJavaScript(
    `window.dispatchEvent(new PointerEvent(${JSON.stringify(type)}, {
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      clientX: ${Math.round(x)},
      clientY: ${Math.round(y)},
      bubbles: true
    }))`
  )
}

async function hoverRail(
  win: BrowserWindow,
  side: 'left' | 'right'
): Promise<boolean> {
  const clientX =
    side === 'left' ? 'window.innerWidth / 2 - 220' : 'window.innerWidth / 2 + 220'
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await win.webContents.executeJavaScript(
      `window.dispatchEvent(new PointerEvent('pointermove', {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        clientX: ${clientX},
        clientY: window.innerHeight / 2,
        bubbles: true
      }))`
    )
    await delay(100)
    const active = await win.webContents.executeJavaScript(
      `document.querySelector('.edge-drop-zone--${side}')?.classList.contains('is-active') === true`
    )
    if (active) return true
  }
  return false
}

async function finishAnimations(win: BrowserWindow): Promise<void> {
  await win.webContents.executeJavaScript(
    `(() => {
      document.getAnimations().forEach((animation) => animation.finish())
      const tile = document.querySelector('.tile-floating')
      if (!tile) return
      tile.style.transition = 'none'
      tile.style.display = 'none'
      void tile.offsetWidth
      tile.style.display = ''
    })()`
  )
  await delay(60)
  await win.webContents.capturePage()
}

async function rendererDrag(
  win: BrowserWindow,
  _kind: 'panel',
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): Promise<void> {
  await win.webContents.executeJavaScript(
    `(() => {
      const el = document.querySelector('.panel__brand')
      if (!el) return
      const fire = (type, x, y, buttons) =>
        el.dispatchEvent(new PointerEvent(type, {
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
          button: 0,
          buttons,
          clientX: x - window.screenX,
          clientY: y - window.screenY,
          screenX: x,
          screenY: y,
          bubbles: true,
          cancelable: true
        }))
      fire('pointerdown', ${fromX}, ${fromY}, 1)
      fire('pointermove', ${toX}, ${toY}, 1)
      fire('pointerup', ${toX}, ${toY}, 0)
    })()`
  )
}

async function click(win: BrowserWindow, selector: string): Promise<void> {
  await win.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(selector)})?.click()`
  )
}

async function rendererWidth(win: BrowserWindow): Promise<number> {
  return (await win.webContents.executeJavaScript('window.innerWidth')) as number
}

async function textContent(win: BrowserWindow, selector: string): Promise<string> {
  return (await win.webContents.executeJavaScript(
    `document.querySelector(${JSON.stringify(selector)})?.textContent ?? ''`
  )) as string
}

async function waitFor(
  win: BrowserWindow,
  expression: string,
  label: string,
  timeoutMs = 2000
): Promise<void> {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    const ok = (await win.webContents.executeJavaScript(expression)) as boolean
    if (ok) return
    await delay(50)
  }
  throw new Error(`行为检查失败：等待超时（${label}）`)
}

async function hasClass(win: BrowserWindow, name: string): Promise<boolean> {
  return (await win.webContents.executeJavaScript(
    `document.querySelector('.shell')?.classList.contains('${name}') === true`
  )) as boolean
}

async function panelOffsetX(win: BrowserWindow): Promise<number> {
  return (await win.webContents.executeJavaScript(
    `(() => {
      const dock = document.querySelector('.dock')
      if (!dock) return 0
      const match = getComputedStyle(dock).transform.match(/matrix\\(([^)]+)\\)/)
      return match ? Number(match[1].split(',')[4]) : 0
    })()`
  )) as number
}

function prefsPath(): string {
  const path = process.env.TODO_SHELL_PREFS
  if (!path) throw new Error('缺少 TODO_SHELL_PREFS')
  return path
}

function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(`行为检查失败：${message}`)
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}