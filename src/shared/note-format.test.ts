import { describe, expect, it } from 'vitest'
import {
  extractBodyTags,
  mergeTags,
  normalizeAliases,
  normalizeTag,
  parseNoteFrontmatter,
  serializeFrontmatter,
  uniqueTags
} from './note-format'

describe('normalizeTag', () => {
  it('规范化标签并拒绝纯数字或包含空白的非法标签', () => {
    expect(normalizeTag('#项目/未白')).toBe('项目/未白')
    expect(normalizeTag('  #AI  ')).toBe('AI')
    expect(normalizeTag('研究_2026')).toBe('研究_2026')
    expect(normalizeTag('1984')).toBeNull()
    expect(normalizeTag('#1984')).toBeNull()
    expect(normalizeTag('hello world')).toBeNull()
    expect(normalizeTag('#')).toBeNull()
  })
})

describe('normalizeAliases / uniqueTags', () => {
  it('alias 接受单值或数组并大小写不敏感去重', () => {
    expect(normalizeAliases('别名一')).toEqual(['别名一'])
    expect(normalizeAliases(['A', 'a', ' B ', '', 3, null])).toEqual(['A', 'B'])
    expect(normalizeAliases(undefined)).toEqual([])
  })

  it('标签合并按首次出现保留大小写并保持顺序', () => {
    expect(uniqueTags(['研究', '#研究', 'AI', 'ai', '灵感'])).toEqual(['研究', 'AI', '灵感'])
    expect(mergeTags(['研究', 'AI'], ['ai', '灵感'])).toEqual(['研究', 'AI', '灵感'])
  })
})

describe('parseNoteFrontmatter', () => {
  it('解析 YAML 子集、未知字段与原始 frontmatter', () => {
    const front = [
      'tags:',
      '  - 研究',
      '  - AI',
      'aliases: [笔记系统, "PKM"]',
      'status: active',
      'priority: 3',
      'pinned: true',
      'reviewed_at: 2026-12-24',
      'empty_value:',
      'cssclasses:',
      '  - wide',
      '# keep this comment',
      'summary: >',
      '  第一行',
      '  第二行'
    ].join('\n')
    const raw = `---\n${front}\n---\n\n# 标题\n正文 #灵感`
    const parsed = parseNoteFrontmatter(raw)
    expect(parsed.raw).toBe(front)
    expect(parsed.body).toBe('\n# 标题\n正文 #灵感')
    expect(parsed.properties).toEqual({
      tags: ['研究', 'AI'],
      aliases: ['笔记系统', 'PKM'],
      status: 'active',
      priority: 3,
      pinned: true,
      reviewed_at: '2026-12-24',
      empty_value: null,
      cssclasses: ['wide'],
      summary: '第一行 第二行'
    })
    expect(parsed.managed).toEqual({})
  })

  it('提取保留键原文并把未知键留在 properties', () => {
    const raw = [
      '---',
      'id: nt_demo',
      'title: "你好"',
      'created: 2026-12-24T00:00:00.000Z',
      'updated: 2026-12-24T01:00:00.000Z',
      'custom: keep',
      '---',
      '正文'
    ].join('\n')
    const parsed = parseNoteFrontmatter(raw)
    expect(parsed.managed).toEqual({
      id: 'nt_demo',
      title: '"你好"',
      created: '2026-12-24T00:00:00.000Z',
      updated: '2026-12-24T01:00:00.000Z'
    })
    expect(parsed.properties).toEqual({ custom: 'keep' })
    expect(parsed.body).toBe('正文')
  })

  it('逗号分隔的标签标量按数组解析，别名保留引号内逗号', () => {
    const parsed = parseNoteFrontmatter(
      '---\ntags: alpha, "beta-gamma"\naliases: [one, "two, three"]\n---\nbody'
    )
    expect(parsed.properties.tags).toEqual(['alpha', 'beta-gamma'])
    expect(parsed.properties.aliases).toEqual(['one', 'two, three'])
  })

  it('剥离 UTF-8 BOM 后再识别 frontmatter 与属性', () => {
    const parsed = parseNoteFrontmatter('\uFEFF---\nid: nt_bom\ncustom: keep\n---\n正文')
    expect(parsed.raw).toBe('id: nt_bom\ncustom: keep')
    expect(parsed.managed).toEqual({ id: 'nt_bom' })
    expect(parsed.properties).toEqual({ custom: 'keep' })
    expect(parsed.body).toBe('正文')
    expect(parseNoteFrontmatter('\uFEFF普通正文').body).toBe('普通正文')
  })

  it('开头分隔线之间的非法内容不吞正文', () => {
    const raw = '---\n\n# 标题\n\n第一段\n\n---\n\n结尾\n'
    const parsed = parseNoteFrontmatter(raw)
    expect(parsed.raw).toBeNull()
    expect(parsed.body).toBe(raw)
    expect(parsed.properties).toEqual({})
  })
})

describe('extractBodyTags', () => {
  it('忽略代码、URL 与纯数字，保留正文标签与嵌套标签', () => {
    const content = [
      '# 开头不是标签',
      '#项目/未白 和 #AI，以及 #1984',
      '`#inline` 和 https://example.com/#anchor',
      '```md',
      '#fenced',
      '```',
      '> #引用标签',
      '普通文字#连接不匹配'
    ].join('\n')
    expect(extractBodyTags(content)).toEqual(['项目/未白', 'AI', '引用标签'])
  })
})

describe('serializeFrontmatter', () => {
  it('保留未知条目原文，更新/删除补丁键并忽略保留键补丁', () => {
    const raw = [
      'tags:',
      '  - 旧标签',
      'status: draft',
      'cssclasses:',
      '  - wide',
      '# keep this comment',
      'obsolete:',
      '  - a',
      '  - b'
    ].join('\n')
    const serialized = serializeFrontmatter({
      raw,
      managed: {
        id: 'nt_demo',
        title: '新标题',
        created: '2026-12-24T00:00:00.000Z',
        updated: '2026-12-25T00:00:00.000Z'
      },
      propertyUpdates: {
        tags: ['研究', '写作'],
        status: 'done',
        obsolete: null,
        id: 'hijack'
      }
    })
    expect(serialized).toContain('id: nt_demo')
    expect(serialized).not.toContain('hijack')
    expect(serialized.match(/^id:/gm)).toHaveLength(1)
    expect(serialized).toContain('title: "新标题"')
    expect(serialized).toContain('status: done')
    expect(serialized).not.toContain('status: draft')
    expect(serialized).not.toContain('旧标签')
    expect(serialized).not.toContain('obsolete')
    expect(serialized).toContain('tags:\n  - 研究\n  - 写作')
    expect(serialized).toContain('cssclasses:\n  - wide\n# keep this comment')
    const round = parseNoteFrontmatter(`---\n${serialized}\n---\nbody`)
    expect(round.properties).toMatchObject({
      tags: ['研究', '写作'],
      status: 'done',
      cssclasses: ['wide']
    })
    expect(round.properties).not.toHaveProperty('obsolete')
  })

  it('无原始 frontmatter 时也能安全生成块', () => {
    const serialized = serializeFrontmatter({
      raw: null,
      managed: { id: 'nt_1', title: 'A: B', created: 'c', updated: 'u' },
      propertyUpdates: { aliases: ['别名'], pinned: false, empty: null }
    })
    expect(serialized).toContain('title: "A: B"')
    expect(serialized).toContain('aliases:\n  - 别名')
    expect(serialized).toContain('pinned: false')
    expect(serialized).not.toContain('empty')
  })
})
