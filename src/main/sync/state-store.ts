import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { atomicWriteJson } from '../../core/atomic'
import type { SyncConnection, SyncReceiptView, SyncResultView } from '../../shared/sync'

export interface AccountSyncState {
  receipts: Record<string, SyncReceiptView>
  hasStartedSync: boolean
  previewDismissed: boolean
  lastSyncAt?: number
}

export interface PersistedSyncState {
  version: 1
  installId: string
  connection: Exclude<SyncConnection, 'pairing'>
  accountId?: string
  accountLabel?: string
  deviceId?: string
  deviceName?: string
  scopes: string[]
  accounts: Record<string, AccountSyncState>
  lastSyncAt?: number
  result: SyncResultView | null
  /** 为 true 表示上次运行尚未收尾；下次启动转成 interrupted 提示。 */
  running: boolean
}

const INSTALL_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/

function freshState(): PersistedSyncState {
  return {
    version: 1,
    installId: randomUUID(),
    connection: 'unbound',
    scopes: [],
    accounts: {},
    result: null,
    running: false
  }
}

/** 只持久化连接元信息、回执与汇总；Token 在独立的加密文件里，永不进入本文件。 */
export class SyncStateStore {
  private writeChain: Promise<void> = Promise.resolve()

  private constructor(
    readonly filePath: string,
    private state: PersistedSyncState
  ) {}

  static async create(dataDir: string): Promise<SyncStateStore> {
    const filePath = join(dataDir, 'sync-state.json')
    let parsed: unknown
    try {
      parsed = JSON.parse(await readFile(filePath, 'utf8'))
    } catch {
      return new SyncStateStore(filePath, freshState())
    }
    return new SyncStateStore(filePath, sanitizeState(parsed))
  }

  get(): PersistedSyncState {
    return this.state
  }

  replace(next: PersistedSyncState): void {
    this.state = next
  }

  /** 等待目前已排队的落盘完成；读取公开状态前用，避免观察到尚未持久化的过渡态。 */
  flush(): Promise<void> {
    return this.writeChain
  }

  save(): Promise<void> {
    const snapshot = JSON.parse(JSON.stringify(this.state)) as PersistedSyncState
    const file = this.filePath
    this.writeChain = this.writeChain
      .then(() => atomicWriteJson(file, snapshot))
      .catch((err: unknown) => {
        console.error('[sync] 保存同步状态失败', err)
      })
    return this.writeChain
  }
}

function sanitizeAccount(raw: unknown): AccountSyncState {
  const record = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const receipts: Record<string, SyncReceiptView> = {}
  const rawReceipts = typeof record.receipts === 'object' && record.receipts !== null ? record.receipts : {}
  for (const [id, value] of Object.entries(rawReceipts as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue
    receipts[id] = value as SyncReceiptView
  }
  return {
    receipts,
    hasStartedSync: record.hasStartedSync === true,
    previewDismissed: record.previewDismissed === true,
    lastSyncAt: typeof record.lastSyncAt === 'number' ? record.lastSyncAt : undefined
  }
}

function sanitizeState(raw: unknown): PersistedSyncState {
  if (typeof raw !== 'object' || raw === null) return freshState()
  const record = raw as Record<string, unknown>
  const base = freshState()
  const installId =
    typeof record.installId === 'string' && INSTALL_ID_PATTERN.test(record.installId)
      ? record.installId
      : base.installId
  const connection =
    record.connection === 'connected' || record.connection === 'expired' ? record.connection : 'unbound'
  const accounts: Record<string, AccountSyncState> = {}
  if (typeof record.accounts === 'object' && record.accounts !== null) {
    for (const [id, value] of Object.entries(record.accounts as Record<string, unknown>)) {
      if (!id) continue
      accounts[id] = sanitizeAccount(value)
    }
  }
  const result =
    typeof record.result === 'object' && record.result !== null
      ? {
          text: String((record.result as Record<string, unknown>).text ?? ''),
          warning: (record.result as Record<string, unknown>).warning === true
        }
      : null
  return {
    version: 1,
    installId,
    connection,
    accountId: typeof record.accountId === 'string' ? record.accountId : undefined,
    accountLabel: typeof record.accountLabel === 'string' ? record.accountLabel : undefined,
    deviceId: typeof record.deviceId === 'string' ? record.deviceId : undefined,
    deviceName: typeof record.deviceName === 'string' ? record.deviceName : undefined,
    scopes: Array.isArray(record.scopes)
      ? record.scopes.filter((item): item is string => typeof item === 'string')
      : [],
    accounts,
    lastSyncAt: typeof record.lastSyncAt === 'number' ? record.lastSyncAt : undefined,
    result: result && result.text ? result : null,
    // 保留上次退出时是否仍在运行，交给 SyncService.init 转成 interrupted 提示。
    running: record.running === true
  }
}