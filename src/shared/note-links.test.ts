import { describe, expect, it } from 'vitest'
import {
  contextAround,
  createWikilinkResolver,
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


describe('createWikilinkResolver', () => {
  // 保留旧实现作为测试参照：同样的优先级、同目录偏好与稳定排序，但每次逐条遍历全部候选。
  function referenceResolve(
    rawTarget: string,
    notes: readonly WikiResolvableNote[],
    source?: { id: string; folder: string }
  ): WikiResolvableNote | null {
    const normalize = (raw: string): string =>
      raw
        .normalize('NFC')
        .trim()
        .replace(/\\/g, '/')
        .replace(/^\.\//, '')
        .replace(/^\/+/, '')
        .replace(/\/+/g, '/')
        .replace(/\.md$/i, '')
        .replace(/\/+$/, '')
    const pickBest = (candidates: WikiResolvableNote[]): WikiResolvableNote =>
      [...candidates].sort((a, b) => {
        if (source) {
          const sameA = a.folder === source.folder ? 0 : 1
          const sameB = b.folder === source.folder ? 0 : 1
          if (sameA !== sameB) return sameA - sameB
        }
        if (a.file.length !== b.file.length) return a.file.length - b.file.length
        const byFile = a.file.localeCompare(b.file, 'zh-CN')
        if (byFile !== 0) return byFile
        return a.id.localeCompare(b.id)
      })[0]!
    const target = normalize(rawTarget)
    if (!target) {
      if (!source) return null
      return notes.find((note) => note.id === source.id) ?? null
    }
    const lower = target.toLowerCase()
    const tiers: WikiResolvableNote[][] = []
    if (target.includes('/')) {
      tiers.push(notes.filter((note) => normalize(note.file).toLowerCase() === lower))
    }
    tiers.push(
      notes.filter((note) => note.title.normalize('NFC').trim().toLowerCase() === lower),
      notes.filter((note) => {
        const base = note.file.replace(/\\/g, '/').split('/').pop() ?? note.file
        return normalize(base).toLowerCase() === lower
      }),
      notes.filter((note) =>
        note.aliases.some((alias) => alias.normalize('NFC').trim().toLowerCase() === lower)
      )
    )
    for (const candidates of tiers) {
      if (candidates.length > 0) return pickBest(candidates)
    }
    return null
  }

  const notes: WikiResolvableNote[] = [
    { id: 'a1', title: '同名', file: 'A/同名.md', folder: 'A', aliases: ['共享别名', 'alias-x'] },
    { id: 'b1', title: '同名', file: 'B/同名.md', folder: 'B', aliases: ['共享别名'] },
    { id: 'c1', title: '更长的文件名', file: 'A/名.md', folder: 'A', aliases: ['同名', '标题别名'] },
    { id: 'd1', title: 'Café', file: '文档/Café.md', folder: '文档', aliases: ['☕', 'cafe'] },
    { id: 'e1', title: 'Cafe\u0301', file: '文档/Cafe\u0301.md', folder: '文档', aliases: [] },
    { id: 'f1', title: 'NotAFile', file: 'X/ActualStem.md', folder: 'X', aliases: ['ActualStem', 'path-alias'] },
    { id: 'g1', title: 'Path Only', file: 'Deep/Path/Name.md', folder: 'Deep/Path', aliases: [] },
    { id: 'h1', title: 'Upper Ext', file: 'Docs/Upper.md', folder: 'Docs', aliases: ['UpperAlias'] },
    { id: 'i1', title: 'Dup', file: 'C/Dup.md', folder: 'C', aliases: ['dup-alias', 'dup-alias'] },
    { id: 'j1', title: 'Dup', file: 'A/Dup.md', folder: 'A', aliases: [] },
    { id: 'k1', title: 'Same Length', file: 'C/Same.md', folder: 'C', aliases: ['same-alias'] },
    { id: 'l1', title: 'Same Length', file: 'A/Same.md', folder: 'A', aliases: [] }
  ]
  const targets = [
    '',
    '   ',
    '同名',
    ' 同名 ',
    '同名.md',
    'a/同名',
    'A/同名.md',
    './A/同名.md',
    'A\\同名',
    'B/同名.MD',
    '共享别名',
    '标题别名',
    'cafe',
    'café',
    'CAFÉ',
    'ActualStem',
    'X/ActualStem',
    'path-alias',
    'Deep/Path/Name',
    'Deep/Path/Name.md',
    'Name',
    'UpperAlias',
    'dup-alias',
    'Dup',
    'same-alias',
    'Same Length',
    './不存在',
    '不存在'
  ]
  const sources = [undefined, { id: 'z9', folder: 'B' }, { id: 'z9', folder: 'A' }, { id: 'c1', folder: 'A' }]

  it('标题、文件名、显式路径、别名与同目录决策逐一与旧实现一致', () => {
    const resolve = createWikilinkResolver(notes)
    for (const target of targets) {
      for (const source of sources) {
        const expected = referenceResolve(target, notes, source)?.id ?? null
        const actual = resolve(target, source)?.id ?? null
        expect(actual, 'target=' + JSON.stringify(target) + ' source=' + JSON.stringify(source)).toBe(expected)
        expect(resolveWikilink(target, notes, source)?.id ?? null).toBe(expected)
      }
    }
  })

  it('同一别名重复声明不会改变候选结果；空目标仍解析回来源笔记', () => {
    const resolve = createWikilinkResolver(notes)
    expect(resolve('dup-alias')).toMatchObject({ id: 'i1' })
    expect(resolve('', { id: 'i1', folder: 'C' })).toMatchObject({ id: 'i1' })
    expect(resolve('')).toBeNull()
  })
})
