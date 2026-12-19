import { randomUUID } from 'node:crypto'
import { mkdir, open, readFile, stat, unlink } from 'node:fs/promises'
import { dirname } from 'node:path'

export interface FileLockOptions {
  timeoutMs?: number
  staleMs?: number
  pollMs?: number
}

/**
 * 跨进程的简单互斥锁：用于 EXE 与 DSH 插件同时读写同一份未白数据时串行化写操作。
 * 锁文件位于数据目录内，进程退出或超时后可被后续写入者回收。
 */
export async function withFileLock<T>(
  lockPath: string,
  task: () => Promise<T>,
  options: FileLockOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 10_000
  const staleMs = options.staleMs ?? 30_000
  const pollMs = options.pollMs ?? 25
  await mkdir(dirname(lockPath), { recursive: true })
  const token = randomUUID()
  const deadline = Date.now() + timeoutMs
  let acquired = false
  while (!acquired) {
    try {
      const handle = await open(lockPath, 'wx')
      try {
        await handle.writeFile(JSON.stringify({ pid: process.pid, token, at: Date.now() }))
      } finally {
        await handle.close()
      }
      acquired = true
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err
      if (Date.now() > deadline) throw new Error('等待未白数据写入锁超时')
      try {
        const info = await stat(lockPath)
        if (Date.now() - info.mtimeMs > staleMs) {
          const raw = await readFile(lockPath, 'utf8').catch(() => '')
          if (raw.includes(token) === false) {
            const again = await stat(lockPath).catch(() => null)
            if (again && Date.now() - again.mtimeMs > staleMs) {
              await unlink(lockPath).catch(() => undefined)
            }
          }
        }
      } catch {
        // 锁文件可能已被释放，直接重试即可。
      }
      await new Promise((resolve) => setTimeout(resolve, pollMs))
    }
  }

  try {
    return await task()
  } finally {
    const raw = await readFile(lockPath, 'utf8').catch(() => '')
    if (raw.includes(token)) await unlink(lockPath).catch(() => undefined)
  }
}
