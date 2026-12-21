import { Fragment, useEffect, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import {
  FOCUS_CHART,
  FOCUS_GAME_BPM,
  FOCUS_GAME_DURATION_MS,
  FOCUS_LEVELS,
  formatFocusCountdown,
  getFocusDifficultySpec,
  nextFocusDifficulty,
  type FocusDifficulty,
  type FocusView
} from './focus-game'
import {
  FOCUS_LANE_TARGET_PCT,
  getFocusActionBarsForDifficulty,
  getFocusActionMoment,
  getFocusLaneBeatLines,
  getFocusLaneNoteLayout,
  getNextFocusActionBar,
  getVisibleFocusActionBars
} from './focus-action-rail'
import { FocusActionIcon, FocusDifficultyIcon } from './focus-action-icon'
import { FocusFigure } from './focus-figure'
import {
  getFocusMusicLabel,
  getFocusMusicTitle,
  getFocusMusicTrack,
  nextFocusMusicChoice,
  type FocusMusicChoice
} from './focus-music'
import { getFocusRankTrackState } from './focus-rank-track'
import { useFocusGameSession, type FocusBest, type FocusGameSessionOptions, type FocusMode, type FocusPadHandlers } from './use-focus-game'
import { FOCUS_GAME_CSS } from './focus-game-styles'
import { readDeviceProfile } from './device-profile'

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

function MuteIcon(): ReactElement {
  return (
    <svg className="fg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2.4 6.1h2.2L7.4 3.6v8.8L4.6 9.9H2.4z" />
      <path d="m10.2 6.1 3.2 3.8M13.4 6.1l-3.2 3.8" />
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

function MusicNoteIcon(): ReactElement {
  return (
    <svg className="fg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6.2 11.6V4.2l6.3-1.4v7.1" />
      <circle cx="4.4" cy="11.8" r="1.9" />
      <circle cx="10.7" cy="10.1" r="1.9" />
    </svg>
  )
}

/** 右上角难度切换：1 Grok → 2 Claude Code → 3 ChatGPT；运行中切换会重新开始本轮。 */
function DifficultyButton({ difficulty, onCycle, active }: { difficulty: FocusDifficulty; onCycle: () => void; active: boolean }): ReactElement {
  const spec = getFocusDifficultySpec(difficulty)
  const next = nextFocusDifficulty(difficulty)
  const nextSpec = getFocusDifficultySpec(next)
  return (
    <button
      type="button"
      className={'fg-difficulty is-level-' + difficulty + (active ? ' is-active' : '')}
      data-fg-difficulty={difficulty}
      onClick={onCycle}
      aria-label={'当前' + spec.label + '，点击切换到' + nextSpec.label + (active ? '并重新开始本轮' : '')}
      title={spec.label + ' · ' + spec.description + (active ? '（点击切换并重新开始本轮）' : '（点击切换难度）')}
    >
      <FocusDifficultyIcon level={difficulty} />
      <span className="fg-difficulty__label">难度 {difficulty}</span>
    </button>
  )
}

function MusicButton({ musicTrack, onCycle }: { musicTrack: FocusMusicChoice; onCycle: () => void }): ReactElement {
  const track = getFocusMusicTrack(musicTrack)
  const next = nextFocusMusicChoice(musicTrack)
  return (
    <button
      type="button"
      className={'fg-musicbtn' + (track ? '' : ' is-off')}
      data-fg-music={musicTrack}
      onClick={onCycle}
      aria-label={'背景音乐：' + getFocusMusicTitle(musicTrack) + '，点击切换到' + getFocusMusicTitle(next)}
      title={track ? track.title + ' · ' + track.composer + ' · ' + track.license + '（点击切换下一首 / 静音）' : '背景音乐已关闭（点击开启）'}
    >
      <MusicNoteIcon />
      <span>{getFocusMusicLabel(musicTrack)}</span>
    </button>
  )
}

function IntroView({
  best,
  difficulty,
  musicTrack,
  onStart,
  onCycleDifficulty,
  onCycleMusic
}: {
  best: FocusBest | null
  difficulty: FocusDifficulty
  musicTrack: FocusMusicChoice
  onStart: () => void
  onCycleDifficulty: () => void
  onCycleMusic: () => void
}): ReactElement {
  return (
    <div className="fg-intro">
      <DifficultyButton difficulty={difficulty} onCycle={onCycleDifficulty} active={false} />
      <p className="fg-eyebrow"><span>EP.06</span><i aria-hidden="true">/</i><span>工位练习</span></p>
      <h2 className="fg-intro__title">悄悄<em>缩肛</em></h2>
      <p className="fg-intro__sub">{DURATION_TEXT + '，跟着节奏提一提、松一松。'}</p>
      <FigureFrame variant="intro">
        <FocusFigure phase="idle" difficulty={difficulty} />
      </FigureFrame>
      <div className="fg-intro__meta">
        <span>{DURATION_CLOCK}</span><i aria-hidden="true">·</i><span>{FOCUS_GAME_BPM} BPM</span><i aria-hidden="true">·</i>
        <MusicButton musicTrack={musicTrack} onCycle={onCycleMusic} />
      </div>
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
  musicTrack,
  onReset,
  onPause,
  onResume,
  onCycleDifficulty,
  onCycleMusic,
  liftHandlers,
  openHandlers
}: {
  mode: 'running' | 'paused'
  frame: FocusView
  reducedMotion: boolean
  musicTrack: FocusMusicChoice
  onReset: () => void
  onPause: () => void
  onResume: () => void
  onCycleDifficulty: () => void
  onCycleMusic: () => void
  liftHandlers: FocusPadHandlers
  openHandlers: FocusPadHandlers
}): ReactElement {
  const paused = mode === 'paused'
  const elapsedMs = frame.elapsedMs
  const difficulty = frame.difficulty
  const spec = getFocusDifficultySpec(difficulty)
  const bars = getFocusActionBarsForDifficulty(difficulty)
  const moment = getFocusActionMoment(elapsedMs, bars)
  const views = getVisibleFocusActionBars(elapsedMs, bars, spec.railLeadMs)
  const nextBar = getNextFocusActionBar(elapsedMs, bars)
  const holdingView = views.find((view) => view.kind === 'hold' && view.active)
  const holding = Boolean(holdingView)
  const action = frame.hintAction ?? moment.action
  const direction = frame.hintDirection ?? moment.direction
  const heldProgress = holdingView?.holdProgress ?? (holding ? moment.holdProgress : null)
  const boss = !paused && frame.boss === 'near'
  const judge = !paused && frame.feedback && frame.feedback.kind !== 'hold' && frame.feedback.kind !== 'air'
    ? frame.feedback
    : null
  const hotLine = views.some((view) => view.active || (!view.passed && view.deltaMs <= 120))
  const nextSeconds = nextBar ? Math.max(0, Math.ceil((nextBar.start - elapsedMs) / 1000)) : 0
  const nextHint = paused
    ? '已暂停'
    : holdingView
      ? (holdingView.direction === 'lift' ? '保持' + holdingView.shortLabel + ' · 先别松手' : '保持' + holdingView.shortLabel + ' · 慢慢舒展')
      : nextBar
        ? '下一提示：' + nextBar.glyph + ' ' + nextBar.shortLabel + ' · ' + nextSeconds + ' 秒后'
        : '慢慢放松，直到本轮结束'
  const currentLabel = paused ? '已暂停' : (moment.action ? moment.glyph + ' ' + moment.label : moment.label)
  const currentClass = paused
    ? ' is-paused'
    : moment.action
      ? ' is-' + moment.action + ' is-' + (moment.direction ?? 'lift')
      : ' is-rest'
  const laneBeats = getFocusLaneBeatLines(elapsedMs, spec.railLeadMs)
  const hotView = views.find((view) => view.active || (!view.passed && view.deltaMs <= 120))
  const laneTargetClass = hotView ? (hotView.action === 'peak-lift' ? ' is-hit-peak' : ' is-hit-' + hotView.direction) : ''
  const hitFlash = !paused && frame.feedback?.synced ? frame.feedback : null
  const laneStyle = { '--fg-target-x': FOCUS_LANE_TARGET_PCT + '%' } as CSSProperties
  const liftDown = frame.pressedLift
  const openDown = frame.pressedOpen
  const liftLive = !paused && direction === 'lift'
  const openLive = !paused && direction === 'open'

  return (
    <div className="fg-run">
      <header className="fg-runhead">
        <div className="fg-runhead__lead">
          <p className="fg-runhead__title"><span>Tigang</span><i aria-hidden="true">/</i><span>工位练习</span></p>
          <button type="button" className="fg-reset fg-reset--inline" aria-label="重置本轮练习" title="重置练习" onClick={onReset}>
            <ResetIcon />
          </button>
        </div>
        <DifficultyButton difficulty={difficulty} onCycle={onCycleDifficulty} active />
      </header>

      <div className="fg-readout">
        <div className="fg-readout__item">
          <span className="fg-label">剩余时间</span>
          <strong className="fg-clock">{frame.timerLabel}</strong>
        </div>
        <div className="fg-readout__item fg-readout__item--action">
          <span className="fg-label">当前动作</span>
          <strong className={'fg-actionnow' + currentClass}>{currentLabel}</strong>
        </div>
      </div>

      <FigureFrame
        variant="run"
        overlay={boss ? <span className="fg-figure__boss" role="status">⚠ 老板路过 · 装作认真敲键盘！</span> : null}
      >
        <FocusFigure
          phase={paused ? 'paused' : 'running'}
          difficulty={difficulty}
          action={action}
          direction={direction}
          holding={holding}
          holdProgress={heldProgress}
          feedback={paused ? null : frame.feedback}
          boss={boss}
        />
      </FigureFrame>

      <div className="fg-railbox">
        <div className="fg-railhead">
          <span className="fg-railhead__title">跟拍轨道</span>
          <div className="fg-railhead__tools">
            <MusicButton musicTrack={musicTrack} onCycle={onCycleMusic} />
            <span className="fg-railhead__bpm"><i aria-hidden="true" />{FOCUS_GAME_BPM} BPM</span>
          </div>
        </div>
        <div
          className={'fg-rail fg-rail--lane' + (paused ? ' is-paused' : '') + laneTargetClass}
          aria-hidden="true"
          style={laneStyle}
        >
          {reducedMotion ? (
            <div className="fg-rail__static">
              <span>{paused ? '已暂停' : holding ? '保持动作' : '下一动作'}</span>
              <strong>{holdingView ? holdingView.label : nextBar ? nextBar.label : '慢慢放松'}</strong>
              {holdingView ? <small>保持到长条走完 · {Math.round((holdingView.holdProgress ?? 0) * 100)}%</small> : nextBar ? <small>剩余 {nextSeconds} 秒</small> : null}
            </div>
          ) : (
            <>
              {laneBeats.map((line) => (
                <i
                  key={'beat-' + line.beat}
                  className={'fg-beatline' + (line.measure ? ' is-measure' : '')}
                  // 用 CSS 变量 + transform 驱动横移，避免每帧改 left 触发轨道重排。
                  style={{ '--fg-x': line.xPct, opacity: line.opacity } as CSSProperties}
                />
              ))}
              <span className="fg-hitzone" />
              {hitFlash ? (
                <span
                  key={'flash-' + hitFlash.seq}
                  className={'fg-targetflash is-' + (hitFlash.direction ?? 'lift') + (hitFlash.action === 'peak-lift' ? ' is-peak-lift' : '') + ' is-' + hitFlash.kind}
                />
              ) : null}
              {views.map((view) => {
                const layout = getFocusLaneNoteLayout(view, elapsedMs, spec.railLeadMs)
                const style = {
                  '--fg-x': layout.xPct,
                  opacity: view.opacity
                } as CSSProperties
                const className = [
                  'fg-note',
                  'is-' + view.action,
                  'is-' + view.direction,
                  'is-' + view.kind,
                  view.imminent ? 'is-imminent' : 'is-later',
                  view.passed ? 'is-passed' : '',
                  view.active ? 'is-active' : '',
                  layout.headHidden ? 'is-head-hidden' : ''
                ].filter(Boolean).join(' ')
                return (
                  <Fragment key={view.id}>
                    {view.kind === 'hold' ? (
                      <i
                        className={'fg-note__beam is-' + view.action + ' is-' + view.direction + (view.active ? ' is-active' : '') + (view.passed ? ' is-passed' : '')}
                        style={{
                          '--fg-x': layout.xPct,
                          '--fg-w': layout.barWidthPct,
                          '--fg-hold-scale': Math.max(0, Math.min(1, view.holdProgress ?? 0)),
                          opacity: view.passed || layout.barWidthPct <= 0 ? 0 : 1
                        } as CSSProperties}
                      />
                    ) : null}
                    <span className={className} style={style}>
                      <span className="fg-note__head">
                        <FocusActionIcon className="fg-note__glyph" direction={view.direction} action={view.action} />
                      </span>
                    </span>
                  </Fragment>
                )
              })}
            </>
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
        <button
          type="button"
          className="fg-pausebtn"
          onClick={paused ? onResume : onPause}
          aria-label={paused ? '继续练习' : '暂停练习'}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
          <span>{paused ? '继续练习' : '暂停练习'}</span>
        </button>
        <button
          type="button"
          className={'fg-pad fg-pad--lift' + (liftDown ? ' is-down' : '') + (liftLive ? ' is-next' : '')}
          data-fg-pad="true"
          aria-label={paused ? '已暂停' : liftDown ? '正在提，按住到长提结束再松' : '提：按 F 或点击左鼓面'}
          aria-pressed={liftDown}
          disabled={paused}
          {...liftHandlers}
        >
          <span className="fg-pad__glyph" aria-hidden="true">↑</span>
          <span className="fg-pad__name">提</span>
          <kbd>F</kbd>
        </button>
        <button
          type="button"
          className={'fg-pad fg-pad--open' + (openDown ? ' is-down' : '') + (openLive ? ' is-next' : '')}
          data-fg-pad="true"
          aria-label={paused ? '已暂停' : openDown ? '正在张，按住慢慢舒展' : '张：按 J 或点击右鼓面'}
          aria-pressed={openDown}
          disabled={paused}
          {...openHandlers}
        >
          <span className="fg-pad__glyph" aria-hidden="true">↓</span>
          <span className="fg-pad__name">张</span>
          <kbd>J</kbd>
        </button>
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
        <FocusFigure phase="finished" difficulty={frame.difficulty} />
      </FigureFrame>
      <h2 className="fg-finish__title"><strong>{DURATION_CLOCK}</strong><span>王者通关</span></h2>
      <p className="fg-finish__rank">五个段位全部走完 · LV.5 盆底王者</p>
      <p className="fg-finish__summary">{'悄悄缩肛' + DURATION_TEXT + ' · 共完成 '}<b>{frame.hits}</b>{' 次节拍发力'}</p>
      <p className="fg-finish__detail">难度 {frame.difficulty} · {frame.difficultyName} · 放松到位 {frame.openHits}/{frame.openTotal} · 最高连拍 {frame.bestCombo} · 完美 {frame.perfect} · 漏拍 {frame.misses}</p>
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
  const {
    mode,
    frame,
    best,
    difficulty,
    musicTrack,
    start,
    pause,
    resume,
    exit,
    cycleDifficulty,
    cycleMusicTrack,
    padHandlers,
    openPadHandlers
  } = useFocusGameSession({
    onExit,
    onMinimize,
    interactive,
    onSessionChange,
    onStealthChange
  })
  const reducedMotion = usePrefersReducedMotion()
  const [deviceProfile] = useState(readDeviceProfile)
  const performanceClass = deviceProfile.lowPower
    ? ' is-low-power'
    : deviceProfile.balanced
      ? ' is-balanced'
      : ''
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
  const handleCycleDifficulty = (): void => {
    cycleDifficulty()
    releaseActionFocus()
  }
  const handleCycleMusic = (): void => {
    cycleMusicTrack()
    releaseActionFocus()
  }

  return (
    <div className={'fg-root' + performanceClass} data-fg-mode={mode} data-fg-interactive={interactive ? 'true' : 'false'}>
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
            <IntroView
              best={best}
              difficulty={difficulty}
              musicTrack={musicTrack}
              onStart={handleStart}
              onCycleDifficulty={handleCycleDifficulty}
              onCycleMusic={handleCycleMusic}
            />
          ) : mode === 'finished' ? (
            <FinishView frame={frame} best={best} onAgain={handleStart} onExit={exit} />
          ) : (
            <RunView
              mode={mode === 'paused' ? 'paused' : 'running'}
              frame={frame}
              reducedMotion={reducedMotion}
              musicTrack={musicTrack}
              onReset={handleReset}
              onPause={pause}
              onResume={handleResume}
              onCycleDifficulty={handleCycleDifficulty}
              onCycleMusic={handleCycleMusic}
              liftHandlers={padHandlers}
              openHandlers={openPadHandlers}
            />
          )}
        </section>
        <RankPanel mode={mode} frame={liveFrame} />
        <p className="fg-hostnote">
          {musicTrack === 'off' ? <MuteIcon /> : <MusicNoteIcon />}
          <span>{(musicTrack === 'off' ? '静音模式' : getFocusMusicTitle(musicTrack)) + ' · 随时可收起'}</span>
        </p>
      </div>
    </div>
  )
}
