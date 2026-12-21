// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FocusGame } from './focus-game-ui'

class FakeParam {
  value = 0
  setValueAtTime = vi.fn()
  exponentialRampToValueAtTime = vi.fn()
  linearRampToValueAtTime = vi.fn()
  cancelScheduledValues = vi.fn()
}

class FakeAudioNode {
  connect(target: unknown): any { return target }
  disconnect(): void {}
  addEventListener(): void {}
}

class FakeGainNode extends FakeAudioNode { gain = new FakeParam() }
class FakeOscillatorNode extends FakeAudioNode { type = 'sine'; frequency = new FakeParam(); detune = new FakeParam(); start = vi.fn(); stop = vi.fn() }
class FakeBufferSourceNode extends FakeAudioNode { buffer: unknown = null; start = vi.fn(); stop = vi.fn() }
class FakeBiquadFilterNode extends FakeAudioNode { type = 'lowpass'; frequency = new FakeParam(); Q = new FakeParam() }

class FakeAudioContext {
  static latest: FakeAudioContext | null = null
  state = 'running'
  currentTime = 0
  sampleRate = 8_000
  destination = new FakeAudioNode()
  oscillators: FakeOscillatorNode[] = []
  buffers: FakeBufferSourceNode[] = []
  resume = vi.fn(() => Promise.resolve())
  close = vi.fn(() => Promise.resolve())
  constructor() { FakeAudioContext.latest = this }
  createGain(): FakeGainNode { return new FakeGainNode() }
  createDynamicsCompressor(): any { return { threshold: new FakeParam(), knee: new FakeParam(), ratio: new FakeParam(), attack: new FakeParam(), release: new FakeParam(), connect: (target: unknown) => target, disconnect: () => undefined } }
  createOscillator(): FakeOscillatorNode { const node = new FakeOscillatorNode(); this.oscillators.push(node); return node }
  createBufferSource(): FakeBufferSourceNode { const node = new FakeBufferSourceNode(); this.buffers.push(node); return node }
  createBiquadFilter(): FakeBiquadFilterNode { return new FakeBiquadFilterNode() }
  createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } { return { getChannelData: () => new Float32Array(Math.max(8, Math.min(64, length))) } }
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

describe('FocusGame 运行态：难度徽标 / 音乐开关 / 暂停与重开', () => {
  let container: HTMLDivElement
  let root: Root
  const originalAudioContext = globalThis.AudioContext

  const q = <T extends Element = HTMLElement>(selector: string): T => {
    const el = container.querySelector<T>(selector)
    if (!el) throw new Error('missing element: ' + selector)
    return el
  }
  const click = (selector: string): void => { act(() => { q(selector).click() }) }
  const brand = (): string | null => q('.fg-difficulty .focus-difficulty-mark').getAttribute('data-brand')
  const difficulty = (): string | null => q('.fg-difficulty').getAttribute('data-fg-difficulty')
  const mode = (): string | null => q('.fg-card').getAttribute('data-fg-mode')
  const music = (): string | null => q('.fg-musicbtn').getAttribute('data-fg-music')

  beforeEach(() => {
    ;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true
    FakeAudioContext.latest = null
    ;(globalThis as any).AudioContext = FakeAudioContext
    localStorage.clear()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => { root.render(React.createElement(FocusGame)) })
  })

  afterEach(() => {
    act(() => { root.unmount() })
    container.remove()
    ;(globalThis as any).AudioContext = originalAudioContext
    vi.restoreAllMocks()
  })

  it('右上角难度按钮按 Grok → Claude Code → ChatGPT 轮换品牌徽标并持久化', () => {
    expect(difficulty()).toBe('2')
    expect(brand()).toBe('claude-code')
    expect(q('.fg-difficulty').textContent).toContain('难度 2')
    click('.fg-difficulty')
    expect(difficulty()).toBe('3')
    expect(brand()).toBe('chatgpt')
    expect(q('.fg-difficulty').textContent).toContain('难度 3')
    expect(localStorage.getItem('weibai.focus-game.difficulty.v1')).toBe('3')
    click('.fg-difficulty')
    expect(difficulty()).toBe('1')
    expect(brand()).toBe('grok')
    expect(localStorage.getItem('weibai.focus-game.difficulty.v1')).toBe('1')
    click('.fg-difficulty')
    expect(difficulty()).toBe('2')
    expect(brand()).toBe('claude-code')
    expect(localStorage.getItem('weibai.focus-game.difficulty.v1')).toBe('2')
  })

  it('音乐选择在欢乐颂 / 命运 / 山魔王 / 无音乐之间轮换，并显示在按钮与底栏', () => {
    expect(music()).toBe('ode')
    expect(q('.fg-musicbtn').textContent).toContain('欢乐颂')
    expect(q('.fg-hostnote').textContent).toContain('欢乐颂')
    click('.fg-musicbtn')
    expect(music()).toBe('fate')
    expect(q('.fg-musicbtn').textContent).toContain('命运')
    expect(localStorage.getItem('weibai.focus-game.music.v1')).toBe('fate')
    click('.fg-musicbtn')
    expect(music()).toBe('mountain')
    expect(q('.fg-musicbtn').textContent).toContain('山魔王')
    click('.fg-musicbtn')
    expect(music()).toBe('off')
    expect(q('.fg-musicbtn').textContent).toContain('无音乐')
    expect(q('.fg-hostnote').textContent).toContain('静音模式')
    click('.fg-musicbtn')
    expect(music()).toBe('ode')
  })

  it('开始时启动 Web Audio 合成；暂停停止排程；继续后重新排程', async () => {
    click('.fg-start')
    expect(mode()).toBe('running')
    const ctx = FakeAudioContext.latest
    expect(ctx).not.toBeNull()
    expect(ctx!.oscillators.length).toBeGreaterThan(0)
    expect(ctx!.buffers.length).toBeGreaterThan(0)
    const atStart = ctx!.oscillators.length
    const timerBeforePause = q('.fg-clock').textContent
    expect(timerBeforePause).not.toBe('00:00')

    click('.fg-pausebtn')
    expect(mode()).toBe('paused')
    const pausedCount = ctx!.oscillators.length
    await wait(220)
    expect(ctx!.oscillators.length).toBe(pausedCount)

    click('.fg-pausebtn')
    expect(mode()).toBe('running')
    expect(ctx!.oscillators.length).toBeGreaterThan(pausedCount)
    expect(ctx!.oscillators.length).toBeGreaterThanOrEqual(atStart)
  })

  it('收起卡片（interactive=false）时音乐停声，展开后按当前进度接回', async () => {
    click('.fg-start')
    const ctx = FakeAudioContext.latest!
    const beforeHide = ctx.oscillators.length
    expect(beforeHide).toBeGreaterThan(0)
    act(() => { root.render(React.createElement(FocusGame, { interactive: false })) })
    expect(mode()).toBe('running')
    const hiddenCount = ctx.oscillators.length
    await wait(220)
    expect(ctx.oscillators.length).toBe(hiddenCount)
    act(() => { root.render(React.createElement(FocusGame, { interactive: true })) })
    expect(ctx.oscillators.length).toBeGreaterThan(hiddenCount)
  })

  it('运行中切换难度会以新难度重新开始并重启音乐；重置键保留且不改变难度', async () => {
    click('.fg-start')
    const ctx = FakeAudioContext.latest!
    const beforeSwitch = ctx.oscillators.length
    click('.fg-difficulty')
    expect(mode()).toBe('running')
    expect(difficulty()).toBe('3')
    expect(brand()).toBe('chatgpt')
    expect(localStorage.getItem('weibai.focus-game.difficulty.v1')).toBe('3')
    expect(ctx.oscillators.length).toBeGreaterThan(beforeSwitch)
    expect(q('.fg-runhead__lead .fg-reset').getAttribute('aria-label')).toBe('重置本轮练习')
    const beforeReset = ctx.oscillators.length
    click('.fg-reset')
    expect(mode()).toBe('running')
    expect(difficulty()).toBe('3')
    expect(ctx.oscillators.length).toBeGreaterThan(beforeReset)
  })

  it('运行中切到无音乐即停声；再切回欢乐颂恢复；结算显示难度 2 · Claude Code 与 21 次放松', async () => {
    let clock = 1_000
    vi.spyOn(performance, 'now').mockImplementation(() => clock)
    click('.fg-start')
    const ctx = FakeAudioContext.latest!
    for (let i = 0; i < 3; i += 1) click('.fg-musicbtn')
    expect(music()).toBe('off')
    const offCount = ctx.oscillators.length
    await wait(190)
    expect(ctx.oscillators.length).toBe(offCount)
    click('.fg-musicbtn')
    expect(music()).toBe('ode')
    expect(ctx.oscillators.length).toBeGreaterThan(offCount)

    click('.fg-difficulty')
    expect(difficulty()).toBe('3')
    click('.fg-difficulty')
    expect(difficulty()).toBe('1')
    click('.fg-difficulty')
    expect(difficulty()).toBe('2')
    expect(mode()).toBe('running')
    clock = 121_100
    await wait(90)
    expect(mode()).toBe('finished')
    const detail = q('.fg-finish__detail').textContent ?? ''
    expect(detail).toContain('难度 2 · Claude Code')
    expect(detail).toContain('放松到位 0/21')
  })
})
