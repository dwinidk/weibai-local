import { describe, expect, it } from 'vitest'
import { normalizeSyncBaseUrl, SyncApiClient, SyncApiError } from './sync-api'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('云端同步 API 客户端', () => {
  it('只允许 HTTPS，开发回环地址例外，拒绝带凭据的 URL', () => {
    expect(normalizeSyncBaseUrl('https://weibai.vip/')).toBe('https://weibai.vip')
    expect(normalizeSyncBaseUrl('http://127.0.0.1:8123/')).toBe('http://127.0.0.1:8123')
    expect(normalizeSyncBaseUrl('http://localhost:8123/base/')).toBe('http://localhost:8123/base')
    expect(() => normalizeSyncBaseUrl('http://192.168.1.8:8123')).toThrow(/HTTPS/)
    expect(() => normalizeSyncBaseUrl('ftp://weibai.vip')).toThrow(/HTTPS/)
    expect(() => normalizeSyncBaseUrl('https://user:pass@weibai.vip')).toThrow(/账号密码/)
  })

  it('配对开始、轮询携带正确 JSON，不附带设备 Token；批准响应返回一次性 Token 结构', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const client = new SyncApiClient('https://cloud.example', async (url, init) => {
      calls.push({ url, init })
      if (url.endsWith('/pair/start')) {
        return jsonResponse({ request_id: 'r1', poll_token: 'wbp_x', user_code: 'ABCD-EFGH', verification_uri: 'https://cloud.example/sync/connect?code=ABCD-EFGH', expires_at: 1790000000 })
      }
      return jsonResponse({ status: 'approved', token: 'wbs_abcdefghijklmnopqrstuvwxyz012345', token_type: 'Bearer', device: { id: 'sd_1', name: '设备', platform: 'Windows', status: 'active', scopes: ['sync:write'] }, account: { id: 'u1', label: 'a***@example.com' }, scopes: ['sync:write'] })
    })
    const started = await client.pairStart({ install_id: '12345678-abcd', device_name: '未白本地版 · Windows · ABCD', platform: 'Windows' })
    expect(started.verification_uri).toContain('code=ABCD-EFGH')
    expect(calls[0]?.url).toBe('https://cloud.example/api/sync/pair/start')
    expect(new Headers(calls[0]?.init?.headers).get('Authorization')).toBeNull()
    expect(JSON.parse(String(calls[0]?.init?.body))).toMatchObject({ platform: 'Windows' })

    const approved = await client.pairPoll(started.request_id, started.poll_token)
    expect(approved.status).toBe('approved')
    if (approved.status === 'approved') expect(approved.token.startsWith('wbs_')).toBe(true)
    expect(JSON.parse(String(calls[1]?.init?.body))).toEqual({ request_id: 'r1', poll_token: 'wbp_x' })
  })

  it('数据面请求带 Bearer Token；错误响应转成稳定代码与可重试标记', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    const client = new SyncApiClient('https://cloud.example', async (url, init) => {
      calls.push({ url, init })
      if (url.endsWith('/notes/upsert')) return jsonResponse({ ok: true, action: 'created', entity: 'note', local_id: 'n1', remote_id: 'syn_1', remote_hash: 'h', remote_updated_at: 1, remote_changed: false, conflict: null })
      if (url.endsWith('/todos/upsert')) return jsonResponse({ error: { code: 'task_cancelled_unsupported', message: '云端待办暂不支持已取消状态，仅保留在本地' } }, 400)
      return jsonResponse({ error: { code: 'sync_unauthorized', message: '同步连接无效' } }, 401)
    })
    const created = await client.upsertNote('wbs_test_token_1234567890', { local_id: 'n1' })
    expect(created.action).toBe('created')
    expect(new Headers(calls[0]?.init?.headers).get('Authorization')).toBe('Bearer wbs_test_token_1234567890')

    await expect(client.upsertTodo('wbs_test_token_1234567890', {})).rejects.toMatchObject({ code: 'task_cancelled_unsupported', retryable: false, authExpired: false })
    const unauthorized = await client.getMe('wbs_bad_token_1234567890').catch((err: unknown) => err)
    expect(unauthorized).toBeInstanceOf(SyncApiError)
    expect(unauthorized).toMatchObject({ status: 401, code: 'sync_unauthorized', authExpired: true })
  })

  it('网络异常统一成可重试错误，不泄露请求正文或 Token', async () => {
    const client = new SyncApiClient('https://cloud.example', async () => {
      throw new TypeError('fetch failed')
    })
    const error = await client.upsertNote('wbs_secret_token_1234567890', { content: '私密正文' }).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(SyncApiError)
    expect(error).toMatchObject({ code: 'network_error', network: true, retryable: true, status: 0 })
    expect(String((error as Error).message)).not.toContain('wbs_secret')
    expect(String((error as Error).message)).not.toContain('私密正文')
  })

  it('网关/服务整体不可用归类为全局网络中断，而非单条业务失败', async () => {
    const client = new SyncApiClient('https://cloud.example', async () => jsonResponse({ error: { code: 'service_unavailable', message: '服务暂不可用' } }, 503))
    const error = await client.getMe('wbs_token_1234567890').catch((err: unknown) => err)
    expect(error).toBeInstanceOf(SyncApiError)
    expect(error).toMatchObject({ status: 503, network: true, retryable: true, authExpired: false })
  })

  it('2xx 但响应不是 JSON / 对象时视为无效响应', async () => {
    const client = new SyncApiClient('https://cloud.example', async () => new Response('not-json', { status: 200 }))
    await expect(client.getMe('wbs_token_1234567890')).rejects.toMatchObject({ code: 'invalid_response', retryable: true })
    const emptyClient = new SyncApiClient('https://cloud.example', async () => jsonResponse(null))
    await expect(emptyClient.getMe('wbs_token_1234567890')).rejects.toMatchObject({ code: 'invalid_response' })
  })
})