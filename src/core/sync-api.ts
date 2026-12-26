/** 未白云端同步 API 的纯客户端：不依赖 Electron，可注入 fetch 做离线测试。 */

export type SyncFetch = (input: string, init?: RequestInit) => Promise<Response>

export interface SyncDeviceInfo {
  id: string
  name: string
  platform: string
  status: 'active' | 'revoked' | string
  scopes: string[]
  created_at?: number
  last_seen_at?: number | null
  last_sync_at?: number | null
  revoked_at?: number | null
}

export interface SyncAccountInfo {
  id: string
  label: string
}

export interface PairStartResponse {
  request_id: string
  poll_token: string
  user_code: string
  verification_uri: string
  expires_at: number
  expires_in?: number
}

export interface PairPollPending {
  status: 'pending' | 'expired' | 'consumed' | 'denied' | 'cancelled'
}

export interface PairPollApproved {
  status: 'approved'
  token: string
  token_type: 'Bearer' | string
  device: SyncDeviceInfo
  account: SyncAccountInfo
  scopes: string[]
}

export type PairPollResponse = PairPollPending | PairPollApproved

export interface SyncMeResponse {
  ok: true
  device: SyncDeviceInfo
  account: SyncAccountInfo
  scopes: string[]
}

export interface SyncConflictBody {
  code: string
  message: string
  remote_hash?: string
  remote_updated_at?: number
}

export interface SyncCanonical {
  folder?: string
  topics?: string[]
  topic_mapping?: Record<string, string>
}

export type SyncUpsertAction =
  | 'created'
  | 'updated'
  | 'unchanged'
  | 'conflict'
  | 'remote_missing'

export interface SyncUpsertResponse {
  ok: true
  action: SyncUpsertAction
  entity: 'note' | 'event' | 'task' | string
  local_id: string
  remote_id: string
  remote_hash: string
  remote_updated_at: number
  remote_changed: boolean
  conflict: SyncConflictBody | null
  canonical?: SyncCanonical
  repaired?: boolean
  adopted?: boolean
  remote_preview?: Record<string, unknown>
}

export interface SyncRunCounts {
  created: number
  updated: number
  unchanged: number
  conflict: number
  remote_missing: number
  skipped: number
  failed: number
}

export interface SyncRunPayload {
  status: 'completed' | 'partial' | 'failed' | 'cancelled'
  started_at_ms: number
  finished_at_ms: number
  client_version: string
  counts: SyncRunCounts
}

export interface SyncRunResponse {
  ok: true
  run_id: string
  last_sync_at: number
  counts: SyncRunCounts
  status: SyncRunPayload['status']
}

export class SyncApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryable: boolean
  readonly authExpired: boolean
  readonly network: boolean

  constructor(
    code: string,
    message: string,
    status = 0,
    options: { retryable?: boolean; network?: boolean } = {}
  ) {
    super(message)
    this.name = 'SyncApiError'
    this.code = code
    this.status = status
    // 网关/服务整体不可用与断网同属全局中断：本地停止继续发队列，不给剩余条目制造假失败。
    this.network = options.network === true || status === 502 || status === 503 || status === 504
    this.authExpired = status === 401 || code === 'sync_unauthorized' || code === 'sync_token_revoked'
    this.retryable =
      options.retryable === true ||
      options.network === true ||
      status === 408 ||
      status === 425 ||
      status === 429 ||
      status >= 500
  }
}

/** 生产只允许 HTTPS；本机回环地址在开发环境可使用 HTTP。 */
export function normalizeSyncBaseUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new Error('云端同步地址格式无效')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('云端同步地址必须使用 HTTPS')
  }
  const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]' || url.hostname === '::1'
  if (url.protocol === 'http:' && !loopback) {
    throw new Error('云端同步地址必须使用 HTTPS（仅本机开发地址可用 HTTP）')
  }
  if (url.username || url.password) throw new Error('云端同步地址不能包含账号密码')
  const path = url.pathname.replace(/\/+$/, '')
  return `${url.origin}${path === '/' ? '' : path}`
}

export class SyncApiClient {
  private readonly baseUrl: string

  constructor(
    rawBaseUrl: string,
    private readonly fetchImpl: SyncFetch,
    private readonly timeoutMs = 20_000
  ) {
    this.baseUrl = normalizeSyncBaseUrl(rawBaseUrl)
  }

  pairStart(input: { install_id: string; device_name: string; platform: string }): Promise<PairStartResponse> {
    return this.request<PairStartResponse>('POST', '/api/sync/pair/start', input)
  }

  pairPoll(requestId: string, pollToken: string): Promise<PairPollResponse> {
    return this.request<PairPollResponse>('POST', '/api/sync/pair/poll', {
      request_id: requestId,
      poll_token: pollToken
    })
  }

  pairCancel(requestId: string, pollToken: string): Promise<{ ok: boolean; status: string }> {
    return this.request<{ ok: boolean; status: string }>('POST', '/api/sync/pair/cancel', {
      request_id: requestId,
      poll_token: pollToken
    })
  }

  getMe(token: string): Promise<SyncMeResponse> {
    return this.request<SyncMeResponse>('GET', '/api/sync/me', undefined, token)
  }

  disconnect(token: string): Promise<{ ok: boolean; disconnected: boolean; already_revoked?: boolean }> {
    return this.request('POST', '/api/sync/disconnect', undefined, token)
  }

  upsertNote(token: string, payload: Record<string, unknown>): Promise<SyncUpsertResponse> {
    return this.request<SyncUpsertResponse>('POST', '/api/sync/notes/upsert', payload, token)
  }

  upsertTodo(token: string, payload: Record<string, unknown>): Promise<SyncUpsertResponse> {
    return this.request<SyncUpsertResponse>('POST', '/api/sync/todos/upsert', payload, token)
  }

  recordRun(token: string, payload: SyncRunPayload): Promise<SyncRunResponse> {
    return this.request<SyncRunResponse>('POST', '/api/sync/runs', payload, token)
  }

  private async request<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
    token?: string
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (token) headers.Authorization = `Bearer ${token}`
    let response: Response
    try {
      const init: RequestInit = { method, headers }
      if (body !== undefined) init.body = JSON.stringify(body)
      if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        init.signal = AbortSignal.timeout(this.timeoutMs)
      }
      response = await this.fetchImpl(`${this.baseUrl}${path}`, init)
    } catch (err) {
      const name = err instanceof Error ? err.name : ''
      const message =
        name === 'TimeoutError' || name === 'AbortError'
          ? '云端响应超时，请检查网络后重试。'
          : '无法连接云端，请检查网络后重试。'
      throw new SyncApiError('network_error', message, 0, { network: true, retryable: true })
    }

    let data: unknown = null
    const text = await response.text().catch(() => '')
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        if (response.ok) {
          throw new SyncApiError('invalid_response', '云端返回了无法识别的响应。', response.status, {
            retryable: true
          })
        }
      }
    }
    if (!response.ok) {
      const record = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
      const rawError = record.error
      const errorRecord =
        typeof rawError === 'object' && rawError !== null ? (rawError as Record<string, unknown>) : {}
      const code = typeof errorRecord.code === 'string' ? errorRecord.code : `http_${response.status}`
      const message =
        typeof errorRecord.message === 'string' && errorRecord.message.trim()
          ? errorRecord.message.trim()
          : `云端请求失败（HTTP ${response.status}）`
      throw new SyncApiError(code, message, response.status)
    }
    if (data === null || typeof data !== 'object') {
      throw new SyncApiError('invalid_response', '云端返回了空响应。', response.status, {
        retryable: true
      })
    }
    return data as T
  }
}