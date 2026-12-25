import { describe, expect, it } from 'vitest'
import {
  matchesNoteQuery,
  parseNoteQuery,
  querySnippetNeedle,
  scoreNoteQuery,
  type NoteSearchDoc
} from './note-search'

const doc: NoteSearchDoc = {
  title: '分布式笔记系统设计',
  folder: '项目/未白',
  file: '项目/未白/分布式笔记系统设计.md',
  content: '这是一份草稿。分布式 笔记 系统需要本地优先。active 状态。',
  tags: ['研究', '研究/方法', 'AI'],
  aliases: ['DNotes', '笔记系统'],
  properties: { status: 'active', priority: 2, pinned: true }
}

describe('parseNoteQuery', () => {
  it('解析字段前缀、引号短语、排除与井号标签', () => {
    const query = parseNoteQuery('tag:研究 "分布式 笔记" -草稿 path:项目/阅读 title:"周会"')
    expect(query.clauses).toEqual([
      { field: 'tag', value: '研究', negated: false, phrase: false },
      { field: 'any', value: '分布式 笔记', negated: false, phrase: true },
      { field: 'any', value: '草稿', negated: true, phrase: false },
      { field: 'path', value: '项目/阅读', negated: false, phrase: false },
      { field: 'title', value: '周会', negated: false, phrase: true }
    ])
    expect(parseNoteQuery('tag:#项目/未白').clauses[0]).toMatchObject({
      field: 'tag',
      value: '项目/未白'
    })
  })

  it('空字段值被忽略，未闭合引号仍按短语读取', () => {
    expect(parseNoteQuery('tag: -草稿').clauses).toEqual([
      { field: 'any', value: '草稿', negated: true, phrase: false }
    ])
    expect(parseNoteQuery('"foo bar').clauses).toEqual([
      { field: 'any', value: 'foo bar', negated: false, phrase: true }
    ])
    expect(parseNoteQuery('   ').clauses).toEqual([])
  })
})

describe('matchesNoteQuery', () => {
  it('tag 匹配自身与嵌套子标签但不做无边界前缀匹配', () => {
    expect(matchesNoteQuery(doc, parseNoteQuery('tag:研究'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('tag:研究/方法'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('tag:#AI'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('tag:研'))).toBe(false)
    expect(matchesNoteQuery(doc, parseNoteQuery('tag:研究2'))).toBe(false)
  })

  it('path/folder/title 与正文、别名、属性词可组合 AND 与排除', () => {
    expect(matchesNoteQuery(doc, parseNoteQuery('path:项目'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('folder:未白'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('title:分布式'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('"分布式 笔记"'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('DNotes'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('active'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('tag:研究 分布式 -草稿'))).toBe(false)
    expect(matchesNoteQuery(doc, parseNoteQuery('tag:研究 分布式 -不存在'))).toBe(true)
    expect(matchesNoteQuery(doc, parseNoteQuery('title:不存在 分布式'))).toBe(false)
  })
})

describe('scoreNoteQuery', () => {
  it('标题命中高于标签/别名，标签/别名高于纯正文', () => {
    const titleScore = scoreNoteQuery(doc, parseNoteQuery('分布式笔记系统设计'))
    const tagScore = scoreNoteQuery(doc, parseNoteQuery('研究'))
    const aliasScore = scoreNoteQuery(doc, parseNoteQuery('DNotes'))
    const contentScore = scoreNoteQuery(doc, parseNoteQuery('草稿'))
    expect(titleScore).toBeGreaterThan(tagScore)
    expect(tagScore).toBeGreaterThan(contentScore)
    expect(aliasScore).toBeGreaterThan(contentScore)
    expect(contentScore).toBeGreaterThan(0)
  })
})

describe('querySnippetNeedle', () => {
  it('优先返回首个正向普通词或短语；只有字段过滤时返回空串', () => {
    expect(querySnippetNeedle(parseNoteQuery('tag:研究 "分布式 笔记" -草稿'))).toBe('分布式 笔记')
    expect(querySnippetNeedle(parseNoteQuery('tag:研究'))).toBe('')
  })
})
