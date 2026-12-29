/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UpdateState } from '../../shared/update'
import UpdateOverlay from './UpdateOverlay'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  document.body.innerHTML = ''
})

function state(overrides: Partial<UpdateState> = {}): UpdateState {
  return {
    status: 'idle',
    installMode: 'portable',
    installHint: null,
    currentVersion: '0.9.1',
    latestVersion: null,
    releaseName: null,
    releaseNotes: null,
    releaseUrl: null,
    publishedAt: null,
    assetName: null,
    assetSize: null,
    downloadedBytes: 0,
    progress: null,
    checkedAt: null,
    error: null,
    errorStage: null,
    errorKind: null,
    canCheck: true,
    canInstall: false,
    justUpdatedFrom: null,
    ...overrides
  }
}

async function mount(update: UpdateState, handlers: Partial<{
  onClose: () => void
  onCheck: () => Promise<unknown>
  onRetryDownload: () => Promise<unknown>
  onRestart: () => Promise<{ ok: boolean; message?: string }>
}> = {}) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(
      <UpdateOverlay
        state={update}
        onClose={handlers.onClose ?? vi.fn()}
        onCheck={handlers.onCheck ?? vi.fn(async () => update)}
        onRetryDownload={handlers.onRetryDownload ?? vi.fn(async () => update)}
        onRestart={handlers.onRestart ?? vi.fn(async () => ({ ok: true }))}
      />
    )
    await Promise.resolve()
  })
  return container
}

function button(container: HTMLElement, text: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find((item) => item.textContent?.trim() === text)
  if (!found) throw new Error('button not found: ' + text)
  return found
}

describe('UpdateOverlay 更新流程', () => {
  it('发现新版本时只展示确认下载入口，点击才开始下载', async () => {
    const onRetryDownload = vi.fn(async () => state())
    const container = await mount(state({
      status: 'available',
      latestVersion: '0.9.2',
      releaseNotes: '改进更新体验'
    }), { onRetryDownload })
    expect(container.textContent).toContain('发现新版本 v0.9.2')
    expect(container.textContent).toContain('改进更新体验')
    expect(container.textContent).toContain('下载更新与重启替换都需要你确认')
    await act(async () => button(container, '下载更新').click())
    expect(onRetryDownload).toHaveBeenCalledTimes(1)
  })

  it('磁盘空间不足等下载失败给出针对性的恢复说明', async () => {
    const onRetryDownload = vi.fn(async () => state())
    const container = await mount(state({
      status: 'error',
      errorStage: 'download',
      errorKind: 'disk-full',
      error: '磁盘空间不足，无法保存更新包，请清理磁盘后重试'
    }), { onRetryDownload })
    expect(container.textContent).toContain('磁盘空间不足')
    expect(container.textContent).toContain('清理磁盘空间后重新下载')
    expect(container.textContent).toContain('当前版本不受影响')
    await act(async () => button(container, '重试下载').click())
    expect(onRetryDownload).toHaveBeenCalledTimes(1)
  })

  it('校验失败说明不会使用损坏的更新包；就是否重启给出清晰确认', async () => {
    const checksum = await mount(state({
      status: 'error',
      errorStage: 'download',
      errorKind: 'checksum',
      error: '更新包 SHA-256 校验失败'
    }))
    expect(checksum.textContent).toContain('更新包校验失败')
    expect(checksum.textContent).toContain('已停止使用')

    const onRestart = vi.fn(async () => ({ ok: true }))
    const ready = await mount(state({
      status: 'ready',
      latestVersion: '0.9.2',
      progress: 100,
      canInstall: true
    }), { onRestart })
    expect(ready.textContent).toContain('v0.9.2 已准备好')
    expect(button(ready, '稍后')).toBeTruthy()
    await act(async () => button(ready, '重启并更新').click())
    expect(onRestart).toHaveBeenCalledTimes(1)
  })
})
