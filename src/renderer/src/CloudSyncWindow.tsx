import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  SyncConnection,
  SyncReceiptView,
  SyncRow,
  SyncRowStatus,
  SyncUiState
} from '../../shared/sync'
import { SyncIcon, type SyncIconName } from './SyncIcon'
import './cloud-sync.css'

const STATUS_FILTERS = ['全部', '已同步', '待同步', '需处理', '不同步'] as const
const TYPE_FILTERS = ['全部类型', '待办', '笔记'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]
type TypeFilter = (typeof TYPE_FILTERS)[number]
type Page = 'main' | 'rules' | 'devices' | 'detail' | 'cloud'
type Decision = 'overwrite' | 'stopItem' | 'disconnect'

const PAGE_TITLES: Record<Page, string> = {
  main: '云端同步',
  rules: '同步规则',
  devices: '已连接设备',
  detail: '条目详情',
  cloud: '云端副本预览'
}

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

function dateTime(ms: number): string {
  return new Date(ms).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function FlowArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 352 184" fill="none">
      <defs>
        <pattern id="cs-sync-dot-grid" width="15" height="15" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#cedbc1" opacity=".22" />
        </pattern>
      </defs>
      <rect x="3" y="2" width="345" height="177" rx="20" fill="url(#cs-sync-dot-grid)" />
      <path d="M123 84h107m-8-7 8 7-8 7" stroke="#d9ed9a" strokeWidth="1.5" strokeDasharray="3 5" />
      <circle cx="176" cy="84" r="8" fill="#d9ed9a" />
      <circle cx="176" cy="84" r="3" fill="#2a3a2d" />
      <rect x="22" y="44" width="100" height="80" rx="18" fill="#304537" stroke="#758d72" />
      <rect x="243" y="44" width="88" height="80" rx="18" fill="#304537" stroke="#758d72" />
      <path
        d="M53 70h39v26H53zM65 104h15m-8-8v8m-12-27h14m-14 6h10M273 96a8 8 0 0 1-.2-16 12 12 0 0 1 22.4 2 7 7 0 0 1-1 14z"
        stroke="#e2ebda"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text x="72" y="147" textAnchor="middle" fill="#e2ebda" fontSize="13">本机 · 主数据</text>
      <text x="287" y="147" textAnchor="middle" fill="#e2ebda" fontSize="13">云端 · 副本</text>
    </svg>
  )
}

function StatusBadge({ status }: { status: SyncRowStatus }) {
  const tone =
    status === '需处理'
      ? 'cs-status--attention'
      : status === '已同步'
        ? 'cs-status--ok'
        : 'cs-status--neutral'
  const icon: SyncIconName =
    status === '需处理' ? 'alert' : status === '已同步' ? 'check' : status === '不同步' ? 'minus' : 'clock'
  return (
    <span className={`cs-status ${tone}`}>
      <SyncIcon name={icon} size={13} />
      {status}
    </span>
  )
}

function topicLine(uploaded: SyncReceiptView['uploaded']): string[] {
  if (!uploaded) return []
  const mapping = uploaded.topicMapping ?? {}
  return uploaded.topics.map((topic) => {
    const aliases = Object.entries(mapping)
      .filter(([raw, target]) => target === topic && raw !== topic)
      .map(([raw]) => `「${raw}」`)
    return aliases.length > 0 ? `${topic}（本地标签${aliases.join('、')}已归入）` : topic
  })
}

function cloudSnapshot(receipt: SyncReceiptView | undefined) {
  if (!receipt) return null
  if (receipt.remotePreview) {
    return {
      label: '云端实际记录快照 · 只读',
      title: receipt.remotePreview.title || '云端版本',
      bodyExcerpt: receipt.remotePreview.bodyExcerpt,
      bodyTruncated: receipt.remotePreview.bodyTruncated,
      context: receipt.remotePreview.context,
      topics: receipt.remotePreview.topics,
      topicsText: receipt.remotePreview.topics.join('、'),
      at: receipt.remotePreview.updatedAt,
      atLabel: '云端更新'
    }
  }
  if (receipt.uploaded) {
    return {
      label: '上传回执快照 · 只读',
      title: receipt.uploaded.title,
      bodyExcerpt: receipt.uploaded.bodyExcerpt,
      bodyTruncated: receipt.uploaded.bodyTruncated,
      context: receipt.uploaded.context,
      topics: receipt.uploaded.topics,
      topicsText: topicLine(receipt.uploaded).join('、'),
      at: receipt.uploaded.uploadedAt,
      atLabel: '上传时间'
    }
  }
  return null
}

function groupExcluded(rows: SyncRow[]): Array<{ reason: string; count: number }> {
  const map = new Map<string, number>()
  for (const row of rows) map.set(row.reason, (map.get(row.reason) ?? 0) + 1)
  return [...map.entries()].map(([reason, count]) => ({ reason, count }))
}

function connectionText(connection: SyncConnection): string {
  if (connection === 'connected') return '已连接'
  if (connection === 'expired') return '连接已失效'
  if (connection === 'pairing') return '等待确认'
  return '未连接'
}

const SYNC_ROW_PAGE_SIZE = 50

export default function CloudSyncWindow() {
  const [state, setState] = useState<SyncUiState | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [page, setPage] = useState<Page>('main')
  const [status, setStatus] = useState<StatusFilter>('全部')
  const [type, setType] = useState<TypeFilter>('全部类型')
  const [selectedId, setSelectedId] = useState<string>()
  const [decision, setDecision] = useState<Decision | null>(null)
  const [lastView, setLastView] = useState<Page>('main')
  const [visibleCount, setVisibleCount] = useState(SYNC_ROW_PAGE_SIZE)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = '未白 — 云端同步'
    let active = true
    const off = window.api.onSyncState((next) => {
      if (active) setState(next)
    })
    void window.api
      .getSyncState()
      .then((next) => {
        if (active) setState(next)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
      .finally(() => {
        if (!active) return
        void window.api
          .refreshSync()
          .then((next) => {
            if (active) setState(next)
          })
          .catch(() => undefined)
      })
    void window.api
      .getPrefs()
      .then((prefs) => {
        if (active) document.documentElement.dataset.skin = prefs.skin
      })
      .catch(() => undefined)
    return () => {
      active = false
      off()
    }
  }, [])

  useEffect(() => {
    if (!state) return
    // 最终确认页由「取消」按钮接收初始焦点；其余页面/下钻聚焦新标题。
    if (!decision) headingRef.current?.focus()
    bodyRef.current?.scrollTo({ top: 0 })
  }, [page, selectedId, decision, state?.connection === undefined])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (decision) {
        setDecision(null)
        return
      }
      window.api.closeSyncWindow()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [decision])

  const selected = useMemo(
    () => (selectedId ? state?.rows.find((row) => row.id === selectedId) : undefined),
    [selectedId, state?.rows]
  )

  async function perform(
    run: () => Promise<SyncUiState>,
    after?: (next: SyncUiState) => void
  ): Promise<boolean> {
    if (busy) return false
    setBusy(true)
    setNotice(null)
    try {
      const next = await run()
      setState(next)
      after?.(next)
      return true
    } catch {
      setNotice('操作未完成，请稍后重试。')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function copyPairLink(): Promise<void> {
    try {
      const result = await window.api.copySyncPairLink()
      if (!result.ok) {
        setNotice(result.message || '无法写入剪贴板，请检查系统权限。')
        return
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setNotice('无法写入剪贴板，请检查系统权限。')
    }
  }

  function go(next: Page): void {
    setDecision(null)
    setPage(next)
  }

  function showRules(): void {
    setLastView(page)
    go('rules')
  }

  function goBack(): void {
    if (decision) {
      setDecision(null)
      return
    }
    if (page === 'main') return
    if (page === 'cloud') {
      go('detail')
      return
    }
    if (page === 'rules') {
      go(lastView)
      return
    }
    go('main')
  }

  function resetFilters(): void {
    setStatus('全部')
    setType('全部类型')
    setVisibleCount(SYNC_ROW_PAGE_SIZE)
  }

  async function submitAndMain(run: () => Promise<SyncUiState>): Promise<void> {
    const ok = await perform(run, () => {
      setDecision(null)
      resetFilters()
      setPage('main')
    })
    if (!ok) return
  }

  async function completeDecision(): Promise<void> {
    if (!decision) return
    if (decision === 'overwrite' && selected) {
      await submitAndMain(() => window.api.forceOverwriteSync(selected.id))
      return
    }
    if (decision === 'stopItem' && selected) {
      const ok = await perform(() => window.api.pauseSyncItem(selected.id, true), () => {
        setDecision(null)
      })
      if (!ok) return
      return
    }
    if (decision === 'disconnect') {
      const ok = await perform(() => window.api.disconnectSync(), () => {
        setDecision(null)
        setPage('main')
      })
      if (!ok) return
    }
  }

  if (!state) {
    return (
      <div className="cloud-sync-window">
        <div className="cs-frame">
          <header className="cs-header">
            <span className="cs-header__icon"><SyncIcon /></span>
            <h1 className="cs-header__title" tabIndex={-1}>云端同步</h1>
            <button type="button" className="cs-icon-btn" aria-label="关闭同步窗口" onClick={() => window.api.closeSyncWindow()}>
              <SyncIcon name="close" />
            </button>
          </header>
          <div className="cs-body">
            <div className="cs-loading" role="status">
              {loadError ? '读取同步状态失败，请关闭后重新打开。' : '正在读取同步状态…'}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const view: SyncUiState = state
  const online = view.connection === 'connected'
  const pairing = view.connection === 'pairing'
  const expired = view.connection === 'expired'
  const running = view.job !== null
  const firstPreview = online && view.firstPreview && !running
  const pending = view.pendingTodos + view.pendingNotes
  const narrowed = view.rows.filter((row) => type === '全部类型' || row.type === type)
  const shown = narrowed.filter((row) => status === '全部' || row.status === status)
  // 计数始终基于完整筛选结果；只限制一次性渲染的行数，避免千行 DOM 阻塞低性能设备。
  const visibleShown = shown.slice(0, visibleCount)
  const remainingRows = Math.max(0, shown.length - visibleShown.length)
  const excludedRows = view.rows.filter((row) => row.status === '不同步')
  const excludedGroups = groupExcluded(excludedRows)
  const retryableFailures = view.rows.filter(
    (row) => row.status === '需处理' && row.receipt?.issue === 'failed' && row.receipt.retryable !== false
  )

  function rowButton(row: SyncRow) {
    return (
      <button
        key={row.id}
        type="button"
        className="cs-row"
        onClick={() => {
          setSelectedId(row.id)
          setPage('detail')
        }}
      >
        <span className="cs-row__icon">
          <SyncIcon name={row.type === '待办' ? 'todo' : 'note'} />
        </span>
        <span className="cs-row__main">
          <span className="cs-row__title" title={row.title}>{row.title}</span>
          <span className="cs-row__reason">
            {row.context} <span aria-hidden="true">·</span> {row.reason}
          </span>
        </span>
        <StatusBadge status={row.status} />
      </button>
    )
  }

  function coverTitle(): string {
    if (pairing) return '等待在浏览器中确认'
    if (expired) return '连接已失效'
    if (!online) return '本机内容，按需上云'
    if (view.job) {
      if (view.job.stopping) return '正在停止…'
      return `正在同步 ${Math.min(view.job.cursor + 1, view.job.total)} / ${view.job.total}`
    }
    if (firstPreview) return '准备首次同步'
    if (pending > 0) return `有 ${pending} 项本地内容待同步`
    if (view.attention > 0) return `有 ${view.attention} 项需要处理`
    return '所有可同步内容已是最新'
  }

  function coverSubtitle(): string {
    if (pairing) return '在浏览器中登录并确认这台设备；确认后本地会自动继续。'
    if (expired) return '该设备的授权已被撤销或失效。本机内容与已有云端副本都没有被删除。'
    if (!online) return '将这台设备的待办和笔记上传到你的未白云端账号。同步是可选的，不连接也可以照常使用本机内容。'
    if (view.job) {
      return view.job.stopping
        ? '当前条目处理完成后停止，已经上传的内容会保留。'
        : `正在处理${view.job.currentType ?? '条目'}…关闭窗口不会取消同步。`
    }
    if (firstPreview) return '先核对上传范围。云端修改不会回写本机，删除也不会同步。'
    if (view.lastSyncAt) return `上次同步 ${clock(view.lastSyncAt)} · 云端修改不会自动回写本机。`
    return '本地是主数据；云端只接收上传的副本。'
  }

  function resultBanner(result: { text: string; warning: boolean }, key: string) {
    return (
      <div key={key} role="status" className={`cs-banner ${result.warning ? 'cs-banner--warning' : 'cs-banner--normal'}`}>
        <span className="cs-banner__text">
          <span className="cs-banner__icon"><SyncIcon name={result.warning ? 'info' : 'check'} /></span>
          <span>{result.text}</span>
        </span>
        {online && view.attention > 0 && !view.job && (
          <span className="cs-banner__actions">
            <button
              type="button"
              className="cs-btn cs-btn--secondary"
              onClick={() => {
                setStatus('需处理')
                setType('全部类型')
                setVisibleCount(SYNC_ROW_PAGE_SIZE)
                setPage('main')
              }}
            >
              查看需处理
            </button>
            {retryableFailures.length > 0 && (
              <button
                type="button"
                className="cs-btn cs-btn--text"
                disabled={busy}
                onClick={() => void perform(() => window.api.retryFailedSync(), () => resetFilters())}
              >
                重试失败项
              </button>
            )}
          </span>
        )}
      </div>
    )
  }

  function mainView(): ReactNode {
    const infoCards: Array<{ icon: SyncIconName; title: string; text: string }> = [
      { icon: 'device', title: '本地照常使用', text: '不连接也能写笔记、记待办。' },
      { icon: 'external', title: '登录在浏览器完成', text: '本地不收集账号密码。' },
      { icon: 'cloud', title: '只上传，不回写', text: '云端编辑不会自动改变本机内容。' }
    ]
    return (
      <>
        <section className="cs-hero" aria-labelledby="cs-cover-title">
          <div className="cs-hero__copy">
            <p className="cs-hero__kicker">本地优先<span className="cs-hero__slash">/</span>单向上传</p>
            <h2 id="cs-cover-title" className="cs-hero__title">{coverTitle()}</h2>
            <p aria-live="polite" className="cs-hero__subtitle">{coverSubtitle()}</p>
            {view.job && (
              <>
                <progress
                  aria-label="同步进度"
                  className="cs-hero__progress"
                  value={view.job.cursor}
                  max={view.job.total}
                />
                <p className="cs-hero__processed">已处理 {view.job.cursor} / {view.job.total}</p>
              </>
            )}
            <div className="cs-hero__actions">
              {pairing ? (
                <>
                  <button
                    type="button"
                    className="cs-btn cs-btn--primary"
                    disabled={busy}
                    onClick={() => void perform(() => window.api.reopenSyncPairing())}
                  >
                    重新打开浏览器<SyncIcon name="external" size={15} />
                  </button>
                  <button type="button" className="cs-btn cs-btn--on-cover" onClick={() => void copyPairLink()}>
                    {copied ? '已复制配对链接' : '复制配对链接'}
                  </button>
                  <button
                    type="button"
                    className="cs-btn cs-btn--on-cover"
                    disabled={busy}
                    onClick={() => void perform(() => window.api.cancelSyncPairing(), () => setPage('main'))}
                  >
                    取消连接
                  </button>
                </>
              ) : expired ? (
                <button
                  type="button"
                  className="cs-btn cs-btn--primary"
                  disabled={busy}
                  onClick={() => void perform(() => window.api.beginSyncPairing())}
                >
                  重新连接<SyncIcon name="arrow" size={16} />
                </button>
              ) : !online ? (
                <button
                  type="button"
                  className="cs-btn cs-btn--primary"
                  disabled={busy}
                  onClick={() => void perform(() => window.api.beginSyncPairing())}
                >
                  连接云端账号<SyncIcon name="arrow" size={16} />
                </button>
              ) : view.job ? (
                <button
                  type="button"
                  className="cs-btn cs-btn--primary"
                  disabled={view.job.stopping || busy}
                  onClick={() => void perform(() => window.api.stopSync())}
                >
                  取消同步
                </button>
              ) : (
                <button
                  type="button"
                  className="cs-btn cs-btn--primary"
                  disabled={busy}
                  onClick={() =>
                    void perform(() => window.api.startSync(), () => {
                      resetFilters()
                      setPage('main')
                    })
                  }
                >
                  {firstPreview ? '开始首次同步' : '立即同步'}<SyncIcon name="arrow" size={16} />
                </button>
              )}
              {firstPreview ? (
                <button
                  type="button"
                  className="cs-btn cs-btn--on-cover"
                  disabled={busy}
                  onClick={() => void perform(() => window.api.dismissSyncPreview())}
                >
                  暂不同步
                </button>
              ) : (
                !view.job && (
                  <button type="button" className="cs-btn cs-btn--on-cover" onClick={showRules}>
                    查看同步规则
                  </button>
                )
              )}
            </div>
          </div>
          <div className="cs-hero__art"><FlowArt /></div>
        </section>

        {!online && !pairing && (
          <div className="cs-info-grid">
            {infoCards.map((card) => (
              <div key={card.title} className="cs-shell cs-info-card">
                <span className="cs-info-card__icon"><SyncIcon name={card.icon} /></span>
                <p className="cs-info-card__title">{card.title}</p>
                <p className="cs-muted cs-info-card__text">{card.text}</p>
              </div>
            ))}
          </div>
        )}

        {pairing && view.pairing && (
          <p className="cs-muted cs-steps">
            ① 在浏览器登录　→　② 确认连接此设备　→　③ 回到未白继续
            {view.pairing.userCode && <span className="cs-pair-code">{view.pairing.userCode}</span>}
          </p>
        )}

        {view.result && resultBanner(view.result, 'result')}

        {view.interrupted && online && !view.job && pending > 0 && (
          <div role="status" className="cs-banner cs-banner--warning">
            <span className="cs-banner__text">
              <span className="cs-banner__icon"><SyncIcon name="info" /></span>
              <span>上次同步未完成，还有 {pending} 项待同步。</span>
            </span>
          </div>
        )}

        {firstPreview && (
          <section className="cs-section" aria-label="首次同步预览">
            <h2 className="cs-section__title">首次同步预览</h2>
            <div className="cs-preview-grid">
              <div className="cs-shell cs-preview-card">
                <p className="cs-preview-card__title">将上传</p>
                <p className="cs-preview-card__big">{view.pendingTodos} 条待办 · {view.pendingNotes} 篇笔记</p>
                <p className="cs-muted cs-preview-card__text">相同目录／话题归入已有位置，无匹配才新建。</p>
              </div>
              <div className="cs-shell cs-preview-card">
                <p className="cs-preview-card__title">不同步 · {excludedRows.length} 项</p>
                <details className="cs-details">
                  <summary>按原因查看</summary>
                  <ul className="cs-reasons">
                    {excludedGroups.map((group) => (
                      <li key={group.reason}>{group.reason} · {group.count} 项</li>
                    ))}
                    <li>库外 Markdown 与历史版本不纳入上传。</li>
                  </ul>
                </details>
              </div>
              <div className="cs-shell cs-preview-card">
                <p className="cs-preview-card__title">只保留在本地</p>
                <p className="cs-muted cs-preview-card__text">优先级、重复、子任务、提醒、附件、自定义属性、别名与历史版本。</p>
                <button type="button" className="cs-btn cs-btn--text" onClick={showRules}>查看规则</button>
              </div>
            </div>
          </section>
        )}

        {online && (
          <section className="cs-section" aria-labelledby="cs-list-heading">
            <div className="cs-list-head">
              <h2 id="cs-list-heading" className="cs-section__title">
                条目状态 <span className="cs-section__count">{shown.length} 项</span>
              </h2>
              <label className="cs-select-wrap">
                <span className="cs-sr-only">筛选条目类型</span>
                <select
                  className="cs-select"
                  value={type}
                  onChange={(event) => {
                    setType(event.target.value as TypeFilter)
                    setVisibleCount(SYNC_ROW_PAGE_SIZE)
                  }}
                >
                  {TYPE_FILTERS.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
            </div>
            <div aria-label="同步状态筛选" className="cs-filters" role="group">
              {STATUS_FILTERS.map((value) => {
                const count = value === '全部' ? narrowed.length : narrowed.filter((row) => row.status === value).length
                return (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={status === value}
                    className="cs-filter-btn"
                    onClick={() => {
                      setStatus(value)
                      setVisibleCount(SYNC_ROW_PAGE_SIZE)
                    }}
                  >
                    {value}<span className="cs-filter-btn__count">{count}</span>
                  </button>
                )
              })}
            </div>
            <div className="cs-shell cs-list">
              {shown.length === 0 ? (
                <p className="cs-empty">没有符合此筛选的条目。</p>
              ) : status === '不同步' ? (
                groupExcluded(shown).map((group) => {
                  const rows = visibleShown.filter((row) => row.reason === group.reason)
                  if (rows.length === 0) return null
                  return (
                    <details key={group.reason} className="cs-group">
                      <summary>
                        {group.reason}
                        <span className="cs-group__count">
                          {rows.length === group.count
                            ? `${group.count} 项`
                            : `已显示 ${rows.length} / ${group.count} 项`}
                        </span>
                      </summary>
                      {rows.map(rowButton)}
                    </details>
                  )
                })
              ) : (
                visibleShown.map(rowButton)
              )}
              {remainingRows > 0 && (
                <div className="cs-list-more">
                  <button
                    type="button"
                    className="cs-btn cs-btn--secondary"
                    onClick={() => setVisibleCount((count) => count + SYNC_ROW_PAGE_SIZE)}
                  >
                    显示更多（已显示 {visibleShown.length} / {shown.length} 项，还有 {remainingRows} 项）
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </>
    )
  }

  function detailView(row: SyncRow): ReactNode {
    const receipt = row.receipt
    const issue = receipt?.issue
    const conflict = row.status === '需处理' && issue === 'conflict'
    const preview = receipt?.remotePreview
    const uploaded = receipt?.uploaded
    const mappedTopics = topicLine(uploaded)
    const hasSnapshot = Boolean(preview || uploaded)
    const canStop = Boolean(receipt && issue)
    return (
      <section className="cs-shell cs-panel">
        <div className="cs-panel__status-line">
          <StatusBadge status={row.status} />
          <span className="cs-muted">{row.reason}</span>
        </div>
        <h2 className="cs-panel__title">
          {conflict ? `本地和云端都修改了这${row.type === '笔记' ? '篇笔记' : '条待办'}` : row.title}
        </h2>
        <p className="cs-muted cs-panel__subtitle">
          {conflict
            ? '为避免覆盖，没有自动合并。两端内容都没有被修改。'
            : row.type === '笔记'
              ? `本地目录：${row.context}`
              : `日期：${row.context}`}
        </p>
        <div className="cs-compare">
          <div className="cs-shell cs-version">
            <h3 className="cs-version__title">本地版本</h3>
            <p className="cs-version__name">{row.title}</p>
            <p className="cs-version__excerpt cs-clamp">{row.bodyExcerpt || '没有内容摘要'}</p>
            <p className="cs-version__line">
              {row.topics.length > 0 ? `话题：${row.topics.join('、')}` : `位置：${row.context}`}
            </p>
          </div>
          <div className="cs-shell cs-version cs-version--cloud">
            <h3 className="cs-version__title">云端落点</h3>
            {conflict && (
              preview ? (
                <>
                  <p className="cs-version__name">{preview.title || '云端版本'}</p>
                  {preview.updatedAt && <p className="cs-version__line">云端修改时间：{dateTime(preview.updatedAt)}</p>}
                  <p className="cs-version__excerpt cs-clamp">{preview.bodyExcerpt || '云端副本没有正文摘要'}</p>
                  <p className="cs-version__line">
                    {row.type === '笔记' ? `云端目录：${preview.context}` : `云端日期：${preview.context}`}
                    {preview.topics.length > 0 ? ` · 话题：${preview.topics.join('、')}` : ''}
                  </p>
                </>
              ) : (
                <p className="cs-muted">云端版本已发生变化。为保护两端内容，没有自动合并。</p>
              )
            )}
            {!conflict && issue === 'missing' && (
              <p className="cs-muted">记录可能在网页版被删除或归档，本地内容仍在。</p>
            )}
            {!conflict && issue !== 'missing' && !receipt?.uploadedAt && !uploaded && (
              <p className="cs-muted">尚未上传，暂无实际云端落点。</p>
            )}
            {!conflict && uploaded && (
              <>
                {row.type === '笔记' ? (
                  <p className="cs-version__line">云端目录：{uploaded.context}</p>
                ) : (
                  <p className="cs-version__line">云端待办 · {uploaded.context}</p>
                )}
                {mappedTopics.length > 0 && (
                  <p className="cs-version__line">云端话题：{mappedTopics.join('、')}</p>
                )}
              </>
            )}
            {receipt?.remoteChanged && issue !== 'conflict' && receipt.uploadedAt && (
              <p className="cs-version__line">云端之后有修改，不会自动回写到本地。</p>
            )}
            {hasSnapshot && (
              <button type="button" className="cs-btn cs-btn--text" onClick={() => go('cloud')}>
                查看云端副本<SyncIcon name="external" size={15} />
              </button>
            )}
          </div>
        </div>
        <p className="cs-muted cs-detail__foot">
          上次同步：{receipt?.uploadedAt ? clock(receipt.uploadedAt) : '暂无'}。仅保留在本地：{row.localOnly.join('、')}。
        </p>
        <div className="cs-actions">
          {row.status === '需处理' && issue === 'conflict' && (
            <button
              type="button"
              className="cs-btn cs-btn--danger"
              disabled={running || busy}
              onClick={() => setDecision('overwrite')}
            >
              用本地版本覆盖云端
            </button>
          )}
          {row.status === '需处理' && issue === 'missing' && (
            <button
              type="button"
              className="cs-btn cs-btn--primary"
              disabled={running || busy}
              onClick={() => void submitAndMain(() => window.api.reuploadMissingSync(row.id))}
            >
              重新上传为新记录
            </button>
          )}
          {row.status === '需处理' && issue === 'failed' && receipt?.retryable !== false && (
            <button
              type="button"
              className="cs-btn cs-btn--primary"
              disabled={running || busy}
              onClick={() => void submitAndMain(() => window.api.retrySyncItem(row.id))}
            >
              重试此条
            </button>
          )}
          {canStop && row.status === '需处理' && (
            <>
              <button
                type="button"
                className="cs-btn cs-btn--secondary"
                disabled={running || busy}
                onClick={() => setDecision('stopItem')}
              >
                {conflict ? '保留云端，停止同步此条' : '停止同步此条'}
              </button>
              <button type="button" className="cs-btn cs-btn--text" onClick={() => go('main')}>稍后处理</button>
            </>
          )}
          {receipt?.stopped && (
            <button
              type="button"
              className="cs-btn cs-btn--primary"
              disabled={running || busy}
              onClick={() => void perform(() => window.api.pauseSyncItem(row.id, false))}
            >
              恢复同步
            </button>
          )}
        </div>
      </section>
    )
  }

  function rulesView(): ReactNode {
    const rules: Array<[string, string]> = [
      ['什么会上云？', '库内笔记和符合条件的待办。相同目录或话题优先归入已有位置；未匹配时新建。'],
      ['什么留在本地？', '历史版本、库外 Markdown、暂不支持的本地图片，以及优先级、提醒、别名等本地字段。已完成、已取消、过期或回收站中的待办不上传。'],
      ['云端修改或删除会怎样？', '不会回写本机。两边都改过时，需要手动选择；删除不传递到另一端。'],
      ['关闭窗口会怎样？', '不会取消本次任务。取消会在当前条目结束后停止，已上传内容继续保留。']
    ]
    return (
      <section className="cs-shell cs-panel">
        <h2 className="cs-rules__title">本地是主数据，云端是副本</h2>
        <dl className="cs-rules__list">
          {rules.map(([question, answer]) => (
            <div key={question} className="cs-rules__item">
              <dt>{question}</dt>
              <dd className="cs-muted">{answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    )
  }

  function devicesView(): ReactNode {
    const known = online || expired
    const statusText = online ? '已连接' : expired ? '已撤销或连接已失效' : '未连接'
    return (
      <section className="cs-shell cs-panel">
        <p className="cs-meta">云端设置 · 本机</p>
        <h2 className="cs-rules__title" style={{ marginTop: 8 }}>本地版设备</h2>
        {!known ? (
          <p className="cs-muted cs-device-note">还没有本地设备连接。</p>
        ) : (
          <div className="cs-device-row">
            <div>
              <p className="cs-device-row__name">{view.deviceName}</p>
              <p className="cs-muted cs-device-row__meta">
                {statusText}{view.accountLabel ? ` · ${view.accountLabel}` : ''} · {view.lastSyncAt ? `最近同步 ${dateTime(view.lastSyncAt)}` : '尚未同步'}
              </p>
            </div>
            <StatusBadge status={online ? '已同步' : '不同步'} />
          </div>
        )}
        <p className="cs-muted cs-device-note">
          这台设备可以上传和更新它之前上传的记录，不能删除云端内容，也不能访问其他云端功能。其他已连接设备请在未白云端「设置 → 已连接设备」中查看或撤销；撤销后设备不能继续同步，但不会删除云端已有副本。
        </p>
      </section>
    )
  }

  function cloudView(row: SyncRow): ReactNode {
    const snapshot = cloudSnapshot(row.receipt)
    if (!snapshot) {
      return (
        <section className="cs-shell cs-panel">
          <p className="cs-muted">暂无云端副本快照。</p>
          <button type="button" className="cs-btn cs-btn--text" onClick={() => go('detail')}>返回条目详情</button>
        </section>
      )
    }
    return (
      <section className="cs-shell cs-panel">
        <p className="cs-meta">{snapshot.label}</p>
        <h2 className="cs-panel__title">{snapshot.title}</h2>
        {snapshot.at && <p className="cs-meta cs-cloud-preview__meta">{snapshot.atLabel} {dateTime(snapshot.at)}</p>}
        <p className="cs-cloud-preview__copy">
          {snapshot.bodyExcerpt || '这条云端副本没有正文摘要。'}
          {snapshot.bodyTruncated ? '\n\n（仅显示快照摘要，完整内容请在网页版查看。）' : ''}
        </p>
        <p className="cs-muted cs-cloud-preview__meta">
          {row.type === '笔记' ? `云端目录：${snapshot.context}` : `云端日期：${snapshot.context}`}
          {snapshot.topicsText ? ` · 云端话题：${snapshot.topicsText}` : ''}
        </p>
      </section>
    )
  }

  function confirmationView(): ReactNode {
    if (!decision) return null
    const confirmations: Record<Decision, [string, string, string]> = {
      overwrite: [
        '确定用本地版本覆盖云端？',
        '云端的标题、正文、目录和话题将被替换。此操作不会改动本地版本。',
        '覆盖云端'
      ],
      stopItem: [
        '停止同步此条？',
        '本地内容和现有云端版本都会保留。以后不会自动上传这一条，可从条目详情恢复同步。',
        '停止同步'
      ],
      disconnect: [
        '断开云端连接？',
        `${pending + view.attention ? `还有 ${pending + view.attention} 项尚未上传或需处理。` : ''}断开后本机内容不会继续上传，已上传的云端内容也不会删除。`,
        '断开连接'
      ]
    }
    const [title, text, actionText] = confirmations[decision]
    return (
      <section aria-labelledby="cs-confirm-title" className="cs-shell cs-panel cs-panel--confirm">
        <h2 id="cs-confirm-title" className="cs-confirm__title">{title}</h2>
        <p className="cs-muted cs-panel__subtitle">{text}</p>
        <div className="cs-confirm__actions">
          <button type="button" className="cs-btn cs-btn--secondary" autoFocus onClick={() => setDecision(null)}>取消</button>
          <button type="button" className="cs-btn cs-btn--danger" disabled={busy} onClick={() => void completeDecision()}>{actionText}</button>
        </div>
      </section>
    )
  }

  let content: ReactNode
  if (decision) content = confirmationView()
  else if (page === 'main') content = mainView()
  else if (page === 'rules') content = rulesView()
  else if (page === 'devices') content = devicesView()
  else if (page === 'detail') content = selected ? detailView(selected) : mainView()
  else if (page === 'cloud' && selected) content = cloudView(selected)
  else content = mainView()

  return (
    <div className="cloud-sync-window" data-sync-window>
      <div className="cs-frame">
        <header className="cs-header">
          {page !== 'main' || decision ? (
            <button type="button" className="cs-icon-btn" aria-label="返回" onClick={goBack}>
              <SyncIcon name="back" />
            </button>
          ) : (
            <span className="cs-header__icon"><SyncIcon /></span>
          )}
          <h1 ref={headingRef} tabIndex={-1} id="cs-window-title" className="cs-header__title">
            {decision ? '确认操作' : PAGE_TITLES[page]}
          </h1>
          <span className="cs-header__meta">未白 / 云端同步</span>
          <button
            type="button"
            className="cs-icon-btn"
            aria-label="关闭同步窗口"
            onClick={() => window.api.closeSyncWindow()}
          >
            <SyncIcon name="close" />
          </button>
        </header>

        {page === 'main' && !decision && (
          <div className="cs-account-strip">
            <div className="cs-account-strip__left">
              <span className="cs-account-strip__icon">
                <SyncIcon name={online ? 'check' : 'device'} size={15} />
              </span>
              <span className="cs-account-strip__text">
                <strong>{connectionText(view.connection)}</strong>
                {online && view.accountLabel && <span className="cs-account-strip__email">{view.accountLabel}</span>}
              </span>
            </div>
            <span className="cs-account-strip__right">只从本机上传到云端</span>
          </div>
        )}

        <div ref={bodyRef} className="cs-body">
          {notice && (
            <div role="alert" className="cs-banner cs-banner--warning" style={{ marginTop: 0, marginBottom: 12 }}>
              <span className="cs-banner__text">
                <span className="cs-banner__icon"><SyncIcon name="info" /></span>
                <span>{notice}</span>
              </span>
            </div>
          )}
          {content}
        </div>

        <footer className="cs-footer">
          <span className="cs-footer__note">本地是主数据 · 云端是副本 · 删除不同步</span>
          {page === 'main' && !decision && (
            <div className="cs-footer__actions">
              <button type="button" className="cs-btn cs-btn--text" onClick={showRules}>同步规则</button>
              <button type="button" className="cs-btn cs-btn--text" onClick={() => go('devices')}>已连接设备</button>
              {online && (
                <button
                  type="button"
                  className="cs-btn cs-btn--text"
                  disabled={running || busy}
                  onClick={() => setDecision('disconnect')}
                >
                  断开连接
                </button>
              )}
            </div>
          )}
        </footer>
      </div>
    </div>
  )
}