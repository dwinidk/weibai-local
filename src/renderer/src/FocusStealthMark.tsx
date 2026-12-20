import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ReactElement } from 'react'
import {
  FOCUS_STEALTH_DOT_COUNT,
  FOCUS_STEALTH_VIEWBOX,
  sampleFocusStealthDots,
  type FocusDotSample,
  type FocusStealthSignal
} from '../../shared/focus-stealth'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect
// 首帧/服务端渲染用的静态姿态；挂载后立刻用真实时间和当前提拉量覆盖，React 之后不会再改这些属性。
const INITIAL_DOTS: readonly FocusDotSample[] = sampleFocusStealthDots(0, 0.22, false)

function paintDots(svg: SVGSVGElement, samples: readonly FocusDotSample[]): void {
  const nodes = Array.from(svg.querySelectorAll<SVGEllipseElement>('ellipse'))
  if (nodes.length !== samples.length) return
  // 大气透视下近处的点更大，按半径升序绘制，让大点压在小点上面，重叠处更自然。
  const ordered = [...samples].sort((a, b) => a.rx - b.rx)
  for (let index = 0; index < ordered.length; index += 1) {
    const sample = ordered[index]
    const node = nodes[index]
    if (!sample || !node) continue
    node.setAttribute('cx', sample.cx.toFixed(2))
    node.setAttribute('cy', sample.cy.toFixed(2))
    node.setAttribute('rx', sample.rx.toFixed(2))
    node.setAttribute('ry', sample.ry.toFixed(2))
    node.setAttribute('opacity', sample.opacity.toFixed(3))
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
 */
export function FocusStealthMark({ signal, size = 32, className }: FocusStealthMarkProps): ReactElement {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const signalRef = useRef(signal)
  signalRef.current = signal
  const liftRef = useRef(signal.target)

  // 挂载即对齐到当前提拉量，收起那一刻不会先从「放松」缓慢爬升。
  useIsoLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg || !signalRef.current.active) return
    liftRef.current = signalRef.current.target
    paintDots(svg, sampleFocusStealthDots(performance.now() / 1000, liftRef.current, signalRef.current.boss))
  }, [])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !signal.active) return
    const media = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_MOTION_QUERY) : null
    let reduced = media?.matches ?? false
    let raf: number | null = null
    let last = performance.now()

    const paintCurrent = (): void => {
      const current = signalRef.current
      if (!current.active) return
      paintDots(svg, sampleFocusStealthDots(performance.now() / 1000, liftRef.current, current.boss))
    }

    const tick = (now: number): void => {
      raf = null
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const current = signalRef.current
      if (!current.active) return
      if (reduced) return
      const target = Math.min(1, Math.max(0, current.target))
      const from = liftRef.current
      // 收紧（快收）迅速响应，放松回落稍慢一点，读起来更像一次提拉与松开。
      const tau = target > from ? 0.055 : 0.16
      liftRef.current = from + (target - from) * (1 - Math.exp(-dt / tau))
      paintDots(svg, sampleFocusStealthDots(now / 1000, liftRef.current, current.boss))
      raf = window.requestAnimationFrame(tick)
    }

    const start = (): void => {
      if (raf !== null || reduced) return
      last = performance.now()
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
  }, [signal.active])

  // 减少动态效果时不跑环绕，只在提示切换时直接换成对应的静态姿态。
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !signal.active || !prefersReducedMotion()) return
    liftRef.current = signal.target
    paintDots(svg, sampleFocusStealthDots(0.8, signal.target, signal.boss))
  }, [signal.active, signal.target, signal.boss])

  return (
    <svg
      ref={svgRef}
      className={'strip__stealth' + (className ? ` ${className}` : '')}
      width={size}
      height={size}
      viewBox={`0 0 ${FOCUS_STEALTH_VIEWBOX} ${FOCUS_STEALTH_VIEWBOX}`}
      data-phase={signal.phase}
      data-boss={signal.boss ? 'near' : 'none'}
      aria-hidden="true"
      focusable="false"
    >
      {Array.from({ length: FOCUS_STEALTH_DOT_COUNT }, (_, index) => {
        const dot = INITIAL_DOTS[index] ?? INITIAL_DOTS[0]!
        return (
          <ellipse
            key={index}
            className="strip__stealth-dot"
            cx={dot.cx.toFixed(2)}
            cy={dot.cy.toFixed(2)}
            rx={dot.rx.toFixed(2)}
            ry={dot.ry.toFixed(2)}
            opacity={dot.opacity.toFixed(3)}
          />
        )
      })}
    </svg>
  )
}
