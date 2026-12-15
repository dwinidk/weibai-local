import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { KeyStore, generateKey, isKeyFormatValid, type KeyCipher } from './key-store'

const dirs: string[] = []

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'weibai-key-'))
  dirs.push(dir)
  return dir
}

function fakeCipher(): KeyCipher {
  return {
    isAvailable: () => true,
    encrypt: (plain) => Buffer.from(Buffer.from(plain, 'utf8')).reverse(),
    decrypt: (payload) => Buffer.from(Buffer.from(payload)).reverse().toString('utf8')
  }
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('KeyStore', () => {
  it('生成 pb_ 前缀密钥并加密落盘', async () => {
    const dir = await tempDir()
    const file = join(dir, 'mcp-key.bin')
    const store = new KeyStore(file, fakeCipher())
    const result = await store.init()
    expect(result.generated).toBe(true)
    expect(result.persisted).toBe(true)
    expect(isKeyFormatValid(store.current())).toBe(true)

    const raw = await readFile(file, 'utf8')
    expect(raw).not.toContain(store.current())
  })

  it('重启后读取同一密钥', async () => {
    const dir = await tempDir()
    const file = join(dir, 'mcp-key.bin')
    const first = new KeyStore(file, fakeCipher())
    await first.init()
    const key = first.current()

    const second = new KeyStore(file, fakeCipher())
    const result = await second.init()
    expect(result.generated).toBe(false)
    expect(second.current()).toBe(key)
  })

  it('轮换后密钥变化且可继续持久化', async () => {
    const dir = await tempDir()
    const file = join(dir, 'mcp-key.bin')
    const store = new KeyStore(file, fakeCipher())
    await store.init()
    const before = store.current()
    const after = await store.rotate()
    expect(after).not.toBe(before)
    expect(isKeyFormatValid(after)).toBe(true)

    const reloaded = new KeyStore(file, fakeCipher())
    await reloaded.init()
    expect(reloaded.current()).toBe(after)
  })

  it('接受合法的环境变量密钥并持久化', async () => {
    const dir = await tempDir()
    const file = join(dir, 'mcp-key.bin')
    const preset = generateKey()
    const store = new KeyStore(file, fakeCipher())
    const result = await store.init(preset)
    expect(result.generated).toBe(false)
    expect(store.current()).toBe(preset)
  })

  it('文件损坏时生成新密钥', async () => {
    const dir = await tempDir()
    const file = join(dir, 'mcp-key.bin')
    await writeFile(file, 'not-json', 'utf8')
    const store = new KeyStore(file, fakeCipher())
    const result = await store.init()
    expect(result.generated).toBe(true)
    expect(isKeyFormatValid(store.current())).toBe(true)
  })

  it('安全存储不可用时仅在内存中保留密钥', async () => {
    const dir = await tempDir()
    const file = join(dir, 'mcp-key.bin')
    const cipher: KeyCipher = {
      isAvailable: () => false,
      encrypt: () => Buffer.alloc(0),
      decrypt: () => ''
    }
    const store = new KeyStore(file, cipher)
    const result = await store.init()
    expect(result.persisted).toBe(false)
    expect(isKeyFormatValid(store.current())).toBe(true)
  })
})