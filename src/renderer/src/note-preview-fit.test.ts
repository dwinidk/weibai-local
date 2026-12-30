import { describe, expect, it } from 'vitest'
import {
  fitNotePreviewCount,
  NOTE_PREVIEW_FALLBACK_MORE_HEIGHT,
  NOTE_PREVIEW_MAX
} from './note-preview-fit'

describe('笔记磁贴的一页容量计算', () => {
  it('空间足够时展示全部笔记，不再保留“更多”行', () => {
    expect(
      fitNotePreviewCount({
        totalNotes: 9,
        availableHeight: 900,
        rowHeights: Array.from({ length: 9 }, () => 90),
        moreRowHeight: 49
      })
    ).toBe(9)
  })

  it('空间不足时为“更多笔记”预留一行，只展示能完整放下的最新若干条', () => {
    // 5 条正文行 450px + 更多行 49px = 499px；第 6 条需要 540 + 49。
    expect(
      fitNotePreviewCount({
        totalNotes: 8,
        availableHeight: 499,
        rowHeights: Array.from({ length: 8 }, () => 90),
        moreRowHeight: 49
      })
    ).toBe(5)
  })

  it('放得下最后一条但放不下“更多”行时，也不会多留一个悬空的更多入口', () => {
    // 4 条共 360px，刚好占满；若只剩 350px，则 3 条 + 更多行 = 319px。
    const four = Array.from({ length: 4 }, () => 90)
    expect(
      fitNotePreviewCount({ totalNotes: 4, availableHeight: 360, rowHeights: four })
    ).toBe(4)
    expect(
      fitNotePreviewCount({
        totalNotes: 4,
        availableHeight: 350,
        rowHeights: four,
        moreRowHeight: 49
      })
    ).toBe(3)
  })

  it('行高不完全一致时按累计真实高度计算，而不是固定除以平均行高', () => {
    const heights = [90, 90, 90, 90, 90, 106, 106, 106, 106]
    // 6 条 = 556px，加更多行 49px = 605px；7 条 = 662px，加更多行 = 711px。
    expect(
      fitNotePreviewCount({
        totalNotes: 9,
        availableHeight: 700,
        rowHeights: heights,
        moreRowHeight: 49
      })
    ).toBe(6)
  })

  it('尚未测量的候选行用已测行高均值估算，先探索可展示数量', () => {
    // 已知两条 90px，8 条全部按 90px 估：7 条 + 更多行 = 679px；8 条 = 720px。
    expect(
      fitNotePreviewCount({
        totalNotes: 8,
        availableHeight: 700,
        rowHeights: [90, 90],
        moreRowHeight: 49
      })
    ).toBe(7)
  })

  it('无论窗口多高都不超过安全上限，避免超高屏幕一次铺出过多条目', () => {
    expect(
      fitNotePreviewCount({
        totalNotes: 100,
        availableHeight: 100_000,
        rowHeights: Array.from({ length: NOTE_PREVIEW_MAX }, () => 90)
      })
    ).toBe(NOTE_PREVIEW_MAX)
  })

  it('极端矮小或非法输入时仍保持可操作且不抛错', () => {
    expect(
      fitNotePreviewCount({
        totalNotes: 8,
        availableHeight: 40,
        rowHeights: Array.from({ length: 8 }, () => 90)
      })
    ).toBe(1)
    expect(
      fitNotePreviewCount({ totalNotes: 0, availableHeight: 600, rowHeights: [] })
    ).toBe(0)
    expect(
      fitNotePreviewCount({
        totalNotes: 3,
        availableHeight: 260,
        rowHeights: [Number.NaN, -1, undefined]
      })
    ).toBe(2)
    expect(
      fitNotePreviewCount({
        totalNotes: 3,
        availableHeight: 220,
        rowHeights: [],
        moreRowHeight: NOTE_PREVIEW_FALLBACK_MORE_HEIGHT
      })
    ).toBe(1)
  })
})
