import { useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode } from 'react'
import {
  FOCUS_CHART,
  FOCUS_GAME_BPM,
  FOCUS_GAME_DURATION_MS,
  FOCUS_LEVELS,
  formatFocusCountdown,
  type FocusView
} from './focus-game'
import {
  getFocusActionMoment,
  getNextFocusActionBar,
  getVisibleFocusActionBars
} from './focus-action-rail'
import { getFocusRankTrackState } from './focus-rank-track'
import { useFocusGameSession, type FocusBest, type FocusGameSessionOptions, type FocusMode } from './use-focus-game'
import { FOCUS_GAME_CSS } from './focus-game-styles'

export type { FocusMode } from './use-focus-game'

const TOTAL_HITS = FOCUS_CHART.length
const DURATION_CLOCK = formatFocusCountdown(FOCUS_GAME_DURATION_MS)
const DURATION_MINUTES = Math.max(1, Math.round(FOCUS_GAME_DURATION_MS / 60_000))
const DURATION_TEXT = DURATION_MINUTES === 2 ? '两分钟' : DURATION_MINUTES + ' 分钟'
const STAGE_COUNT = FOCUS_LEVELS.length

export interface FocusGameProps extends FocusGameSessionOptions {}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = (): void => setReduced(query.matches)
    update()
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', update)
      return () => query.removeEventListener('change', update)
    }
    query.addListener(update)
    return () => query.removeListener(update)
  }, [])
  return reduced
}

function PlayIcon(): ReactElement {
  return (
    <svg className="fg-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M5.1 3.4a.6.6 0 0 1 .9-.52l7.1 4.6a.6.6 0 0 1 0 1.02l-7.1 4.6a.6.6 0 0 1-.9-.52V3.4Z" />
    </svg>
  )
}

function PauseIcon(): ReactElement {
  return (
    <svg className="fg-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <rect x="4.1" y="3" width="2.8" height="10" rx="1" />
      <rect x="9.1" y="3" width="2.8" height="10" rx="1" />
    </svg>
  )
}

function ResetIcon(): ReactElement {
  return (
    <svg className="fg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M13.1 8a5.1 5.1 0 1 1-1.5-3.6M13.1 2.9v2.8h-2.8" />
    </svg>
  )
}

function KeyboardIcon(): ReactElement {
  return (
    <svg className="fg-icon fg-icon--kbd" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="1.1" y="1.6" width="15.8" height="10.8" rx="2.1" />
      <path d="M4.1 4.7h1.1M7.4 4.7h1.1M10.8 4.7h1.1M13.8 4.7h.1M4.1 7.6h1.1M13.8 7.6h.1M6.6 9.6h4.8" />
    </svg>
  )
}

function MuteIcon(): ReactElement {
  return (
    <svg className="fg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2.4 6.1h2.2L7.4 3.6v8.8L4.6 9.9H2.4z" />
      <path d="m10.2 6.1 3.2 3.8M13.4 6.1l-3.2 3.8" />
    </svg>
  )
}

/** 坐姿小人：向上箭头代表当前收紧，向下代表当前放松；待机 / 完成不显示方向。 */
function FocusArt({
  variant,
  phase,
  holding = false,
  direction = null
}: {
  variant: 'intro' | 'run'
  phase: 'idle' | 'running' | 'paused' | 'finished'
  holding?: boolean
  direction?: 'up' | 'down' | null
}): ReactElement {
  const className = [
    'fg-art',
    'fg-art--' + variant,
    'is-' + phase,
    holding ? 'is-holding' : '',
    direction ? 'is-' + direction : ''
  ].filter(Boolean).join(' ')
  return (
    <svg className={className} data-direction={direction ?? 'none'} viewBox="0 0 170 104" fill="none" aria-hidden="true" focusable="false">
      <g className="fg-art__furniture">
        <path d="M17 59h73" />
        <path d="M23 59v38M85 59v38" />
        <path d="M15 97h86" className="fg-art__soft" />
        <path d="M125 37c3 0 4 2 4 6v43" />
        <path d="M112 88h29M119 88v9M135 88v9" />
      </g>
      <g className="fg-art__keys" aria-hidden="true">
        <rect x="42" y="53.5" width="4" height="2" rx=".6" />
        <rect x="49" y="53.5" width="4" height="2" rx=".6" />
        <rect x="56" y="53.5" width="4" height="2" rx=".6" />
      </g>
      <g>
        <circle cx="96" cy="21" r="9.5" className="fg-art__stroke" />
        <path d="M96 31c-1.2 10-1.3 22 0 33" className="fg-art__stroke" />
        <path d="M96 42c-13 0-27 7-40 14" className="fg-art__stroke" />
        <path d="M96 64c-7 3-16 5-25 5" className="fg-art__stroke" />
        <path d="M71 69c-5 6-9 14-11 21" className="fg-art__stroke" />
        <path d="M61 90h14" className="fg-art__stroke" />
      </g>
      <g>
        <circle className="fg-core-halo" cx="96" cy="64" r="17" />
        <circle className="fg-core-pulse" cx="96" cy="64" r="10.2" />
        <circle className="fg-core-disc" cx="96" cy="64" r="10.2" />
        <circle className="fg-core-ring" cx="96" cy="64" r="10.2" />
        <path className="fg-core-arrow fg-core-arrow--up" d="m91.3 65.4 4.7-4.7 4.7 4.7" />
        <path className="fg-core-arrow fg-core-arrow--down" d="m91.3 62.6 4.7 4.7 4.7-4.7" />
      </g>
    </svg>
  )
}

function FigureFrame({
  variant,
  children,
  overlay
}: {
  variant: 'intro' | 'run' | 'finish'
  children: ReactNode
  overlay?: ReactNode
}): ReactElement {
  return (
    <div className={'fg-figure fg-figure--' + variant} aria-hidden={overlay ? undefined : 'true'}>
      <span className="fg-figure__tag">FIG. 01</span>
      {children}
      {overlay}
    </div>
  )
}

function IntroView({ best, onStart }: { best: FocusBest | null; onStart: () => void }): ReactElement {
  return (
    <div className="fg-intro">
      <p className="fg-eyebrow"><span>EP.06</span><i aria-hidden="true">/</i><span>工位练习</span></p>
      <h2 className="fg-intro__title">悄悄<em>缩肛</em></h2>
      <p className="fg-intro__sub">{DURATION_TEXT + '，跟着节奏收紧与放松。'}</p>
      <FigureFrame variant="intro">
        <FocusArt variant="intro" phase="idle" direction={null} />
      </FigureFrame>
      <p className="fg-intro__meta"><span>{DURATION_CLOCK}</span><i aria-hidden="true">·</i><span>{FOCUS_GAME_BPM} BPM</span></p>
      <button type="button" className="fg-start" aria-label="开始工位节拍小游戏" onClick={onStart}>
        <PlayIcon /><span>开始练习</span>
      </button>
      {best ? (
        <p className="fg-best">本机最佳 {best.hits}/{TOTAL_HITS} · 最高连拍 {best.bestCombo} · 已练 {best.runs} 局</p>
      ) : null}
    </div>
  )
}

function RunView({
  mode,
  frame,
  reducedMotion,
  onReset,
  onPause,
  onResume,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture
}: {
  mode: 'running' | 'paused'
  frame: FocusView
  reducedMotion: boolean
  onReset: () => void
  onPause: () => void
  onResume: () => void
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onLostPointerCapture: (event: ReactPointerEvent<HTMLButtonElement>) => void
}): ReactElement {
  const paused = mode === 'paused'
  const elapsedMs = frame.elapsedMs
  const moment = getFocusActionMoment(elapsedMs)
  const views = getVisibleFocusActionBars(elapsedMs)
  const nextBar = getNextFocusActionBar(elapsedMs)
  const contract = moment.kind === 'contract'
  const holding = !paused && frame.pressed && contract
  const boss = !paused && frame.boss === 'near'
  const judge = !paused && frame.feedback && frame.feedback.kind !== 'hold' && frame.feedback.kind !== 'air'
    ? frame.feedback
    : null
  const hotLine = views.some((view) => Math.abs(view.deltaMs) <= 120)
  const nextKind = nextBar ? (nextBar.kind === 'contract' ? '收紧' : '放松') : null
  const nextSeconds = nextBar ? Math.max(0, Math.ceil((nextBar.start - elapsedMs) / 1000)) : 0
  const nextHint = paused
    ? '已暂停'
    : nextBar && nextKind
      ? '下一提示：' + nextKind + ' · ' + nextSeconds + ' 秒后'
      : '保持放松，直到本轮结束'
  const currentLabel = paused ? '已暂停' : moment.label

  return (
    <div className="fg-run">
      <header className="fg-runhead">
        <p className="fg-runhead__title"><span>Tigang</span><i aria-hidden="true">/</i><span>工位练习</span></p>
        <button type="button" className="fg-reset" aria-label="重置本轮练习" title="重置练习" onClick={onReset}>
          <ResetIcon />
        </button>
      </header>

      <div className="fg-readout">
        <div className="fg-readout__item">
          <span className="fg-label">剩余时间</span>
          <strong className="fg-clock">{frame.timerLabel}</strong>
        </div>
        <div className="fg-readout__item fg-readout__item--action">
          <span className="fg-label">当前动作</span>
          <strong className={'fg-actionnow' + (paused ? ' is-paused' : contract ? ' is-contract' : ' is-relax')}>
            {currentLabel}
          </strong>
        </div>
      </div>

      <FigureFrame
        variant="run"
        overlay={boss ? <span className="fg-figure__boss" role="status">⚠ 老板路过 · 装作认真敲键盘！</span> : null}
      >
        <FocusArt
          variant="run"
          phase={paused ? 'paused' : 'running'}
          holding={holding}
          direction={contract ? 'up' : 'down'}
        />
      </FigureFrame>

      <div className="fg-railbox">
        <div className="fg-railhead">
          <span className="fg-railhead__title">跟拍轨道</span>
          <span className="fg-railhead__bpm"><i aria-hidden="true" />{FOCUS_GAME_BPM} BPM</span>
        </div>
        <div className="fg-rail" aria-hidden="true">
          {reducedMotion ? (
            <div className="fg-rail__static">
              <span>{paused ? '已暂停' : '下一动作'}</span>
              <strong>{nextBar ? nextBar.label : '↑ 收紧'}</strong>
              {nextBar ? <small>剩余 {nextSeconds} 秒</small> : null}
            </div>
          ) : (
            views.map((view) => {
              const top = Math.max(0, Math.min(100, view.progress * 76))
              const style = { top: top + '%', opacity: view.opacity } as CSSProperties
              return (
                <span
                  key={view.id}
                  className={'fg-actionbar is-' + view.kind + (view.imminent ? ' is-imminent' : ' is-later') + (view.passed ? ' is-passed' : '')}
                  style={style}
                >
                  {view.label}
                </span>
              )
            })
          )}
          <span className={'fg-hitline' + (hotLine ? ' is-hot' : '')}><em>判定线</em></span>
        </div>
        <div className="fg-railmeta">
          <span className="fg-nexthint">{nextHint}</span>
          <span className="fg-judgeslot" role="status" aria-live="polite">
            {judge ? <span key={judge.seq} className={'fg-judge is-' + judge.kind}>{judge.text}</span> : null}
          </span>
        </div>
      </div>

      <div className="fg-controls">
        <button type="button" className="fg-pausebtn" onClick={paused ? onResume : onPause}>
          {paused ? <PlayIcon /> : <PauseIcon />}
          <span>{paused ? '继续练习' : '暂停练习'}</span>
        </button>
        {paused ? (
          <button type="button" className="fg-follow is-disabled" disabled aria-label="已暂停，继续练习后可按住跟拍">
            <KeyboardIcon /><span>按住跟拍</span><kbd>空格</kbd>
          </button>
        ) : (
          <button
            type="button"
            className={'fg-follow' + (frame.pressed ? ' is-pressed' : '')}
            data-fg-pad="true"
            aria-label={frame.pressed ? '跟拍中，放松过线时松开' : '按住跟拍，也可按空格'}
            aria-pressed={frame.pressed}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onLostPointerCapture={onLostPointerCapture}
          >
            <KeyboardIcon /><span>{frame.pressed ? '放松过线时松开' : '按住跟拍'}</span><kbd>空格</kbd>
          </button>
        )}
      </div>
    </div>
  )
}

function FinishView({
  frame,
  best,
  onAgain,
  onExit
}: {
  frame: FocusView
  best: FocusBest | null
  onAgain: () => void
  onExit: () => void
}): ReactElement {
  return (
    <div className="fg-finish">
      <p className="fg-finish__episode">EP.06 · 工位练习</p>
      <FigureFrame variant="finish">
        <FocusArt variant="run" phase="finished" direction={null} />
      </FigureFrame>
      <h2 className="fg-finish__title"><strong>{DURATION_CLOCK}</strong><span>王者通关</span></h2>
      <p className="fg-finish__rank">五个段位全部走完 · LV.5 盆底王者</p>
      <p className="fg-finish__summary">{'悄悄缩肛' + DURATION_TEXT + ' · 共完成 '}<b>{frame.hits}</b>{' 次节拍发力'}</p>
      <p className="fg-finish__detail">最高连拍 {frame.bestCombo} · 完美 {frame.perfect} · 漏拍 {frame.misses}</p>
      {best ? (
        <p className="fg-finish__best">本机最佳 {best.hits}/{TOTAL_HITS} · 最高连拍 {best.bestCombo} · 已练 {best.runs} 局</p>
      ) : null}
      <div className="fg-finish__actions">
        <button type="button" className="fg-again" onClick={onAgain}><PlayIcon /><span>再来一次</span></button>
        <button type="button" className="fg-quiet-btn" onClick={onExit}>收起</button>
      </div>
    </div>
  )
}

function RankPanel({ mode, frame }: { mode: FocusMode; frame: Pick<FocusView, 'elapsedMs' | 'level'> | null }): ReactElement {
  const rank = getFocusRankTrackState(mode, frame)
  return (
    <section className="fg-ranks" aria-labelledby="fg-ranks-title">
      <p className="fg-sr-only" role="status">当前段位：{rank.currentLevel.name}，第 {rank.currentNumber} 段，共 {STAGE_COUNT} 段</p>
      <header className="fg-ranks__head">
        <div className="fg-ranks__title">
          <h3 id="fg-ranks-title">练习段位</h3>
          <span className="fg-ranks__en">RANK TRACK</span>
          <strong><b>{String(rank.currentNumber).padStart(2, '0')}</b> / {String(STAGE_COUNT).padStart(2, '0')}</strong>
        </div>
        <span className="fg-ranks__next">{rank.nextText}</span>
      </header>
      <div
        className="fg-ranks__bar"
        role="progressbar"
        aria-label="本轮练习时间进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(rank.fill)}
      >
        <i style={{ width: rank.fill + '%' }} />
      </div>
      <ol className="fg-ranks__list">
        {rank.stages.map((stage) => {
          const rowClass = 'fg-rankrow ' + (stage.current ? 'is-current' : stage.reached ? 'is-reached' : 'is-unreached')
          return (
            <li key={stage.level.id} className={rowClass} aria-current={stage.current ? 'step' : undefined}>
              <span className="fg-rankrow__node" aria-hidden="true" />
              <span className="fg-rankrow__name"><span className="fg-sr-only">{stage.stateLabel}：</span>{stage.level.name}</span>
              <span className="fg-rankrow__time">{formatFocusCountdown(stage.level.startsAt)}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export function FocusGame({
  onExit,
  onMinimize,
  interactive = true,
  onSessionChange,
  onStealthChange
}: FocusGameProps): ReactElement {
  const { mode, frame, best, start, pause, resume, exit, padHandlers } = useFocusGameSession({
    onExit,
    onMinimize,
    interactive,
    onSessionChange,
    onStealthChange
  })
  const reducedMotion = usePrefersReducedMotion()
  const liveFrame = mode === 'running' || mode === 'paused' || mode === 'finished' ? frame : null
  const releaseActionFocus = (): void => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  const handleStart = (): void => {
    start()
    releaseActionFocus()
  }
  const handleReset = (): void => {
    start()
    releaseActionFocus()
  }
  const handleResume = (): void => {
    resume()
    releaseActionFocus()
  }

  return (
    <div className="fg-root" data-fg-mode={mode} data-fg-interactive={interactive ? 'true' : 'false'}>
      <style>{FOCUS_GAME_CSS}</style>
      <div className="fg-shell">
        <section
          className="fg-card"
          data-fg-mode={mode}
          data-fg-tone={liveFrame?.level.tone ?? 'green'}
          data-fg-boss={liveFrame?.boss ?? 'none'}
          aria-label={mode === 'finished' ? '未白工位节拍小游戏结算' : '未白工位节拍小游戏'}
        >
          {mode === 'idle' || !frame ? (
            <IntroView best={best} onStart={handleStart} />
          ) : mode === 'finished' ? (
            <FinishView frame={frame} best={best} onAgain={handleStart} onExit={exit} />
          ) : (
            <RunView
              mode={mode === 'paused' ? 'paused' : 'running'}
              frame={frame}
              reducedMotion={reducedMotion}
              onReset={handleReset}
              onPause={pause}
              onResume={handleResume}
              onPointerDown={padHandlers.onPointerDown}
              onPointerUp={padHandlers.onPointerUp}
              onPointerCancel={padHandlers.onPointerCancel}
              onLostPointerCapture={padHandlers.onLostPointerCapture}
            />
          )}
        </section>
        <RankPanel mode={mode} frame={liveFrame} />
        <p className="fg-hostnote"><MuteIcon /><span>静音运行 · 随时可收起</span></p>
      </div>
    </div>
  )
}
