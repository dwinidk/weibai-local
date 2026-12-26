import { afterEach, describe, expect, it, vi } from 'vitest'

type Listener = (...args: any[]) => void

const mocks = vi.hoisted(() => {
  const makeWin = (title: string) => {
    const win: any = {
      title,
      visible: false,
      destroyed: false,
      focused: false,
      minimized: false,
      alwaysOnTop: false,
      alwaysOnTopLevel: '',
      opacity: 1,
      bounds: { x: 0, y: 0, width: 36, height: 250 },
      moveTopCount: 0,
      hideCount: 0,
      restoreCount: 0,
      listeners: new Map<string, Listener[]>(),
      webContents: {
        send: () => undefined,
        on: () => undefined,
        isDevToolsOpened: () => false,
        isDestroyed: () => false
      },
      on(event: string, fn: Listener) {
        const list = win.listeners.get(event) ?? []
        list.push(fn)
        win.listeners.set(event, list)
        return win
      },
      once(event: string, fn: Listener) {
        const wrapped: Listener = (...args: any[]) => {
          const list = win.listeners.get(event) ?? []
          win.listeners.set(event, list.filter((item: Listener) => item !== wrapped))
          fn(...args)
        }
        return win.on(event, wrapped)
      },
      emit(event: string, ...args: any[]) {
        for (const fn of [...(win.listeners.get(event) ?? [])]) fn(...args)
      },
      isDestroyed: () => win.destroyed,
      isVisible: () => win.visible,
      isFocused: () => win.focused,
      show: () => { win.visible = true; win.focused = true },
      showInactive: () => { win.visible = true; win.minimized = false },
      hide: () => { win.hideCount += 1; win.visible = false },
      focus: () => { win.focused = true },
      setOpacity: (value: number) => { win.opacity = value },
      getOpacity: () => win.opacity,
      setAlwaysOnTop: (flag: boolean, level = '') => { win.alwaysOnTop = flag; win.alwaysOnTopLevel = level },
      isAlwaysOnTop: () => win.alwaysOnTop,
      moveTop: () => { win.moveTopCount += 1 },
      setBounds: (next: any) => { win.bounds = { ...next } },
      getBounds: () => ({ ...win.bounds }),
      isMinimized: () => win.minimized,
      restore: () => { win.minimized = false; win.restoreCount += 1 },
      isMaximized: () => false,
      close: () => { win.destroyed = true; win.emit('closed') }
    }
    return win
  }
  const ipcHandlers = new Map<string, Listener>()
  const ipcListeners = new Map<string, Listener>()
  return {
    makeWin,
    shellWin: makeWin('未白'),
    notesWin: makeWin('未白 — 笔记'),
    ipcHandlers,
    ipcListeners
  }
})

vi.mock('electron', () => {
  const display = {
    id: 1,
    workArea: { x: 0, y: 0, width: 1920, height: 1080 },
    bounds: { x: 0, y: 0, width: 1920, height: 1080 }
  }
  return {
    app: { getPath: () => 'C:/tmp/weibai-shell-test' },
    ipcMain: {
      on: (channel: string, listener: Listener) => { mocks.ipcListeners.set(channel, listener) },
      handle: (channel: string, listener: Listener) => { mocks.ipcHandlers.set(channel, listener) }
    },
    screen: {
      getDisplayMatching: () => display,
      getAllDisplays: () => [display],
      getPrimaryDisplay: () => display
    }
  }
})

vi.mock('../core/atomic', () => ({ atomicWriteJson: () => Promise.resolve() }))

vi.mock('./window', () => ({
  createShellWindow: () => mocks.shellWin,
  createNotesWindow: () => mocks.notesWin
}))

import { ShellController } from './shell'

function resetWin(win: any, title: string, width = 36, height = 250): void {
  win.title = title
  win.visible = false
  win.destroyed = false
  win.focused = false
  win.minimized = false
  win.alwaysOnTop = false
  win.alwaysOnTopLevel = ''
  win.opacity = 1
  win.bounds = { x: 0, y: 0, width, height }
  win.moveTopCount = 0
  win.hideCount = 0
  win.restoreCount = 0
  win.listeners.clear()
}
function emitIpc(channel: string, ...args: any[]): void {
  const listener = mocks.ipcListeners.get(channel)
  if (!listener) throw new Error('missing ipc listener ' + channel)
  listener({ sender: mocks.shellWin.webContents }, ...args)
}

describe('ShellController：磁贴常驻与置顶', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('从收起磁贴打开笔记管理：不隐藏磁贴，收回贴边并保持 screen-saver 置顶；关闭后仍可见', async () => {
    vi.useFakeTimers()
    resetWin(mocks.shellWin, '未白')
    resetWin(mocks.notesWin, '未白 — 笔记', 1200, 800)
    process.env.TODO_SHELL_PREFS = 'Z:/non-existent/weibai-shell-test-prefs.json'
    const controller = await ShellController.create('day', () => 'day')
    mocks.shellWin.show(); mocks.shellWin.focused = false
    expect(controller.state().mode).toBe('collapsed')

    controller.openNotesManager({ noteId: null, create: true })
    expect(mocks.shellWin.hideCount).toBe(0)
    expect(mocks.shellWin.isVisible()).toBe(true)
    expect(mocks.shellWin.isAlwaysOnTop()).toBe(true)
    expect(mocks.shellWin.alwaysOnTopLevel).toBe('screen-saver')
    expect(mocks.shellWin.bounds).toEqual({ x: 1884, y: 291, width: 36, height: 250 })
    expect(mocks.notesWin.isAlwaysOnTop()).toBe(false)
    expect(mocks.shellWin.moveTopCount).toBeGreaterThan(0)

    // 笔记窗口 show/focus 之后，磁贴再被压回最上层。
    mocks.notesWin.focused = true
    mocks.shellWin.focused = false
    mocks.shellWin.moveTopCount = 0
    mocks.notesWin.emit('ready-to-show')
    expect(mocks.shellWin.moveTopCount).toBeGreaterThan(0)
    expect(mocks.shellWin.isVisible()).toBe(true)
    // 置顶巡检在笔记窗口聚焦时仍会重申层级。
    mocks.shellWin.moveTopCount = 0
    vi.advanceTimersByTime(1_100)
    expect(mocks.shellWin.moveTopCount).toBeGreaterThan(0)
    expect(mocks.shellWin.isAlwaysOnTop()).toBe(true)

    controller.closeNotesManager()
    expect(mocks.shellWin.isVisible()).toBe(true)
    expect(mocks.shellWin.isAlwaysOnTop()).toBe(true)
    expect(mocks.shellWin.bounds.width).toBe(36)
    mocks.shellWin.emit('closed')
  })

  it('从展开面板打开笔记管理：面板折回磁贴且置顶；笔记期间可再展开 / 收起；关闭后恢复展开', async () => {
    vi.useFakeTimers()
    resetWin(mocks.shellWin, '未白', 512, 1080)
    resetWin(mocks.notesWin, '未白 — 笔记', 1200, 800)
    process.env.TODO_SHELL_PREFS = 'Z:/non-existent/weibai-shell-test-prefs.json'
    const controller = await ShellController.create('day', () => 'day')
    mocks.shellWin.show()
    emitIpc('shell:expand')
    expect(controller.state().mode).toBe('expanded')
    expect(mocks.shellWin.bounds.width).toBeGreaterThan(400)
    emitIpc('shell:layout-ready')
    expect(mocks.shellWin.opacity).toBe(1)

    controller.openNotesManager({ noteId: null, create: true })
    expect(mocks.shellWin.hideCount).toBe(0)
    expect(controller.state().mode).toBe('collapsed')
    expect(mocks.shellWin.bounds).toEqual({ x: 1884, y: 291, width: 36, height: 250 })
    expect(mocks.shellWin.isVisible()).toBe(true)
    expect(mocks.shellWin.isAlwaysOnTop()).toBe(true)
    mocks.notesWin.emit('ready-to-show')

    // 笔记管理仍开着时，点击磁贴仍可展开；失焦 / 收起后再回到磁贴。
    emitIpc('shell:expand')
    expect(controller.state().mode).toBe('expanded')
    expect(mocks.shellWin.bounds.width).toBeGreaterThan(400)
    emitIpc('shell:layout-ready')
    emitIpc('shell:collapse')
    vi.advanceTimersByTime(400)
    expect(controller.state().mode).toBe('collapsed')
    expect(mocks.shellWin.bounds.width).toBe(36)
    expect(mocks.shellWin.isVisible()).toBe(true)
    expect(mocks.shellWin.isAlwaysOnTop()).toBe(true)

    controller.closeNotesManager()
    expect(controller.state().mode).toBe('expanded')
    expect(mocks.shellWin.bounds.width).toBeGreaterThan(400)
    expect(mocks.shellWin.isVisible()).toBe(true)
    expect(mocks.shellWin.isAlwaysOnTop()).toBe(true)
    mocks.shellWin.emit('closed')
  })

  it('再次打开文档时，最小化的笔记窗口会恢复、提到最前并取得焦点，脉冲后回到普通层级', async () => {
    vi.useFakeTimers()
    resetWin(mocks.shellWin, '未白')
    resetWin(mocks.notesWin, '未白 — 笔记', 1200, 800)
    process.env.TODO_SHELL_PREFS = 'Z:/non-existent/weibai-shell-test-prefs.json'
    const controller = await ShellController.create('day', () => 'day')
    mocks.shellWin.show()
    expect(controller.surfaceNotesWindow()).toBe(false)

    controller.openNotesManager({ noteId: null, create: true })
    mocks.notesWin.emit('ready-to-show')
    mocks.notesWin.minimized = true
    mocks.notesWin.visible = false
    mocks.notesWin.focused = false
    mocks.notesWin.moveTopCount = 0
    // 模拟 Win+D：磁贴也被系统最小化（Windows 下 isVisible 仍为 true）。
    mocks.shellWin.minimized = true
    mocks.shellWin.visible = true

    controller.openNotesManager({ noteId: 'nt_a', create: false })
    expect(mocks.shellWin.isMinimized()).toBe(false)
    expect(mocks.shellWin.isVisible()).toBe(true)
    expect(mocks.notesWin.restoreCount).toBe(1)
    expect(mocks.notesWin.isMinimized()).toBe(false)
    expect(mocks.notesWin.isVisible()).toBe(true)
    expect(mocks.notesWin.isFocused()).toBe(true)
    expect(mocks.notesWin.moveTopCount).toBeGreaterThan(0)
    // 笔记窗口短暂置顶回到最前层；外壳磁贴继续以更高的 screen-saver 层级压在最上面。
    expect(mocks.notesWin.isAlwaysOnTop()).toBe(true)
    expect(mocks.shellWin.isAlwaysOnTop()).toBe(true)
    expect(mocks.shellWin.alwaysOnTopLevel).toBe('screen-saver')

    vi.advanceTimersByTime(200)
    expect(mocks.notesWin.isAlwaysOnTop()).toBe(false)

    // 窗口已存在时 surfaceNotesWindow 直接恢复并返回 true。
    mocks.notesWin.minimized = true
    mocks.notesWin.focused = false
    expect(controller.surfaceNotesWindow()).toBe(true)
    expect(mocks.notesWin.isMinimized()).toBe(false)
    expect(mocks.notesWin.isFocused()).toBe(true)

    mocks.shellWin.emit('closed')
  })
})
