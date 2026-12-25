import { randomUUID } from 'node:crypto'
import type { Stats } from 'node:fs'
import { mkdir, open, readFile, stat, unlink } from 'node:fs/promises'
import { dirname } from 'node:path'

export interface FileLockOptions {
  timeoutMs?: number
  staleMs?: number
  pollMs?: number
}

interface LockOwner {
  pid: number
  token: string
  at: number
}

/**
 * 仅保护锁文件“检查 / 创建 / 删除”的短临界区；用户任务执行期间不持有它。
 * 进程若在持有瞬间退出，短暂等待后按“PID 已不存在”回收。
 */
const GATE_STALE_MS = 1_000

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM'
  }
}

async function readOwner(path: string): Promise<LockOwner | null> {
  try {
    const raw = await readFile(path, 'utf8')
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<LockOwner> | null
    if (!parsed || typeof parsed.token !== 'string' || parsed.token.length === 0) return null
    return {
      pid: typeof parsed.pid === 'number' ? parsed.pid : 0,
      token: parsed.token,
      at: typeof parsed.at === 'number' ? parsed.at : 0
    }
  } catch {
    return null
  }
}

async function removeOwnedFile(path: string, token: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const owner = await readOwner(path)
    if (!owner || owner.token !== token) return
    try {
      await unlink(path)
      return
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'ENOENT') return
      if (attempt === 19) throw err
      await sleep(5)
    }
  }
}

async function reclaimAbandonedGate(gatePath: string): Promise<void> {
  const before = await stat(gatePath).catch(() => null)
  if (!before || Date.now() - before.mtimeMs <= GATE_STALE_MS) return
  const owner = await readOwner(gatePath)
  if (owner && isProcessAlive(owner.pid)) return
  const after = await stat(gatePath).catch(() => null)
  if (!after || after.mtimeMs !== before.mtimeMs || after.size !== before.size) return
  await unlink(gatePath).catch(() => undefined)
}

/** 串行化元数据操作的短门闩；门闩本身不承载业务任务，正常只持有数毫秒。 */
async function acquireGate(gatePath: string, deadline: number, pollMs: number): Promise<string> {
  const token = randomUUID()
  for (;;) {
    try {
      const handle = await open(gatePath, 'wx')
      try {
        await handle.writeFile(JSON.stringify({ pid: process.pid, token, at: Date.now() }))
      } finally {
        await handle.close()
      }
      return token
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code !== 'EEXIST' && !(code === 'EPERM' && Date.now() < deadline)) throw err
      if (code === 'EEXIST') await reclaimAbandonedGate(gatePath)
      if (Date.now() >= deadline) throw new Error('等待未白数据写入锁超时')
      await sleep(Math.min(pollMs, Math.max(1, deadline - Date.now())))
    }
  }
}

async function withGate<T>(
  gatePath: string,
  deadline: number,
  pollMs: number,
  task: () => Promise<T>
): Promise<T> {
  const token = await acquireGate(gatePath, deadline, pollMs)
  try {
    return await task()
  } finally {
    await removeOwnedFile(gatePath, token)
  }
}

function isReclaimable(info: Stats, owner: LockOwner | null, now: number, staleMs: number): boolean {
  if (now - info.mtimeMs <= staleMs) return false
  // 超过 staleMs 仍存活的进程可能正在做长扫描 / 大批量回写，不能把它的锁当作残留。
  // 只有进程已退出（或文件损坏没有可核验的所有者）时才允许回收。
  return !owner || !isProcessAlive(owner.pid)
}

async function tryAcquire(
  lockPath: string,
  gatePath: string,
  token: string,
  deadline: number,
  pollMs: number,
  staleMs: number
): Promise<boolean> {
  return withGate(gatePath, deadline, pollMs, async () => {
    const existing = await stat(lockPath).catch((err: NodeJS.ErrnoException) => {
      if (err.code === 'ENOENT') return null
      throw err
    })
    if (existing) {
      const owner = await readOwner(lockPath)
      if (!isReclaimable(existing, owner, Date.now(), staleMs)) return false
      await unlink(lockPath).catch((err: NodeJS.ErrnoException) => {
        if (err.code !== 'ENOENT') throw err
      })
    }
    const handle = await open(lockPath, 'wx')
    try {
      await handle.writeFile(JSON.stringify({ pid: process.pid, token, at: Date.now() }))
    } finally {
      await handle.close()
    }
    return true
  })
}

/**
 * 跨进程互斥锁：用于 EXE 与 DSH 插件同时读写同一份未白数据时串行化写操作。
 * 锁文件位于数据目录内；持有者仍存活时即使超过 staleMs 也不会被抢占，
 * 进程退出后留下的过期锁由下一个写入者安全回收。释放时只删除自己令牌对应的锁。
 */
export async function withFileLock<T>(
  lockPath: string,
  task: () => Promise<T>,
  options: FileLockOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 10_000
  const staleMs = options.staleMs ?? 30_000
  const pollMs = Math.max(1, options.pollMs ?? 25)
  await mkdir(dirname(lockPath), { recursive: true })
  const gatePath = lockPath + '.gate'
  const token = randomUUID()
  const deadline = Date.now() + timeoutMs

  for (;;) {
    // 快速路径：锁文件仍新鲜时无需争抢短门闩，只读一次 stat 后等待。
    const current = await stat(lockPath).catch(() => null)
    if (!current || Date.now() - current.mtimeMs > staleMs) {
      if (await tryAcquire(lockPath, gatePath, token, deadline, pollMs, staleMs)) break
    }
    if (Date.now() >= deadline) throw new Error('等待未白数据写入锁超时')
    await sleep(Math.min(pollMs, Math.max(1, deadline - Date.now())))
  }

  let taskFailed = false
  try {
    return await task()
  } catch (err) {
    taskFailed = true
    throw err
  } finally {
    try {
      await withGate(gatePath, Date.now() + Math.max(timeoutMs, 1_000), pollMs, async () => {
        const owner = await readOwner(lockPath)
        if (owner && owner.token === token) {
          await unlink(lockPath).catch((err: NodeJS.ErrnoException) => {
            if (err.code !== 'ENOENT') throw err
          })
        }
      })
    } catch (err) {
      if (!taskFailed) throw err
      console.error('[lock] 释放文件锁失败', err)
    }
  }
}
