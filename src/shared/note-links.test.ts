import { describe, expect, it } from 'vitest'
import {
  contextAround,
  findUnlinkedMentions,
  parseWikilinks,
  resolveWikilink,
  rewriteWikilinks,
  wikilinkTargetAtOffset,
  type WikiResolvableNote
} from './note-links'

describe('parseWikilinks', () => {
  it('解析 wikilink、别名、标题锚点、块引用、嵌入与本文锚点', () => {
    const content = [
      '普通 [[目标]] 与 [[目标#标题|别名]]',
      '路径 [[folder/目标#^abc]] 和嵌入 ![[嵌入笔记]]',
      '本文 [[#只本文]]',
      '`[[行内代码]]`',
      '```md',
      '[[围栏内]]',
      '```',
      '%%[[注释内]]%%',
      '英文 [[Daily Note]]'
    ].join('\n')
    const links = parseWikilinks(content)
    expect(links.map((link) => ({
      raw: link.raw,
      target: link.target,
      heading: link.heading,
      blockId: link.blockId,
      alias: link.alias,
      embed: link.embed
    }))).toEqual([
      { raw: '[[目标]]', target: '目标', heading: null, blockId: null, alias: null, embed: false },
      { raw: '[[目标#标题|别名]]', target: '目标', heading: '标题', blockId: null, alias: '别名', embed: false },
      { raw: '[[folder/目标#^abc]]', target: 'folder/目标', heading: null, blockId: 'abc', alias: null, embed: false },
      { raw: '![[嵌入笔记]]', target: '嵌入笔记', heading: null, blockId: null, alias: null, embed: true },
      { raw: '[[#只本文]]', target: '', heading: '只本文', blockId: null, alias: null, embed: false },
      { raw: '[[Daily Note]]', target: 'Daily Note', heading: null, blockId: null, alias: null, embed: false }
    ])
    expect(content.slice(links[0]!.start, links[0]!.end)).toBe('[[目标]]')
    expect(links[0]!.resolvedId).toBeNull()
  })
})

describe('resolveWikilink', () => {
  const notes: WikiResolvableNote[] = [
    { id: 'a', title: '分布式笔记', file: '项目/分布式笔记.md', folder: '项目', aliases: ['分布式', 'PKM'] },
    { id: 'b', title: '卡片盒笔记法', file: '阅读/卡片盒笔记法.md', folder: '阅读', aliases: ['Zettelkasten'] },
    { id: 'c', title: '同名', file: 'A/同名.md', folder: 'A', aliases: [] },
    { id: 'd', title: '同名', file: 'B/同名.md', folder: 'B', aliases: [] }
  ]

  it('按标题、别名、路径与 .md 后缀解析', () => {
    expect(resolveWikilink('分布式笔记', notes)?.id).toBe('a')
    expect(resolveWikilink('分布式', notes)?.id).toBe('a')
    expect(resolveWikilink('项目/分布式笔记.md', notes)?.id).toBe('a')
    expect(resolveWikilink('卡片盒笔记法', notes)?.id).toBe('b')
    expect(resolveWikilink('Zettelkasten', notes)?.id).toBe('b')
    expect(resolveWikilink('不存在', notes)).toBeNull()
  })

  it('同名笔记优先同文件夹，否则稳定选择', () => {
    expect(resolveWikilink('同名', notes, { id: 'other', folder: 'B' })?.id).toBe('d')
    expect(resolveWikilink('同名', notes, { id: 'other', folder: 'A' })?.id).toBe('c')
    expect(resolveWikilink('同名', notes)?.id).toBe('c')
  })

  it('空 target 解析为来源笔记自身', () => {
    expect(resolveWikilink('', notes, { id: 'a', folder: '项目' })?.id).toBe('a')
    expect(resolveWikilink('', notes)).toBeNull()
  })
})

describe('rewriteWikilinks', () => {
  it('只改写 target，保留嵌入、锚点、别名与代码块中的原文', () => {
    const content = 'A [[旧标题#小节|显示]] B ![[旧标题]] C `[[旧标题]]`\n[[folder/旧标题]]'
    const result = rewriteWikilinks(content, (link) => {
      if (link.target === 'folder/旧标题') return 'folder/新标题'
      return link.target === '旧标题' ? '新标题' : null
    })
    expect(result).toBe('A [[新标题#小节|显示]] B ![[新标题]] C `[[旧标题]]`\n[[folder/新标题]]')
  })
})

describe('findUnlinkedMentions', () => {
  it('查找正文未链接提及，跳过已链接文本、代码与注释', () => {
    const content = [
      '正文提到目标笔记，又一次目标笔记。',
      '[[目标笔记]] 已链接。',
      '`目标笔记` 在行内代码中。',
      '```',
      '目标笔记',
      '```',
      '%%目标笔记%%',
      '这是别名出现。'
    ].join('\n')
    const mentions = findUnlinkedMentions(content, ['目标笔记', '别名'])
    expect(mentions.map((item) => item.term)).toEqual(['目标笔记', '目标笔记', '别名'])
    expect(mentions[0]?.context).toContain('正文提到目标笔记')
    expect(mentions[0]?.start).toBe(content.indexOf('目标笔记'))
  })
})

describe('contextAround', () => {
  it('返回包含命中位置的单行上下文并限制长度', () => {
    const content = '第一行\n' + '很长的前缀'.repeat(30) + '命中词' + '后缀'.repeat(30) + '\n最后一行'
    const start = content.indexOf('命中词')
    const context = contextAround(content, start, start + 3, 80)
    expect(context).toContain('命中词')
    expect(context.length).toBeLessThanOrEqual(82)
  })
})

describe('wikilinkTargetAtOffset', () => {
  it('返回光标所在 wikilink 的目标部分，忽略别名与锚点', () => {
    const text = '前 [[目标#小节|别名]] 与 ![[folder/图片.png]] 后'
    expect(wikilinkTargetAtOffset(text, text.indexOf('目标'))).toBe('目标')
    expect(wikilinkTargetAtOffset(text, text.indexOf('别名'))).toBe('目标')
    expect(wikilinkTargetAtOffset(text, text.indexOf('图片'))).toBe('folder/图片.png')
    expect(wikilinkTargetAtOffset(text, text.indexOf('后'))).toBeNull()
    expect(wikilinkTargetAtOffset('[[#仅本文]]', 3)).toBe('')
  })
})
