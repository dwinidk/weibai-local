/** 磁贴里的笔记列表最多展示多少条；防止超高窗口一次铺满过多条目。 */
export const NOTE_PREVIEW_MAX = 12
/** 容器极端矮小时至少保留一条可操作结果，余下内容交给滚动。 */
export const NOTE_PREVIEW_MIN = 1
/** 尚未测量的候选行使用的保守估计，CSS 单行摘要行高约 89px、两行约 106px。 */
export const NOTE_PREVIEW_FALLBACK_ROW_HEIGHT = 90
/** “更多笔记”行的默认占位高度，约等于 48px 最小高度加 1px 分隔线。 */
export const NOTE_PREVIEW_FALLBACK_MORE_HEIGHT = 49

export interface NotePreviewFitInput {
  totalNotes: number
  /** 已扣除上下内边距后，列表实际可用的像素高度。 */
  availableHeight: number
  /** 按展示顺序记录的已测量行高；未测量的候选行留空。 */
  rowHeights: ReadonlyArray<number | undefined>
  moreRowHeight?: number
  minVisible?: number
  maxVisible?: number
}

/**
 * 根据真实可用高度决定这一页展示多少条笔记。
 *
 * 目标不是写死某个条数，而是尽量填满一页：
 * - 全部笔记都能放下时，返回全部条数，不再显示“更多笔记”；
 * - 放不下时，给“更多笔记”行预留高度，返回能完整放下的最大前缀；
 * - 尚未测量的候选行用已测量行高的均值估算，下一次布局测量后会收敛到准确值。
 */
export function fitNotePreviewCount({
  totalNotes,
  availableHeight,
  rowHeights,
  moreRowHeight = NOTE_PREVIEW_FALLBACK_MORE_HEIGHT,
  minVisible = NOTE_PREVIEW_MIN,
  maxVisible = NOTE_PREVIEW_MAX
}: NotePreviewFitInput): number {
  if (!Number.isFinite(totalNotes) || totalNotes <= 0) return 0
  const safeTotal = Math.floor(totalNotes)
  const safeMax = Number.isFinite(maxVisible) ? Math.max(1, Math.floor(maxVisible)) : NOTE_PREVIEW_MAX
  const cap = Math.min(safeTotal, safeMax)
  if (!Number.isFinite(availableHeight) || availableHeight <= 0) return cap

  const knownHeights: number[] = []
  for (let i = 0; i < cap; i += 1) {
    const height = rowHeights[i]
    if (typeof height === 'number' && Number.isFinite(height) && height > 0) {
      knownHeights.push(height)
    }
  }
  const estimatedRowHeight = knownHeights.length
    ? knownHeights.reduce((sum, height) => sum + height, 0) / knownHeights.length
    : NOTE_PREVIEW_FALLBACK_ROW_HEIGHT
  const heightAt = (index: number): number => {
    const measured = rowHeights[index]
    return typeof measured === 'number' && Number.isFinite(measured) && measured > 0
      ? measured
      : estimatedRowHeight
  }
  const safeMoreHeight =
    Number.isFinite(moreRowHeight) && moreRowHeight > 0
      ? moreRowHeight
      : NOTE_PREVIEW_FALLBACK_MORE_HEIGHT
  const safeMin = Math.min(cap, Math.max(1, Math.floor(minVisible)))

  let best = 0
  let cardsHeight = 0
  for (let count = 1; count <= cap; count += 1) {
    cardsHeight += heightAt(count - 1)
    const needsMoreRow = count < safeTotal
    const requiredHeight = cardsHeight + (needsMoreRow ? safeMoreHeight : 0)
    // 亚像素取整留 0.5px 容差，避免刚好贴底时少显示一条。
    if (requiredHeight <= availableHeight + 0.5) best = count
  }
  return best > 0 ? best : safeMin
}
