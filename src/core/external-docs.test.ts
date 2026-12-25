import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { realpath } from 'node:fs/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExternalDocStore } from './external-docs'

let dir: string
let docsDir: string
let store: ExternalDocStore

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'weibai-ext-'))
  docsDir = join(dir, 'docs')
  await mkdir(docsDir, { recursive: true })
  store = new ExternalDocStore(join(dir, 'data'))
})

afterEach(async () => {
  store.dispose()
  await rm(dir, { recursive: true, force: true })
})

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

describe('ExternalDocStore', () => {
  it('打开库外 Markdown 并读取正文与标题', async () => {
    const file = join(docsDir, 'hello.md')
    await writeFile(file, '# Hello World\n\nbody\n', 'utf8')

    const doc = await store.open(file)

    expect(doc.id).toMatch(/^ext_[0-9a-f]{12}$/)
    expect(doc.path).toBe(await realpath(file))
    expect(doc.fileName).toBe('hello.md')
    expect(doc.title).toBe('Hello World')
    expect(doc.content).toBe('# Hello World\n\nbody\n')
    expect(doc.readOnly).toBe(false)
  })

  it('保存直接写回原文件并保留历史版本', async () => {
    const file = join(docsDir, 'note.md')
    await writeFile(file, '# 旧标题\n\n旧正文', 'utf8')
    const doc = await store.open(file)

    const saved = await store.save({
      id: doc.id,
      content: '# 新标题\n\n新正文',
      baseUpdatedAt: doc.updatedAt
    })

    expect(await readFile(file, 'utf8')).toBe('# 新标题\n\n新正文')
    expect(saved.content).toBe('# 新标题\n\n新正文')
    expect(saved.title).toBe('新标题')
    expect(saved.updatedAt).toBeGreaterThanOrEqual(doc.updatedAt)

    const historyDir = join(dir, 'data', 'external-history', doc.id)
    const historyFiles = await readdir(historyDir)
    expect(historyFiles.filter((name) => name.endsWith('.md'))).toHaveLength(1)
    expect(await readFile(join(historyDir, historyFiles[0]!), 'utf8')).toBe('# 旧标题\n\n旧正文')
  })

  it('文件被外部修改后保存会冲突且不覆盖外部内容', async () => {
    const file = join(docsDir, 'conflict.md')
    await writeFile(file, '初始内容', 'utf8')
    const doc = await store.open(file)
    await delay(20)
    await writeFile(file, '外部改写的内容', 'utf8')

    await expect(
      store.save({ id: doc.id, content: '未白里的草稿', baseUpdatedAt: doc.updatedAt })
    ).rejects.toThrow('外部修改')
    expect(await readFile(file, 'utf8')).toBe('外部改写的内容')
  })

  it('同一文档的并发保存按顺序校验版本，只允许一个基于旧版本的保存成功', async () => {
    const file = join(docsDir, 'concurrent.md')
    await writeFile(file, '# 初始版本', 'utf8')
    const doc = await store.open(file)
    await delay(20)
    const results = await Promise.allSettled([
      store.save({ id: doc.id, content: '# 保存 A', baseUpdatedAt: doc.updatedAt }),
      store.save({ id: doc.id, content: '# 保存 B', baseUpdatedAt: doc.updatedAt })
    ])
    const fulfilled = results.filter((item) => item.status === 'fulfilled')
    const rejected = results.filter((item) => item.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0] as PromiseRejectedResult).reason.message).toContain('外部修改')
    const winner = (fulfilled[0] as PromiseFulfilledResult<{ content: string }>).value
    expect(await readFile(file, 'utf8')).toBe(winner.content)
  })

  it('同一毫秒内连续保存不会覆盖上一份历史快照', async () => {
    const file = join(docsDir, 'history-same-ms.md')
    await writeFile(file, '初始内容', 'utf8')
    const doc = await store.open(file)
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000)
    try {
      const first = await store.save({ id: doc.id, content: '第一版内容', baseUpdatedAt: doc.updatedAt })
      const second = await store.save({ id: doc.id, content: '第二版内容', baseUpdatedAt: first.updatedAt })
      expect(second.content).toBe('第二版内容')
    } finally {
      clock.mockRestore()
    }
    const historyDir = join(dir, 'data', 'external-history', doc.id)
    const files = (await readdir(historyDir)).filter((name) => name.endsWith('.md')).sort()
    expect(files).toHaveLength(2)
    const snapshots = await Promise.all(files.map((name) => readFile(join(historyDir, name), 'utf8')))
    expect(snapshots.sort()).toEqual(['初始内容', '第一版内容'])
  })

  it('保存时保留 frontmatter、BOM 与 CRLF 换行风格', async () => {
    const file = join(docsDir, 'config.md')
    const original =
      '\uFEFF---\r\n' +
      'id: nt_cfg\r\n' +
      'title: "配置说明"\r\n' +
      'created: 2026-01-02T03:04:05.000Z\r\n' +
      '---\r\n' +
      '# 正文标题\r\n\r\n内容\r\n'
    await writeFile(file, original, 'utf8')

    const doc = await store.open(file)
    expect(doc.title).toBe('配置说明')
    expect(doc.content).toBe('# 正文标题\n\n内容\n')

    const saved = await store.save({
      id: doc.id,
      content: '# 正文标题\n\n改过了',
      baseUpdatedAt: doc.updatedAt
    })
    expect(saved.content).toBe('# 正文标题\n\n改过了')

    const next = await readFile(file, 'utf8')
    expect(next.startsWith('\uFEFF---\r\n')).toBe(true)
    expect(next).toContain('title: "配置说明"')
    expect(next.endsWith('---\r\n# 正文标题\r\n\r\n改过了')).toBe(true)
    expect(next.replace(/\r\n/g, '')).not.toContain('\n')
  })

  it('粘贴的图片写到原文件旁的 .assets 目录，且拒绝越界图片路径', async () => {
    const file = join(docsDir, 'pic.md')
    await writeFile(file, '正文', 'utf8')
    await writeFile(join(dir, 'secret.png'), 'secret', 'utf8')
    const doc = await store.open(file)

    const image = await store.saveImage(doc.id, Buffer.from('fake-png'), 'png')
    expect(image.url).toBe(`weibai-ext://doc/${doc.id}/pic.assets/${image.file}`)
    expect(image.markdown).toBe(`![图片](./pic.assets/${image.file})`)

    const resolved = await store.assetPath(doc.id, `pic.assets/${image.file}`)
    expect(resolved).toBe(await realpath(join(docsDir, 'pic.assets', image.file)))
    expect(await readFile(resolved, 'utf8')).toBe('fake-png')

    await expect(store.assetPath(doc.id, '../secret.png')).rejects.toThrow('不合法')
    await expect(store.assetPath(doc.id, 'pic.assets/../../secret.png')).rejects.toThrow('不合法')
    await expect(store.assetPath(doc.id, encodeURIComponent('../secret.png'))).rejects.toThrow()
    await expect(store.assetPath(doc.id, join(dir, 'secret.png'))).rejects.toThrow('不合法')
  })

  it('拒绝非 Markdown 文件与不存在的路径', async () => {
    const txt = join(docsDir, 'notes.txt')
    await writeFile(txt, 'not markdown', 'utf8')
    await expect(store.open(txt)).rejects.toThrow('.md')
    await expect(store.open(join(docsDir, 'missing.md'))).rejects.toThrow('不存在')
  })

  it('外部修改会触发变更事件', async () => {
    const file = join(docsDir, 'watch.md')
    await writeFile(file, 'v1', 'utf8')
    const doc = await store.open(file)
    const events: Array<{ id: string; updatedAt: number }> = []
    store.subscribe((event) => events.push(event))

    await delay(20)
    await writeFile(file, 'v2-external', 'utf8')
    const deadline = Date.now() + 3000
    while (events.length === 0 && Date.now() < deadline) {
      await delay(100)
    }
    expect(events.some((event) => event.id === doc.id && event.updatedAt > 0)).toBe(true)
  })
})
