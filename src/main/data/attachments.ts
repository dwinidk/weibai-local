import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, mkdir, stat, unlink } from 'node:fs/promises'
import { basename, extname, isAbsolute, join, resolve } from 'node:path'
import type { Attachment } from '../../shared/todo'
import { atomicWriteFile } from './atomic'
import type { TodoStore } from './store'

export const MAX_ATTACHMENTS = 10
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])
const SUPPORTED_FORMATS = 'PNG/JPG/WEBP/GIF'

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
      throw new AttachmentError(`仅支持 ${SUPPORTED_FORMATS} 图片: ${basename(source)}`)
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

export interface AttachmentUpload {
  name: string
  data: Uint8Array
}

/** 把渲染层拖入/粘贴的图片字节原子写入数据目录（不暴露本地文件路径）。 */
export async function importAttachmentUploads(
  store: TodoStore,
  uploads: readonly AttachmentUpload[],
  now: number = Date.now()
): Promise<Attachment[]> {
  if (uploads.length > MAX_ATTACHMENTS) {
    throw new AttachmentError(`最多 ${MAX_ATTACHMENTS} 张附件`)
  }
  const checked: { ext: string; data: Uint8Array }[] = []
  for (const upload of uploads) {
    if (typeof upload.name !== 'string' || upload.name.trim() === '') {
      throw new AttachmentError('附件名称不能为空')
    }
    if (!(upload.data instanceof Uint8Array)) {
      throw new AttachmentError('附件数据不正确')
    }
    const base = basename(upload.name)
    const ext = extname(base).toLowerCase()
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new AttachmentError(`仅支持 ${SUPPORTED_FORMATS} 图片: ${base}`)
    }
    if (upload.data.length === 0) {
      throw new AttachmentError(`附件为空: ${base}`)
    }
    if (upload.data.length > MAX_ATTACHMENT_BYTES) {
      throw new AttachmentError(`附件超过 20MB: ${base}`)
    }
    checked.push({ ext, data: upload.data })
  }
  await mkdir(store.imagesDir, { recursive: true })
  const created: Attachment[] = []
  const written: string[] = []
  try {
    for (const item of checked) {
      const file = `images/${randomUUID()}${item.ext}`
      await atomicWriteFile(join(store.dataDir, file), item.data)
      written.push(file)
      created.push({ id: randomUUID(), file, addedAt: now })
    }
    return created
  } catch (err) {
    for (const file of written) {
      await unlink(join(store.dataDir, file)).catch(() => undefined)
    }
    throw new AttachmentError(
      `保存附件失败: ${err instanceof Error ? err.message : String(err)}`
    )
  }
}

/** 回滚一次未提交的附件导入，避免 MCP 校验失败后在 images 目录留下孤儿文件。 */
export async function removeImportedAttachments(
  store: TodoStore,
  attachments: readonly Attachment[]
): Promise<void> {
  for (const attachment of attachments) {
    try {
      await unlink(store.attachmentPath(attachment.file))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error(`[attachments] 回滚附件失败: ${attachment.file}`, err)
      }
    }
  }
}
