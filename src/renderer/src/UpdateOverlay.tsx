import { useEffect, useRef, useState, type ReactElement } from 'react'
import dayjs from 'dayjs'
import type { UpdateRestartResult, UpdateState, UpdateStatus } from '../../shared/update'
import { UPDATE_RELEASES_URL } from '../../shared/update'
import { CheckIcon, ChevronLeftIcon, CloseIcon, UpdateIcon } from './icons'

interface UpdateOverlayProps {
  state: UpdateState | null
  onClose: () => void
  onCheck: () => Promise<unknown>
  onRetryDownload: () => Promise<unknown>
  onRestart: () => Promise<UpdateRestartResult>
}

type HeroTone = 'idle' | 'checking' | 'ok' | 'available' | 'download' | 'ready' | 'error'

interface HeroCopy {
  eyebrow: string
  title: string
  desc: string
  tone: HeroTone
}

function versionLabel(version: string | null): string {
  if (!version) return '—'
  return `v${version}`
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value >= 100 || unit === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`
}

function formatCheckedAt(timestamp: number | null): string {
  if (!timestamp) return '尚未检查'
  return dayjs(timestamp).format('MM-DD HH:mm')
}

function errorHeroCopy(state: UpdateState): { title: string; desc: string } {
  if (state.errorStage === 'download') {
    switch (state.errorKind) {
      case 'disk-full':
        return { title: '磁盘空间不足', desc: '清理磁盘空间后重新下载即可；当前版本不受影响。' }
      case 'permission':
        return { title: '无法写入更新目录', desc: '请检查更新目录权限或安全软件拦截后重试；当前版本不受影响。' }
      case 'busy':
        return { title: '更新文件被占用', desc: '请关闭占用更新目录的程序后重试；当前版本不受影响。' }
      case 'checksum':
        return { title: '更新包校验失败', desc: '下载内容与发布清单不一致，已停止使用。请重新下载。' }
      case 'timeout':
        return { title: '下载更新超时', desc: '连接长时间没有响应，已停止等待。当前版本不受影响，请检查网络后重试。' }
      case 'network':
        return { title: '下载连接中断', desc: '更新包尚未下载完成，当前版本不受影响。请检查网络后重试。' }
      case 'aborted':
        return { title: '下载已取消', desc: '更新包尚未下载完成，当前版本不受影响。需要时可重新开始。' }
      case 'invalid':
        return { title: '更新包无效', desc: '更新包大小或内容与发布清单不一致，已停止使用。请重新下载。' }
      default:
        return { title: '下载更新失败', desc: '更新包还没有下载完成，当前版本不受影响。请检查网络和磁盘空间后重试。' }
    }
  }
  switch (state.errorKind) {
    case 'network':
      return { title: '检查更新失败', desc: '暂时无法连接 GitHub，当前版本不受影响。请检查网络后重试。' }
    case 'timeout':
      return { title: '检查更新超时', desc: '连接 GitHub 长时间没有响应，当前版本不受影响。请稍后重试。' }
    case 'http':
      return { title: '检查更新失败', desc: 'GitHub 暂时无法提供版本信息，当前版本不受影响。请稍后再试。' }
    case 'invalid':
      return { title: '更新清单异常', desc: '收到的版本信息不符合预期，当前版本不受影响。请稍后重试或前往发布页查看。' }
    default:
      return { title: '检查更新失败', desc: '暂时无法获取最新版本信息，当前版本不受影响。请检查网络后重试。' }
  }
}

function heroFor(state: UpdateState): HeroCopy {
  switch (state.status) {
    case 'checking':
      return {
        eyebrow: 'CHECKING GITHUB',
        title: '正在检查更新…',
        desc: '正在读取 GitHub 上的最新发布信息。',
        tone: 'checking'
      }
    case 'up-to-date':
      return {
        eyebrow: 'UP TO DATE',
        title: '已是最新版本',
        desc: `未白 ${versionLabel(state.currentVersion)} 已是最新正式版。`,
        tone: 'ok'
      }
    case 'available':
      return {
        eyebrow: 'UPDATE AVAILABLE',
        title: `发现新版本 ${versionLabel(state.latestVersion)}`,
        desc:
          state.installMode === 'portable'
            ? '新版本已经发布，可以下载并在校验完成后重启更新。'
            : (state.installHint ?? '当前运行方式不会在应用内安装更新，请前往 GitHub Releases 下载。'),
        tone: 'available'
      }
    case 'downloading':
      return {
        eyebrow: 'DOWNLOADING',
        title: `正在下载 ${versionLabel(state.latestVersion)}`,
        desc: '更新会在后台下载并自动校验，期间可以继续使用未白。',
        tone: 'download'
      }
    case 'ready':
      return {
        eyebrow: 'READY TO RESTART',
        title: `${versionLabel(state.latestVersion)} 已准备好`,
        desc: '重启未白即可完成更新。待办、笔记和设置都会保留。',
        tone: 'ready'
      }
    case 'installing':
      return {
        eyebrow: 'RESTARTING',
        title: '正在准备重启…',
        desc: '未白即将退出，替换程序后会自动重新打开。',
        tone: 'ready'
      }
    case 'error': {
      const copy = errorHeroCopy(state)
      return {
        eyebrow: state.errorStage === 'download' ? 'DOWNLOAD FAILED' : 'CHECK FAILED',
        title: copy.title,
        desc: copy.desc,
        tone: 'error'
      }
    }
    case 'idle':
    default:
      return {
        eyebrow: 'CURRENT VERSION',
        title: `未白 ${versionLabel(state.currentVersion)}`,
        desc: '从 GitHub Releases 检查新版本。发现新版本后由你确认再下载；更新包校验通过并再次确认后才替换程序。',
        tone: 'idle'
      }
  }
}

function HeroMark({ tone, status }: { tone: HeroTone; status: UpdateStatus }): ReactElement {
  if (tone === 'checking' || tone === 'download' || status === 'installing') {
    return <span className="update-spinner" aria-hidden="true" />
  }
  if (tone === 'ok' || tone === 'ready') return <CheckIcon />
  if (tone === 'error') return <span className="update-hero__bang">!</span>
  return <UpdateIcon />
}

export default function UpdateOverlay({
  state,
  onClose,
  onCheck,
  onRetryDownload,
  onRestart
}: UpdateOverlayProps) {
  const pageRef = useRef<HTMLElement>(null)
  const [busy, setBusy] = useState<'check' | 'download' | 'restart' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    pageRef.current?.focus()
  }, [])

  useEffect(() => {
    setActionError(null)
    setBusy(null)
  }, [state?.status, state?.errorStage])

  if (!state) {
    return (
      <section
        ref={pageRef}
        className="mcp-page update-page"
        role="dialog"
        aria-modal="true"
        aria-label="应用更新"
        tabIndex={-1}
      >
        <header className="mcp-page__header">
          <button type="button" className="mcp-header-btn" aria-label="返回" onClick={onClose}>
            <ChevronLeftIcon />
          </button>
          <div className="mcp-page__titles">
            <span className="mcp-page__eyebrow">ABOUT WEIBAI</span>
            <span className="mcp-page__heading">应用更新</span>
          </div>
          <button type="button" className="mcp-header-btn" aria-label="关闭" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>
        <div className="mcp-page__body">
          <p className="guide-step__desc">正在读取版本信息…</p>
        </div>
      </section>
    )
  }

  const hero = heroFor(state)
  const portable = state.installMode === 'portable'
  const progress = Math.min(100, Math.max(0, state.progress ?? 0))
  const githubUrl = state.releaseUrl ?? UPDATE_RELEASES_URL
  const justUpdated =
    state.justUpdatedFrom !== null && state.justUpdatedFrom !== state.currentVersion

  const runCheck = async (): Promise<void> => {
    setBusy('check')
    setActionError(null)
    try {
      await onCheck()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '检查更新失败，请稍后重试')
      setBusy(null)
    }
  }

  const runRetryDownload = async (): Promise<void> => {
    setBusy('download')
    setActionError(null)
    try {
      await onRetryDownload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '下载更新失败，请稍后重试')
      setBusy(null)
    }
  }

  const runRestart = async (): Promise<void> => {
    setBusy('restart')
    setActionError(null)
    try {
      const result = await onRestart()
      if (!result.ok) {
        setActionError(result.message ?? '无法准备更新，请稍后重试')
        setBusy(null)
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : '无法准备更新，请稍后重试')
      setBusy(null)
    }
  }

  return (
    <section
      ref={pageRef}
      className="mcp-page update-page"
      role="dialog"
      aria-modal="true"
      aria-label="应用更新"
      tabIndex={-1}
    >
      <header className="mcp-page__header">
        <button type="button" className="mcp-header-btn" aria-label="返回" onClick={onClose}>
          <ChevronLeftIcon />
        </button>
        <div className="mcp-page__titles">
          <span className="mcp-page__eyebrow">ABOUT WEIBAI</span>
          <span className="mcp-page__heading">应用更新</span>
        </div>
        <button type="button" className="mcp-header-btn" aria-label="关闭" onClick={onClose}>
          <CloseIcon />
        </button>
      </header>

      <div className="mcp-page__body update-page__body">
        {justUpdated && (
          <div className="update-done" role="status">
            <span className="update-done__mark" aria-hidden="true">
              <CheckIcon />
            </span>
            <div>
              <strong>更新完成</strong>
              <p>
                已从 {versionLabel(state.justUpdatedFrom)} 更新到 {versionLabel(state.currentVersion)}
              </p>
            </div>
          </div>
        )}

        <section className={`update-hero update-hero--${hero.tone}`} aria-live="polite">
          <span className="update-hero__mark" aria-hidden="true">
            <HeroMark tone={hero.tone} status={state.status} />
          </span>
          <div className="update-hero__copy">
            <span className="update-hero__eyebrow">{hero.eyebrow}</span>
            <h2>{hero.title}</h2>
            <p>{hero.desc}</p>
          </div>
        </section>

        {state.status === 'downloading' && (
          <div className="update-progress">
            <div className="update-progress__meta">
              <span>正在下载更新包</span>
              <strong>{Math.round(progress)}%</strong>
            </div>
            <div
              className="update-progress__track"
              role="progressbar"
              aria-label="更新下载进度"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <i style={{ width: `${progress}%` }} />
            </div>
            <div className="update-progress__bytes">
              <span>
                {formatBytes(state.downloadedBytes)} / {formatBytes(state.assetSize)}
              </span>
              <span>{state.assetName ?? 'Weibai-portable.exe'}</span>
            </div>
          </div>
        )}

        {state.status === 'error' && state.error && (
          <p className="guide-alert guide-alert--error" role="alert">
            {state.error}
          </p>
        )}

        {actionError && (
          <p className="guide-alert guide-alert--error" role="alert">
            {actionError}
          </p>
        )}

        {state.releaseNotes && state.latestVersion && state.status !== 'idle' && state.status !== 'checking' && (
          <section className="update-notes">
            <div className="update-notes__head">
              <span>RELEASE NOTES</span>
              <strong>{versionLabel(state.latestVersion)} 更新内容</strong>
            </div>
            <div className="update-notes__body">{state.releaseNotes}</div>
          </section>
        )}

        {state.status === 'idle' || state.status === 'up-to-date' ? (
          <button
            type="button"
            className="primary-wide"
            disabled={busy === 'check'}
            onClick={() => void runCheck()}
          >
            {busy === 'check' ? '正在检查…' : state.status === 'up-to-date' ? '重新检查' : '检查更新'}
          </button>
        ) : null}

        {state.status === 'error' && state.errorStage === 'download' ? (
          <button
            type="button"
            className="primary-wide"
            disabled={busy === 'download'}
            onClick={() => void runRetryDownload()}
          >
            {busy === 'download' ? '正在重试…' : '重试下载'}
          </button>
        ) : null}

        {state.status === 'error' && state.errorStage !== 'download' ? (
          <button
            type="button"
            className="primary-wide"
            disabled={busy === 'check'}
            onClick={() => void runCheck()}
          >
            {busy === 'check' ? '正在重试…' : '重试检查'}
          </button>
        ) : null}

        {state.status === 'available' && portable ? (
          <button
            type="button"
            className="primary-wide"
            disabled={busy === 'download'}
            onClick={() => void runRetryDownload()}
          >
            {busy === 'download' ? '正在开始…' : '下载更新'}
          </button>
        ) : null}

        {state.status === 'available' && !portable ? (
          <a
            className="primary-wide update-link-button"
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
          >
            在 GitHub 查看新版
          </a>
        ) : null}

        {state.status === 'ready' && (
          <>
            <button
              type="button"
              className="primary-wide"
              disabled={busy === 'restart'}
              onClick={() => void runRestart()}
            >
              {busy === 'restart' ? '正在准备…' : '重启并更新'}
            </button>
            <button type="button" className="secondary-wide" onClick={onClose}>
              稍后
            </button>
          </>
        )}

        {state.status === 'downloading' && (
          <button type="button" className="secondary-wide" onClick={onClose}>
            后台下载，稍后
          </button>
        )}

        {state.status === 'installing' && (
          <button type="button" className="primary-wide" disabled>
            正在重启…
          </button>
        )}

        {state.status === 'checking' && (
          <button type="button" className="primary-wide" disabled>
            正在检查…
          </button>
        )}

        <p className="update-wait-note">
          {portable
            ? '未白会在启动后自动检查，并每 6 小时检查一次；下载更新与重启替换都需要你确认。'
            : state.installMode === 'development'
              ? '当前是开发模式，只检查版本信息，不会自动替换程序。'
              : '当前运行方式不支持应用内替换程序，请从 GitHub Releases 手动下载新版。'}
        </p>

        {state.status !== 'ready' && state.status !== 'installing' && (
          <a className="update-github-link" href={githubUrl} target="_blank" rel="noreferrer">
            在 GitHub 查看发布页
          </a>
        )}

        <dl className="connection-facts update-facts">
          <div className="fact-row">
            <dt>当前版本</dt>
            <dd>{versionLabel(state.currentVersion)}</dd>
          </div>
          <div className="fact-row">
            <dt>最新版本</dt>
            <dd>{versionLabel(state.latestVersion)}</dd>
          </div>
          <div className="fact-row">
            <dt>更新来源</dt>
            <dd>GitHub · dwinidk/weibai-local</dd>
          </div>
          <div className="fact-row">
            <dt>最近检查</dt>
            <dd>{formatCheckedAt(state.checkedAt)}</dd>
          </div>
          {state.assetSize && (
            <div className="fact-row">
              <dt>更新包大小</dt>
              <dd>{formatBytes(state.assetSize)}</dd>
            </div>
          )}
        </dl>

        <p className="update-footnote">
          更新包只从 GitHub Releases 下载，并通过 SHA-256 校验；不会上传你的待办、笔记或设置。
        </p>
      </div>
    </section>
  )
}