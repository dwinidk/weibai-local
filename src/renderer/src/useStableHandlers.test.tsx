/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { useStableHandlers } from './useStableHandlers'

const roots: Root[] = []
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.innerHTML = ''
})

function Probe({ onAction }: { onAction: (value: string) => void }) {
  const handlers = useStableHandlers({ onAction })
  captured.push(handlers)
  return <button type="button" onClick={() => handlers.onAction('click')}>go</button>
}

let captured: Array<{ onAction: (value: string) => void }> = []

describe('useStableHandlers', () => {
  it('保持对象引用稳定，并始终转发到最新闭包', async () => {
    captured = []
    const calls: string[] = []
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    roots.push(root)

    await act(async () => {
      root.render(<Probe onAction={(value) => calls.push(`first:${value}`)} />)
    })
    const firstHandlers = captured[captured.length - 1]

    await act(async () => {
      root.render(<Probe onAction={(value) => calls.push(`second:${value}`)} />)
    })
    const secondHandlers = captured[captured.length - 1]
    expect(secondHandlers).toBe(firstHandlers)

    const button = container.querySelector('button')
    expect(button).not.toBeNull()
    await act(async () => {
      button!.click()
    })
    expect(calls).toEqual(['second:click'])
  })
})
