import { describe, expect, it } from 'vitest'
import type { NoteMeta, NoteSearchHit } from '../../shared/notes'
import {
  ALL_FOLDERS,
  ROOT_FOLDER,
  buildNoteViewItems,
  buildTagCounts,
  formatPropertyValue,
  matchesTagFilter,
  resolveNewNoteFolder
} from './note-workspace'

function meta(id: string, title: string, folder: string, tags: string[]): NoteMeta {
  return {
    id,
    title,
    folder,
    file: folder ? `${folder}/${title}.md` : `${title}.md`,
    excerpt: `摘要 ${title}`,
    createdAt: 1,
    updatedAt: 2,
    hasImage: false,
    thumbnailUrl: null,
    tags,
    aliases: []
  }
}

const notes = [
  meta('a', '分布式笔记', '项目/未白', ['研究/方法', '架构']),
  meta('b', '周会记录', '项目', ['研究', '项目/未白']),
  meta('c', '根目录笔记', '', ['架構']),
  meta('d', '归档', '项目/归档', [])
]

describe('buildTagCounts', () => {
  it('按出现次数降序、次数相同按名称排序，并按大小写不敏感去重', () => {
    const counts = buildTagCounts([...notes, meta('e', '重复', '', ['架构', '架构'])])
    expect(counts.find((item) => item.tag.toLowerCase() === '架构')?.count).toBe(2)
    expect(counts[0]?.count).toBeGreaterThanOrEqual(counts[1]?.count ?? 0)
    expect(counts.map((item) => item.tag).filter((tag) => tag.toLowerCase() === '架构')).toHaveLength(1)
  })
})

describe('matchesTagFilter', () => {
  it('标签筛选包含嵌套子标签且大小写不敏感', () => {
    expect(matchesTagFilter(['研究/方法'], '研究')).toBe(true)
    expect(matchesTagFilter(['研究/方法'], '研究/方')).toBe(false)
    expect(matchesTagFilter(['AI'], 'ai')).toBe(true)
    expect(matchesTagFilter([], '研究')).toBe(false)
  })
})

describe('buildNoteViewItems', () => {
  it('无搜索时按文件夹 + 标签交集过滤并沿用笔记摘要', () => {
    const result = buildNoteViewItems(notes, { folderFilter: '项目', tagFilter: '研究', searchHits: null })
    expect(result.map((item) => item.note.id)).toEqual(['a', 'b'])
    expect(result[0]).toMatchObject({ excerpt: '摘要 分布式笔记', fromSearch: false })
    expect(buildNoteViewItems(notes, { folderFilter: ROOT_FOLDER, tagFilter: '', searchHits: null }).map((item) => item.note.id)).toEqual(['c'])
    expect(buildNoteViewItems(notes, { folderFilter: ALL_FOLDERS, tagFilter: '', searchHits: null })).toHaveLength(4)
  })

  it('搜索命中按相关度顺序、使用命中片段，并继续与文件夹/标签取交集', () => {
    const hits: NoteSearchHit[] = [
      { note: notes[1]!, snippet: '……周会 研究……', score: 9 },
      { note: notes[0]!, snippet: '……分布式 研究……', score: 5 },
      { note: notes[2]!, snippet: '……根目录 研究……', score: 3 }
    ]
    const result = buildNoteViewItems(notes, { folderFilter: '项目', tagFilter: '研究', searchHits: hits })
    expect(result.map((item) => item.note.id)).toEqual(['b', 'a'])
    expect(result[0]).toMatchObject({ excerpt: '……周会 研究……', fromSearch: true })
    expect(buildNoteViewItems(notes, { folderFilter: ALL_FOLDERS, tagFilter: '', searchHits: [] })).toEqual([])
  })
})

describe('resolveNewNoteFolder', () => {
  it('具体文件夹与根目录沿用浏览上下文，“全部笔记”时使用默认文件夹', () => {
    expect(resolveNewNoteFolder('项目', '收件箱')).toBe('项目')
    expect(resolveNewNoteFolder(ROOT_FOLDER, '收件箱')).toBe('')
    expect(resolveNewNoteFolder(ALL_FOLDERS, '收件箱')).toBe('收件箱')
    expect(resolveNewNoteFolder(ALL_FOLDERS, '')).toBe('')
  })
})

describe('formatPropertyValue', () => {
  it('数组用顿号连接，空值与布尔值稳定展示', () => {
    expect(formatPropertyValue(['本地优先', '双向链接'])).toBe('本地优先、双向链接')
    expect(formatPropertyValue([])).toBe('—')
    expect(formatPropertyValue(null)).toBe('—')
    expect(formatPropertyValue('')).toBe('—')
    expect(formatPropertyValue(true)).toBe('true')
    expect(formatPropertyValue(3)).toBe('3')
    expect(formatPropertyValue('active')).toBe('active')
  })
})
