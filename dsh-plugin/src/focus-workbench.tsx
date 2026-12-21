import { Fragment, useEffect, useState, type CSSProperties, type ReactElement } from 'react'
import {
  FOCUS_GAME_BPM,
  FOCUS_GAME_DURATION_MS,
  FOCUS_LEVELS,
  FOCUS_TOTAL_LIFTS,
  formatFocusCountdown,
  getFocusActionMeta,
  getFocusDifficultySpec,
  nextFocusDifficulty,
  type FocusActionKind,
  type FocusDifficulty,
  type FocusDirection,
  type FocusView
} from '../../src/shared/focus-game'
import {
  ACTION_RAIL_LEAD_MS,
  FOCUS_ACTION_BARS,
  FOCUS_LANE_TARGET_PCT,
  buildFocusActionBars,
  getFocusActionBarsForDifficulty,
  getFocusActionMoment,
  getFocusLaneBeatLines,
  getFocusLaneNoteLayout,
  getNextFocusActionBar,
  getVisibleFocusActionBars,
  type FocusActionBarView,
  type FocusActionMoment
} from '../../src/shared/focus-action-rail'
import { FocusActionIcon, FocusDifficultyIcon } from '../../src/shared/focus-action-icon'
import { FocusFigure } from '../../src/shared/focus-figure'
import {
  getFocusMusicLabel,
  getFocusMusicTitle,
  getFocusMusicTrack,
  nextFocusMusicChoice,
  type FocusMusicChoice
} from '../../src/shared/focus-music'
import { getFocusRankTrackState } from '../../src/shared/focus-rank-track'
import { useFocusGameSession, type FocusBest, type FocusMode, type FocusPadHandlers } from '../../src/shared/use-focus-game'
import { CheckIcon } from './icons'

export { FOCUS_ACTION_BARS, buildFocusActionBars, getFocusActionBarsForDifficulty, getFocusActionMoment, getNextFocusActionBar, getVisibleFocusActionBars } from '../../src/shared/focus-action-rail'
export { getFocusRankTrackState } from '../../src/shared/focus-rank-track'

export interface FocusWorkbenchProps {
  /** 收起卡片，回到之前的内容模块。 */
  onExit?: () => void
}

const STAGE_COUNT = FOCUS_LEVELS.length
const TOTAL_HITS = FOCUS_TOTAL_LIFTS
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

function MinimizeIcon({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M3.2 8h9.6" />
    </svg>
  )
}

const PREVIEW_ACTIONS: readonly { action: FocusActionKind; left: number; bar?: number }[] = [
  { action: 'quick-lift', left: 23 },
  { action: 'quick-open', left: 38 },
  { action: 'hold-lift', left: 49, bar: 20 },
  { action: 'peak-lift', left: 82 }
]

function DshDifficultyButton({ difficulty, onCycle, active }: { difficulty: FocusDifficulty; onCycle: () => void; active: boolean }): ReactElement {
  const spec = getFocusDifficultySpec(difficulty)
  const nextSpec = getFocusDifficultySpec(nextFocusDifficulty(difficulty))
  return (
    <button
      type="button"
      className={'wb-tg-difficulty is-level-' + difficulty + (active ? ' is-active' : '')}
      data-wb-focus-difficulty={difficulty}
      onClick={onCycle}
      aria-label={'当前' + spec.label + '，点击切换到' + nextSpec.label + (active ? '并重新开始本轮' : '')}
      title={spec.label + ' · ' + spec.description + (active ? '（点击切换并重新开始本轮）' : '（点击切换难度）')}
    >
      <FocusDifficultyIcon level={difficulty} />
      <span>难度 {difficulty}</span>
    </button>
  )
}

function DshMusicButton({ musicTrack, onCycle }: { musicTrack: FocusMusicChoice; onCycle: () => void }): ReactElement {
  const track = getFocusMusicTrack(musicTrack)
  return (
    <button
      type="button"
      className={'wb-tg-musicbtn' + (track ? '' : ' is-off')}
      data-wb-focus-music={musicTrack}
      onClick={onCycle}
      aria-label={'背景音乐：' + getFocusMusicTitle(musicTrack) + '，点击切换到' + getFocusMusicTitle(nextFocusMusicChoice(musicTrack))}
      title={track ? track.title + ' · ' + track.composer + ' · ' + track.license + '（点击切换下一首 / 静音）' : '背景音乐已关闭（点击开启）'}
    >
      <b aria-hidden="true">♪</b><span>{getFocusMusicLabel(musicTrack)}</span>
    </button>
  )
}

function RhythmLane({
  mode,
  views,
  reducedMotion,
  elapsedMs,
  leadMs,
  musicTrack,
  onCycleMusic,
  hitFlash
}: {
  mode: FocusMode
  views: readonly FocusActionBarView[]
  reducedMotion: boolean
  elapsedMs: number
  leadMs: number
  musicTrack: FocusMusicChoice
  onCycleMusic: () => void
  hitFlash?: FocusView['feedback']
}): ReactElement {
  const preview = mode === 'idle'
  const paused = mode === 'paused'
  const activeView = views.find((view) => view.active)
  const nextView = activeView ?? views.find((view) => !view.passed) ?? views[0]
  const nextKind = nextView?.kind === 'hold' && nextView.active ? '保持动作' : '下一动作'
  const hotView = views.find((view) => view.active || (!view.passed && view.deltaMs <= 120))
  const targetClass = preview || !hotView ? '' : hotView.action === 'peak-lift' ? ' is-hit-peak' : ' is-hit-' + hotView.direction
  const beats = preview || reducedMotion ? [] : getFocusLaneBeatLines(elapsedMs, ACTION_RAIL_LEAD_MS)
  const fieldClass = [
    'wb-tg-lane__field',
    'is-lane',
    preview ? 'is-preview' : '',
    paused ? 'is-paused' : '',
    targetClass.trim()
  ].filter(Boolean).join(' ')
  const fieldStyle = { '--wb-tg-target-x': FOCUS_LANE_TARGET_PCT + '%' } as CSSProperties
  const laneClass = ['wb-tg-lane', preview ? 'is-preview' : '', paused ? 'is-paused' : ''].filter(Boolean).join(' ')
  return (
    <div className={laneClass}>
      <div className="wb-tg-lane__head">
        <span className="wb-tg-lane__title">跟拍轨道</span>
        <div className="wb-tg-lane__tools">
          <DshMusicButton musicTrack={musicTrack} onCycle={onCycleMusic} />
          <span className="wb-tg-lane__bpm"><i aria-hidden="true" />{FOCUS_GAME_BPM} BPM</span>
        </div>
      </div>
      <div className={fieldClass} aria-hidden="true" style={fieldStyle}>
        {preview ? (
          <>
            <span className="wb-tg-hitzone" />
            {PREVIEW_ACTIONS.map((sample) => {
              const meta = getFocusActionMeta(sample.action)
              const hold = sample.bar !== undefined
              const style = {
                left: sample.left + '%',
                '--wb-bar-w': (sample.bar ?? 0) + '%'
              } as CSSProperties
              return (
                <span key={sample.action} className={'wb-tg-note is-preview is-' + sample.action + ' is-' + meta.direction + (hold ? ' is-hold' : ' is-tap')} style={style}>
                  {hold ? <i className="wb-tg-note__beam" /> : null}
                  <span className="wb-tg-note__head"><FocusActionIcon className="wb-tg-note__glyph" direction={meta.direction} action={sample.action} /></span>
                </span>
              )
            })}
          </>
        ) : reducedMotion ? (
          <div className="wb-tg-lane__static">
            <span>{paused ? '已暂停' : nextKind}</span>
            <strong>{nextView ? nextView.glyph + ' ' + nextView.shortLabel : '放松'}</strong>
            {nextView?.active && nextView.kind === 'hold' ? <small>长条走完再松手</small> : nextView ? <small>按对应鼓面或 F / J</small> : null}
          </div>
        ) : (
          <>
            {beats.map((line) => (
              <i
                key={'beat-' + line.beat}
                className={'wb-tg-beatline' + (line.measure ? ' is-measure' : '')}
                style={{ left: line.xPct + '%', opacity: line.opacity }}
              />
            ))}
            <span className="wb-tg-hitzone" />
            {hitFlash ? (
              <span
                key={'flash-' + hitFlash.seq}
                className={'wb-tg-targetflash is-' + (hitFlash.direction ?? 'lift') + (hitFlash.action === 'peak-lift' ? ' is-peak-lift' : '') + ' is-' + hitFlash.kind}
              />
            ) : null}
            {views.map((view) => {
              const layout = getFocusLaneNoteLayout(view, elapsedMs, ACTION_RAIL_LEAD_MS)
              const style = {
                left: layout.xPct + '%',
                opacity: view.opacity,
                '--wb-hold-progress': Math.round((view.holdProgress ?? 0) * 100) + '%'
              } as CSSProperties
              const className = [
                'wb-tg-note',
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
                      className={'wb-tg-note__beam is-' + view.action + ' is-' + view.direction + (view.active ? ' is-active' : '') + (view.passed ? ' is-passed' : '')}
                      style={{ left: layout.xPct + '%', width: layout.barWidthPct + '%', opacity: view.passed || layout.barWidthPct <= 0 ? 0 : 1 }}
                    />
                  ) : null}
                  <span className={className} style={style}>
                    <span className="wb-tg-note__head"><FocusActionIcon className="wb-tg-note__glyph" direction={view.direction} action={view.action} /></span>
                  </span>
                </Fragment>
              )
            })}
          </>
        )}
        <span className="wb-tg-hitline"><em>判定线</em></span>
      </div>
      {preview ? (
        <div className="wb-tg-lane__legend">
          {PREVIEW_ACTIONS.map((sample) => {
            const meta = getFocusActionMeta(sample.action)
            return <span key={sample.action} className={'is-' + meta.direction + (sample.action === 'peak-lift' ? ' is-peak' : '')}><b>{meta.glyph}</b>{meta.label}</span>
          })}
          <small>F = 提 · J = 张 · 按住到长条走完</small>
        </div>
      ) : null}
    </div>
  )
}

function LeftPanel({
  mode,
  difficulty,
  frame,
  best,
  action,
  onStart,
  onPause,
  onResume
}: {
  mode: FocusMode
  difficulty: FocusDifficulty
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
        <p className="wb-tg-lede">{'坐着就能做的' + DURATION_TEXT + '练习。'}<br />跟着节拍短提、长提，少量舒展；右上角切换难度与音乐。</p>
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
        <p className="wb-tg-quiet"><MuteIcon /><span>音乐在右侧可切换 / 静音 · 随时可收起</span></p>
        {best ? (
          <p className="wb-tg-best">本机最佳 <b>{best.hits}</b>/{TOTAL_HITS} · 最高连拍 <b>{best.bestCombo}</b> · 已练 {best.runs} 局</p>
        ) : null}
      </aside>
    )
  }

  const holding = (mode === 'running' || mode === 'paused') && action.holding
  const feedback = mode === 'running' && frame ? frame.feedback : null
  const boss = Boolean(frame && mode === 'running' && frame.boss === 'near')
  return (
    <aside className="wb-tg-intro wb-tg-intro--live">
      <h2 className="wb-tg-worktitle"><span>Tigang</span> · 工位练习</h2>
      {boss ? <p className="wb-tg-bossnote" role="status">⚠ 老板路过 · 装作认真敲键盘！</p> : null}
      <div className="wb-tg-figure wb-tg-figure--live">
        <span className="wb-tg-figure__tag">FIG. 01</span>
        <FocusFigure
          phase={mode}
          difficulty={difficulty}
          action={action.action ?? frame?.hintAction ?? null}
          direction={action.direction ?? frame?.hintDirection ?? null}
          holding={holding}
          holdProgress={action.holdProgress}
          feedback={feedback}
          boss={boss}
        />
      </div>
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
      <p className="wb-tg-quiet"><MuteIcon /><span>音乐可切换 · 难度切换将重新开始本轮</span></p>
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
      <p className="wb-tg-finish__summary">{'悄悄缩肛' + DURATION_TEXT + ' · 共完成 '}<b>{frame.hits}</b>{' 次节拍发力 · '}<b>{frame.openHits}</b>{' 次放松到位'}</p>
      <div className="wb-tg-finish__stats">
        <div><span>节拍发力</span><strong>{frame.hits}<em>/{TOTAL_HITS}</em></strong></div>
        <div><span>放松到位</span><strong>{frame.openHits}<em>/{frame.openTotal}</em></strong></div>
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
  const {
    mode,
    frame,
    best,
    difficulty,
    difficultySpec,
    musicTrack,
    start,
    pause,
    resume,
    exit,
    cycleDifficulty,
    cycleMusicTrack,
    padHandlers,
    openPadHandlers
  } = useFocusGameSession({ onExit })
  const reducedMotion = usePrefersReducedMotion()
  const running = mode === 'running' && frame !== null
  const paused = mode === 'paused' && frame !== null
  const finished = mode === 'finished' && frame !== null
  const elapsedMs = finished
    ? FOCUS_GAME_DURATION_MS
    : running || paused
      ? frame.elapsedMs
      : 0
  const difficultyBars = getFocusActionBarsForDifficulty(difficulty)
  const actionMoment = getFocusActionMoment(elapsedMs, difficultyBars)
  const actionViews = getVisibleFocusActionBars(elapsedMs, difficultyBars, difficultySpec.railLeadMs)
  const laneFlash = running && frame?.feedback?.synced ? frame.feedback : null
  const judge = running && frame.feedback && frame.feedback.kind !== 'hold' && frame.feedback.kind !== 'air'
    ? frame.feedback
    : null
  const bossNear = Boolean(running && frame.boss === 'near')
  const statusLabel = mode === 'idle' ? '准备就绪' : mode === 'running' ? '练习中' : mode === 'paused' ? '已暂停' : '练习完成'
  const timeLabel = mode === 'idle' || !frame ? DURATION_CLOCK : frame.timerLabel
  const actionLabel = mode === 'idle'
    ? '等待开始'
    : mode === 'paused'
      ? '已暂停'
      : actionMoment.action
        ? actionMoment.glyph + ' ' + actionMoment.label
        : actionMoment.label
  const actionNowClass = mode === 'paused'
    ? ' is-paused'
    : actionMoment.direction
      ? ' is-' + actionMoment.direction + ' is-' + actionMoment.action
      : ' is-rest'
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
  const handleCycleDifficulty = (): void => {
    cycleDifficulty()
    releaseActionFocus()
  }
  const handleCycleMusic = (): void => {
    cycleMusicTrack()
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
            difficulty={difficulty}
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
                <DshDifficultyButton difficulty={difficulty} onCycle={handleCycleDifficulty} active={running || paused} />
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
                    <strong className={'wb-tg-actionnow' + actionNowClass + (mode === 'idle' ? ' is-paused' : '')}>
                      <i aria-hidden="true" />{actionLabel}
                    </strong>
                  </div>
                </div>

                {mode === 'idle' ? (
                  <div className="wb-tg-stage">
                    <div className="wb-tg-figure">
                      <span className="wb-tg-figure__tag">FIG. 01</span>
                      <FocusFigure phase="idle" difficulty={difficulty} />
                    </div>
                    <RhythmLane mode="idle" views={actionViews} reducedMotion={reducedMotion} elapsedMs={elapsedMs} leadMs={difficultySpec.railLeadMs} musicTrack={musicTrack} onCycleMusic={handleCycleMusic} />
                  </div>
                ) : (
                  <div className="wb-tg-runstage">
                    <RhythmLane mode={mode} views={actionViews} reducedMotion={reducedMotion} elapsedMs={elapsedMs} leadMs={difficultySpec.railLeadMs} musicTrack={musicTrack} onCycleMusic={handleCycleMusic} hitFlash={laneFlash} />
                  </div>
                )}

                <footer className="wb-tg-panel__foot wb-tg-panel__foot--run">
                  {mode === 'idle' ? (
                    <p className="wb-tg-help">点击「开始练习」：F / 左鼓面 = 提，J / 右鼓面 = 张；提为主，只有真正休息点才出现张；长条按住到走完</p>
                  ) : (
                    <div className="wb-tg-feedback-slot" aria-live="polite" aria-atomic="true">
                      {judge ? <span key={judge.seq} className={'wb-tg-judge is-' + judge.kind}>{judge.text}</span> : null}
                    </div>
                  )}
                  {running ? (
                    <div className="wb-tg-pads">
                      <button
                        type="button"
                        className={'wb-tg-pad wb-tg-pad--lift' + (frame.pressedLift ? ' is-down' : '') + (actionMoment.direction === 'lift' ? ' is-next' : '')}
                        data-fg-pad="true"
                        aria-label={frame.pressedLift ? '正在提，按住到长提结束再松' : '提：按 F 或点击左鼓面'}
                        aria-pressed={frame.pressedLift}
                        {...padHandlers}
                      >
                        <b aria-hidden="true">↑</b><span className="wb-tg-pad__name">提</span><kbd>F</kbd>
                      </button>
                      <button
                        type="button"
                        className={'wb-tg-pad wb-tg-pad--open' + (frame.pressedOpen ? ' is-down' : '') + (actionMoment.direction === 'open' ? ' is-next' : '')}
                        data-fg-pad="true"
                        aria-label={frame.pressedOpen ? '正在张，按住慢慢舒展' : '张：按 J 或点击右鼓面'}
                        aria-pressed={frame.pressedOpen}
                        {...openPadHandlers}
                      >
                        <b aria-hidden="true">↓</b><span className="wb-tg-pad__name">张</span><kbd>J</kbd>
                      </button>
                    </div>
                  ) : paused ? (
                    <div className="wb-tg-pads is-paused" aria-hidden="true">
                      <span className="wb-tg-pad wb-tg-pad--lift is-static"><b>↑</b><span className="wb-tg-pad__name">提</span><kbd>F</kbd></span>
                      <span className="wb-tg-pad wb-tg-pad--open is-static"><b>↓</b><span className="wb-tg-pad__name">张</span><kbd>J</kbd></span>
                    </div>
                  ) : (
                    <div className="wb-tg-pads is-static" aria-hidden="true">
                      <span className="wb-tg-pad wb-tg-pad--lift is-static"><b>↑</b><span className="wb-tg-pad__name">提</span><kbd>F</kbd></span>
                      <span className="wb-tg-pad wb-tg-pad--open is-static"><b>↓</b><span className="wb-tg-pad__name">张</span><kbd>J</kbd></span>
                    </div>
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
