import { describe, expect, it } from 'vitest'
import {
  FOCUS_MUSIC_BAR_COUNT,
  FOCUS_MUSIC_BAR_MS,
  FOCUS_MUSIC_BPM,
  FOCUS_MUSIC_DEFAULT,
  FOCUS_MUSIC_DURATION_MS,
  FOCUS_MUSIC_ORDER,
  FOCUS_MUSIC_TRACKS,
  getFocusMusicBarEvents,
  getFocusMusicTitle,
  getFocusMusicTrack,
  nextFocusMusicChoice,
  sanitizeFocusMusicChoice
} from './focus-music'

describe('公版古典节拍音乐（原创 Web Audio 编曲）', () => {
  it('提供三首 120 BPM、60 小节整两分钟的古典改编，并明确排除了受版权保护的主题曲', () => {
    expect(FOCUS_MUSIC_TRACKS.map((track) => track.id)).toEqual(['ode', 'fate', 'mountain'])
    expect(FOCUS_MUSIC_TRACKS.map((track) => track.title)).toEqual(['欢乐颂', '命运交响曲', '在山魔王的宫殿里'])
    expect(FOCUS_MUSIC_BPM).toBe(120)
    expect(FOCUS_MUSIC_BAR_MS).toBe(2_000)
    expect(FOCUS_MUSIC_BAR_COUNT).toBe(60)
    expect(FOCUS_MUSIC_DURATION_MS).toBe(120_000)
    expect(FOCUS_MUSIC_TRACKS.every((track) => track.bpm === 120 && track.bars === 60)).toBe(true)
    expect(FOCUS_MUSIC_TRACKS.every((track) => track.license.includes('公版古典') && track.license.includes('原创'))).toBe(true)
    expect(FOCUS_MUSIC_TRACKS.every((track) => track.composer !== '' && track.year < 1900)).toBe(true)
    const allText = JSON.stringify(FOCUS_MUSIC_TRACKS) + getFocusMusicTitle('ode') + getFocusMusicTitle('fate') + getFocusMusicTitle('mountain')
    expect(allText).not.toMatch(/西游记|云宫迅音|许镜清/)
    expect(FOCUS_MUSIC_TRACKS.every((track) => track.title !== '西游记' && !track.title.includes('片头曲'))).toBe(true)
  })

  it('音乐选择默认欢乐颂，可轮换到命运 / 山魔王 / 无音乐并持久化安全清洗', () => {
    expect(FOCUS_MUSIC_DEFAULT).toBe('ode')
    expect(FOCUS_MUSIC_ORDER).toEqual(['ode', 'fate', 'mountain', 'off'])
    expect(getFocusMusicTitle('ode')).toContain('欢乐颂')
    expect(getFocusMusicTrack('off')).toBeNull()
    expect(getFocusMusicTitle('off')).toBe('无音乐')
    let current = FOCUS_MUSIC_DEFAULT
    for (const expected of ['fate', 'mountain', 'off', 'ode']) {
      current = nextFocusMusicChoice(current)
      expect(current).toBe(expected)
    }
    expect(sanitizeFocusMusicChoice('fate')).toBe('fate')
    expect(sanitizeFocusMusicChoice('off')).toBe('off')
    expect(sanitizeFocusMusicChoice('cloud-palace')).toBe('ode')
    expect(sanitizeFocusMusicChoice(null)).toBe('ode')
  })

  it('每首每小节都有可听的节拍与旋律事件，全部落在 4 拍 / 2 秒网格内', () => {
    for (const track of FOCUS_MUSIC_TRACKS) {
      let total = 0
      const actions = new Set<string>()
      for (let bar = 0; bar < FOCUS_MUSIC_BAR_COUNT; bar += 1) {
        const events = getFocusMusicBarEvents(track.id, bar)
        expect(events.length).toBeGreaterThan(0)
        total += events.length
        for (let index = 0; index < events.length; index += 1) {
          const event = events[index]!
          actions.add(event.voice)
          expect(event.beat).toBeGreaterThanOrEqual(0)
          expect(event.beat).toBeLessThan(4)
          expect(event.durationBeats).toBeGreaterThan(0)
          expect(event.beat + event.durationBeats).toBeLessThanOrEqual(4)
          expect(event.velocity).toBeGreaterThan(0)
          expect(event.velocity).toBeLessThanOrEqual(1)
          if (event.voice === 'kick' || event.voice === 'snare' || event.voice === 'hat' || event.voice === 'crash' || event.voice === 'timpani') {
            expect(event.midi).toBeUndefined()
          } else {
            expect(event.midi).toBeGreaterThanOrEqual(36)
            expect(event.midi).toBeLessThanOrEqual(90)
          }
          if (index > 0) expect(event.beat).toBeGreaterThanOrEqual(events[index - 1]!.beat)
        }
        // 每小节都保留清晰的低频鼓点 / 低音脉冲。
        expect(events.some((event) => event.voice === 'kick' || event.voice === 'timpani' || event.voice === 'bass')).toBe(true)
      }
      expect(total).toBeGreaterThan(600)
      expect(actions.has('kick')).toBe(true)
      expect(actions.has('bass')).toBe(true)
      expect(actions.has('crash')).toBe(true)
    }
  })

  it('三首曲子编配不同，越界小节索引会被安全夹到首尾小节', () => {
    const signatures = FOCUS_MUSIC_TRACKS.map((track) =>
      [0, 15, 30, 45, 59].map((bar) => getFocusMusicBarEvents(track.id, bar).map((event) => event.voice + ':' + (event.midi ?? '') + ':' + event.beat).join('|')).join('//')
    )
    expect(new Set(signatures).size).toBe(3)
    expect(getFocusMusicBarEvents('ode', -50)).toEqual(getFocusMusicBarEvents('ode', 0))
    expect(getFocusMusicBarEvents('ode', 999)).toEqual(getFocusMusicBarEvents('ode', 59))
  })
})
