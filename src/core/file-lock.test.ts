import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
