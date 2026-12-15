import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, mkdir, stat, unlink } from 'node:fs/promises'
import { basename, extname, isAbsolute, join, resolve } from 'node:path'
import type { Attachment } from '../../shared/todo'
import type { TodoStore } from './store'

export const MAX_ATTACHMENTS = 10
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg'])

export class AttachmentError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AttachmentError'
  }
}

interface CheckedAttachment {
  source: string
  ext: string
}

export async function importAttachments(
  store: TodoStore,
  paths: readonly string[],
  now: number = Date.now()
): Promise<Attachment[]> {
  if (paths.length > MAX_ATTACHMENTS) {
    throw new AttachmentError(`最多 ${MAX_ATTACHMENTS} 张附件`)
  }

  const checked: CheckedAttachment[] = []
  for (const raw of paths) {
    if (typeof raw !== 'string' || raw.trim() === '') {
      throw new AttachmentError('附件路径不能为空')
    }
    if (!isAbsolute(raw)) {
      throw new AttachmentError(`附件路径必须是绝对路径: ${raw}`)
    }
    const source = resolve(raw)
    const ext = extname(source).toLowerCase()
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new AttachmentError(`仅支持 PNG/JPG 图片: ${basename(source)}`)
    }
    let info: Awaited<ReturnType<typeof stat>>
    try {
      info = await stat(source)
    } catch {
      throw new AttachmentError(`附件不存在或超过 20MB: ${basename(source)}`)
    }
    if (!info.isFile()) {
      throw new AttachmentError(`附件不是文件: ${basename(source)}`)
    }
    if (info.size > MAX_ATTACHMENT_BYTES) {
      throw new AttachmentError(`附件不存在或超过 20MB: ${basename(source)}`)
    }
    if (info.size === 0) {
      throw new AttachmentError(`附件为空: ${basename(source)}`)
    }
    checked.push({ source, ext })
  }

  await mkdir(store.imagesDir, { recursive: true })
  const created: Attachment[] = []
  const written: string[] = []
  try {
    for (const item of checked) {
      const file = `images/${randomUUID()}${item.ext}`
      await copyFile(item.source, join(store.dataDir, file), constants.COPYFILE_EXCL)
      written.push(file)
      created.push({ id: randomUUID(), file, addedAt: now })
    }
    return created
  } catch (err) {
    for (const file of written) {
      await unlink(join(store.dataDir, file)).catch(() => undefined)
    }
    throw new AttachmentError(
      `复制附件失败: ${err instanceof Error ? err.message : String(err)}`
    )
  }
}