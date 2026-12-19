import { mkdtemp, open, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { TodoStore } from '../data/store'
import {
  AttachmentError,
  MAX_ATTACHMENT_BYTES,
  importAttachmentUploads,
  importAttachments,
  removeImportedAttachments
} from '../data/attachments'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

const dirs: string[] = []

async function setup(): Promise<{ store: TodoStore; root: string }> {
  const root = await mkdtemp(join(tmpdir(), 'weibai-attach-'))
  dirs.push(root)
  const store = new TodoStore(join(root, 'data'))
  await store.init()
  return { store, root }
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('importAttachments', () => {
  it('复制 PNG 到图片目录并返回相对路径', async () => {
    const { store, root } = await setup()
    const first = join(root, 'a.png')
    const second = join(root, 'b.JPG')
    await writeFile(first, PNG)
    await writeFile(second, PNG)

    const attachments = await importAttachments(store, [first, second], 1_000)
    expect(attachments).toHaveLength(2)
    expect(attachments[0]?.addedAt).toBe(1_000)
    for (const attachment of attachments) {
      expect(attachment.file).toMatch(/^images\/.+\.(png|jpg)$/)
      const copied = await readFile(join(store.dataDir, attachment.file))
      expect(copied.equals(PNG)).toBe(true)
    }
  })

  it('拒绝相对路径与不支持的扩展名', async () => {
    const { store, root } = await setup()
    await expect(importAttachments(store, ['relative.png'])).rejects.toBeInstanceOf(
      AttachmentError
    )
    const bmp = join(root, 'a.bmp')
    await writeFile(bmp, PNG)
    await expect(importAttachments(store, [bmp])).rejects.toThrow(
      /仅支持 PNG\/JPG\/WEBP\/GIF/
    )
  })

  it('接受需求约定的 WEBP 与 GIF 附件', async () => {
    const { store, root } = await setup()
    const webp = join(root, 'a.webp')
    const gif = join(root, 'b.GIF')
    await writeFile(webp, PNG)
    await writeFile(gif, PNG)
    const attachments = await importAttachments(store, [webp, gif], 1_000)
    expect(attachments.map((item) => item.file)).toEqual([
      expect.stringMatching(/^images\/.+\.webp$/),
      expect.stringMatching(/^images\/.+\.gif$/)
    ])
  })

  it('拒绝不存在的文件与超过 20MB 的文件', async () => {
    const { store, root } = await setup()
    await expect(importAttachments(store, [join(root, 'missing.png')])).rejects.toThrow(
      /附件不存在或超过 20MB/
    )

    const huge = join(root, 'huge.png')
    const handle = await open(huge, 'w')
    await handle.truncate(MAX_ATTACHMENT_BYTES + 1)
    await handle.close()
    await expect(importAttachments(store, [huge])).rejects.toThrow(/附件不存在或超过 20MB/)
  })

  it('导入拖入/粘贴的图片字节并可回滚', async () => {
    const { store } = await setup()
    const attachments = await importAttachmentUploads(
      store,
      [
        { name: 'drag.webp', data: new Uint8Array(PNG) },
        { name: 'paste.GIF', data: new Uint8Array(PNG) }
      ],
      1_234
    )
    expect(attachments).toHaveLength(2)
    expect(attachments.every((item) => item.addedAt === 1_234)).toBe(true)
    expect(attachments.map((item) => item.file)).toEqual([
      expect.stringMatching(/^images\/.+\.webp$/),
      expect.stringMatching(/^images\/.+\.gif$/)
    ])
    for (const attachment of attachments) {
      const copied = await readFile(join(store.dataDir, attachment.file))
      expect(copied.equals(PNG)).toBe(true)
    }
    await removeImportedAttachments(store, attachments)
    for (const attachment of attachments) {
      await expect(readFile(join(store.dataDir, attachment.file))).rejects.toThrow()
    }
  })

  it('上传字节同样校验格式、空文件和数量', async () => {
    const { store } = await setup()
    await expect(
      importAttachmentUploads(store, [{ name: 'x.svg', data: new Uint8Array(PNG) }])
    ).rejects.toThrow(/仅支持 PNG\/JPG\/WEBP\/GIF/)
    await expect(
      importAttachmentUploads(store, [{ name: 'x.png', data: new Uint8Array() }])
    ).rejects.toThrow(/附件为空/)
    await expect(
      importAttachmentUploads(
        store,
        Array.from({ length: 11 }, () => ({ name: 'x.png', data: new Uint8Array(PNG) }))
      )
    ).rejects.toThrow(/最多 10 张附件/)
  })

  it('拒绝超过 10 张附件', async () => {
    const { store, root } = await setup()
    const file = join(root, 'a.png')
    await writeFile(file, PNG)
    await expect(
      importAttachments(
        store,
        Array.from({ length: 11 }, () => file)
      )
    ).rejects.toThrow(/最多 10 张附件/)
  })
})