import { describe, expect, it } from 'vitest'
import {
  isDuplicateLeadingTitle,
  normalizeHeadingText,
  normalizeOutlineHeadings
} from './note-reading'

describe('笔记阅读标题识别', () => {
  it('折叠空白并忽略首尾空格，空标题不视为重复', () => {
    expect(normalizeHeadingText('  Lighthouse   前 6 回合\n对照  ')).toBe('Lighthouse 前 6 回合 对照')
    expect(isDuplicateLeadingTitle('  分布式笔记系统设计 ', '分布式笔记系统设计')).toBe(true)
    expect(isDuplicateLeadingTitle('Lighthouse 前 6 回合', 'Lighthouse  前 6 回合')).toBe(true)
    expect(isDuplicateLeadingTitle('', '')).toBe(false)
    expect(isDuplicateLeadingTitle('标题', '另一个标题')).toBe(false)
    expect(isDuplicateLeadingTitle('Title', 'title')).toBe(false)
  })
})

describe('大纲层级归一化与重复标题剔除', () => {
  it('首个 H1 与笔记标题一致时省略，H2/H3 归一为一级/二级章节', () => {
    const result = normalizeOutlineHeadings(
      [
        { text: '核心修复', rawLevel: 1 },
        { text: '关键证据', rawLevel: 2 },
        { text: '对照结论', rawLevel: 3 }
      ],
      '核心修复'
    )
    expect(result).toEqual([
      { text: '关键证据', level: 1 },
      { text: '对照结论', level: 2 }
    ])
  })

  it('首个 H1 与笔记标题不一致时保留，并按相对层级映射', () => {
    expect(
      normalizeOutlineHeadings(
        [
          { text: '另一份 H1', rawLevel: 1 },
          { text: '小节', rawLevel: 2 },
          { text: '细目', rawLevel: 3 }
        ],
        '笔记标题'
      )
    ).toEqual([
      { text: '另一份 H1', level: 1 },
      { text: '小节', level: 2 },
      { text: '细目', level: 3 }
    ])
  })

  it('没有 H1 时以实际最小标题级别为一级章节，不缩小字号来区分层级', () => {
    expect(
      normalizeOutlineHeadings(
        [
          { text: '一', rawLevel: 2 },
          { text: '二', rawLevel: 3 },
          { text: '三', rawLevel: 3 }
        ],
        '无 H1 标题'
      )
    ).toEqual([
      { text: '一', level: 1 },
      { text: '二', level: 2 },
      { text: '三', level: 2 }
    ])
  })

  it('只剔除首个匹配的 H1，后续同名 H1 与无标题情况安全处理', () => {
    expect(
      normalizeOutlineHeadings(
        [
          { text: '开篇 H1', rawLevel: 1 },
          { text: '笔记标题', rawLevel: 1 }
        ],
        '笔记标题'
      )
    ).toEqual([
      { text: '开篇 H1', level: 1 },
      { text: '笔记标题', level: 1 }
    ])
    expect(normalizeOutlineHeadings([], '标题')).toEqual([])
  })
})
