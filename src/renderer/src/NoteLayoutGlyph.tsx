import type { NoteLayout } from './note-layout'

/**
 * 三态共用的微缩笔记窗口。外框固定，内部用导航竖条、正文横线与实心知识面板区分形态，
 * 不依赖按钮底色。三态图形中的强调短线由 .nm-layout-glyph__accent 读取布局主题 Token。
 */
export function NoteLayoutGlyph({ layout }: { layout: NoteLayout }) {
  return (
    <svg
      width={25}
      height={25}
      viewBox="0 0 26 26"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.45}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="5" width="22" height="16" rx="2.8" />
      {layout === 'browse' && (
        <>
          <path d="M8 5v16m6-16v16" />
          <path
            d="M4.25 8h1.5v10h-1.5z"
            fill="currentColor"
            fillOpacity=".45"
            stroke="none"
          />
          <path d="M10.25 9.5h1.5m-1.5 3h1.5m-1.5 3h1.5" />
          <path d="M16.75 10h4.5m-4.5 3h3.25m-3.25 3h4.5" strokeOpacity=".72" />
        </>
      )}
      {layout === 'inspect' && (
        <>
          <path d="M6.5 5v16m5-16v16m6.5-16v16" />
          <path
            d="M18.7 5.7h2.5a2.1 2.1 0 0 1 2.1 2.1v10.4a2.1 2.1 0 0 1-2.1 2.1h-2.5z"
            fill="currentColor"
            stroke="none"
          />
          <path d="M8.65 10h.7m-.7 3h.7m-.7 3h.7m4.9-6h1.5m-1.5 3h1.5m-1.5 3h1.5" />
          <path
            d="M20.3 10h1.4m-1.4 3h1.4m-1.4 3h1.4"
            className="nm-layout-glyph__accent"
          />
        </>
      )}
      {layout === 'focus' && (
        <>
          <path d="M16.5 5v16" />
          <path d="M19.5 10h1.75m-1.75 3h1.75m-1.75 3h1.75" />
          <path d="M5.5 10h7.5m-7.5 3h7.5m-7.5 3h5" strokeOpacity=".65" />
        </>
      )}
    </svg>
  )
}
