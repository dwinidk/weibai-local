export function BrandMark({ variant = 'todo' }: { variant?: 'todo' | 'notes' | 'focus' }) {
  if (variant === 'focus') {
    return (
      <svg className="brand-logo" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect
          className="brand-logo-frame"
          x="2.75"
          y="2.75"
          width="26.5"
          height="26.5"
          rx="1.5"
        />
        <circle cx="16" cy="16" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.85" />
        <circle cx="16" cy="16" r="2.2" fill="currentColor" />
        <path d="M16 5.4v2.4M16 24.2v2.4M5.4 16h2.4M24.2 16h2.4" />
      </svg>
    )
  }

  if (variant === 'notes') {
    return (
      <svg className="brand-logo" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect
          className="brand-logo-frame"
          x="2.75"
          y="2.75"
          width="26.5"
          height="26.5"
          rx="1.5"
        />
        <path d="M10.5 8.5H18l3.5 3.5v11h-11z" />
        <path d="M18 8.5V12h3.5" />
        <path d="M13.5 15.5h5M13.5 18.5h5" />
      </svg>
    )
  }

  return (
    <svg className="brand-logo" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect
        className="brand-logo-frame"
        x="2.75"
        y="2.75"
        width="26.5"
        height="26.5"
        rx="1.5"
      />
      <path d="M14 7H7v7h7v-4h-4v1.5" />
      <path d="M18 7h7v7h-7v-4h4v1.5" />
      <path d="M14 25H7v-7h7v4h-4v-1.5" />
      <path d="M18 25h7v-7h-7v4h4v-1.5" />
      <path className="brand-logo-center" d="m16 12.5 3.5 3.5-3.5 3.5-3.5-3.5 3.5-3.5Z" />
    </svg>
  )
}

export function FolderIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3.5 7.5a1.5 1.5 0 0 1 1.5-1.5h4.2l2 2h7.8a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" />
    </svg>
  )
}

export function MinimizeIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5.5 12h13" />
    </svg>
  )
}

export function MaximizeIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5.5" y="5.5" width="13" height="13" rx="0.8" />
    </svg>
  )
}

export function RestoreIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4.5" y="7.5" width="12" height="12" rx="0.8" />
      <path d="M8 7.5V4.5h11.5V16H16.5" />
    </svg>
  )
}

export function ChevronLeftIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m14.5 6-6 6 6 6" />
    </svg>
  )
}

export function ChevronRightIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9.5 6 6 6-6 6" />
    </svg>
  )
}

export function ChevronDownIcon() {
  return (
    <svg className="icon icon--small" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6 9.5 6 6 6-6" />
    </svg>
  )
}

export function MoonIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 14.2A8.1 8.1 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z" />
    </svg>
  )
}

export function SunIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" />
    </svg>
  )
}

export function MoreIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="5" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
    </svg>
  )
}

export function PlusIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
  )
}

export function SearchIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </svg>
  )
}

export function NoteIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 3.5h8l4 4v13h-12z" />
      <path d="M14.5 3.5v4h4M9 12h6M9 15.5h6M9 8.5h2" />
    </svg>
  )
}

export function TrashIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l.8 12h9.4l.8-12M10 10.5v5M14 10.5v5" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5.5 12.5 4.2 4.2 8.8-9" />
    </svg>
  )
}

export function ClockIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

export function CalendarIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M8 3.5v4M16 3.5v4M4 10.5h16" />
    </svg>
  )
}

export function CorePulseIcon({ className }: { className?: string }) {
  return (
    <svg className={className ? `icon ${className}` : 'icon'} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.4 12h4.5l1.8-4.8 3.7 10 2.4-5.2h6.8" />
    </svg>
  )
}

export function UpdateIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19.5 8.5V4m0 0H15m4.5 0-3.2 3.3A7.5 7.5 0 0 0 4.8 11" />
      <path d="M4.5 15.5V20m0 0H9m-4.5 0 3.2-3.3A7.5 7.5 0 0 0 19.2 13" />
    </svg>
  )
}
export function GraphIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="6" cy="7" r="2.2" />
      <circle cx="18" cy="8" r="2.2" />
      <circle cx="12" cy="17" r="2.2" />
      <path d="m8.1 7.4 7.8.4M7.1 8.8l3.8 6.2M16.9 9.8l-3.7 5.3" />
    </svg>
  )
}

export function SourceModeIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 8-4 4 4 4M15 8l4 4-4 4M13.2 5.8l-2.4 12.4" />
    </svg>
  )
}

export function HistoryIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.2 12a7.8 7.8 0 1 0 2.4-5.6L4 9" />
      <path d="M4 4.8V9h4.2M12 7.5V12l3 2" />
    </svg>
  )
}

/** 语法速查：圆角外框里左侧 M、右侧向下箭头，整体读作 Markdown 标志。 */
export function MarkdownQuickReferenceIcon() {
  return (
    <svg
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M6 15V9l3 3 3-3v6" />
      <path d="M16 9v6m-2-2 2 2 2-2" />
    </svg>
  )
}
