import { describe, expect, it } from 'vitest'
import type { NoteMeta } from '../../shared/notes'
import {
  UNCATEGORIZED,
  buildFolderTree,
  buildMoveDestinations,
  clampFloatingPosition,
  collectFolderPaths,
  explorerFolderPath,
  folderAncestors,
  formatDayRange,
  matchesDateFilter,
  matchesLocalSearch,
  matchesTopicFilter,
  quickDayRange,
  realFolderForTarget,
  sortNames
} from './note-explorer-model'

function meta(id: string, title: string, folder: string, tags: string[], createdAt = 1, updatedAt = 2): NoteMeta {
  return { id, title, folder, file: folder ? folder + '/' + title + '.md' : title + '.md', excerpt: '摘要 ' + title, createdAt, updatedAt, hasImage: false, thumbnailUrl: null, tags, aliases: [] }
}

const notes = [
  meta('a', '分布式笔记系统设计', 'docs/未白/产品设计', ['设计', 'AI', '未白']),
  meta('b', '关系图谱交互', 'docs/未白/产品设计', ['设计', '未白']),
  meta('c', '检索增强阅读索引', '阅读/论文', ['AI', '阅读']),
  meta('d', '没有归属的一句话', '', [])
]

describe('note explorer model', () => {
  it('构建目录树：文件夹在前、未分类最后，计数递归，空文件夹保留', () => {
    const tree = buildFolderTree(notes, ['docs/未白/草稿箱'])
    const docs = tree.find((item) => item.path === 'docs')!
    expect(docs.count).toBe(2)
    const unfiled = tree[tree.length - 1]!
    expect(unfiled.path).toBe(UNCATEGORIZED)
    expect(unfiled.name).toBe('未分类')
    expect(unfiled.notes.map((note) => note.id)).toEqual(['d'])
    const wei = docs.folders[0]!
    expect(wei.folders.map((item) => item.name).sort()).toEqual(['产品设计', '草稿箱'].sort())
    expect(wei.count).toBe(2)
    expect(collectFolderPaths([{ path: 'docs', name: 'docs', count: 0, children: [{ path: 'docs/子', name: '子', count: 0, children: [] }] }])).toEqual(['docs', 'docs/子'])
  })

  it('把真实「未分类」与根目录合并到虚拟分支，并保护新建父路径', () => {
    expect(explorerFolderPath('')).toBe(UNCATEGORIZED)
    expect(explorerFolderPath('未分类')).toBe(UNCATEGORIZED)
    expect(explorerFolderPath('未分类/子')).toBe(UNCATEGORIZED + '/子')
    expect(realFolderForTarget('未分类')).toBe('')
    expect(realFolderForTarget('项目/子')).toBe('项目/子')
    expect(folderAncestors('未分类/子')).toEqual([UNCATEGORIZED, UNCATEGORIZED + '/子'])
  })

  it('话题 AND/OR 与大小写不敏感匹配', () => {
    expect(matchesTopicFilter(notes[0]!, ['设计', 'AI'], false)).toBe(true)
    expect(matchesTopicFilter(notes[0]!, ['设计', '阅读'], false)).toBe(false)
    expect(matchesTopicFilter(notes[0]!, ['设计', '阅读'], true)).toBe(true)
    expect(matchesTopicFilter(notes[0]!, ['ai'], true)).toBe(true)
  })

  it('日期按本地自然日，包含首尾；近7天是今天+前六天', () => {
    const range = quickDayRange('近 7 天')
    const today = new Date()
    const day = (d: Date): string => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
    expect(range.end).toBe(day(today))
    const sixDaysAgo = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
    expect(range.start).toBe(day(sixDaysAgo))
    expect(matchesDateFilter(meta('x', 'x', '', [], Date.now(), Date.now()), { basis: 'created', range })).toBe(true)
    expect(matchesDateFilter(meta('y', 'y', '', [], 0, 0), { basis: 'created', range })).toBe(false)
    expect(formatDayRange(range.start, range.end)).toContain('–')
  })

  it('本地即时搜索支持多词 AND、引号短语与 tag:/path: 操作符', () => {
    expect(matchesLocalSearch(notes[0]!, '分布式 系统')).toBe(true)
    expect(matchesLocalSearch(notes[0]!, '"系统笔记"')).toBe(false)
    expect(matchesLocalSearch(notes[0]!, '"分布式笔记"')).toBe(true)
    expect(matchesLocalSearch(notes[0]!, 'tag:ai path:产品设计')).toBe(true)
    expect(matchesLocalSearch(notes[3]!, 'tag:设计')).toBe(false)
    expect(sortNames('项目 2', '项目 10')).toBeLessThan(0)
  })

  it('移动目标：未分类置顶，保留空目录并按真实路径去重、按层级缩进', () => {
    const tree = buildFolderTree(notes, ['docs/未白/草稿箱'])
    const destinations = buildMoveDestinations(tree)
    expect(destinations[0]).toMatchObject({ path: '', name: '未分类', depth: 0, isRoot: true })
    const paths = destinations.map((item) => item.path)
    expect(paths).toContain('docs')
    expect(paths).toContain('docs/未白/产品设计')
    expect(paths).toContain('docs/未白/草稿箱')
    expect(paths).toContain('阅读/论文')
    expect(new Set(paths).size).toBe(paths.length)
    expect(destinations.find((item) => item.path === 'docs/未白/草稿箱')?.depth).toBe(2)
    expect(destinations.find((item) => item.path === '阅读/论文')?.pathLabel).toBe('阅读/论文')
  })

  it('浮层位置被钳制在视口内，正常位置不偏移', () => {
    expect(clampFloatingPosition(2000, -5, 1280, 720, 284, 408)).toEqual({ left: 988, top: 8 })
    expect(clampFloatingPosition(20, 30, 1280, 720, 284, 408)).toEqual({ left: 20, top: 30 })
    expect(clampFloatingPosition(2, 2, 200, 120, 284, 408)).toEqual({ left: 8, top: 8 })
  })
})
