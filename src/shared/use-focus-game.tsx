import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  getFocusView,
  pressFocusRun,
  releaseFocusRun,
  resumeFocusRun,
  startFocusRun,
  suspendFocusPress,
  tickFocusRun,
  type FocusRun,
  type FocusView
} from './focus-game'
import { getFocusStealthSignal, sameFocusStealthSignal, type FocusStealthSignal } from './focus-stealth'

const BEST_KEY = 'weibai.focus-game.best.v1'

export type FocusMode = 'idle' | 'running' | 'paused' | 'finished'

export interface FocusBest {
  hits: number
  bestCombo: number
  runs: number
}

export interface FocusGameSessionOptions {
  /** 收起小游戏，回到原来的未白模块。 */
  onExit?: () => void
  /** 运行中按 Esc 或点 × 时的收起动作；不传则沿用 onExit（DSH 插件保持原行为）。 */
  onMinimize?: () => void
  /** 为 false 时暂停键盘跟拍与 Esc 拦截，但计时与判定继续（卡片收起后由磁贴接管提示）。 */
  interactive?: boolean
  /** 会话在 idle / running / paused / finished 之间变化时通知宿主。 */
  onSessionChange?: (mode: FocusMode) => void
  /** 仅运行中：把磁贴隐晦提示需要的少量状态变化通知宿主，不随每帧进度刷新。 */
  onStealthChange?: (signal: FocusStealthSignal | null) => void
}

export interface FocusPadHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onLostPointerCapture: (event: ReactPointerEvent<HTMLButtonElement>) => void
}

export interface FocusGameSession {
  readonly mode: FocusMode
  readonly frame: FocusView | null
  readonly best: FocusBest | null
  readonly start: () => void
  /** 运行中冻结计时、谱面与动作阶段；继续时从同一位置接续，不结算当前按住。 */
  readonly pause: () => void
  readonly resume: () => void
  readonly resetToIdle: () => void
  readonly exit: () => void
  readonly closeOrMinimize: () => void
  readonly padHandlers: FocusPadHandlers
}

function readBest(): FocusBest | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(BEST_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const record = parsed as Record<string, unknown>
    if (![record.hits, record.bestCombo, record.runs].every((value) => typeof value === 'number' && Number.isFinite(value))) {
      return null
    }
    return { hits: record.hits as number, bestCombo: record.bestCombo as number, runs: record.runs as number }
  } catch {
    return null
  }
}

function writeBest(best: FocusBest): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best))
  } catch {
    // 本地存储不可用不应影响一局游戏。
  }
}

/**
 * 工位节拍小游戏唯一的会话控制器：计时、判定、本地最佳、键盘 / 指针输入与收起保护都在这里。
 * 本地应用的紧凑磁贴（FocusGame）和 DSH 插件的大屏练习页（FocusWorkbench）共用它，
 * 保证两端的玩法规则、计分与最佳纪录不会漂移；视图层只决定怎么画。
 */
export function useFocusGameSession({
  onExit,
  onMinimize,
  interactive = true,
  onSessionChange,
  onStealthChange
}: FocusGameSessionOptions = {}): FocusGameSession {
  const [mode, setMode] = useState<FocusMode>('idle')
  const [frame, setFrame] = useState<FocusView | null>(null)
  const [best, setBest] = useState<FocusBest | null>(null)
  const runRef = useRef<FocusRun | null>(null)
  const rafRef = useRef<number | null>(null)
  const pointerRef = useRef<number | null>(null)
  const pausedAtRef = useRef<number | null>(null)
  const onExitRef = useRef(onExit)
  onExitRef.current = onExit
  const onMinimizeRef = useRef(onMinimize)
  onMinimizeRef.current = onMinimize
  const onSessionChangeRef = useRef(onSessionChange)
  onSessionChangeRef.current = onSessionChange
  const onStealthChangeRef = useRef(onStealthChange)
  onStealthChangeRef.current = onStealthChange
  const interactiveRef = useRef(interactive)
  interactiveRef.current = interactive
  const modeRef = useRef<FocusMode>(mode)
  modeRef.current = mode
  const stealthRef = useRef<FocusStealthSignal | null>(null)

  const emitStealth = useCallback((view: FocusView | null): void => {
    const raw = getFocusStealthSignal(view)
    const next = raw.active ? raw : null
    if (sameFocusStealthSignal(stealthRef.current, next)) return
    stealthRef.current = next
    onStealthChangeRef.current?.(next)
  }, [])

  useEffect(() => {
    onSessionChangeRef.current?.(mode)
    if (mode !== 'running') emitStealth(null)
  }, [mode, emitStealth])

  useEffect(() => {
    const stored = readBest()
    if (stored) setBest(stored)
  }, [])

  const resetToIdle = useCallback((): void => {
    runRef.current = null
    pointerRef.current = null
    pausedAtRef.current = null
    modeRef.current = 'idle'
    setFrame(null)
    setMode('idle')
  }, [])

  const handleExit = useCallback((): void => {
    if (onExitRef.current) onExitRef.current()
    else resetToIdle()
  }, [resetToIdle])

  const closeOrMinimize = useCallback((): void => {
    if (modeRef.current === 'running' && onMinimizeRef.current) {
      onMinimizeRef.current()
      return
    }
    handleExit()
  }, [handleExit])

  const recordBest = useCallback((run: FocusRun): void => {
    const previous = readBest()
    const next: FocusBest = {
      hits: Math.max(previous?.hits ?? 0, run.hits),
      bestCombo: Math.max(previous?.bestCombo ?? 0, run.bestCombo),
      runs: (previous?.runs ?? 0) + 1
    }
    writeBest(next)
    setBest(next)
  }, [])

  const start = useCallback((): void => {
    const now = performance.now()
    const run = startFocusRun(now)
    runRef.current = run
    pointerRef.current = null
    pausedAtRef.current = null
    modeRef.current = 'running'
    const view = getFocusView(run, now)
    setFrame(view)
    setMode('running')
    emitStealth(view)
  }, [emitStealth])

  const pause = useCallback((): void => {
    if (modeRef.current !== 'running') return
    const run = runRef.current
    if (!run) return
    const now = performance.now()
    const ticked = tickFocusRun(run, now)
    if (ticked.phase === 'finished') {
      runRef.current = ticked
      modeRef.current = 'finished'
      setFrame(getFocusView(ticked, now))
      setMode('finished')
      recordBest(ticked)
      return
    }
    const frozen = suspendFocusPress(ticked)
    runRef.current = frozen
    pointerRef.current = null
    pausedAtRef.current = now
    modeRef.current = 'paused'
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setFrame(getFocusView(frozen, now))
    setMode('paused')
    emitStealth(null)
  }, [emitStealth, recordBest])

  const resume = useCallback((): void => {
    if (modeRef.current !== 'paused') return
    const run = runRef.current
    if (!run) return
    const now = performance.now()
    const pausedAt = pausedAtRef.current ?? now
    const next = resumeFocusRun(run, pausedAt, now)
    pausedAtRef.current = null
    runRef.current = next
    modeRef.current = 'running'
    const view = getFocusView(next, now)
    setFrame(view)
    setMode('running')
    emitStealth(view)
  }, [emitStealth])

  useEffect(() => {
    if (mode !== 'running') return
    let cancelled = false
    const loop = (): void => {
      if (cancelled || modeRef.current !== 'running') return
      const run = runRef.current
      if (!run || run.phase !== 'running') return
      const now = performance.now()
      const next = tickFocusRun(run, now)
      runRef.current = next
      const view = getFocusView(next, now)
      // 收起时不再驱动隐藏卡片的 React 渲染，只推进状态机并把少量信号交给磁贴。
      if (interactiveRef.current || next.phase === 'finished') setFrame(view)
      emitStealth(view)
      if (next.phase === 'finished') {
        modeRef.current = 'finished'
        setMode('finished')
        recordBest(next)
        return
      }
      rafRef.current = window.requestAnimationFrame(loop)
    }
    rafRef.current = window.requestAnimationFrame(loop)
    return () => {
      cancelled = true
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [mode, recordBest, emitStealth])

  // 收起瞬间丢掉仍按住的输入（不能把正在提住判成「松早了」），展开后立刻对齐真实时间。
  useEffect(() => {
    if (interactive) {
      if (mode === 'running' && runRef.current) {
        setFrame(getFocusView(runRef.current, performance.now()))
      }
      return
    }
    pointerRef.current = null
    const run = runRef.current
    if (run) runRef.current = suspendFocusPress(run)
  }, [interactive, mode])

  const pressPad = useCallback((): void => {
    if (modeRef.current !== 'running') return
    const run = runRef.current
    if (!run || run.phase !== 'running') return
    const now = performance.now()
    const next = pressFocusRun(run, now)
    runRef.current = next
    setFrame(getFocusView(next, now))
  }, [])

  const releasePad = useCallback((): void => {
    if (modeRef.current !== 'running') return
    const run = runRef.current
    if (!run || run.phase !== 'running') return
    const now = performance.now()
    const next = releaseFocusRun(run, now)
    runRef.current = next
    setFrame(getFocusView(next, now))
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!interactiveRef.current) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeOrMinimize()
        return
      }
      if (modeRef.current !== 'running' || event.repeat) return
      if (event.code !== 'Space' && event.code !== 'Enter') return
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target && target.closest('button') && target.getAttribute('data-fg-pad') !== 'true') return
      event.preventDefault()
      pressPad()
    }
    const onKeyUp = (event: KeyboardEvent): void => {
      if (!interactiveRef.current || modeRef.current !== 'running') return
      if (event.code !== 'Space' && event.code !== 'Enter') return
      event.preventDefault()
      releasePad()
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
    }
  }, [closeOrMinimize, pressPad, releasePad])

  const onPadPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    pointerRef.current = event.pointerId
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 合成事件无活动指针 */ }
    pressPad()
  }, [pressPad])

  const onPadPointerUp = useCallback((event: ReactPointerEvent<HTMLButtonElement>): void => {
    if (pointerRef.current !== event.pointerId) return
    pointerRef.current = null
    releasePad()
  }, [releasePad])

  const onPadPointerCancel = useCallback((event: ReactPointerEvent<HTMLButtonElement>): void => {
    if (pointerRef.current !== event.pointerId) return
    pointerRef.current = null
    releasePad()
  }, [releasePad])

  const onPadLostCapture = useCallback((event: ReactPointerEvent<HTMLButtonElement>): void => {
    if (pointerRef.current !== event.pointerId) return
    pointerRef.current = null
    releasePad()
  }, [releasePad])

  const padHandlers: FocusPadHandlers = {
    onPointerDown: onPadPointerDown,
    onPointerUp: onPadPointerUp,
    onPointerCancel: onPadPointerCancel,
    onLostPointerCapture: onPadLostCapture
  }

  return { mode, frame, best, start, pause, resume, resetToIdle, exit: handleExit, closeOrMinimize, padHandlers }
}
