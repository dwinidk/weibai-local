/** 云端同步窗口与入口按钮共用的中性线性图标。 */
const glyphs = {
  cloud: 'M6.5 17a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.2A4 4 0 1 1 18 17m-6 3v-9m-3 3 3-3 3 3',
  device: 'M3 5h18v12H3zM8 21h8m-4-4v4',
  close: 'm6 6 12 12M18 6 6 18',
  arrow: 'M4 12h15m-5-5 5 5-5 5',
  back: 'M20 12H5m5-5-5 5 5 5',
  check: 'm5 12 4 4 10-10',
  note: 'M5 3h9l5 5v13H5zm9 0v6h5M8 13h8m-8 4h6',
  todo: 'M5 4h14v16H5zm3 8 2.5 2.5L16 9',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-11v6m0-10v.1',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-15v5l3 2',
  alert: 'M12 3 2 20h20L12 3Zm0 7v4m0 3v.1',
  minus: 'M5 12h14',
  external: 'M13 4h7v7m0-7-9 9m7 0v7H4V6h7'
} as const

export type SyncIconName = keyof typeof glyphs

export function SyncIcon({ name = 'cloud', size = 18 }: { name?: SyncIconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={glyphs[name]} />
    </svg>
  )
}