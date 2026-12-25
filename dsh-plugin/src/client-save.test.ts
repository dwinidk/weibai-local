/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { apiMock, editorBridge } = vi.hoisted(() => ({
  apiMock: vi.fn(),
  editorBridge: { onChange: null as null | ((markdown: string) => void) }
}))

vi.mock('./milkdown-editor', () => ({
  default: (props: { onChange(markdown: string): void }) => {
    editorBridge.onChange = props.onChange
    return null
  }
}))
vi.mock('./client-api', () => ({ api: apiMock }))

import { WeibaiPanel } from './client'

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface Deferred<T> {
  promise: Promise<T>
  resolve(value: T): void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function setControlValue(element: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

afterEach(() => {
  document.body.innerHTML = ''
  window.sessionStorage.clear()
  apiMock.mockReset()
  editorBridge.onChange = null
})

describe('WeibaiPanel notes save race', () => {
  it('保存请求在途时继续编辑，旧响应不覆盖新草稿且下次保存仍发送新内容与最新基线', async () => {
    const baseUpdatedAt = 1_700_000_000_000
    const meta = { id: 'nt_1', title: '原题', folder: '', file: '原题.md', excerpt: '原正文', updatedAt: baseUpdatedAt, hasImage: false }
    const overview = { dataDir: 'C:/weibai-data', todos: [], notes: [meta] }
    const firstSave = deferred<{ note: Record<string, unknown> }>()
    const secondSave = deferred<{ note: Record<string, unknown> }>()
    const saves: Deferred<{ note: Record<string, unknown> }>[] = [firstSave, secondSave]
    const bodies: Array<Record<string, unknown>> = []
    apiMock.mockImplementation(async (path: string, body?: unknown) => {
      if (path === '/overview') return overview
      if (path === '/notes/nt_1' && body === undefined) {
        return { note: { ...meta, content: '原正文', createdAt: baseUpdatedAt } }
      }
      if (path === '/notes/nt_1' && body !== undefined) {
        bodies.push(body as Record<string, unknown>)
        return saves.shift()!.promise
      }
      throw new Error('unexpected api call: ' + path)
    })

    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(React.createElement(WeibaiPanel, { defaultTab: 'notes' }))
      await flush()
    })

    const card = container.querySelector<HTMLButtonElement>('.wb-note-card')
    expect(card).not.toBeNull()
    await act(async () => {
      card!.click()
      await flush()
    })
    const title = container.querySelector<HTMLInputElement>('.wb-title-input')
    expect(title).not.toBeNull()
    expect(title!.value).toBe('原题')
    expect(editorBridge.onChange).toBeTypeOf('function')

    await act(async () => {
      setControlValue(title!, '旧标题')
      editorBridge.onChange!('旧正文')
    })
    expect(title!.value).toBe('旧标题')
    const save = container.querySelector<HTMLButtonElement>('.wb-save-btn')
    expect(save!.disabled).toBe(false)
    await act(async () => {
      save!.click()
      await flush()
    })
    expect(bodies).toHaveLength(1)
    expect(bodies[0]).toEqual({ title: '旧标题', content: '旧正文', baseUpdatedAt })

    // 保存尚未返回时继续修改标题和正文。
    await act(async () => {
      setControlValue(title!, '新标题')
      editorBridge.onChange!('新正文')
    })
    await act(async () => {
      firstSave.resolve({
        note: { ...meta, title: '旧标题', content: '旧正文\r\n', file: '旧标题.md', updatedAt: baseUpdatedAt + 1000 }
      })
      await flush()
    })

    expect(title!.value).toBe('新标题')
    expect(container.querySelector('.wb-topbar-status')?.textContent).toContain('未保存')
    expect(container.querySelector<HTMLButtonElement>('.wb-save-btn')!.disabled).toBe(false)

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.wb-save-btn')!.click()
      await flush()
    })
    expect(bodies).toHaveLength(2)
    expect(bodies[1]).toEqual({ title: '新标题', content: '新正文', baseUpdatedAt: baseUpdatedAt + 1000 })
    await act(async () => {
      secondSave.resolve({
        note: { ...meta, title: '新标题', content: '新正文', file: '新标题.md', updatedAt: baseUpdatedAt + 2000 }
      })
      await flush()
    })
    expect(title!.value).toBe('新标题')
    expect(container.querySelector('.wb-topbar-status')?.textContent).toContain('已同步')

    await act(async () => { root.unmount() })
  })
})
