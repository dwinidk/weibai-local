import { useEffect, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import {
  FOCUS_STEALTH_DOT_COUNT,
  FOCUS_STEALTH_VIEWBOX,
  sampleFocusStealthDots,
  type FocusDotSample,
  type FocusStealthSignal
} from '../../shared/focus-stealth'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
// 与 focus-stealth 中三维环的基础半径一致。
const BASE_DOT_RADIUS = 3.62
const VIEWBOX_CENTER = FOCUS_STEALTH_VIEWBOX / 2
// 32px 的三点标记只需要 30fps 就足够顺滑；低配机器上进一步降低合成更新频率。
const PAINT_INTERVAL_MS = 1000 / 30

function preferredPaintInterval(): number {
  if (typeof navigator === 'undefined') return PAINT_INTERVAL_MS
  const cores = navigator.hardwareConcurrency || 8
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  if (cores <= 2 || memory <= 2) return 1000 / 12
  if (cores <= 4 || memory <= 4) return 1000 / 15
  return PAINT_INTERVAL_MS
}
// 首帧/服务端渲染用的静态姿态；挂载后立刻用真实时间和当前提拉量覆盖。
const INITIAL_DOTS: readonly FocusDotSample[] = sampleFocusStealthDots(0, 0.22, false)

function dotNodes(root: HTMLElement): HTMLElement[] {
  return Array.from(root.children).filter(
    (node): node is HTMLElement => node instanceof HTMLElement
  )
}

function styleFor(sample: FocusDotSample, size: number): CSSProperties {
  const unit = size / FOCUS_STEALTH_VIEWBOX
  const dx = (sample.cx - VIEWBOX_CENTER) * unit
  const dy = (sample.cy - VIEWBOX_CENTER) * unit
  const scaleX = sample.rx / BASE_DOT_RADIUS
  const scaleY = sample.ry / BASE_DOT_RADIUS
  return {
    transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`,
    opacity: Number(sample.opacity.toFixed(3))
  }
}

function paintDots(
  nodes: readonly HTMLElement[],
  samples: readonly FocusDotSample[],
  size: number
): void {
  if (nodes.length !== samples.length) return
  // 大气透视下近处的点更大，按半径升序绘制，让大点压在小点上面，重叠处更自然。
  const ordered = [...samples].sort((a, b) => a.rx - b.rx)
  const unit = size / FOCUS_STEALTH_VIEWBOX
  for (let index = 0; index < ordered.length; index += 1) {
    const sample = ordered[index]
    const node = nodes[index]
    if (!sample || !node) continue
    const dx = (sample.cx - VIEWBOX_CENTER) * unit
    const dy = (sample.cy - VIEWBOX_CENTER) * unit
    node.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${(sample.rx / BASE_DOT_RADIUS).toFixed(3)}, ${(sample.ry / BASE_DOT_RADIUS).toFixed(3)})`
    node.style.opacity = sample.opacity.toFixed(3)
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
}

export interface FocusStealthMarkProps {
  signal: FocusStealthSignal
  /** 渲染边长（px），默认与 36px 磁贴的 46px 中段槽位匹配。 */
  size?: number
  className?: string
}

/**
 * 收起磁贴上的三点「思考中」标记：外形借 Claude Desktop 的三点环绕，
 * 实际由游戏节律驱动——收紧时聚拢上提变亮，放松时摊开回落变淡。
 *
 * 用三个独立的 HTML 圆点 + transform / opacity 合成属性绘制。不要改回逐帧写
 * SVG ellipse 的 cx/cy/rx/ry：那会让透明磁贴窗口每帧重新栅格化，在收起运行小游戏时
 * 可占掉一个 CPU 核和大量 GPU 时间。
 */
export function FocusStealthMark({ signal, size = 32, className }: FocusStealthMarkProps): ReactElement {
  const rootRef = useRef<HTMLSpanElement | null>(null)
  const signalRef = useRef(signal)
  signalRef.current = signal
  const liftRef = useRef(signal.target)

  // 挂载即对齐到当前提拉量，收起那一刻不会先从「放松」缓慢爬升。
  useIsoLayoutEffect(() => {
    const root = rootRef.current
    if (!root || !signalRef.current.active) return
    liftRef.current = signalRef.current.target
    paintDots(
      dotNodes(root),
      sampleFocusStealthDots(performance.now() / 1000, liftRef.current, signalRef.current.boss),
      size
    )
  }, [size])

  useEffect(() => {
    const root = rootRef.current
    if (!root || !signal.active) return
    const nodes = dotNodes(root)
    const media = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_MOTION_QUERY) : null
    let reduced = media?.matches ?? false
    let raf: number | null = null
    let lastPaint = performance.now()
    const paintInterval = preferredPaintInterval()

    const paintCurrent = (): void => {
      const current = signalRef.current
      if (!current.active) return
      paintDots(
        nodes,
        sampleFocusStealthDots(performance.now() / 1000, liftRef.current, current.boss),
        size
      )
    }

    const tick = (now: number): void => {
      raf = null
      const current = signalRef.current
      if (!current.active || reduced) return
      if (now - lastPaint < paintInterval - 2) {
        raf = window.requestAnimationFrame(tick)
        return
      }
      const dt = Math.min(0.08, Math.max(0, (now - lastPaint) / 1000))
      lastPaint = now
      const target = Math.min(1, Math.max(0, current.target))
      const from = liftRef.current
      // 收紧（快收）迅速响应，放松回落稍慢一点，读起来更像一次提拉与松开。
      const tau = target > from ? 0.055 : 0.16
      liftRef.current = from + (target - from) * (1 - Math.exp(-dt / tau))
      paintDots(nodes, sampleFocusStealthDots(now / 1000, liftRef.current, current.boss), size)
      raf = window.requestAnimationFrame(tick)
    }

    const start = (): void => {
      if (raf !== null || reduced) return
      lastPaint = performance.now()
      raf = window.requestAnimationFrame(tick)
    }

    const onMotionChange = (): void => {
      reduced = media?.matches ?? false
      if (reduced) {
        if (raf !== null) {
          window.cancelAnimationFrame(raf)
          raf = null
        }
        const current = signalRef.current
        liftRef.current = current.target
        paintCurrent()
      } else {
        start()
      }
    }

    if (reduced) {
      liftRef.current = signalRef.current.target
      paintCurrent()
    } else {
      start()
    }
    media?.addEventListener?.('change', onMotionChange)
    return () => {
      if (raf !== null) window.cancelAnimationFrame(raf)
      media?.removeEventListener?.('change', onMotionChange)
    }
  }, [signal.active, size])

  // 减少动态效果时不跑环绕，只在提示切换时直接换成对应的静态姿态。
  useEffect(() => {
    const root = rootRef.current
    if (!root || !signal.active || !prefersReducedMotion()) return
    liftRef.current = signal.target
    paintDots(dotNodes(root), sampleFocusStealthDots(0.8, signal.target, signal.boss), size)
  }, [signal.active, signal.target, signal.boss, size])

  return (
    <span
      ref={rootRef}
      className={'strip__stealth' + (className ? ` ${className}` : '')}
      style={{ width: `${size}px`, height: `${size}px` }}
      data-phase={signal.phase}
      data-boss={signal.boss ? 'near' : 'none'}
      aria-hidden="true"
    >
      {Array.from({ length: FOCUS_STEALTH_DOT_COUNT }, (_, index) => {
        const dot = INITIAL_DOTS[index] ?? INITIAL_DOTS[0]!
        return (
          <span
            key={index}
            className="strip__stealth-dot"
            style={styleFor(dot, size)}
          />
        )
      })}
    </span>
  )
}
