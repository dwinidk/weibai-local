import { randomUUID } from 'node:crypto'
import { mkdir, open, rename, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'

export async function atomicWriteJson(file: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value, null, 2)
  await atomicWriteText(file, json)
}

export async function atomicWriteText(file: string, text: string): Promise<void> {
  await atomicWriteFile(file, Buffer.from(text, 'utf8'))
}

export async function atomicWriteFile(file: string, data: Uint8Array): Promise<void> {
  const dir = dirname(file)
  await mkdir(dir, { recursive: true })
  const tmp = join(dir, `.${basename(file)}.tmp-${process.pid}-${randomUUID()}`)
  try {
    const handle = await open(tmp, 'w')
    try {
      await handle.writeFile(data)
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(tmp, file)
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => undefined)
    throw err
  }
}