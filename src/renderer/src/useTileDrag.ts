import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import {
  clampTileCenterY,
  displayBoundsAt,
  displayWorkAreaAt,
  sameArea,
  tileDockCenterX,
  tileDragExceeded,
  tileSideForPointer,
  tileSnapCenterX
} from '../../shared/tile-drag'
import type { DockEdge, ScreenArea, ShellState, TileDragSpace } from '../../shared/types'

export type TileDragPhase =
  | 'idle'
  | 'pressing'
  | 'lifting'
  | 'dragging'
  | 'snapping'
  | 'docking'

interface Point {
  x: number
  y: number
}

interface TileGesture {
  pointerId: number
  startClientX: number
  startClientY: number
  originScreenX: number
  originScreenY: number
  lastScreenX: number
  lastScreenY: number
  started: boolean
  released: boolean
  cancelled: boolean
}

interface SnapState {
  edge: DockEdge
  targetY: number
  snapX: number
  dockX: number
  screenCenterY: number
  cancel: boolean
}

interface PointerBindings {
  move: (event: PointerEvent) => void
  up: (event: PointerEvent) => void
  cancel: (event: PointerEvent) => void
}

interface TileDragOptions {
  edge: DockEdge
  /** 展开态下磁贴只作为收起入口，不再启动拖动。 */
  expanded: boolean
  onDocked: (state: ShellState, edge: DockEdge) => void
  onCancelled: (state: ShellState) => void
}

interface TileDragApi {
  phase: TileDragPhase
  targetSide: DockEdge
  floatingRef: RefObject<HTMLDivElement | null>
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void
  cancel: () => void
}

const SNAP_MS = 280
const DOCK_MS = 260

export function useTileDrag(options: TileDragOptions): TileDragApi {
  const [phase, setPhase] = useState<TileDragPhase>('idle')
  const [targetSide, setTargetSide] = useState<DockEdge>(options.edge)
  const phaseRef = useRef<TileDragPhase>('idle')
  const targetRef = useRef<DockEdge>(options.edge)
  const edgeRef = useRef(options.edge)
  const gestureRef = useRef<TileGesture | null>(null)
  // 拖动期间窗口只铺满指针所在屏幕（并集会让 Windows 透明窗口整屏变黑），origin 是该屏原点。
  const originRef = useRef<ScreenArea | null>(null)
  const spaceRef = useRef<TileDragSpace | null>(null)
  const spaceTokenRef = useRef(0)
  const spacePendingRef = useRef(false)
  const displayRef = useRef<ScreenArea | null>(null)
  const snapRef = useRef<SnapState | null>(null)
  const positionRef = useRef<Point>({ x: 0, y: 0 })
  const floatingRef = useRef<HTMLDivElement | null>(null)
  const bindingsRef = useRef<PointerBindings | null>(null)
  const captureRef = useRef<{ target: HTMLElement; pointerId: number } | null>(null)
  const frameRef = useRef<number | null>(null)
  const cancelRef = useRef<() => void>(() => {})
  const callbacksRef = useRef(options)
  callbacksRef.current = options
  edgeRef.current = options.edge

  function updatePhase(next: TileDragPhase): void {
    phaseRef.current = next
    setPhase(next)
  }

  function setTarget(next: DockEdge): void {
    if (targetRef.current === next) return
    targetRef.current = next
    setTargetSide(next)
  }

  function cancelFrame(): void {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }

  function applyPosition(x: number, y: number): void {
    positionRef.current = { x, y }
    const node = floatingRef.current
    if (!node) return
    // 直接写 transform，避免每帧修改两个自定义属性触发额外的样式计算与继承失效。
    node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
  }

  function framePosition(gesture: TileGesture): void {
    if (frameRef.current !== null) return
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null
      if (gestureRef.current !== gesture) return
      const current = phaseRef.current
      if (current !== 'lifting' && current !== 'dragging') return
      const origin = originRef.current
      const space = spaceRef.current
      if (!origin || !space) return
      const display = displayWorkAreaAt(space.displays, gesture.lastScreenX, gesture.lastScreenY)
      if (display) {
        displayRef.current = display
        setTarget(
          tileSideForPointer(
            display.width,
            gesture.lastScreenX - display.x,
            targetRef.current
          )
        )
      }
      const bounds = displayBoundsAt(space.displays, gesture.lastScreenX, gesture.lastScreenY)
      if (bounds && !sameArea(bounds, origin) && !spacePendingRef.current) {
        void moveSpace(gesture)
      }
      applyPosition(gesture.lastScreenX - origin.x, gesture.lastScreenY - origin.y)
    })
  }

  function releasePointerCapture(): void {
    const capture = captureRef.current
    if (!capture) return
    captureRef.current = null
    try {
      if (capture.target.hasPointerCapture(capture.pointerId)) {
        capture.target.releasePointerCapture(capture.pointerId)
      }
    } catch {
      // 指针已释放或窗口切换后忽略。
    }
  }

  function detachPointerBindings(): void {
    const bindings = bindingsRef.current
    if (!bindings) return
    window.removeEventListener('pointermove', bindings.move, true)
    window.removeEventListener('pointerup', bindings.up, true)
    window.removeEventListener('pointercancel', bindings.cancel, true)
    bindingsRef.current = null
    releasePointerCapture()
  }

  function resetGesture(): void {
    cancelFrame()
    detachPointerBindings()
    spaceTokenRef.current += 1
    spacePendingRef.current = false
    gestureRef.current = null
    originRef.current = null
    spaceRef.current = null
    displayRef.current = null
    snapRef.current = null
    updatePhase('idle')
  }

  function finishSnap(snap: SnapState): void {
    const finish = async (): Promise<void> => {
      try {
        if (snap.cancel) {
          const state = await window.api.cancelTileDrag()
          callbacksRef.current.onCancelled(state)
        } else {
          const state = await window.api.finishTileDrag({
            edge: snap.edge,
            screenX: snap.snapX + (originRef.current?.x ?? 0),
            screenCenterY: snap.screenCenterY
          })
          callbacksRef.current.onDocked(state, snap.edge)
        }
      } catch (err) {
        console.error('[tile] 保存吸附位置失败', err)
        try {
          const state = await window.api.cancelTileDrag()
          callbacksRef.current.onCancelled(state)
        } catch {
          // 主进程不可用时只能恢复本地状态。
        }
      } finally {
        resetGesture()
      }
    }
    void finish()
  }

  useLayoutEffect(() => {
    const snap = snapRef.current
    if (phase === 'dragging') {
      applyPosition(positionRef.current.x, positionRef.current.y)
    } else if (phase === 'snapping' && snap) {
      applyPosition(snap.snapX, snap.targetY)
    } else if (phase === 'docking' && snap) {
      applyPosition(snap.dockX, snap.targetY)
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'snapping') return
    const timer = setTimeout(() => {
      if (phaseRef.current === 'snapping') updatePhase('docking')
    }, SNAP_MS)
    return () => clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'docking') return
    const snap = snapRef.current
    if (!snap) return
    const timer = setTimeout(() => finishSnap(snap), DOCK_MS)
    return () => clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'lifting' && phase !== 'dragging') return
    const onBlur = (): void => cancelRef.current()
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [phase])

  useEffect(() => {
    return () => {
      cancelFrame()
      detachPointerBindings()
    }
  }, [])

  function snapGesture(gesture: TileGesture, cancel: boolean): void {
    cancelFrame()
    // 让仍在途中的跨屏迁移失效，否则它返回后会覆盖吸附坐标。
    spaceTokenRef.current += 1
    spacePendingRef.current = false
    const origin = originRef.current
    const space = spaceRef.current
    if (!origin || !space) {
      resetGesture()
      return
    }
    const screenX = cancel ? gesture.originScreenX : gesture.lastScreenX
    const screenY = cancel ? gesture.originScreenY : gesture.lastScreenY
    const display = displayWorkAreaAt(space.displays, screenX, screenY) ?? displayRef.current
    if (!display) {
      resetGesture()
      return
    }
    const edge = cancel ? edgeRef.current : targetRef.current
    const centerY = clampTileCenterY(display.height, screenY - display.y)
    snapRef.current = {
      edge,
      targetY: display.y - origin.y + centerY,
      snapX: display.x - origin.x + tileSnapCenterX(display.width, edge),
      dockX: display.x - origin.x + tileDockCenterX(display.width, edge),
      screenCenterY: display.y + centerY,
      cancel
    }
    setTarget(edge)
    updatePhase('snapping')
  }

  async function moveSpace(gesture: TileGesture): Promise<void> {
    spacePendingRef.current = true
    const token = ++spaceTokenRef.current
    try {
      const origin = await window.api.moveTileDragSpace({
        screenX: gesture.lastScreenX,
        screenY: gesture.lastScreenY
      })
      if (token !== spaceTokenRef.current || gestureRef.current !== gesture) return
      const current = phaseRef.current
      if (current !== 'lifting' && current !== 'dragging') return
      originRef.current = origin
      applyPosition(gesture.lastScreenX - origin.x, gesture.lastScreenY - origin.y)
    } catch (err) {
      console.error('[tile] 切换拖动屏幕失败', err)
    } finally {
      if (token === spaceTokenRef.current) spacePendingRef.current = false
    }
  }

  async function beginDrag(gesture: TileGesture): Promise<void> {
    updatePhase('lifting')
    setTarget(edgeRef.current)
    try {
      const space = await window.api.beginTileDrag()
      spaceRef.current = space
      originRef.current = space.origin
      // 主进程撑开窗口需要时间；期间指针可能已继续移动，直接按最新位置绘制，避免回跳一帧。
      const anchorX = gesture.started ? gesture.lastScreenX : gesture.originScreenX
      const anchorY = gesture.started ? gesture.lastScreenY : gesture.originScreenY
      applyPosition(anchorX - space.origin.x, anchorY - space.origin.y)
      const display = displayWorkAreaAt(space.displays, anchorX, anchorY)
      if (display) displayRef.current = display
      if (gesture.cancelled || gesture.released) {
        snapGesture(gesture, gesture.cancelled)
        return
      }
      // 工作区已到位，直接进入拖动阶段；悬浮磁贴由布局效应在首帧绘制前定位。
      updatePhase('dragging')
    } catch (err) {
      console.error('[tile] 开始拖动失败', err)
      resetGesture()
    }
  }

  function handlePointerMove(gesture: TileGesture, clientX: number, clientY: number): void {
    // 窗口边界在拖动中会变成整个虚拟桌面，屏幕坐标始终稳定。
    gesture.lastScreenX = window.screenX + clientX
    gesture.lastScreenY = window.screenY + clientY

    if (!gesture.started) {
      if (!tileDragExceeded(clientX - gesture.startClientX, clientY - gesture.startClientY)) {
        return
      }
      if (callbacksRef.current.expanded) return
      gesture.started = true
      void beginDrag(gesture)
    }

    const origin = originRef.current
    const space = spaceRef.current
    if (!origin || !space) return
    const current = phaseRef.current
    if (current !== 'lifting' && current !== 'dragging') return
    // 高频指针事件只记录最新坐标，一帧最多做一次位置 / 换边 / 跨屏计算。
    framePosition(gesture)
  }

  function handlePointerUp(gesture: TileGesture, clientX: number, clientY: number): void {
    gesture.lastScreenX = window.screenX + clientX
    gesture.lastScreenY = window.screenY + clientY
    gesture.released = true
    detachPointerBindings()
    cancelFrame()

    if (!gesture.started) {
      gestureRef.current = null
      updatePhase('idle')
      if (callbacksRef.current.expanded) window.api.collapseShell()
      else window.api.expandShell()
      return
    }

    const current = phaseRef.current
    if ((current === 'lifting' || current === 'dragging') && originRef.current) {
      const origin = originRef.current
      applyPosition(gesture.lastScreenX - origin.x, gesture.lastScreenY - origin.y)
      snapGesture(gesture, false)
    }
  }

  function cancel(): void {
    const gesture = gestureRef.current
    if (!gesture || !gesture.started) return
    const current = phaseRef.current
    if (current !== 'lifting' && current !== 'dragging') return
    gesture.cancelled = true
    detachPointerBindings()
    if (!originRef.current) return
    snapGesture(gesture, true)
  }

  cancelRef.current = cancel

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>): void {
    if (event.button !== 0 || phaseRef.current !== 'idle') return
    const rect = event.currentTarget.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const gesture: TileGesture = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originScreenX: window.screenX + centerX,
      originScreenY: window.screenY + centerY,
      lastScreenX: window.screenX + centerX,
      lastScreenY: window.screenY + centerY,
      started: false,
      released: false,
      cancelled: false
    }
    gestureRef.current = gesture
    positionRef.current = { x: centerX, y: centerY }
    // pressing 只用于内部手势判定，界面不依赖它；直接写 ref，避免按下瞬间整棵 App 重渲染。
    phaseRef.current = 'pressing'

    const bindings: PointerBindings = {
      move: (native) => {
        if (gestureRef.current !== gesture || native.pointerId !== gesture.pointerId) return
        handlePointerMove(gesture, native.clientX, native.clientY)
      },
      up: (native) => {
        if (gestureRef.current !== gesture || native.pointerId !== gesture.pointerId) return
        handlePointerUp(gesture, native.clientX, native.clientY)
      },
      cancel: (native) => {
        if (gestureRef.current !== gesture || native.pointerId !== gesture.pointerId) return
        cancelRef.current()
      }
    }
    bindingsRef.current = bindings
    window.addEventListener('pointermove', bindings.move, true)
    window.addEventListener('pointerup', bindings.up, true)
    window.addEventListener('pointercancel', bindings.cancel, true)
    // 收起态窗口只有 36px 宽，主进程撑开工作区前指针就可能离开窗口；
    // 显式捕获可保证拖动期间持续收到 move/up 事件，避免中途断拖。
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
      captureRef.current = { target: event.currentTarget, pointerId: event.pointerId }
    } catch {
      // 合成事件或已释放的指针不支持捕获。
    }
  }

  return {
    phase,
    targetSide,
    floatingRef,
    onPointerDown,
    cancel
  }
}