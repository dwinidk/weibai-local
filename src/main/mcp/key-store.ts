import { randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export const KEY_PATTERN = /^pb_[A-Za-z0-9_-]{43}$/

const KEY_PREFIX = 'pb_'

export interface KeyCipher {
  isAvailable(): boolean
  encrypt(plain: string): Buffer
  decrypt(payload: Buffer): string
}

export interface KeyStoreInitResult {
  persisted: boolean
  generated: boolean
}

interface StoredKeyFile {
  version: 1
  data: string
}

export class KeyStore {
  private key: string | null = null
  private persistEnabled = false
  private persistChain: Promise<void> = Promise.resolve()

  constructor(
    private readonly filePath: string,
    private readonly cipher: KeyCipher | null
  ) {}

  async init(preset?: string): Promise<KeyStoreInitResult> {
    const cipherReady = this.cipher?.isAvailable() === true
    this.persistEnabled = cipherReady

    if (!cipherReady) {
      console.warn('[mcp] 系统安全存储不可用，接入密钥仅本次运行有效')
    }

    if (preset !== undefined && preset !== '') {
      if (KEY_PATTERN.test(preset)) {
        this.key = preset
        await this.persist()
        return { persisted: cipherReady, generated: false }
      }
      console.warn('[mcp] 已忽略格式非法的接入密钥环境变量')
    }

    const stored = await this.read()
    if (stored) {
      this.key = stored
      return { persisted: cipherReady, generated: false }
    }

    this.key = generateKey()
    await this.persist()
    return { persisted: cipherReady, generated: true }
  }

  current(): string {
    if (!this.key) throw new Error('接入密钥尚未初始化')
    return this.key
  }

  async rotate(): Promise<string> {
    this.key = generateKey()
    await this.persist()
    return this.key
  }

  private async read(): Promise<string | null> {
    if (!this.persistEnabled || !this.cipher) return null
    let raw: string
    try {
      raw = await readFile(this.filePath, 'utf8')
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
      console.warn('[mcp] 读取接入密钥失败，将生成新密钥')
      return null
    }
    try {
      const parsed = JSON.parse(raw) as Partial<StoredKeyFile>
      if (parsed.version !== 1 || typeof parsed.data !== 'string') return null
      const plain = this.cipher.decrypt(Buffer.from(parsed.data, 'base64'))
      return KEY_PATTERN.test(plain) ? plain : null
    } catch {
      console.warn('[mcp] 接入密钥无法解密，将生成新密钥')
      return null
    }
  }

  private persist(): Promise<void> {
    if (!this.persistEnabled || !this.cipher || !this.key) return Promise.resolve()
    const key = this.key
    this.persistChain = this.persistChain
      .then(async () => {
        const encrypted = this.cipher!.encrypt(key)
        const payload: StoredKeyFile = { version: 1, data: encrypted.toString('base64') }
        await mkdir(dirname(this.filePath), { recursive: true })
        await writeFile(this.filePath, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 })
      })
      .catch((err: unknown) => {
        console.error('[mcp] 保存接入密钥失败', err)
      })
    return this.persistChain
  }
}

export function generateKey(): string {
  return `${KEY_PREFIX}${randomBytes(32).toString('base64url')}`
}

export function isKeyFormatValid(value: string): boolean {
  return KEY_PATTERN.test(value)
}