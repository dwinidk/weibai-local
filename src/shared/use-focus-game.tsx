import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  FOCUS_DEFAULT_DIFFICULTY,
  getFocusDifficultySpec,
  getFocusView,
  nextFocusDifficulty,
  pressFocusRun,
  releaseFocusRun,
  resumeFocusRun,
  sanitizeFocusDifficulty,
  startFocusRun,
  suspendFocusPress,
  tickFocusRun,
  type FocusDifficulty,
  type FocusDifficultySpec,
  type FocusDirection,
  type FocusRun,
  type FocusView
} from './focus-game'
import { getFocusStealthSignal, sameFocusStealthSignal, type FocusStealthSignal } from './focus-stealth'
import { readDeviceProfile } from './device-profile'
import {
  FOCUS_MUSIC_DEFAULT,
  FocusMusicPlayer,
  nextFocusMusicChoice,
  sanitizeFocusMusicChoice,
  type FocusMusicChoice
} from './focus-music'

const BEST_KEY = 'weibai.focus-game.best.v1'
const DIFFICULTY_KEY = 'weibai.focus-game.difficulty.v1'
const MUSIC_KEY = 'weibai.focus-game.music.v1'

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
  /** 用户选择的难度（1 Grok / 2 Claude Code / 3 ChatGPT），本机持久化。 */
  readonly difficulty: FocusDifficulty
  readonly difficultySpec: FocusDifficultySpec
  /** 轮换难度；运行 / 暂停中切换会用新难度重新开始本轮。 */
  readonly cycleDifficulty: () => void
  /** 当前背景音乐选择（含 off 无音乐），本机持久化。 */
  readonly musicTrack: FocusMusicChoice
  /** 轮换音乐：欢乐颂 → 命运 → 山魔王 → 无音乐。 */
  readonly cycleMusicTrack: () => void
  readonly start: () => void
  /** 运行中冻结计时、谱面与动作阶段；继续时从同一位置接续，不结算当前按住。 */
  readonly pause: () => void
  readonly resume: () => void
  readonly resetToIdle: () => void
  readonly exit: () => void
  readonly closeOrMinimize: () => void
  /** 提（F / 左鼓面）的指针处理器。 */
  readonly padHandlers: FocusPadHandlers
  /** 张（J / 右鼓面）的指针处理器。 */
  readonly openPadHandlers: FocusPadHandlers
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

function readDifficulty(): FocusDifficulty {
  if (typeof window === 'undefined') return FOCUS_DEFAULT_DIFFICULTY
  try {
    return sanitizeFocusDifficulty(Number(window.localStorage.getItem(DIFFICULTY_KEY)))
  } catch {
    return FOCUS_DEFAULT_DIFFICULTY
  }
}

function writeDifficulty(difficulty: FocusDifficulty): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(DIFFICULTY_KEY, String(difficulty)) } catch { /* ignore */ }
}

function readMusicChoice(): FocusMusicChoice {
  if (typeof window === 'undefined') return FOCUS_MUSIC_DEFAULT
  try {
    return sanitizeFocusMusicChoice(window.localStorage.getItem(MUSIC_KEY))
  } catch {
    return FOCUS_MUSIC_DEFAULT
  }
}

function writeMusicChoice(choice: FocusMusicChoice): void {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(MUSIC_KEY, choice) } catch { /* ignore */ }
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
  const [difficulty, setDifficultyState] = useState<FocusDifficulty>(readDifficulty)
  // 每次真正重开一轮（开始 / 重置 / 运行中切难度）都递增，让音乐从新的 elapsed=0 重新对齐。
  const [runEpoch, setRunEpoch] = useState(0)
  const difficultyRef = useRef<FocusDifficulty>(difficulty)
  difficultyRef.current = difficulty
  const difficultySpec = getFocusDifficultySpec(difficulty)
  const [musicTrack, setMusicTrackState] = useState<FocusMusicChoice>(readMusicChoice)
  const musicTrackRef = useRef<FocusMusicChoice>(musicTrack)
  musicTrackRef.current = musicTrack
  const musicEngineRef = useRef<FocusMusicPlayer | null>(null)
  const [deviceProfile] = useState(readDeviceProfile)
  const runRef = useRef<FocusRun | null>(null)
  const lastFramePaintRef = useRef(0)
  const lastStealthEmitRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const pointerRefs = useRef<Record<FocusDirection, number | null>>({ lift: null, open: null })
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

  const ensureMusicEngine = useCallback((): FocusMusicPlayer | null => {
    if (typeof window === 'undefined') return null
    if (!musicEngineRef.current) musicEngineRef.current = new FocusMusicPlayer()
    return musicEngineRef.current
  }, [])

  const primeMusic = useCallback((): void => {
    ensureMusicEngine()?.unlock()
  }, [ensureMusicEngine])

  useEffect(() => () => {
    musicEngineRef.current?.dispose()
    musicEngineRef.current = null
  }, [])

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
    pointerRefs.current = { lift: null, open: null }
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
    primeMusic()
    const now = performance.now()
    lastFramePaintRef.current = now
    lastStealthEmitRef.current = now
    const run = startFocusRun(now, difficultyRef.current)
    setRunEpoch((value) => value + 1)
    runRef.current = run
    pointerRefs.current = { lift: null, open: null }
    pausedAtRef.current = null
    modeRef.current = 'running'
    const view = getFocusView(run, now)
    setFrame(view)
    setMode('running')
    emitStealth(view)
  }, [emitStealth, primeMusic])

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
    pointerRefs.current = { lift: null, open: null }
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
    primeMusic()
    const next = resumeFocusRun(run, pausedAt, now)
    pausedAtRef.current = null
    runRef.current = next
    modeRef.current = 'running'
    lastFramePaintRef.current = now
    lastStealthEmitRef.current = now
    const view = getFocusView(next, now)
    setFrame(view)
    setMode('running')
    emitStealth(view)
  }, [emitStealth, primeMusic])

  const cycleDifficulty = useCallback((): void => {
    const next = nextFocusDifficulty(difficultyRef.current)
    difficultyRef.current = next
    setDifficultyState(next)
    writeDifficulty(next)
    if (modeRef.current === 'running' || modeRef.current === 'paused') {
      primeMusic()
      const now = performance.now()
      const run = startFocusRun(now, next)
      setRunEpoch((value) => value + 1)
      runRef.current = run
      pointerRefs.current = { lift: null, open: null }
      pausedAtRef.current = null
      lastFramePaintRef.current = now
      lastStealthEmitRef.current = now
      modeRef.current = 'running'
      const view = getFocusView(run, now)
      setFrame(view)
      setMode('running')
      emitStealth(view)
    }
  }, [emitStealth, primeMusic])

  const cycleMusicTrack = useCallback((): void => {
    const next = nextFocusMusicChoice(musicTrackRef.current)
    musicTrackRef.current = next
    setMusicTrackState(next)
    writeMusicChoice(next)
    if (next !== 'off') primeMusic()
  }, [primeMusic])

  // 音乐与游戏时钟：开始 / 恢复 / 展开时从当前 elapsed 接上；暂停 / 收起 / 切后台时停声。
  useEffect(() => {
    const engine = ensureMusicEngine()
    if (!engine) return
    const run = runRef.current
    if (mode === 'running' && interactive && run && run.phase === 'running') {
      if (musicTrack === 'off') engine.pause()
      else engine.play(musicTrack, Math.max(0, performance.now() - run.startedAt))
    } else if (mode === 'paused' || (mode === 'running' && !interactive)) {
      engine.pause()
    } else if (mode === 'finished') {
      engine.stop(1_200)
    } else {
      engine.stop(180)
    }
  }, [mode, interactive, musicTrack, difficulty, runEpoch, ensureMusicEngine])

  useEffect(() => {
    if (mode !== 'running') return
    let cancelled = false
    // 120 BPM 的慢节奏练习不需要每秒 60 次重绘整张卡片；按设备档位限制 UI 帧率，
    // 判定与按键响应仍直接读取 performance.now()，不受画面帧率影响。
    const paintInterval = deviceProfile.lowPower
      ? deviceProfile.cores <= 2 || deviceProfile.memoryGB <= 2
        ? 1000 / 20
        : 1000 / 24
      : deviceProfile.balanced
        ? 1000 / 30
        : 1000 / 60
    const loop = (): void => {
      if (cancelled || modeRef.current !== 'running') return
      const run = runRef.current
      if (!run || run.phase !== 'running') return
      const now = performance.now()
      const next = tickFocusRun(run, now)
      runRef.current = next
      if (next.phase === 'finished') {
        lastFramePaintRef.current = now
        lastStealthEmitRef.current = now
        const view = getFocusView(next, now)
        setFrame(view)
        emitStealth(view)
        modeRef.current = 'finished'
        setMode('finished')
        recordBest(next)
        return
      }
      if (!interactiveRef.current) {
        // 收起时不再驱动隐藏卡片的 React 渲染，只推进状态机；磁贴提示每 100ms 对一次即可。
        if (now - lastStealthEmitRef.current >= 100) {
          lastStealthEmitRef.current = now
          emitStealth(getFocusView(next, now))
        }
      } else if (now - lastFramePaintRef.current >= paintInterval - 1) {
        lastFramePaintRef.current = now
        const view = getFocusView(next, now)
        setFrame(view)
        emitStealth(view)
      }
      rafRef.current = window.requestAnimationFrame(loop)
    }
    rafRef.current = window.requestAnimationFrame(loop)
    return () => {
      cancelled = true
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [mode, recordBest, emitStealth, deviceProfile])

  // 收起瞬间丢掉仍按住的输入（不能把正在提住判成「松早了」），展开后立刻对齐真实时间。
  useEffect(() => {
    if (interactive) {
      if (mode === 'running' && runRef.current) {
        const now = performance.now()
        lastFramePaintRef.current = now
        lastStealthEmitRef.current = now
        setFrame(getFocusView(runRef.current, now))
      }
      return
    }
    lastStealthEmitRef.current = 0
    pointerRefs.current = { lift: null, open: null }
    const run = runRef.current
    if (run) runRef.current = suspendFocusPress(run)
  }, [interactive, mode])

  const pressPad = useCallback((direction: FocusDirection): void => {
    if (modeRef.current !== 'running') return
    const run = runRef.current
    if (!run || run.phase !== 'running') return
    const now = performance.now()
    const next = pressFocusRun(run, now, direction)
    runRef.current = next
    setFrame(getFocusView(next, now))
  }, [])

  const releasePad = useCallback((direction: FocusDirection): void => {
    if (modeRef.current !== 'running') return
    const run = runRef.current
    if (!run || run.phase !== 'running') return
    const now = performance.now()
    const next = releaseFocusRun(run, now, direction)
    runRef.current = next
    setFrame(getFocusView(next, now))
  }, [])

  useEffect(() => {
    const directionForCode = (code: string): FocusDirection | null => {
      if (code === 'KeyF') return 'lift'
      if (code === 'KeyJ') return 'open'
      return null
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!interactiveRef.current) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeOrMinimize()
        return
      }
      if (modeRef.current !== 'running' || event.repeat) return
      const direction = directionForCode(event.code)
      if (!direction) return
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target && (target.closest('input, textarea, select, [contenteditable="true"]'))) return
      event.preventDefault()
      pressPad(direction)
    }
    const onKeyUp = (event: KeyboardEvent): void => {
      if (!interactiveRef.current || modeRef.current !== 'running') return
      const direction = directionForCode(event.code)
      if (!direction) return
      event.preventDefault()
      releasePad(direction)
    }
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
    }
  }, [closeOrMinimize, pressPad, releasePad])

  const makePadHandlers = (direction: FocusDirection): FocusPadHandlers => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.preventDefault()
      pointerRefs.current[direction] = event.pointerId
      try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 合成事件无活动指针 */ }
      pressPad(direction)
    },
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (pointerRefs.current[direction] !== event.pointerId) return
      pointerRefs.current[direction] = null
      releasePad(direction)
    },
    onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (pointerRefs.current[direction] !== event.pointerId) return
      pointerRefs.current[direction] = null
      releasePad(direction)
    },
    onLostPointerCapture: (event: ReactPointerEvent<HTMLButtonElement>): void => {
      if (pointerRefs.current[direction] !== event.pointerId) return
      pointerRefs.current[direction] = null
      releasePad(direction)
    }
  })

  const padHandlers = makePadHandlers('lift')
  const openPadHandlers = makePadHandlers('open')

  return {
    mode,
    frame,
    best,
    difficulty,
    difficultySpec,
    cycleDifficulty,
    musicTrack,
    cycleMusicTrack,
    start,
    pause,
    resume,
    resetToIdle,
    exit: handleExit,
    closeOrMinimize,
    padHandlers,
    openPadHandlers
  }
}
