import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NoteVault } from './note-vault'

let dir: string
let vault: NoteVault | null = null

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'weibai-perf-'))
})

afterEach(async () => {
  await vault?.dispose()
  vault = null
  await rm(dir, { recursive: true, force: true })
})

function pad(value: number): string {
  return String(value).padStart(4, '0')
}

async function writeNote(
  folder: string,
  fileName: string,
  id: string,
  title: string,
  body: string
): Promise<void> {
  const target = join(dir, 'notes', folder)
  await mkdir(target, { recursive: true })
  await writeFile(
    join(target, fileName),
    [
      '---',
      'id: ' + id,
      'title: "' + title + '"',
      'created: "2026-01-01T00:00:00.000Z"',
      'updated: "2026-01-01T00:00:00.000Z"',
      '---',
      body
    ].join('\n'),
    'utf8'
  )
}

describe('NoteVault 搜索分页契约', () => {
  beforeEach(async () => {
    for (let i = 0; i < 120; i += 1) {
      const tags = ['#all120']
      if (i < 29) tags.push('#size29')
      if (i < 30) tags.push('#size30')
      if (i < 31) tags.push('#size31')
      await writeNote(
        '',
        'Note ' + pad(i) + '.md',
        'nt_' + pad(i),
        'Note ' + pad(i),
        '# Note ' + pad(i) + '\n\ncommon-marker\n\n' + tags.join(' ')
      )
    }
    vault = new NoteVault(dir)
    await vault.init()
  })

  it('0 / 29 / 30 / 31 / 120 条命中都返回截断前总数与准确分页', () => {
    const v = vault!
    expect(v.searchPage('不存在的词', 30, 0)).toEqual({ hits: [], total: 0 })
    expect(v.searchPage('tag:size29', 30, 0).total).toBe(29)
    expect(v.searchPage('tag:size30', 30, 0).total).toBe(30)
    expect(v.searchPage('tag:size30', 30, 30).hits).toHaveLength(0)

    const size31 = v.searchPage('tag:size31', 30, 0)
    expect(size31.total).toBe(31)
    expect(size31.hits).toHaveLength(30)
    const size31Tail = v.searchPage('tag:size31', 30, 30)
    expect(size31Tail.total).toBe(31)
    expect(size31Tail.hits).toHaveLength(1)
    expect(new Set([...size31.hits, ...size31Tail.hits].map((hit) => hit.note.id)).size).toBe(31)

    expect(v.searchPage('tag:all120', 30, 0).total).toBe(120)
    expect(v.searchPage('tag:all120', 30, 29).hits).toHaveLength(30)
    expect(v.searchPage('tag:all120', 30, 31).hits).toHaveLength(30)
    expect(v.searchPage('tag:all120', 30, 120).hits).toHaveLength(0)
  })

  it('逐页合并与同版本完整结果一致，不重不漏且顺序稳定', () => {
    const v = vault!
    const full = v.searchPage('tag:all120', 200, 0)
    expect(full.total).toBe(120)
    expect(full.hits).toHaveLength(120)

    const merged: string[] = []
    let offset = 0
    while (offset < full.total) {
      const page = v.searchPage('tag:all120', 30, offset)
      expect(page.total).toBe(120)
      merged.push(...page.hits.map((hit) => hit.note.id))
      offset += page.hits.length
    }
    expect(merged).toHaveLength(120)
    expect(new Set(merged).size).toBe(120)
    expect(merged).toEqual(full.hits.map((hit) => hit.note.id))

    const again = v.searchPage('tag:all120', 30, 0)
    expect(again.hits.map((hit) => hit.note.id)).toEqual(
      full.hits.slice(0, 30).map((hit) => hit.note.id)
    )
  })
})

describe('NoteVault 大规模环形链接仍保留完整连接语义', () => {
  it('250 篇环形链接：反链、未链接提及与图谱度数完整且不重复', async () => {
    const count = 250
    for (let i = 0; i < count; i += 1) {
      const next = 'Note ' + pad((i + 1) % count)
      const plainMention = i > 0 && i % 2 === 0 ? '正文另外提到 Note 0000。' : ''
      await writeNote(
        '',
        'Note ' + pad(i) + '.md',
        'nt_' + pad(i),
        'Note ' + pad(i),
        '# Note ' + pad(i) + '\n\n链接 [[ ' + next + ' ]] 与上下文。\n\n' + plainMention
      )
    }
    vault = new NoteVault(dir)
    await vault.init()
    const v = vault!

    const connections = v.getConnections('nt_0000')
    expect(connections).not.toBeNull()
    expect(connections!.outgoing).toHaveLength(1)
    expect(connections!.outgoing[0]).toMatchObject({ resolvedId: 'nt_0001' })
    expect(connections!.backlinks).toHaveLength(1)
    expect(connections!.backlinks[0]?.sourceId).toBe('nt_0249')
    expect(connections!.unlinkedMentions).toHaveLength(124)
    expect(new Set(connections!.unlinkedMentions.map((item) => item.sourceId)).size).toBe(124)
    expect(connections!.unlinkedMentions.every((item) => item.context.includes('Note 0000'))).toBe(true)

    const graph = v.getGraph()
    expect(graph.nodes).toHaveLength(count)
    expect(graph.edges).toHaveLength(count)
    expect(graph.nodes.find((node) => node.id === 'nt_0000')).toMatchObject({
      inDegree: 1,
      outDegree: 1
    })
    expect(graph.unresolved).toHaveLength(0)
  })
})
