/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UpdateState } from '../../shared/update'
import AppMenu from './AppMenu'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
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

async function mount(updateState: UpdateState) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(
      <AppMenu
        hasEverConnected={false}
        skin="paper"
        updateState={updateState}
        syncState={null}
        onClose={vi.fn()}
        onSelectSkin={vi.fn()}
        onOpenSync={vi.fn()}
        onOpenGuide={vi.fn()}
        onOpenUpdates={vi.fn()}
        onRefresh={vi.fn()}
        onQuit={vi.fn()}
      />
    )
    await Promise.resolve()
  })
  return container.querySelector<HTMLButtonElement>('.app-menu__item--update')!
}

describe('应用菜单更新入口', () => {
  it('就绪、发现新版与下载失败都有可行动文案和提示点', async () => {
    const ready = await mount(state({ status: 'ready', latestVersion: '0.9.2' }))
    expect(ready.textContent).toContain('重启并更新')
    expect(ready.classList.contains('is-ready')).toBe(true)
    expect(ready.querySelector('.app-menu__dot')).not.toBeNull()

    const available = await mount(state({ status: 'available', latestVersion: '0.9.2' }))
    expect(available.textContent).toContain('发现新版本 · 查看')
    expect(available.textContent).toContain('v0.9.2')
    expect(available.querySelector('.app-menu__dot')).not.toBeNull()

    const failed = await mount(state({
      status: 'error',
      errorStage: 'download',
      errorKind: 'network',
      error: '网络中断'
    }))
    expect(failed.textContent).toContain('更新下载失败 · 重试')
    expect(failed.classList.contains('is-error')).toBe(true)
    expect(failed.querySelector('.app-menu__dot')).not.toBeNull()
  })

  it('自动检查失败与检查中保持安静，不制造常驻红点', async () => {
    const failedCheck = await mount(state({
      status: 'error',
      errorStage: 'check',
      errorKind: 'network',
      error: '离线'
    }))
    expect(failedCheck.textContent).toContain('检查更新失败 · 重试')
    expect(failedCheck.querySelector('.app-menu__dot')).toBeNull()

    const checking = await mount(state({ status: 'checking' }))
    expect(checking.textContent).toContain('正在检查更新…')
    expect(checking.querySelector('.app-menu__dot')).toBeNull()
  })
})
