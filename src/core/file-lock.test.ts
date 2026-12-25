import { mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { withFileLock } from './file-lock'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

describe('withFileLock', () => {
  it('同一把锁串行执行并自动释放', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-lock-'))
    roots.push(root)
    const lock = join(root, '.weibai', 'test.lock')
    const events: string[] = []
    let markFirstStarted: (() => void) | undefined
    const firstStarted = new Promise<void>((resolve) => { markFirstStarted = resolve })
    const first = withFileLock(lock, async () => {
      events.push('a-start')
      markFirstStarted?.()
      await new Promise((resolve) => setTimeout(resolve, 70))
      events.push('a-end')
    })
    await firstStarted
    const second = withFileLock(lock, async () => {
      events.push('b-start')
      events.push('b-end')
    })
    await Promise.all([first, second])
    expect(events).toEqual(['a-start', 'a-end', 'b-start', 'b-end'])
    await expect(withFileLock(lock, async () => 'released')).resolves.toBe('released')
  })
})

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function plantLock(lock: string, owner: { pid: number; token: string; at: number }, ageMs: number): Promise<void> {
  await mkdir(dirname(lock), { recursive: true })
  await writeFile(lock, JSON.stringify(owner))
  const old = new Date(Date.now() - ageMs)
  await utimes(lock, old, old)
}

describe('withFileLock 所有权与过期回收', () => {
  it('不回收仍由存活进程持有的锁，即使锁文件时间已超过 staleMs', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-lock-'))
    roots.push(root)
    const lock = join(root, '.weibai', 'active.lock')
    await plantLock(lock, { pid: process.pid, token: 'still-running-owner', at: Date.now() - 60_000 }, 60_000)

    let ran = false
    await expect(
      withFileLock(lock, async () => { ran = true }, { timeoutMs: 120, staleMs: 20, pollMs: 5 })
    ).rejects.toThrow('超时')
    expect(ran).toBe(false)
    expect(JSON.parse(await readFile(lock, 'utf8'))).toMatchObject({ pid: process.pid, token: 'still-running-owner' })
  })

  it('回收已退出进程留下的过期锁', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-lock-'))
    roots.push(root)
    const lock = join(root, '.weibai', 'dead.lock')
    await plantLock(lock, { pid: 2147483647, token: 'dead-owner', at: Date.now() - 60_000 }, 60_000)

    await expect(
      withFileLock(lock, async () => 'reclaimed', { timeoutMs: 2_000, staleMs: 20, pollMs: 5 })
    ).resolves.toBe('reclaimed')
    await expect(stat(lock)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('多个等待者竞争回收过期锁时不会互相删除刚获得的新锁', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-lock-'))
    roots.push(root)
    const lock = join(root, '.weibai', 'race.lock')
    for (let round = 0; round < 12; round += 1) {
      await plantLock(lock, { pid: 2147483647, token: 'crashed-' + round, at: Date.now() - 60_000 }, 60_000)
      let active = 0
      let maxActive = 0
      await Promise.all(
        Array.from({ length: 12 }, (_, index) =>
          withFileLock(
            lock,
            async () => {
              active += 1
              maxActive = Math.max(maxActive, active)
              await sleep(3 + (index % 3))
              active -= 1
            },
            { timeoutMs: 10_000, staleMs: 20, pollMs: 2 }
          )
        )
      )
      expect(maxActive, 'round ' + round).toBe(1)
      await expect(stat(lock)).rejects.toMatchObject({ code: 'ENOENT' })
    }
  }, 30_000)

  it('释放时只删除自己令牌对应的锁', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-lock-'))
    roots.push(root)
    const lock = join(root, '.weibai', 'token.lock')
    let replaced = false
    await withFileLock(lock, async () => {
      const raw = JSON.parse(await readFile(lock, 'utf8')) as { token: string }
      await writeFile(lock, JSON.stringify({ pid: process.pid, token: 'another-owner', contains: raw.token }))
      replaced = true
    })
    expect(replaced).toBe(true)
    expect(JSON.parse(await readFile(lock, 'utf8'))).toMatchObject({ token: 'another-owner' })
  })
})
