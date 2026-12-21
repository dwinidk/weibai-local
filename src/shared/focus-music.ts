/**
 * 工位一分钟 · 公版古典节拍音乐（本地卡片版与 DSH 共用）。
 *
 * 不使用任何受版权保护的录音或《西游记》片头曲；这里选用的都是已进入公有领域的
 * 古典作品主题，由本项目用 Web Audio 实时合成原创编曲，速度统一为 120 BPM、
 * 每小节 2 秒、共 60 小节 = 120 秒，与游戏时钟 / 节拍线严格对齐。
 */

export type FocusMusicTrackId = 'ode' | 'fate' | 'mountain'
export type FocusMusicChoice = FocusMusicTrackId | 'off'
export type FocusMusicVoice = 'kick' | 'snare' | 'hat' | 'crash' | 'timpani' | 'bass' | 'brass' | 'string' | 'bell'

export interface FocusMusicTrack {
  readonly id: FocusMusicTrackId
  readonly title: string
  readonly shortTitle: string
  readonly composer: string
  readonly year: number
  readonly description: string
  readonly license: string
  readonly bpm: number
  readonly bars: number
}

export interface FocusMusicEvent {
  /** 小节内拍点，0–4（4 拍 = 2 秒）。 */
  readonly beat: number
  readonly durationBeats: number
  readonly midi?: number
  readonly voice: FocusMusicVoice
  readonly velocity: number
}

export const FOCUS_MUSIC_BPM = 120
export const FOCUS_MUSIC_BEAT_SECONDS = 60 / FOCUS_MUSIC_BPM
export const FOCUS_MUSIC_BAR_BEATS = 4
export const FOCUS_MUSIC_BAR_SECONDS = FOCUS_MUSIC_BEAT_SECONDS * FOCUS_MUSIC_BAR_BEATS
export const FOCUS_MUSIC_BAR_MS = FOCUS_MUSIC_BAR_SECONDS * 1000
export const FOCUS_MUSIC_BAR_COUNT = 60
export const FOCUS_MUSIC_DURATION_MS = FOCUS_MUSIC_BAR_COUNT * FOCUS_MUSIC_BAR_MS

/** 轮换顺序：默认第一首 → 第二首 → 第三首 → 无音乐。 */
export const FOCUS_MUSIC_ORDER: readonly FocusMusicChoice[] = ['ode', 'fate', 'mountain', 'off']
export const FOCUS_MUSIC_DEFAULT: FocusMusicChoice = 'ode'

export const FOCUS_MUSIC_TRACKS: readonly FocusMusicTrack[] = [
  {
    id: 'ode',
    title: '欢乐颂',
    shortTitle: '欢乐颂',
    composer: '路德维希·范·贝多芬',
    year: 1824,
    description: '《第九交响曲》主题 · 120 BPM 进行曲编曲',
    license: '公版古典旋律 · 本项目原创合成编曲',
    bpm: FOCUS_MUSIC_BPM,
    bars: FOCUS_MUSIC_BAR_COUNT
  },
  {
    id: 'fate',
    title: '命运交响曲',
    shortTitle: '命运',
    composer: '路德维希·范·贝多芬',
    year: 1808,
    description: '《第五交响曲》命运动机 · 120 BPM 鼓点编曲',
    license: '公版古典旋律 · 本项目原创合成编曲',
    bpm: FOCUS_MUSIC_BPM,
    bars: FOCUS_MUSIC_BAR_COUNT
  },
  {
    id: 'mountain',
    title: '在山魔王的宫殿里',
    shortTitle: '山魔王',
    composer: '爱德华·格里格',
    year: 1875,
    description: '《培尔·金特》主题 · 120 BPM 小调鼓点编曲',
    license: '公版古典旋律 · 本项目原创合成编曲',
    bpm: FOCUS_MUSIC_BPM,
    bars: FOCUS_MUSIC_BAR_COUNT
  }
]

export function getFocusMusicTrack(choice: FocusMusicChoice): FocusMusicTrack | null {
  return FOCUS_MUSIC_TRACKS.find((track) => track.id === choice) ?? null
}

export function getFocusMusicLabel(choice: FocusMusicChoice): string {
  return getFocusMusicTrack(choice)?.shortTitle ?? '无音乐'
}

export function getFocusMusicTitle(choice: FocusMusicChoice): string {
  const track = getFocusMusicTrack(choice)
  return track ? track.title + ' · ' + track.composer : '无音乐'
}

export function nextFocusMusicChoice(choice: FocusMusicChoice): FocusMusicChoice {
  const index = FOCUS_MUSIC_ORDER.indexOf(choice)
  return FOCUS_MUSIC_ORDER[(index + 1) % FOCUS_MUSIC_ORDER.length]!
}

export function sanitizeFocusMusicChoice(value: unknown): FocusMusicChoice {
  return value === 'ode' || value === 'fate' || value === 'mountain' || value === 'off'
    ? value
    : FOCUS_MUSIC_DEFAULT
}

/* ── 原创合成编曲：纯函数按小节生成事件，便于测试与实时调度 ─────────── */

type NoteSpec = readonly [beat: number, durationBeats: number, note: string, velocity?: number]

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

function noteToMidi(note: string): number {
  const match = /^([A-G])(#|b)?(-?\d)$/.exec(note)
  if (!match) throw new Error('invalid note ' + note)
  const base = SEMITONES[match[1]!]!
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0
  return (Number(match[3]) + 1) * 12 + base + accidental
}

function addNote(events: FocusMusicEvent[], voice: FocusMusicVoice, spec: NoteSpec, transpose = 0, gainScalar = 1): void {
  events.push({
    beat: spec[0],
    durationBeats: spec[1],
    midi: noteToMidi(spec[2]) + transpose,
    voice,
    velocity: (spec[3] ?? 0.9) * gainScalar
  })
}

function addCue(events: FocusMusicEvent[], beat: number, voice: FocusMusicVoice, velocity: number): void {
  events.push({ beat, durationBeats: 0.25, voice, velocity })
}

function addDrumBar(events: FocusMusicEvent[], style: 'soft' | 'medium' | 'march' | 'drive' | 'finale', withCrash = false): void {
  if (withCrash) addCue(events, 0, 'crash', 0.8)
  if (style === 'soft') {
    addCue(events, 0, 'kick', 0.55); addCue(events, 2, 'kick', 0.45)
    for (const beat of [0.5, 1.5, 2.5, 3.5]) addCue(events, beat, 'hat', 0.32)
    return
  }
  if (style === 'medium') {
    addCue(events, 0, 'kick', 0.72); addCue(events, 2, 'kick', 0.62)
    addCue(events, 1, 'snare', 0.5); addCue(events, 3, 'snare', 0.55)
    for (let beat = 0; beat < 4; beat += 0.5) addCue(events, beat, 'hat', beat % 1 === 0 ? 0.34 : 0.24)
    return
  }
  if (style === 'march') {
    for (const beat of [0, 1, 2, 3]) addCue(events, beat, 'kick', beat % 2 === 0 ? 0.82 : 0.5)
    addCue(events, 1, 'snare', 0.72); addCue(events, 3, 'snare', 0.78); addCue(events, 3.5, 'snare', 0.36)
    for (let beat = 0; beat < 4; beat += 0.5) addCue(events, beat, 'hat', beat % 1 === 0 ? 0.36 : 0.24)
    return
  }
  if (style === 'drive') {
    for (let beat = 0; beat < 4; beat += 1) addCue(events, beat, 'kick', beat === 0 ? 0.8 : 0.66)
    addCue(events, 1, 'snare', 0.62); addCue(events, 3, 'snare', 0.68)
    for (let beat = 0; beat < 4; beat += 0.5) addCue(events, beat, 'hat', beat % 1 === 0 ? 0.34 : 0.26)
    return
  }
  for (const beat of [0, 1, 2, 3]) addCue(events, beat, 'kick', beat === 0 ? 0.95 : 0.78)
  addCue(events, 1, 'snare', 0.82); addCue(events, 3, 'snare', 0.88); addCue(events, 3.5, 'snare', 0.5)
  for (let beat = 0; beat < 4; beat += 0.5) addCue(events, beat, 'hat', beat % 1 === 0 ? 0.42 : 0.3)
}

const ODE_MELODY: readonly (readonly NoteSpec[])[] = [
  [[0, 1, 'E4'], [1, 1, 'E4'], [2, 1, 'F4'], [3, 1, 'G4']],
  [[0, 1, 'G4'], [1, 1, 'F4'], [2, 1, 'E4'], [3, 1, 'D4']],
  [[0, 1, 'C4'], [1, 1, 'C4'], [2, 1, 'D4'], [3, 1, 'E4']],
  [[0, 1.5, 'E4'], [1.5, 0.5, 'D4'], [2, 2, 'D4']],
  [[0, 1, 'E4'], [1, 1, 'E4'], [2, 1, 'F4'], [3, 1, 'G4']],
  [[0, 1, 'G4'], [1, 1, 'F4'], [2, 1, 'E4'], [3, 1, 'D4']],
  [[0, 1, 'C4'], [1, 1, 'C4'], [2, 1, 'D4'], [3, 1, 'E4']],
  [[0, 1.5, 'D4'], [1.5, 0.5, 'C4'], [2, 2, 'C4']]
]
const ODE_OUTRO: readonly (readonly NoteSpec[])[] = [
  [[0, 1, 'E4'], [1, 1, 'E4'], [2, 1, 'F4'], [3, 1, 'G4']],
  [[0, 1, 'G4'], [1, 1, 'F4'], [2, 1, 'E4'], [3, 1, 'D4']],
  [[0, 1, 'C4'], [1, 1, 'C4'], [2, 1, 'D4'], [3, 1, 'E4']],
  [[0, 1, 'D4'], [1, 1, 'C4'], [2, 2, 'C4']]
]
const ODE_CHORDS: readonly { root: string; fifth: string }[] = [
  { root: 'C3', fifth: 'G2' }, { root: 'G2', fifth: 'D3' },
  { root: 'C3', fifth: 'G2' }, { root: 'G2', fifth: 'D3' },
  { root: 'C3', fifth: 'G2' }, { root: 'G2', fifth: 'D3' },
  { root: 'C3', fifth: 'G2' }, { root: 'G2', fifth: 'D3' }
]

function addOdeBar(bar: number, events: FocusMusicEvent[]): void {
  const outro = bar >= 56
  const phraseBar = outro ? bar - 56 : bar % 8
  const cycle = outro ? 6 : Math.floor(bar / 8)
  const soft = cycle === 0 || cycle === 5
  const bright = cycle === 3
  const melody = outro ? ODE_OUTRO[phraseBar]! : ODE_MELODY[phraseBar]!
  const voice: FocusMusicVoice = soft || bright ? 'bell' : cycle % 2 === 0 ? 'brass' : 'string'
  const gain = soft ? 0.62 : 0.9
  for (const note of melody) addNote(events, voice, note, 0, gain)
  if (!soft && !bright) {
    for (const note of melody) addNote(events, 'string', note, -12, 0.34)
  }
  const chord = ODE_CHORDS[phraseBar]!
  if (soft) {
    addNote(events, 'bass', [0, 1.8, chord.root, 0.62])
    addNote(events, 'bass', [2, 1.8, chord.root, 0.52])
  } else {
    addNote(events, 'bass', [0, 0.9, chord.root, 0.8])
    addNote(events, 'bass', [1.5, 0.4, chord.fifth, 0.55])
    addNote(events, 'bass', [2, 0.9, chord.root, 0.75])
    addNote(events, 'bass', [3.5, 0.4, chord.fifth, 0.52])
  }
  const style = soft ? 'soft' : bright ? 'medium' : cycle % 2 === 1 ? 'march' : 'medium'
  addDrumBar(events, style, !outro && phraseBar === 0 && !soft)
}

const FATE_MELODY: readonly (readonly NoteSpec[])[] = [
  [[0, 0.5, 'G4'], [0.5, 0.5, 'G4'], [1, 0.5, 'G4'], [1.5, 1.8, 'Eb4']],
  [[0, 0.5, 'F4'], [0.5, 0.5, 'F4'], [1, 0.5, 'F4'], [1.5, 1.8, 'D4']],
  [[0, 0.5, 'G4'], [0.5, 0.5, 'G4'], [1, 0.5, 'G4'], [1.5, 1.8, 'Eb4']],
  [[0, 0.5, 'Ab4'], [0.5, 0.5, 'Ab4'], [1, 0.5, 'Ab4'], [1.5, 1.8, 'F4']],
  [[0, 0.5, 'G4'], [0.5, 0.5, 'G4'], [1, 0.5, 'G4'], [1.5, 1.8, 'Eb4']],
  [[0, 0.5, 'F4'], [0.5, 0.5, 'F4'], [1, 0.5, 'F4'], [1.5, 1.8, 'D4']],
  [[0, 0.5, 'Ab4'], [0.5, 0.5, 'Ab4'], [1, 0.5, 'Ab4'], [1.5, 1.8, 'F4']],
  [[0, 0.5, 'G4'], [0.5, 0.5, 'G4'], [1, 0.5, 'G4'], [1.5, 1.8, 'C4']]
]
const FATE_OUTRO: readonly (readonly NoteSpec[])[] = [
  [[0, 0.5, 'G4'], [0.5, 0.5, 'G4'], [1, 0.5, 'G4'], [1.5, 1.8, 'Eb4']],
  [[0, 0.5, 'F4'], [0.5, 0.5, 'F4'], [1, 0.5, 'F4'], [1.5, 1.8, 'D4']],
  [[0, 0.5, 'Ab4'], [0.5, 0.5, 'Ab4'], [1, 0.5, 'Ab4'], [1.5, 1.8, 'F4']],
  [[0, 0.5, 'G4'], [0.5, 0.5, 'G4'], [1, 0.5, 'G4'], [1.5, 2.1, 'C4']]
]
const FATE_ROOTS: readonly string[] = ['C3', 'G2', 'C3', 'F2', 'C3', 'G2', 'Ab2', 'C3']

function addFateBar(bar: number, events: FocusMusicEvent[]): void {
  const outro = bar >= 56
  const phraseBar = outro ? bar - 56 : bar % 8
  const cycle = outro ? 6 : Math.floor(bar / 8)
  const melody = outro ? FATE_OUTRO[phraseBar]! : FATE_MELODY[phraseBar]!
  const soft = cycle === 0 || cycle === 5
  const sparse = cycle === 3
  const voice: FocusMusicVoice = soft ? 'string' : sparse ? 'bell' : 'brass'
  const gain = soft ? 0.66 : 0.92
  for (const note of melody) addNote(events, voice, note, 0, gain)
  if (!soft && !sparse) {
    for (const note of melody) addNote(events, 'string', note, -12, 0.4)
  }
  const root = FATE_ROOTS[phraseBar]!
  if (soft || sparse) {
    addNote(events, 'bass', [0, 1.2, root, 0.72])
    addNote(events, 'bass', [1.5, 0.4, root, 0.5])
    addNote(events, 'bass', [2, 1.2, root, 0.62])
  } else {
    for (let beat = 0; beat < 4; beat += 0.5) {
      addNote(events, 'bass', [beat, 0.32, root, beat % 1 === 0 ? 0.7 : 0.42])
    }
  }
  const style = soft ? 'soft' : sparse ? 'medium' : cycle === 1 ? 'march' : 'finale'
  addDrumBar(events, style, !outro && phraseBar === 0 && style === 'finale' || !outro && phraseBar === 0 && cycle === 1)
  if (!soft) {
    addCue(events, 1.5, 'timpani', style === 'finale' ? 0.72 : 0.42)
    if (!sparse) addCue(events, 3.5, 'timpani', 0.36)
  }
}

const MOUNTAIN_MELODY: readonly (readonly NoteSpec[])[] = [
  [[0, 0.5, 'A3'], [0.5, 0.5, 'B3'], [1, 0.5, 'C4'], [1.5, 0.5, 'D4'], [2, 0.5, 'C4'], [2.5, 0.5, 'A3'], [3, 0.5, 'C4'], [3.5, 0.5, 'D4']],
  [[0, 0.5, 'C4'], [0.5, 0.5, 'A3'], [1, 0.5, 'B3'], [1.5, 0.5, 'C4'], [2, 0.5, 'D4'], [2.5, 0.5, 'C4'], [3, 0.5, 'A3'], [3.5, 0.5, 'C4']],
  [[0, 0.5, 'A3'], [0.5, 0.5, 'B3'], [1, 0.5, 'C4'], [1.5, 0.5, 'D4'], [2, 0.5, 'E4'], [2.5, 0.5, 'C4'], [3, 0.5, 'E4'], [3.5, 0.5, 'D4']],
  [[0, 0.5, 'C4'], [0.5, 0.5, 'D4'], [1, 0.5, 'E4'], [1.5, 0.5, 'F4'], [2, 0.5, 'E4'], [2.5, 0.5, 'D4'], [3, 0.5, 'C4'], [3.5, 0.5, 'B3']]
]
const MOUNTAIN_ROOTS: readonly string[] = ['A2', 'A2', 'F2', 'G2']

function addMountainBar(bar: number, events: FocusMusicEvent[]): void {
  const phraseBar = bar % 4
  const cycle = Math.floor(bar / 4)
  const melody = MOUNTAIN_MELODY[phraseBar]!
  const soft = cycle === 0 || cycle === 5
  const bell = cycle === 2 || cycle === 7 || cycle === 11
  const voice: FocusMusicVoice = soft ? 'string' : bell ? 'bell' : 'brass'
  const gain = soft ? 0.66 : 0.88
  for (const note of melody) addNote(events, voice, note, 0, gain)
  if (cycle >= 4 && !soft) {
    for (const note of melody) addNote(events, 'string', note, -12, 0.34)
  }
  if (bell) {
    for (const note of melody) addNote(events, 'brass', note, -12, 0.26)
  }
  const root = MOUNTAIN_ROOTS[phraseBar]!
  if (soft) {
    for (let beat = 0; beat < 4; beat += 1) addNote(events, 'bass', [beat, 0.7, root, beat === 0 ? 0.68 : 0.54])
  } else {
    for (let beat = 0; beat < 4; beat += 0.5) addNote(events, 'bass', [beat, 0.3, root, beat % 1 === 0 ? 0.68 : 0.42])
  }
  const style = soft ? 'soft' : cycle === 1 ? 'medium' : cycle >= 10 ? 'finale' : 'drive'
  addDrumBar(events, style, !soft && phraseBar === 0)
  if (!soft && cycle % 2 === 1) addCue(events, 3.5, 'snare', 0.45)
}

const BAR_BUILDERS: Record<FocusMusicTrackId, (bar: number, events: FocusMusicEvent[]) => void> = {
  ode: addOdeBar,
  fate: addFateBar,
  mountain: addMountainBar
}

/** 单小节事件（纯函数）；每小节严格 4 拍 = 2 秒，供引擎调度与单元测试。 */
export function getFocusMusicBarEvents(trackId: FocusMusicTrackId, barIndex: number): readonly FocusMusicEvent[] {
  const bar = Math.max(0, Math.min(FOCUS_MUSIC_BAR_COUNT - 1, Math.floor(barIndex)))
  const events: FocusMusicEvent[] = []
  BAR_BUILDERS[trackId](bar, events)
  return events.sort((a, b) => a.beat - b.beat || a.voice.localeCompare(b.voice))
}

/* ── Web Audio 实时播放器：与游戏 elapsed 对齐的滚动调度 ───────────────── */

type WebAudioContext = any
type WebAudioNode = any
type WebAudioBuffer = any
type WebAudioSource = any
type WebAudioOscillatorType = 'sine' | 'triangle' | 'sawtooth' | 'square'
type WebAudioFilterType = 'lowpass' | 'highpass' | 'bandpass'

const MASTER_GAIN = 0.62
const LOOKAHEAD_SECONDS = 1.1
const SCHEDULER_INTERVAL_MS = 140

export class FocusMusicPlayer {
  private ctx: WebAudioContext | null = null
  private master: WebAudioNode | null = null
  private noiseBuffer: WebAudioBuffer | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private trackId: FocusMusicTrackId | null = null
  private originTime = 0
  private nextBar = 0
  private nextBarTime = 0
  private readonly sources = new Set<WebAudioSource>()
  private disposed = false

  /** 在用户点击 / 按键手势里同步调用，避免浏览器自动播放策略挂起 AudioContext。 */
  unlock(): void {
    const ctx = this.ensureContext()
    if (ctx && ctx.state === 'suspended') void ctx.resume()
  }

  get playingTrack(): FocusMusicTrackId | null {
    return this.trackId
  }

  play(trackId: FocusMusicTrackId, elapsedMs: number): void {
    if (this.disposed) return
    const ctx = this.ensureContext()
    const track = FOCUS_MUSIC_TRACKS.find((item) => item.id === trackId)
    if (!ctx || !track) return
    if (ctx.state === 'suspended') void ctx.resume()
    this.stopInternal(0.05)
    const master = ctx.createGain()
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -14
    compressor.knee.value = 18
    compressor.ratio.value = 5
    compressor.attack.value = 0.004
    compressor.release.value = 0.22
    master.gain.setValueAtTime(0.0001, ctx.currentTime)
    master.connect(compressor)
    compressor.connect(ctx.destination)
    const now = ctx.currentTime
    master.gain.exponentialRampToValueAtTime(MASTER_GAIN, now + 0.06)
    this.master = master
    this.trackId = trackId
    const elapsed = Math.max(0, Math.min(FOCUS_MUSIC_DURATION_MS, elapsedMs))
    // 原点直接对齐游戏 elapsed=0：暂停后从中段接回时，拍点仍与视觉节拍线 / 音符同一根时钟；
    // 不额外加固定延迟，避免音乐整体慢半拍。
    this.originTime = now - elapsed / 1000
    this.nextBar = Math.floor(elapsed / FOCUS_MUSIC_BAR_MS)
    this.nextBarTime = this.originTime + this.nextBar * FOCUS_MUSIC_BAR_SECONDS
    this.tickScheduler()
    this.timer = setInterval(() => this.tickScheduler(), SCHEDULER_INTERVAL_MS)
  }

  pause(): void {
    this.stopInternal(0.06)
  }

  stop(fadeMs = 220): void {
    this.stopInternal(Math.max(0, fadeMs) / 1000)
  }

  dispose(): void {
    if (this.disposed) return
    this.stopInternal(0)
    this.disposed = true
    const ctx = this.ctx
    this.ctx = null
    this.noiseBuffer = null
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined)
  }

  private ensureContext(): WebAudioContext | null {
    if (this.ctx) return this.ctx
    if (typeof globalThis === 'undefined') return null
    const scope = globalThis as unknown as { AudioContext?: new () => WebAudioContext; webkitAudioContext?: new () => WebAudioContext }
    const Ctor = scope.AudioContext ?? scope.webkitAudioContext
    if (!Ctor) return null
    try {
      this.ctx = new Ctor()
      return this.ctx
    } catch {
      return null
    }
  }

  private tickScheduler(): void {
    const ctx = this.ctx
    const trackId = this.trackId
    if (!ctx || !trackId || ctx.state === 'closed') return
    while (this.nextBar < FOCUS_MUSIC_BAR_COUNT && this.nextBarTime < ctx.currentTime + LOOKAHEAD_SECONDS) {
      const barStart = this.nextBarTime
      for (const event of getFocusMusicBarEvents(trackId, this.nextBar)) {
        const when = barStart + event.beat * FOCUS_MUSIC_BEAT_SECONDS
        // 容错 40ms：刚开始 / 恢复时刚好压线的拍立即补响；中段恢复时很久以前的拍直接跳过。
        if (when >= ctx.currentTime - 0.04) this.scheduleEvent(event, Math.max(when, ctx.currentTime + 0.001))
      }
      this.nextBar += 1
      this.nextBarTime += FOCUS_MUSIC_BAR_SECONDS
    }
  }

  private stopInternal(fadeSeconds: number): void {
    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
    }
    this.trackId = null
    const ctx = this.ctx
    const master = this.master
    this.master = null
    if (ctx && master) {
      const now = ctx.currentTime
      const end = now + Math.max(0.01, fadeSeconds)
      try {
        master.gain.cancelScheduledValues(now)
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now)
        master.gain.linearRampToValueAtTime(0.0001, end)
      } catch { /* 上下文可能已关闭 */ }
      for (const source of this.sources) {
        try { source.stop(end + 0.02) } catch { /* 已经停止 */ }
      }
      setTimeout(() => {
        try { master.disconnect() } catch { /* 已断开 */ }
      }, Math.ceil((fadeSeconds + 0.08) * 1000))
    }
    this.sources.clear()
  }

  private track(source: WebAudioSource): void {
    this.sources.add(source)
    source.addEventListener('ended', () => this.sources.delete(source), { once: true })
  }

  private scheduleEvent(event: FocusMusicEvent, when: number): void {
    switch (event.voice) {
      case 'kick': this.playKick(when, event.velocity); break
      case 'snare': this.playSnare(when, event.velocity); break
      case 'hat': this.playHat(when, event.velocity); break
      case 'crash': this.playCrash(when, event.velocity); break
      case 'timpani': this.playTimpani(when, event.velocity); break
      case 'bass': this.playBass(when, event); break
      case 'brass': this.playBrass(when, event); break
      case 'string': this.playString(when, event); break
      case 'bell': this.playBell(when, event); break
    }
  }

  private playKick(when: number, velocity: number): void {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(145, when)
    osc.frequency.exponentialRampToValueAtTime(46, when + 0.13)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(0.52 * velocity, when + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.24)
    osc.connect(gain).connect(this.master!)
    osc.start(when); osc.stop(when + 0.26)
    this.track(osc)
  }

  private playTimpani(when: number, velocity: number): void {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(104, when)
    osc.frequency.exponentialRampToValueAtTime(68, when + 0.32)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(0.42 * velocity, when + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.52)
    osc.connect(gain).connect(this.master!)
    osc.start(when); osc.stop(when + 0.54)
    this.track(osc)
  }

  private playSnare(when: number, velocity: number): void {
    this.playNoise(when, 0.16, 0.28 * velocity, 'bandpass', 1750, 0.7)
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'; osc.frequency.setValueAtTime(185, when)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(0.12 * velocity, when + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.09)
    osc.connect(gain).connect(this.master!)
    osc.start(when); osc.stop(when + 0.11)
    this.track(osc)
  }

  private playHat(when: number, velocity: number): void {
    this.playNoise(when, 0.045, 0.11 * velocity, 'highpass', 7200, 0.8)
  }

  private playCrash(when: number, velocity: number): void {
    this.playNoise(when, 1.15, 0.16 * velocity, 'highpass', 4800, 0.6)
  }

  private playNoise(when: number, duration: number, gainPeak: number, filterType: WebAudioFilterType, frequency: number, q: number): void {
    const ctx = this.ctx!
    const source = ctx.createBufferSource()
    source.buffer = this.ensureNoiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = filterType; filter.frequency.value = frequency; filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), when + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
    source.connect(filter).connect(gain).connect(this.master!)
    source.start(when); source.stop(when + duration + 0.03)
    this.track(source)
  }

  private ensureNoiseBuffer(ctx: WebAudioContext): WebAudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer
    const length = Math.floor(ctx.sampleRate * 1.2)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1
    this.noiseBuffer = buffer
    return buffer
  }

  private playBass(when: number, event: FocusMusicEvent): void {
    if (event.midi === undefined) return
    this.playOscillator(when, event, 'triangle', 0, 0.3 * event.velocity, null, 0, 0.75)
  }

  private playBrass(when: number, event: FocusMusicEvent): void {
    if (event.midi === undefined) return
    this.playOscillator(when, event, 'sawtooth', 0, 0.17 * event.velocity, 1750, 0.018, 0.85)
  }

  private playString(when: number, event: FocusMusicEvent): void {
    if (event.midi === undefined) return
    this.playOscillator(when, event, 'sawtooth', 0, 0.11 * event.velocity, 1250, 0.03, 0.8)
  }

  private playBell(when: number, event: FocusMusicEvent): void {
    if (event.midi === undefined) return
    const ctx = this.ctx!
    const freq = 440 * 2 ** ((event.midi - 69) / 12)
    const length = Math.max(0.18, event.durationBeats * FOCUS_MUSIC_BEAT_SECONDS)
    for (const [multiplier, mix, decay] of [[1, 0.17, 0.7], [2.01, 0.055, 0.45]] as const) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'; osc.frequency.value = freq * multiplier
      gain.gain.setValueAtTime(0.0001, when)
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, mix * event.velocity), when + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.min(1.6, length * decay + 0.25))
      osc.connect(gain).connect(this.master!)
      osc.start(when); osc.stop(when + Math.min(1.65, length * decay + 0.3))
      this.track(osc)
    }
  }

  private playOscillator(when: number, event: FocusMusicEvent, type: WebAudioOscillatorType, detune: number, peak: number, filterHz: number | null, attack: number, sustainRatio: number): void {
    const ctx = this.ctx!
    const midi = event.midi!
    const freq = 440 * 2 ** ((midi - 69) / 12)
    const length = Math.max(0.1, event.durationBeats * FOCUS_MUSIC_BEAT_SECONDS)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type; osc.frequency.value = freq; osc.detune.value = detune
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * sustainRatio), when + Math.max(attack + 0.02, length - 0.04))
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length + 0.12)
    let head: WebAudioNode = osc
    if (filterHz !== null) {
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'; filter.frequency.value = filterHz; filter.Q.value = 0.7
      osc.connect(filter)
      head = filter
    }
    head.connect(gain).connect(this.master!)
    osc.start(when); osc.stop(when + length + 0.14)
    this.track(osc)
  }
}
