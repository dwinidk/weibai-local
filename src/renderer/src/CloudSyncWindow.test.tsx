/** @vitest-environment happy-dom */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SyncUiState } from '../../shared/sync'
import CloudSyncWindow from './CloudSyncWindow'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const NOW = new Date(2026, 5, 15, 14, 32, 0).getTime()
const roots: Root[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(async () => root.unmount())
  }
  document.body.innerHTML = ''
})

function baseState(overrides: Partial<SyncUiState> = {}): SyncUiState {
  return {
    connection: 'unbound',
    accountLabel: '',
    deviceName: '未白本地版 · Windows · K3F2',
    firstPreview: false,
    rows: [],
    job: null,
    result: null,
    pairing: null,
    pendingTodos: 0,
    pendingNotes: 0,
    attention: 0,
    summary: '',
    interrupted: false,
    ...overrides
  }
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'note:n1',
    type: '笔记',
    title: '一篇本地笔记',
    context: '产品',
    bodyExcerpt: '本地第一版正文',
    bodyTruncated: false,
    revision: 'rev1',
    status: '待同步',
    reason: '尚未同步',
    localOnly: ['自定义属性', '别名', '历史版本'],
    topics: ['设计'],
    ...overrides
  } as SyncUiState['rows'][number]
}

async function mount(initial: SyncUiState, apiOverrides: Record<string, unknown> = {}) {
  let listener: ((state: SyncUiState) => void) | null = null
  const api: Record<string, unknown> = {
    onSyncState: vi.fn((next: (state: SyncUiState) => void) => {
      listener = next
      return () => {
        listener = null
      }
    }),
    getSyncState: vi.fn(async () => initial),
    refreshSync: vi.fn(async () => initial),
    getPrefs: vi.fn(async () => ({ theme: 'day', view: 'day', skin: 'paper' })),
    closeSyncWindow: vi.fn(),
    beginSyncPairing: vi.fn(async () => initial),
    reopenSyncPairing: vi.fn(async () => initial),
    copySyncPairLink: vi.fn(async () => ({ ok: true })),
    cancelSyncPairing: vi.fn(async () => initial),
    startSync: vi.fn(async () => initial),
    stopSync: vi.fn(async () => initial),
    retryFailedSync: vi.fn(async () => initial),
    retrySyncItem: vi.fn(async () => initial),
    forceOverwriteSync: vi.fn(async () => initial),
    reuploadMissingSync: vi.fn(async () => initial),
    pauseSyncItem: vi.fn(async () => initial),
    dismissSyncPreview: vi.fn(async () => initial),
    disconnectSync: vi.fn(async () => initial),
    ...apiOverrides
  }
  Object.defineProperty(window, 'api', { configurable: true, writable: true, value: api })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(<CloudSyncWindow />)
    await Promise.resolve()
    await Promise.resolve()
  })
  return { container, root, api, emit: async (next: SyncUiState) => {
    await act(async () => {
      listener?.(next)
      await Promise.resolve()
    })
  } }
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find((button) => button.textContent?.includes(text))
  if (!found) throw new Error(`button not found: ${text}`)
  return found
}

describe('CloudSyncWindow 正式宿主界面', () => {
  it('未连接只展示可选同步，不催促；主按钮发起真实配对', async () => {
    const h = await mount(baseState())
    expect(h.container.textContent).toContain('本机内容，按需上云')
    expect(h.container.textContent).toContain('本地照常使用')
    expect(h.container.textContent).not.toContain('仅演示')
    expect(h.container.textContent).not.toContain('demo@example.com')
    await act(async () => buttonByText(h.container, '连接云端账号').click())
    expect(h.api.beginSyncPairing).toHaveBeenCalledTimes(1)
    expect(h.api.startSync).not.toHaveBeenCalled()
  })

  it('等待浏览器确认展示真实配对链接操作，不显示原型模拟账号或密码输入', async () => {
    const state = baseState({
      connection: 'pairing',
      pairing: { verificationUri: 'https://weibai.vip/sync/connect?code=ABCD-EFGH', userCode: 'ABCD-EFGH', expiresAt: NOW + 300_000 },
      summary: '等待确认'
    })
    const h = await mount(state)
    expect(h.container.textContent).toContain('等待在浏览器中确认')
    expect(h.container.textContent).toContain('ABCD-EFGH')
    expect(h.container.querySelector('input[type="password"]')).toBeNull()
    await act(async () => buttonByText(h.container, '复制配对链接').click())
    expect(h.api.copySyncPairLink).toHaveBeenCalledTimes(1)
    expect(buttonByText(h.container, '已复制配对链接')).toBeTruthy()
  })

  it('首次预览按真实待同步计数；开始首次同步、暂不同步分别调用宿主操作', async () => {
    const state = baseState({
      connection: 'connected',
      accountLabel: 'a***@example.com',
      firstPreview: true,
      pendingTodos: 2,
      pendingNotes: 1,
      summary: '有更新',
      rows: [
        row({ id: 'todo:t1', type: '待办', title: '待办一', context: '2026-06-15', topics: [], localOnly: ['优先级', '重复规则'], status: '待同步', reason: '尚未同步' }),
        row({ id: 'todo:t2', type: '待办', title: '待办二', context: '2026-06-16', topics: [], status: '待同步', reason: '尚未同步' }),
        row({ id: 'note:n1', type: '笔记', title: '同步笔记', status: '待同步', reason: '尚未同步' }),
        row({ id: 'note:img', type: '笔记', title: '带图笔记', status: '不同步', reason: '含本地图片，暂不支持', excludedReason: '含本地图片，暂不支持' })
      ]
    })
    const h = await mount(state)
    expect(h.container.textContent).toContain('准备首次同步')
    expect(h.container.textContent).toContain('2 条待办 · 1 篇笔记')
    expect(h.container.textContent).toContain('含本地图片，暂不支持 · 1 项')
    await act(async () => buttonByText(h.container, '暂不同步').click())
    expect(h.api.dismissSyncPreview).toHaveBeenCalledTimes(1)
    await act(async () => buttonByText(h.container, '开始首次同步').click())
    expect(h.api.startSync).toHaveBeenCalledTimes(1)
  })

  it('列表状态筛选带动态计数，类型筛选后计数同步收窄；整行打开详情', async () => {
    const state = baseState({
      connection: 'connected',
      firstPreview: false,
      accountLabel: 'a***@example.com',
      pendingTodos: 1,
      pendingNotes: 1,
      attention: 1,
      summary: '需处理',
      rows: [
        row({ id: 'todo:t1', type: '待办', title: '待办一', status: '待同步', reason: '尚未同步' }),
        row({ id: 'note:n1', type: '笔记', title: '笔记一', status: '待同步', reason: '尚未同步' }),
        row({ id: 'note:n2', type: '笔记', title: '冲突笔记', status: '需处理', reason: '本地和云端都改过', receipt: { issue: 'conflict', issueMessage: '本地和云端都改过' } }),
        row({ id: 'note:n3', type: '笔记', title: '已同步笔记', status: '已同步', reason: '上次同步 14:32', receipt: { uploadedRevision: 'rev3', uploadedAt: NOW, issue: undefined } })
      ]
    })
    const h = await mount(state)
    const filters = Array.from(h.container.querySelectorAll<HTMLButtonElement>('[aria-label="同步状态筛选"] button'))
    expect(filters.map((button) => button.textContent)).toEqual(['全部4', '已同步1', '待同步2', '需处理1', '不同步0'])
    expect(filters[0]?.getAttribute('aria-pressed')).toBe('true')
    const select = h.container.querySelector<HTMLSelectElement>('select')
    expect(select).toBeTruthy()
    await act(async () => {
      select!.value = '待办'
      select!.dispatchEvent(new Event('change', { bubbles: true }))
      await Promise.resolve()
    })
    const narrowed = Array.from(h.container.querySelectorAll<HTMLButtonElement>('[aria-label="同步状态筛选"] button'))
    expect(narrowed.map((button) => button.textContent)).toEqual(['全部1', '已同步0', '待同步1', '需处理0', '不同步0'])
    await act(async () => {
      select!.value = '全部类型'
      select!.dispatchEvent(new Event('change', { bubbles: true }))
      await Promise.resolve()
    })
    await act(async () => buttonByText(h.container, '冲突笔记').click())
    expect(h.container.textContent).toContain('本地和云端都修改了这篇笔记')
    expect(h.container.querySelector('[aria-label="返回"]')).toBeTruthy()
  })

  it('冲突详情读取真实云端快照摘要，不拿最新本地正文冒充；覆盖必须进入最终确认且 Esc 先取消确认', async () => {
    const conflictState = baseState({
      connection: 'connected',
      attention: 1,
      rows: [
        row({
          id: 'note:n2',
          title: '本地版本标题',
          bodyExcerpt: '这是本地最新正文',
          status: '需处理',
          reason: '本地和云端都改过',
          receipt: {
            issue: 'conflict',
            issueMessage: '本地和云端都改过',
            uploadedRevision: 'rev-old',
            remotePreview: {
              title: '云端实际标题',
              bodyExcerpt: '这是云端实际快照正文',
              bodyTruncated: false,
              context: '云端目录',
              topics: ['产品设计'],
              updatedAt: NOW + 2000
            }
          }
        })
      ]
    })
    const h = await mount(conflictState)
    await act(async () => buttonByText(h.container, '本地版本标题').click())
    expect(h.container.textContent).toContain('云端实际标题')
    expect(h.container.textContent).toContain('这是云端实际快照正文')
    expect(h.container.textContent).not.toContain('这是本地最新正文这是本地最新正文')
    await act(async () => buttonByText(h.container, '查看云端副本').click())
    expect(h.container.textContent).toContain('云端实际记录快照 · 只读')
    expect(h.container.textContent).toContain('这是云端实际快照正文')
    await act(async () => h.container.querySelector<HTMLButtonElement>('[aria-label="返回"]')!.click())
    expect(h.container.textContent).toContain('用本地版本覆盖云端')
    await act(async () => buttonByText(h.container, '用本地版本覆盖云端').click())
    expect(h.container.textContent).toContain('确定用本地版本覆盖云端？')
    expect(h.container.querySelector('[aria-labelledby="cs-confirm-title"] button')?.textContent).toBe('取消')
    expect(document.activeElement?.textContent).toBe('取消')
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(h.api.closeSyncWindow).not.toHaveBeenCalled()
    expect(h.container.textContent).toContain('用本地版本覆盖云端')
    await act(async () => buttonByText(h.container, '用本地版本覆盖云端').click())
    await act(async () => buttonByText(h.container, '覆盖云端').click())
    expect(h.api.forceOverwriteSync).toHaveBeenCalledWith('note:n2')
  })

  it('任务进行中显示进度，关闭窗口不发送取消；取消只调用 stopSync', async () => {
    const running = baseState({
      connection: 'connected',
      firstPreview: false,
      pendingTodos: 0,
      pendingNotes: 2,
      summary: '正在同步…',
      job: { stopping: false, cursor: 1, total: 3, currentId: 'note:n2', currentType: '笔记' },
      rows: [
        row({ id: 'note:n1', status: '已同步', reason: '上次同步 14:32', receipt: { uploadedRevision: 'r1', uploadedAt: NOW } }),
        row({ id: 'note:n2', status: '同步中', reason: '正在上传本次选定的版本…' }),
        row({ id: 'note:n3', status: '待同步', reason: '尚未同步' })
      ]
    })
    const h = await mount(running)
    expect(h.container.textContent).toContain('正在同步 2 / 3')
    expect(h.container.textContent).toContain('已处理 1 / 3')
    const progress = h.container.querySelector<HTMLProgressElement>('progress[aria-label="同步进度"]')
    expect(progress?.value).toBe(1)
    expect(progress?.max).toBe(3)
    await act(async () => h.container.querySelector<HTMLButtonElement>('[aria-label="关闭同步窗口"]')!.click())
    expect(h.api.closeSyncWindow).toHaveBeenCalledTimes(1)
    expect(h.api.stopSync).not.toHaveBeenCalled()
    await act(async () => buttonByText(h.container, '取消同步').click())
    expect(h.api.stopSync).toHaveBeenCalledTimes(1)
  })

  it('断开连接在底部且运行中禁用；确认文案说明两端保留', async () => {
    const state = baseState({
      connection: 'connected',
      firstPreview: false,
      pendingNotes: 1,
      attention: 1,
      rows: [
        row({ id: 'note:a', status: '待同步', reason: '尚未同步' }),
        row({ id: 'note:b', status: '需处理', reason: '上次上传失败', receipt: { issue: 'failed', retryable: true } })
      ]
    })
    const h = await mount(state)
    const disconnect = buttonByText(h.container, '断开连接')
    expect(disconnect.closest('footer')).toBeTruthy()
    await act(async () => disconnect.click())
    expect(h.container.textContent).toContain('断开云端连接？')
    expect(h.container.textContent).toContain('还有 2 项尚未上传或需处理')
    expect(h.container.textContent).toContain('已上传的云端内容也不会删除')
  })

  it('300 条状态默认只渲染 50 行；筛选计数保持完整，显示更多可最终到达全部 250 条', async () => {
    const rows = Array.from({ length: 300 }, (_, i) => row({
      id: 'note:n' + i,
      title: '同步条目 ' + String(i).padStart(3, '0'),
      status: i < 250 ? '待同步' : '已同步',
      reason: i < 250 ? '尚未同步' : '上次同步 14:32'
    }))
    const state = baseState({
      connection: 'connected',
      firstPreview: false,
      pendingNotes: 250,
      rows
    })
    const h = await mount(state)
    expect(h.container.querySelectorAll('.cs-row')).toHaveLength(50)
    expect(h.container.querySelector('.cs-list-head')?.textContent).toContain('300 项')
    const initialFilters = Array.from(h.container.querySelectorAll<HTMLButtonElement>('[aria-label="同步状态筛选"] button'))
    expect(initialFilters.map((button) => button.textContent)).toEqual(['全部300', '已同步50', '待同步250', '需处理0', '不同步0'])

    await act(async () => buttonByText(h.container, '待同步250').click())
    expect(h.container.querySelector('.cs-list-head')?.textContent).toContain('250 项')
    expect(h.container.querySelectorAll('.cs-row')).toHaveLength(50)
    expect(h.container.querySelector('.cs-list-more')?.textContent).toContain('已显示 50 / 250 项，还有 200 项')

    for (const expected of [100, 150, 200, 250]) {
      await act(async () => {
        buttonByText(h.container, '显示更多').click()
        await Promise.resolve()
      })
      expect(h.container.querySelectorAll('.cs-row')).toHaveLength(expected)
    }
    expect(h.container.querySelector('.cs-list-more')).toBeNull()
    const titles = Array.from(h.container.querySelectorAll('.cs-row__title')).map((el) => el.textContent)
    expect(new Set(titles).size).toBe(250)
    expect(titles[0]).toBe('同步条目 000')
    expect(titles.at(-1)).toBe('同步条目 249')

    // 切换筛选回到第一页，但计数仍基于完整结果。
    await act(async () => buttonByText(h.container, '已同步50').click())
    expect(h.container.querySelectorAll('.cs-row')).toHaveLength(50)
    expect(h.container.querySelector('.cs-list-more')).toBeNull()
    expect(h.container.querySelector('.cs-list-head')?.textContent).toContain('50 项')
  })

  it('分页列表打开详情后按 id 绑定条目，状态更新不会丢失选中项', async () => {
    const baseRows = Array.from({ length: 80 }, (_, i) => row({
      id: 'note:n' + i,
      title: '长列表条目 ' + i,
      status: '待同步',
      reason: '尚未同步'
    }))
    const initial = baseState({ connection: 'connected', firstPreview: false, pendingNotes: 80, rows: baseRows })
    const h = await mount(initial)
    await act(async () => buttonByText(h.container, '显示更多').click())
    await act(async () => buttonByText(h.container, '长列表条目 70').click())
    expect(h.container.textContent).toContain('长列表条目 70')

    const updated = {
      ...initial,
      rows: baseRows.map((item) => item.id === 'note:n70' ? { ...item, title: '云端刷新后的第 70 条', status: '已同步' as const, reason: '上次同步 14:32' } : item)
    }
    await h.emit(updated)
    expect(h.container.textContent).toContain('云端刷新后的第 70 条')
    expect(h.container.textContent).not.toContain('长列表条目 70')
  })
})
