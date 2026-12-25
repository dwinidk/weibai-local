import type { Ref } from 'react'
import { NoteLayoutGlyph } from './NoteLayoutGlyph'
import { NOTE_LAYOUTS, layoutAriaLabel, type NoteLayout } from './note-layout'

export interface NoteLayoutToggleProps {
  layout: NoteLayout
  onCycle(): void
  glyphRef?: Ref<HTMLSpanElement>
}

/**
 * 单一三态布局按钮：浏览（三栏）→ 知识面板（四栏）→ 专注阅读（两栏）。
 * 使用原生 button；Enter / Space 与点击都由浏览器合成 click。按钮不重建，切换后焦点留在原处。
 */
export function NoteLayoutToggle({ layout, onCycle, glyphRef }: NoteLayoutToggleProps) {
  const config = NOTE_LAYOUTS[layout]
  return (
    <div className="nm-layout-switch">
      <button
        type="button"
        className="nm-layout-toggle"
        data-note-layout={layout}
        aria-label={layoutAriaLabel(layout)}
        aria-controls="note-workspace-layout note-outline"
        onClick={onCycle}
      >
        <span className="nm-layout-glyph" ref={glyphRef} aria-hidden="true">
          <NoteLayoutGlyph layout={layout} />
        </span>
      </button>
      <span className="nm-layout-tooltip" aria-hidden="true">
        <span className="nm-layout-tooltip__state">{config.label}</span>
        <span className="nm-layout-tooltip__next">下一步：{config.action}</span>
      </span>
    </div>
  )
}
