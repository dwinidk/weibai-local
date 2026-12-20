import { useEffect, useState, type CSSProperties, type ReactElement } from 'react'
import {
  FOCUS_CHART,
  FOCUS_GAME_BPM,
  FOCUS_GAME_DURATION_MS,
  FOCUS_LEVELS,
  formatFocusCountdown,
  type FocusView
} from '../../src/shared/focus-game'
import {
  FOCUS_ACTION_BARS,
  buildFocusActionBars,
  getFocusActionMoment,
  getNextFocusActionBar,
  getVisibleFocusActionBars,
  type FocusActionBarView,
  type FocusActionMoment
} from '../../src/shared/focus-action-rail'
import { getFocusRankTrackState } from '../../src/shared/focus-rank-track'
import { useFocusGameSession, type FocusBest, type FocusMode } from '../../src/shared/use-focus-game'
import { CheckIcon } from './icons'

export { FOCUS_ACTION_BARS, buildFocusActionBars, getFocusActionMoment, getNextFocusActionBar, getVisibleFocusActionBars } from '../../src/shared/focus-action-rail'
export { getFocusRankTrackState } from '../../src/shared/focus-rank-track'

export interface FocusWorkbenchProps {
  /** 收起卡片，回到之前的内容模块。 */
  onExit?: () => void
}

const STAGE_COUNT = FOCUS_LEVELS.length
const TOTAL_HITS = FOCUS_CHART.length
const DURATION_CLOCK = formatFocusCountdown(FOCUS_GAME_DURATION_MS)
const DURATION_MINUTES = Math.max(1, Math.round(FOCUS_GAME_DURATION_MS / 60_000))
const DURATION_TEXT = DURATION_MINUTES === 2 ? '两分钟' : DURATION_MINUTES + ' 分钟'

/** 减少动态效果时，轨道不显示移动动作条，改为固定位置的下一动作。 */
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

function PlayIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M5.1 3.4a.6.6 0 0 1 .9-.52l7.1 4.6a.6.6 0 0 1 0 1.02l-7.1 4.6a.6.6 0 0 1-.9-.52V3.4Z" />
    </svg>
  )
}

function PauseIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <rect x="4.1" y="3" width="2.8" height="10" rx="1" />
      <rect x="9.1" y="3" width="2.8" height="10" rx="1" />
    </svg>
  )
}

function ArrowRightIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2.8 8h10M8.9 4.1 12.8 8l-3.9 3.9" />
    </svg>
  )
}

function ClockIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="5.8" />
      <path d="M8 4.7V8l2.15 1.4" />
    </svg>
  )
}

function WaveIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 18 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M1.4 9.1h2.3L5.3 4l2.1 7.6 1.7-5.2 1.2 2.7h5.4" />
    </svg>
  )
}

function MuteIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2.4 6.1h2.2L7.4 3.6v8.8L4.6 9.9H2.4z" />
      <path d="m10.2 6.1 3.2 3.8M13.4 6.1l-3.2 3.8" />
    </svg>
  )
}

function KeyboardIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="1.1" y="1.6" width="15.8" height="10.8" rx="2.1" />
      <path d="M4.1 4.7h1.1M7.4 4.7h1.1M10.8 4.7h1.1M13.8 4.7h.1M4.1 7.6h1.1M13.8 7.6h.1M6.6 9.6h4.8" />
    </svg>
  )
}

function MinimizeIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M3.2 8h9.6" />
    </svg>
  )
}

function WorkbenchFigure({
  mode,
  active,
  holding,
  boss,
  variant
}: {
  mode: FocusMode
  active: boolean
  holding: boolean
  boss: boolean
  variant: 'paper' | 'live'
}): ReactElement {
  const phaseClass = mode === 'idle'
    ? 'is-idle'
    : mode === 'paused'
      ? 'is-paused'
      : mode === 'finished'
        ? 'is-finished'
        : 'is-running'
  const className = [
    'wb-tg-fig',
    phaseClass,
    variant === 'live' ? 'is-live' : 'is-paper',
    active ? 'is-ready' : '',
    holding ? 'is-holding' : '',
    boss ? 'is-boss' : ''
  ].filter(Boolean).join(' ')

  return (
    <div className={'wb-tg-figure' + (variant === 'live' ? ' wb-tg-figure--live' : '')} aria-hidden="true">
      <span className="wb-tg-figure__tag">FIG. 01</span>
      <svg className={className} viewBox="0 0 170 104" fill="none" focusable="false">
        <g className="wb-tg-fig__furniture">
          <path d="M17 59h73" />
          <path d="M23 59v38M85 59v38" />
          <path d="M15 97h86" className="wb-tg-fig__soft" />
          <path d="M125 37c3 0 4 2 4 6v43" />
          <path d="M112 88h29M119 88v9M135 88v9" />
        </g>
        <g className="wb-tg-fig__keys">
          <rect x="42" y="53.5" width="4" height="2" rx=".6" />
          <rect x="49" y="53.5" width="4" height="2" rx=".6" />
          <rect x="56" y="53.5" width="4" height="2" rx=".6" />
        </g>
        <g className="wb-tg-fig__stroke">
          <circle cx="96" cy="21" r="9.5" />
          <path d="M96 31c-1.2 10-1.3 22 0 33" />
          <path d="M96 42c-13 0-27 7-40 14" />
          <path d="M96 64c-7 3-16 5-25 5" />
          <path d="M71 69c-5 6-9 14-11 21" />
          <path d="M61 90h14" />
        </g>
        <g className="wb-tg-core">
          <circle className="wb-tg-core-halo" cx="96" cy="64" r="17" />
          <circle className="wb-tg-core-pulse" cx="96" cy="64" r="10.2" />
          <circle className="wb-tg-core-disc" cx="96" cy="64" r="10.2" />
          <circle className="wb-tg-core-ring" cx="96" cy="64" r="10.2" />
          <path className="wb-tg-core-arrow" d="m91.3 65.4 4.7-4.7 4.7 4.7" />
        </g>
      </svg>
    </div>
  )
}

function RhythmLane({
  mode,
  views,
  reducedMotion
}: {
  mode: FocusMode
  views: readonly FocusActionBarView[]
  reducedMotion: boolean
}): ReactElement {
  const preview = mode === 'idle'
  const paused = mode === 'paused'
  const nextView = views.find((view) => view.deltaMs >= 0) ?? views[0]
  return (
    <div className={'wb-tg-lane' + (preview ? ' is-preview' : '') + (paused ? ' is-paused' : '')}>
      <div className="wb-tg-lane__head">
        <span className="wb-tg-lane__title">跟拍轨道</span>
        <span className="wb-tg-lane__bpm"><i aria-hidden="true" />{FOCUS_GAME_BPM} BPM</span>
      </div>
      <div className="wb-tg-lane__field" aria-hidden="true">
        {reducedMotion && !preview ? (
          <div className="wb-tg-lane__static">
            <span>{paused ? '已暂停' : '下一动作'}</span>
            <strong>{nextView ? nextView.label : '↑ 收紧'}</strong>
          </div>
        ) : preview ? (
          <>
            <span className="wb-tg-actionbar is-later is-preview" style={{ top: '24%' } as CSSProperties}>↓ 放松</span>
            <span className="wb-tg-actionbar is-imminent is-preview" style={{ top: '52%' } as CSSProperties}>↑ 收紧</span>
          </>
        ) : (
          views.map((view) => {
            const top = Math.max(0, Math.min(100, view.progress * 76))
            const style = { top: top + '%', opacity: view.opacity } as CSSProperties
            return (
              <span
                key={view.id}
                className={'wb-tg-actionbar ' + (view.imminent ? 'is-imminent' : 'is-later') + (view.passed ? ' is-passed' : '')}
                style={style}
              >
                {view.label}
              </span>
            )
          })
        )}
        <span className="wb-tg-hitline"><em>判定线</em></span>
      </div>
    </div>
  )
}

function LeftPanel({
  mode,
  frame,
  best,
  action,
  onStart,
  onPause,
  onResume
}: {
  mode: FocusMode
  frame: FocusView | null
  best: FocusBest | null
  action: FocusActionMoment
  onStart: () => void
  onPause: () => void
  onResume: () => void
}): ReactElement {
  if (mode === 'idle') {
    return (
      <aside className="wb-tg-intro">
        <p className="wb-tg-eyebrow"><i aria-hidden="true" /><span>EP.06</span><em>/</em><span>工位练习</span></p>
        <h2 className="wb-tg-title">悄悄<em>缩肛</em></h2>
        <p className="wb-tg-kicker">TIGANG / DESK RESET</p>
        <p className="wb-tg-lede">{'坐着就能做的' + DURATION_TEXT + '练习。'}<br />跟着提示收紧、放松，不用离开工位。</p>
        <dl className="wb-tg-facts">
          <div className="wb-tg-fact">
            <dt><ClockIcon /><span>时长</span></dt>
            <dd><strong>{DURATION_CLOCK}</strong><span>MIN</span></dd>
          </div>
          <div className="wb-tg-fact">
            <dt><WaveIcon /><span>节拍</span></dt>
            <dd><strong>{FOCUS_GAME_BPM}</strong><span>BPM</span></dd>
          </div>
        </dl>
        <button type="button" className="wb-tg-cta" onClick={onStart}>
          <span className="wb-tg-cta__lead"><PlayIcon /><span>开始练习</span></span>
          <ArrowRightIcon />
        </button>
        <p className="wb-tg-quiet"><MuteIcon /><span>静音运行 · 随时可收起</span></p>
        {best ? (
          <p className="wb-tg-best">本机最佳 <b>{best.hits}</b>/{TOTAL_HITS} · 最高连拍 <b>{best.bestCombo}</b> · 已练 {best.runs} 局</p>
        ) : null}
      </aside>
    )
  }

  const contract = action.kind === 'contract'
  const holding = Boolean(frame?.pressed) && contract && mode === 'running'
  const boss = Boolean(frame && mode === 'running' && frame.boss === 'near')
  return (
    <aside className="wb-tg-intro wb-tg-intro--live">
      <h2 className="wb-tg-worktitle"><span>Tigang</span> · 工位练习</h2>
      {boss ? <p className="wb-tg-bossnote" role="status">⚠ 老板路过 · 装作认真敲键盘！</p> : null}
      <WorkbenchFigure mode={mode} active={contract && mode !== 'finished'} holding={holding} boss={boss} variant="live" />
      {mode === 'finished' ? (
        <button type="button" className="wb-tg-cta wb-tg-cta--center" onClick={onStart}>
          <span className="wb-tg-cta__lead"><PlayIcon /><span>再来一次</span></span>
        </button>
      ) : mode === 'paused' ? (
        <button type="button" className="wb-tg-cta wb-tg-cta--center" onClick={onResume}>
          <span className="wb-tg-cta__lead"><PlayIcon /><span>继续练习</span></span>
        </button>
      ) : (
        <button type="button" className="wb-tg-cta wb-tg-cta--center" onClick={onPause}>
          <span className="wb-tg-cta__lead"><PauseIcon /><span>暂停练习</span></span>
        </button>
      )}
      <p className="wb-tg-quiet"><MuteIcon /><span>静音运行</span></p>
    </aside>
  )
}

function FinishPanel({ frame, best }: { frame: FocusView; best: FocusBest | null }): ReactElement {
  return (
    <div className="wb-tg-finish">
      <p className="wb-tg-finish__ep">EP.06 · 工位练习</p>
      <div className="wb-tg-finish__check" aria-hidden="true"><CheckIcon /></div>
      <h2 className="wb-tg-finish__title"><strong>{DURATION_CLOCK}</strong> <span>王者通关</span></h2>
      <p className="wb-tg-finish__rank">五个段位全部走完 · LV.5 盆底王者</p>
      <p className="wb-tg-finish__summary">{'悄悄缩肛' + DURATION_TEXT + ' · 共完成 '}<b>{frame.hits}</b>{' 次节拍发力'}</p>
      <div className="wb-tg-finish__stats">
        <div><span>节拍发力</span><strong>{frame.hits}<em>/{TOTAL_HITS}</em></strong></div>
        <div><span>最高连拍</span><strong>{frame.bestCombo}</strong></div>
        <div><span>完美</span><strong>{frame.perfect}</strong></div>
        <div><span>漏拍</span><strong>{frame.misses}</strong></div>
      </div>
      {best ? (
        <p className="wb-tg-finish__best">本机最佳 <b>{best.hits}</b>/{TOTAL_HITS} · 最高连拍 <b>{best.bestCombo}</b> · 已练 {best.runs} 局</p>
      ) : null}
    </div>
  )
}

function RankTrack({ mode, frame }: { mode: FocusMode; frame: Pick<FocusView, 'elapsedMs' | 'level'> | null }): ReactElement {
  const rank = getFocusRankTrackState(mode, frame)
  return (
    <footer className="wb-tg-rank" aria-labelledby="wb-tg-rank-title">
      <p className="wb-sr-only" role="status">当前段位：{rank.currentLevel.name}，第 {rank.currentLevel.number} 段，共 {STAGE_COUNT} 段</p>
      <div className="wb-tg-rank__head">
        <div className="wb-tg-rank__title">
          <h3 id="wb-tg-rank-title">练习段位</h3>
          <span className="wb-tg-rank__en">RANK TRACK</span>
          <strong><b>{String(rank.currentNumber).padStart(2, '0')}</b> / {String(STAGE_COUNT).padStart(2, '0')}</strong>
        </div>
        <span className="wb-tg-rank__next">{rank.nextText}</span>
      </div>
      <div className="wb-tg-rank__body">
        <div className="wb-tg-rank__rail" aria-hidden="true" style={{ '--fgt-rank-fill': rank.fill + '%' } as CSSProperties}>
          <i className="wb-tg-rank__fill" />
          <b className="wb-tg-rank__finish" />
        </div>
        <ol className="wb-tg-rank__list">
          {rank.stages.map(({ level, current, stateLabel, itemClass }) => (
            <li key={level.id} className={itemClass} aria-current={current ? 'step' : undefined}>
              <span className="wb-tg-rank__node" aria-hidden="true" />
              <span className="wb-tg-rank__name"><span className="wb-sr-only">{stateLabel}：</span>{level.name}</span>
              <span className="wb-tg-rank__time">{formatFocusCountdown(level.startsAt)}</span>
            </li>
          ))}
        </ol>
      </div>
    </footer>
  )
}

export function FocusWorkbench({ onExit }: FocusWorkbenchProps): ReactElement {
  const { mode, frame, best, start, pause, resume, exit, padHandlers } = useFocusGameSession({ onExit })
  const reducedMotion = usePrefersReducedMotion()
  const running = mode === 'running' && frame !== null
  const paused = mode === 'paused' && frame !== null
  const finished = mode === 'finished' && frame !== null
  const elapsedMs = finished
    ? FOCUS_GAME_DURATION_MS
    : running || paused
      ? frame.elapsedMs
      : 0
  const actionMoment = getFocusActionMoment(elapsedMs)
  const actionViews = getVisibleFocusActionBars(elapsedMs)
  const judge = running && frame.feedback && frame.feedback.kind !== 'hold' && frame.feedback.kind !== 'air'
    ? frame.feedback
    : null
  const bossNear = Boolean(running && frame.boss === 'near')
  const statusLabel = mode === 'idle' ? '准备就绪' : mode === 'running' ? '练习中' : mode === 'paused' ? '已暂停' : '练习完成'
  const timeLabel = mode === 'idle' || !frame ? DURATION_CLOCK : frame.timerLabel
  const actionLabel = mode === 'idle' ? '等待开始' : mode === 'paused' ? '已暂停' : actionMoment.label
  const isTight = mode === 'running' && actionMoment.kind === 'contract'
  const tone = running || paused ? frame.level.tone : mode === 'finished' ? 'gold' : 'ready'
  const releaseActionFocus = (): void => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  const handleStart = (): void => {
    start()
    releaseActionFocus()
  }
  const handleResume = (): void => {
    resume()
    releaseActionFocus()
  }

  return (
    <div className="wb-tg-root" data-wb-focus-mode={mode} data-wb-focus-tone={tone} data-wb-focus-boss={bossNear ? 'near' : 'none'}>
      <section
        className="wb-tg-card"
        data-wb-focus-card="true"
        data-wb-focus-mode={mode}
        data-wb-focus-tone={tone}
        data-wb-focus-boss={bossNear ? 'near' : 'none'}
        aria-label={mode === 'finished' ? '未白工位节拍小游戏结算' : '未白工位节拍小游戏'}
      >
        <div className="wb-tg-body">
          <LeftPanel
            mode={mode}
            frame={frame}
            best={best}
            action={actionMoment}
            onStart={handleStart}
            onPause={pause}
            onResume={handleResume}
          />
          <section className="wb-tg-panel" aria-label="节奏面板">
            <header className="wb-tg-panel__head">
              <div className="wb-tg-panel__title">
                <WaveIcon />
                <span>{finished ? '练习结果' : '节奏面板'}</span>
                <em>{finished ? '/ RESULT' : '/ RHYTHM'}</em>
              </div>
              <div className="wb-tg-panel__tools">
                <span className={'wb-tg-status is-' + mode}><i aria-hidden="true" />{statusLabel}</span>
                <button type="button" className="wb-tg-collapse" onClick={exit} title="收起卡片，返回上一个模块">
                  <MinimizeIcon /><span>收起卡片</span>
                </button>
              </div>
            </header>

            {finished && frame ? (
              <FinishPanel frame={frame} best={best} />
            ) : (
              <>
                <div className={'wb-tg-livebar' + (mode === 'idle' ? ' is-idle' : '')}>
                  <div className="wb-tg-livebar__time">
                    <span className="wb-tg-label">剩余时间</span>
                    <strong className="wb-tg-time">{timeLabel}</strong>
                  </div>
                  <div className="wb-tg-livebar__action">
                    <span className="wb-tg-label">当前动作</span>
                    <strong className={'wb-tg-actionnow' + (isTight ? ' is-tight' : '') + (paused ? ' is-paused' : '')}>
                      <i aria-hidden="true" />{actionLabel}
                    </strong>
                  </div>
                </div>

                {mode === 'idle' ? (
                  <div className="wb-tg-stage">
                    <WorkbenchFigure mode="idle" active={false} holding={false} boss={false} variant="paper" />
                    <RhythmLane mode="idle" views={actionViews} reducedMotion={reducedMotion} />
                  </div>
                ) : (
                  <div className="wb-tg-runstage">
                    <RhythmLane mode={mode} views={actionViews} reducedMotion={reducedMotion} />
                  </div>
                )}

                <footer className="wb-tg-panel__foot wb-tg-panel__foot--run">
                  {mode === 'idle' ? (
                    <p className="wb-tg-help">点击「开始练习」，跟着动作条收紧与放松</p>
                  ) : (
                    <div className="wb-tg-feedback-slot" aria-live="polite" aria-atomic="true">
                      {judge ? <span key={judge.seq} className={'wb-tg-judge is-' + judge.kind}>{judge.text}</span> : null}
                    </div>
                  )}
                  {running ? (
                    <button
                      type="button"
                      className={'wb-tg-follow' + (frame.pressed ? ' is-pressed' : '')}
                      data-fg-pad="true"
                      aria-label="按住跟拍，也可按空格"
                      aria-pressed={frame.pressed}
                      {...padHandlers}
                    >
                      <KeyboardIcon /><span className="wb-tg-follow__text">按住跟拍</span><kbd>空格</kbd>
                    </button>
                  ) : paused ? (
                    <button type="button" className="wb-tg-follow is-disabled" disabled aria-label="已暂停，继续练习后可按空格跟拍">
                      <KeyboardIcon /><span className="wb-tg-follow__text">按住跟拍</span><kbd>空格</kbd>
                    </button>
                  ) : (
                    <span className="wb-tg-follow is-static" aria-hidden="true">
                      <KeyboardIcon /><span className="wb-tg-follow__text">按住跟拍</span><kbd>空格</kbd>
                    </span>
                  )}
                </footer>
              </>
            )}
          </section>
        </div>
        <RankTrack mode={mode} frame={mode === 'idle' ? null : frame} />
      </section>
    </div>
  )
}
