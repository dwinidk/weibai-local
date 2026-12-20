import type { ReactElement } from 'react'

type IconProps = { className?: string }

export function BrandMark({ variant, className }: { variant: 'todo' | 'notes' | 'focus'; className?: string }): ReactElement {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect className="wb-brand-frame" x="2.75" y="2.75" width="26.5" height="26.5" rx="1.5" />
      {variant === 'notes' ? (
        <>
          <path d="M10.5 8.5H18l3.5 3.5v11h-11z" />
          <path d="M18 8.5V12h3.5" />
          <path d="M13.5 15.5h5M13.5 18.5h5" />
        </>
      ) : variant === 'focus' ? (
        <>
          <circle cx="16" cy="16" r="6.2" />
          <circle cx="16" cy="16" r="2.2" fill="currentColor" stroke="none" />
          <path d="M16 5.4v2.4M16 24.2v2.4M5.4 16h2.4M24.2 16h2.4" />
        </>
      ) : (
        <>
          <path d="M14 7H7v7h7v-4h-4v1.5" />
          <path d="M18 7h7v7h-7v-4h4v1.5" />
          <path d="M14 25H7v-7h7v4h-4v-1.5" />
          <path d="M18 25h7v-7h-7v4h4v-1.5" />
          <path className="wb-brand-center" d="m16 12.5 3.5 3.5-3.5 3.5-3.5-3.5 3.5-3.5Z" />
        </>
      )}
    </svg>
  )
}

export function TodoIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
      <path d="m5.2 8 1.9 1.9 3.7-4" />
    </svg>
  )
}

export function NoteIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M4 2.5h5l3 3v8H4z" />
      <path d="M9 2.5v3h3M6 8h4M6 10.5h3" />
    </svg>
  )
}

/** Local Weibai notes topbar focus-writing glyph. */
export function FocusLayoutIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="2.6" y="3.6" width="14.8" height="12.8" rx="1.4" />
      <path d="M12.6 3.6v12.8" />
    </svg>
  )
}

export function MoonIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M20 14.2A8.1 8.1 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z" />
    </svg>
  )
}

export function SunIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" />
    </svg>
  )
}

export function PaletteIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M8 2a6 6 0 1 0 0 12c1 0 1.65-.65 1.65-1.45 0-.4-.15-.74-.37-1.02-.2-.25-.32-.49-.32-.8 0-.62.5-1.12 1.12-1.12h1.1c1.32 0 2.38-1.07 2.38-2.39C13.56 4.12 11.1 2 8 2Z" />
      <circle cx="5.15" cy="6.15" r=".62" fill="currentColor" stroke="none" />
      <circle cx="7.55" cy="4.55" r=".62" fill="currentColor" stroke="none" />
      <circle cx="10.1" cy="5.45" r=".62" fill="currentColor" stroke="none" />
      <circle cx="4.9" cy="8.8" r=".62" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function RefreshIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M13.1 8a5.1 5.1 0 1 1-1.5-3.6" />
      <path d="M13.1 2.9v2.8h-2.8" />
    </svg>
  )
}

export function PlusIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M8 3.2v9.6M3.2 8h9.6" />
    </svg>
  )
}

export function SearchIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="7" cy="7" r="4.2" />
      <path d="m10.2 10.2 3.1 3.1" />
    </svg>
  )
}

export function CheckIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m3.2 8.3 3 3 6.6-6.6" />
    </svg>
  )
}

export function CloseIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m4.2 4.2 7.6 7.6M11.8 4.2l-7.6 7.6" />
    </svg>
  )
}

export function BackIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9.8 3.2 5 8l4.8 4.8" />
    </svg>
  )
}

export function ChevronLeftIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9.8 3.2 5 8l4.8 4.8" />
    </svg>
  )
}

export function ChevronRightIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6.2 3.2 11 8l-4.8 4.8" />
    </svg>
  )
}

export function ChevronDownIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m3.6 5.8 4.4 4.4 4.4-4.4" />
    </svg>
  )
}

/** 静默的工位节拍入口：一条几乎不起眼的小脉冲。 */
export function CorePulseIcon({ className }: IconProps): ReactElement {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M1.4 8h3.1l1.2-3.4L8.1 12l2-4h4.5" />
    </svg>
  )
}
