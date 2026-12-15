import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  activityText,
  formatActivityTime,
  relativeSyncLabel
} from '../../shared/mcp-presentation'
import type {
  McpConfigPreview,
  McpState,
  McpTransport
} from '../../shared/types'
import { CheckIcon, ChevronLeftIcon, CloseIcon } from './icons'

export type McpView = 'guide' | 'detail'

interface McpOverlayProps {
  view: McpView
  state: McpState | null
  now: number
  onClose: () => void
  onRetry: () => Promise<void>
  onReset: () => Promise<void>
  onBeginWaiting: () => Promise<void>
}

interface PageFrameProps {
  eyebrow: string
  title: string
  onBack: () => void
  onClose: () => void
  children: ReactNode
  label: string
}

function PageFrame({
  eyebrow,
  title,
  onBack,
  onClose,
  children,
  label
}: PageFrameProps) {
  const pageRef = useRef<HTMLElement>(null)

  useEffect(() => {
    pageRef.current?.focus()
  }, [])

  return (
    <section
      ref={pageRef}
      className="mcp-page"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
    >
      <header className="mcp-page__header">
        <button type="button" className="mcp-header-btn" aria-label="返回" onClick={onBack}>
          <ChevronLeftIcon />
        </button>
        <div className="mcp-page__titles">
          <span className="mcp-page__eyebrow">{eyebrow}</span>
          <span className="mcp-page__heading">{title}</span>
        </div>
        <button type="button" className="mcp-header-btn" aria-label="关闭" onClick={onClose}>
          <CloseIcon />
        </button>
      </header>
      {children}
    </section>
  )
}

function MethodCard({
  transport,
  active,
  onSelect,
  preview,
  previewError
}: {
  transport: McpTransport
  active: boolean
  onSelect: () => void
  preview: McpConfigPreview | undefined
  previewError: string | null
}) {
  const isHttp = transport === 'http'
  return (
    <button
      type="button"
      className={`method-card${active ? ' is-active' : ''}`}
      onClick={onSelect}
      aria-pressed={active}
    >
      <span className="method-card__radio" aria-hidden="true" />
      <span className="method-card__body">
        <span className="method-card__head">
          <span className="method-card__name">{isHttp ? 'HTTP 接入' : 'STDIO 接入'}</span>
          {isHttp && <span className="method-card__badge">推荐</span>}
        </span>
        <span className="method-card__desc">
          {isHttp
            ? '适合支持远程 MCP 的客户端，直连未白本机服务。'
            : '适合本地进程启动的客户端，通过桥接进程访问同一服务。'}
        </span>
        <code className="method-card__code">
          {preview?.displayAddress ?? (previewError ? '配置暂不可用' : '正在生成配置…')}
        </code>
      </span>
    </button>
  )
}

function Guide({
  state,
  onClose,
  onBeginWaiting
}: {
  state: McpState | null
  onClose: () => void
  onBeginWaiting: () => Promise<void>
}) {
  const [step, setStep] = useState(1)
  const [method, setMethod] = useState<McpTransport>('http')
  const [previews, setPreviews] = useState<Partial<Record<McpTransport, McpConfigPreview>>>({})
  const [previewErrors, setPreviewErrors] = useState<
    Partial<Record<McpTransport, string>>
  >({})
  const [copying, setCopying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [advancing, setAdvancing] = useState(false)
  const [advanceError, setAdvanceError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [waitError, setWaitError] = useState<string | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [step])

  useEffect(() => {
    if (!state?.port) {
      setPreviews({})
      setPreviewErrors({})
      return
    }
    let active = true
    // 两种接入方式独立获取，避免一条失败连带隐藏另一条可用配置。
    const load = async (transport: McpTransport): Promise<void> => {
      let message: string | null = null
      try {
        const result = await window.api.getMcpConfigPreview(transport)
        if (active && result.ok) {
          const preview = result.preview
          setPreviews((prev) => ({ ...prev, [transport]: preview }))
          setPreviewErrors((prev) => {
            if (prev[transport] === undefined) return prev
            const next = { ...prev }
            delete next[transport]
            return next
          })
          return
        }
        if (!result.ok) message = result.message
      } catch (err) {
        message = err instanceof Error ? err.message : '配置读取失败'
      }
      if (!active || message === null) return
      setPreviews((prev) => {
        if (prev[transport] === undefined) return prev
        const next = { ...prev }
        delete next[transport]
        return next
      })
      setPreviewErrors((prev) => ({ ...prev, [transport]: message }))
    }
    void load('http')
    void load('stdio')
    return () => {
      active = false
    }
  }, [state?.port])

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  const selectedPreview = previews[method]
  const selectedError = previewErrors[method] ?? null
  const methodLabel = method === 'http' ? 'HTTP' : 'STDIO'
  const connected = state?.status === 'connected'
  const serviceReady = Boolean(state?.port) && state?.status !== 'error'

  const selectMethod = (next: McpTransport): void => {
    setMethod(next)
    setCopyError(null)
    setCopied(false)
    if (copyTimer.current) clearTimeout(copyTimer.current)
  }

  const copyConfig = async (advance: boolean): Promise<void> => {
    setCopying(true)
    setCopyError(null)
    try {
      const result = await window.api.copyMcpConfig(method)
      if (!result.ok) {
        setCopyError(result.message)
        return
      }
      if (advance) {
        setStep(2)
        return
      }
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1800)
    } catch (err) {
      setCopyError(err instanceof Error ? err.message : '复制失败，请重试')
    } finally {
      setCopying(false)
    }
  }

  const continueToWait = async (): Promise<void> => {
    setAdvancing(true)
    setAdvanceError(null)
    try {
      if (!connected) await onBeginWaiting()
      setStep(3)
    } catch (err) {
      setAdvanceError(err instanceof Error ? err.message : '无法进入等待状态')
    } finally {
      setAdvancing(false)
    }
  }

  const retryService = async (): Promise<void> => {
    setRetrying(true)
    setWaitError(null)
    try {
      await window.api.retryMcp()
      await onBeginWaiting()
    } catch (err) {
      setWaitError(err instanceof Error ? err.message : '重试失败，请稍后再试')
    } finally {
      setRetrying(false)
    }
  }

  const back = (): void => {
    if (step === 1) {
      onClose()
      return
    }
    setAdvanceError(null)
    setWaitError(null)
    setStep(step - 1)
  }

  return (
    <PageFrame
      eyebrow="CONNECT AI"
      title="接入 AI 助手"
      onBack={back}
      onClose={onClose}
      label="接入 AI 助手"
    >
      <div className="guide-progress" aria-hidden="true">
        {[1, 2, 3].map((index) => (
          <span
            key={index}
            className={`guide-progress__seg${step >= index ? ' is-active' : ''}`}
          />
        ))}
      </div>

      <div className="mcp-page__body">
        {step === 1 && (
          <div className="guide-step">
            <span className="guide-step__eyebrow">STEP 01 · 选择方式</span>
            <h2 className="guide-step__title" tabIndex={-1} ref={titleRef}>
              让 AI 接入未白
            </h2>
            <p className="guide-step__desc">
              选择 AI 客户端的接入方式，配置会自动生成；密钥只写入本机剪贴板。
            </p>
            {state?.hasEverConnected && (
              <p className="guide-step__aux">当前已接入，可重新选择方式并复制最新配置。</p>
            )}

            <div className="method-list">
              <MethodCard
                transport="http"
                active={method === 'http'}
                onSelect={() => selectMethod('http')}
                preview={previews.http}
                previewError={previewErrors.http ?? null}
              />
              <MethodCard
                transport="stdio"
                active={method === 'stdio'}
                onSelect={() => selectMethod('stdio')}
                preview={previews.stdio}
                previewError={previewErrors.stdio ?? null}
              />
            </div>

            {state?.status === 'error' && (
              <p className="guide-alert guide-alert--error">
                本地服务当前未就绪，请先在连接详情中重试。
              </p>
            )}
            {copyError && <p className="guide-alert guide-alert--error">{copyError}</p>}

            <button
              type="button"
              className="primary-wide"
              disabled={!serviceReady || copying}
              onClick={() => void copyConfig(true)}
            >
              {copying ? '正在复制…' : '复制配置并继续'}
            </button>

            <p className="guide-footnote">
              密钥只在本机生成，不会上传，也不会写入日志或界面。
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="guide-step">
            <span className="guide-step__eyebrow">STEP 02 · 粘贴配置</span>
            <h2 className="guide-step__title" tabIndex={-1} ref={titleRef}>
              粘贴到 AI 客户端
            </h2>
            <p className="guide-step__desc">
              打开 AI 客户端的 MCP 设置，粘贴刚才复制的配置，然后保存。
            </p>

            <div className="config-preview">
              <div className="config-preview__head">
                <span>配置预览</span>
                <span className="config-preview__badge">{methodLabel}</span>
              </div>
              <pre className="config-code">
                {selectedPreview?.displayPreview ??
                  (selectedError ?? '正在读取配置…')}
              </pre>
            </div>

            {copyError && <p className="guide-alert guide-alert--error">{copyError}</p>}

            <button
              type="button"
              className={`secondary-wide${copied ? ' is-copied' : ''}`}
              disabled={copying}
              onClick={() => void copyConfig(false)}
            >
              {copied ? (
                <>
                  <CheckIcon />
                  已复制完整配置
                </>
              ) : copying ? (
                '正在复制…'
              ) : (
                '复制配置'
              )}
            </button>

            <div className="guide-note">
              <span className="guide-note__mark" aria-hidden="true">
                !
              </span>
              <p>预览中的密钥已隐藏。完整配置只会在复制时由主进程写入剪贴板。</p>
            </div>

            {advanceError && <p className="guide-alert guide-alert--error">{advanceError}</p>}

            <button
              type="button"
              className="primary-wide"
              disabled={advancing}
              onClick={() => void continueToWait()}
            >
              {advancing ? '正在准备…' : '我已完成配置'}
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="guide-step guide-step--center">
            {connected ? (
              <>
                <div className="connection-check" aria-hidden="true">
                  <CheckIcon />
                </div>
                <span className="guide-step__eyebrow">STEP 03 · 连接成功</span>
                <h2 className="guide-step__title" tabIndex={-1} ref={titleRef}>
                  接入成功
                </h2>
                <p className="guide-step__desc">
                  AI 客户端已连接。之后每次操作都会出现在连接详情里。
                </p>
                <button type="button" className="primary-wide" onClick={onClose}>
                  完成
                </button>
              </>
            ) : state?.status === 'error' ? (
              <>
                <div className="connection-error" aria-hidden="true">
                  !
                </div>
                <span className="guide-step__eyebrow">STEP 03 · 服务异常</span>
                <h2 className="guide-step__title" tabIndex={-1} ref={titleRef}>
                  本地服务未就绪
                </h2>
                <p className="guide-step__desc">
                  {state.error?.message ?? '本地服务暂时不可用，请重新尝试。'}
                </p>
                {waitError && <p className="guide-alert guide-alert--error">{waitError}</p>}
                <button
                  type="button"
                  className="primary-wide"
                  disabled={retrying}
                  onClick={() => void retryService()}
                >
                  {retrying ? '正在重试…' : '重新尝试连接'}
                </button>
              </>
            ) : (
              <>
                <div className="connection-wait" aria-hidden="true">
                  <span className="connection-wait__ring" />
                  <span className="connection-wait__ring connection-wait__ring--delay" />
                  <span className="connection-wait__core" />
                </div>
                <span className="guide-step__eyebrow">STEP 03 · 等待连接</span>
                <h2 className="guide-step__title" tabIndex={-1} ref={titleRef}>
                  等待 AI 连接…
                </h2>
                <p className="guide-step__desc">
                  在 AI 客户端里发起一次对话，或让它读取今天的待办。
                </p>
                <p className="guide-footnote">关闭此页不会中断等待，可在底栏查看状态。</p>
              </>
            )}
          </div>
        )}
      </div>
    </PageFrame>
  )
}

function Details({
  state,
  now,
  onClose,
  onRetry,
  onReset
}: {
  state: McpState | null
  now: number
  onClose: () => void
  onRetry: () => Promise<void>
  onReset: () => Promise<void>
}) {
  const [retrying, setRetrying] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const retry = async (): Promise<void> => {
    setRetrying(true)
    setActionError(null)
    try {
      await onRetry()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '重试失败，请稍后再试')
    } finally {
      setRetrying(false)
    }
  }

  const reset = async (): Promise<void> => {
    setResetting(true)
    setActionError(null)
    try {
      await onReset()
      setNotice('接入密钥已重置，旧配置已失效')
      setConfirmReset(false)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '重置失败，请稍后再试')
    } finally {
      setResetting(false)
    }
  }

  if (!state) {
    return (
      <PageFrame
        eyebrow="LOCAL SERVICE"
        title="连接详情"
        onBack={onClose}
        onClose={onClose}
        label="连接详情"
      >
        <div className="mcp-page__body">
          <p className="guide-step__desc">正在读取服务状态…</p>
        </div>
      </PageFrame>
    )
  }

  const statusTitle: Record<McpState['status'], string> = {
    ready: 'MCP 已就绪',
    waiting: 'MCP 等待连接',
    connected: 'MCP 已连接',
    error: '服务未就绪'
  }
  const statusDesc =
    state.status === 'error'
      ? (state.error?.message ?? '本地服务暂时不可用，请重试。')
      : state.status === 'waiting'
        ? '在 AI 客户端中完成一次调用后连接'
        : state.status === 'connected'
          ? '本机 AI 客户端已接入'
          : '服务随未白自动运行'

  return (
    <PageFrame
      eyebrow="LOCAL SERVICE"
      title="连接详情"
      onBack={onClose}
      onClose={onClose}
      label="连接详情"
    >
      <div className="mcp-page__body">
        <section className={`service-hero service-hero--${state.status}`}>
          <span className="service-hero__dot" aria-hidden="true" />
          <div className="service-hero__copy">
            <h2>{statusTitle[state.status]}</h2>
            <p>{statusDesc}</p>
          </div>
        </section>

        {state.status === 'error' && (
          <button
            type="button"
            className="retry-button"
            disabled={retrying}
            onClick={() => void retry()}
          >
            {retrying ? '正在重试…' : '重试启动服务'}
          </button>
        )}

        <dl className="connection-facts">
          <div className="fact-row">
            <dt>监听地址</dt>
            <dd>{state.port ? `127.0.0.1:${state.port}` : '未运行'}</dd>
          </div>
          <div className="fact-row">
            <dt>访问范围</dt>
            <dd>仅本机</dd>
          </div>
          <div className="fact-row">
            <dt>最近同步</dt>
            <dd>{relativeSyncLabel(state.lastSyncAt, now)}</dd>
          </div>
          <div className="fact-row">
            <dt>运行方式</dt>
            <dd>随应用启动与退出</dd>
          </div>
        </dl>

        <section className="activities">
          <div className="activities__head">
            <span>最近调用</span>
            <span className="activities__count">{state.activities.length}</span>
          </div>
          {state.activities.length > 0 ? (
            <ul className="activity-list">
              {state.activities.map((activity, index) => (
                <li
                  key={`${activity.at}-${activity.action}-${index}`}
                  className="activity-row"
                >
                  <span className="activity-row__time">
                    {formatActivityTime(activity.at, now)}
                  </span>
                  <span className="activity-row__text">{activityText(activity)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="activities__empty">暂无调用记录</p>
          )}
        </section>

        {notice && (
          <p className="reset-notice" role="status">
            {notice}
          </p>
        )}
        {actionError && <p className="guide-alert guide-alert--error">{actionError}</p>}

        <div className={`reset-key${confirmReset ? ' is-confirming' : ''}`}>
          {confirmReset ? (
            <>
              <p className="reset-confirm__text">
                旧配置将立即失效，确定重置接入密钥？
              </p>
              <div className="reset-confirm__actions">
                <button
                  type="button"
                  className="reset-button reset-button--quiet"
                  disabled={resetting}
                  onClick={() => setConfirmReset(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="reset-button reset-button--danger"
                  disabled={resetting}
                  onClick={() => void reset()}
                >
                  {resetting ? '正在重置…' : '确认重置'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="reset-key__copy">
                <span>接入密钥</span>
                <p>重置后旧配置立即失效，AI 客户端需重新接入。</p>
              </div>
              <button
                type="button"
                className="reset-button"
                onClick={() => {
                  setNotice(null)
                  setConfirmReset(true)
                }}
              >
                重置
              </button>
            </>
          )}
        </div>
      </div>
    </PageFrame>
  )
}

export default function McpOverlay({
  view,
  state,
  now,
  onClose,
  onRetry,
  onReset,
  onBeginWaiting
}: McpOverlayProps) {
  if (view === 'guide') {
    return (
      <Guide
        state={state}
        onClose={onClose}
        onBeginWaiting={onBeginWaiting}
      />
    )
  }
  return (
    <Details
      state={state}
      now={now}
      onClose={onClose}
      onRetry={onRetry}
      onReset={onReset}
    />
  )
}