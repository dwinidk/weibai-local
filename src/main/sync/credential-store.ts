import { readFile, unlink, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

export interface SecretCipher {
  isAvailable(): boolean
  encrypt(plain: string): Buffer
  decrypt(payload: Buffer): string
}

interface StoredCredential {
  version: 1
  data: string
}

function looksLikeSyncToken(token: string): boolean {
  return /^wbs_[A-Za-z0-9_-]{16,}$/.test(token)
}

/**
 * 同步设备 Token 只保存在 Electron 主进程；Windows 上由 safeStorage/DPAPI 加密。
 * 渲染进程只能看到脱敏账号与连接状态，永远拿不到 Token。
 */
export class SyncCredentialStore {
  private token: string | null = null
  private persistEnabled = false
  private persistChain: Promise<void> = Promise.resolve()

  constructor(
    private readonly filePath: string,
    private readonly cipher: SecretCipher | null
  ) {}

  async init(): Promise<{ persisted: boolean }> {
    this.persistEnabled = this.cipher?.isAvailable() === true
    if (!this.persistEnabled) {
      console.warn('[sync] 系统安全存储不可用，云端连接只在本次运行有效')
      return { persisted: false }
    }
    try {
      const raw = await readFile(this.filePath, 'utf8')
      const parsed = JSON.parse(raw) as Partial<StoredCredential>
      if (parsed.version !== 1 || typeof parsed.data !== 'string') return { persisted: true }
      const plain = this.cipher!.decrypt(Buffer.from(parsed.data, 'base64'))
      if (looksLikeSyncToken(plain)) this.token = plain
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.warn('[sync] 读取云端连接凭据失败，将需要重新连接')
      }
    }
    return { persisted: true }
  }

  current(): string | null {
    return this.token
  }

  async set(token: string): Promise<{ persisted: boolean }> {
    if (!looksLikeSyncToken(token)) throw new Error('云端返回的同步凭据格式无效')
    this.token = token
    if (!this.persistEnabled || !this.cipher) return { persisted: false }
    const encrypted = this.cipher.encrypt(token)
    const payload: StoredCredential = { version: 1, data: encrypted.toString('base64') }
    this.persistChain = this.persistChain
      .then(async () => {
        await mkdir(dirname(this.filePath), { recursive: true })
        await writeFile(this.filePath, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 })
      })
      .catch((err: unknown) => {
        console.error('[sync] 保存云端连接凭据失败', err)
      })
    await this.persistChain
    return { persisted: this.persistEnabled }
  }

  async clear(): Promise<void> {
    this.token = null
    await this.persistChain.catch(() => undefined)
    try {
      await unlink(this.filePath)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.warn('[sync] 删除云端连接凭据失败', err)
      }
    }
  }
}