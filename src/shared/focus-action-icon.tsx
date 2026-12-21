import type { ReactElement } from 'react'
import type { FocusActionKind, FocusDifficulty, FocusDirection } from './focus-game'

/** 八个方向均分的射线角度：菊花与太阳共用同一套原创几何语言。 */
const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const
const PETAL_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const

/** 提（含长提 / 连拍 / 阶梯提 / 强提）：菊花 + 从外向内收拢的光线。 */
export function ChrysanthemumMark(): ReactElement {
  return (
    <g className="focus-mark__chrys">
      <g className="focus-mark__rays focus-mark__rays--in" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round">
        {RAY_ANGLES.map((deg) => (
          <line key={deg} x1="12" y1="4.3" x2="12" y2="2.2" transform={'rotate(' + deg + ' 12 12)'} />
        ))}
      </g>
      <g className="focus-mark__petals" fill="currentColor">
        {PETAL_ANGLES.map((deg) => (
          <ellipse key={deg} cx="12" cy="6.9" rx="1.3" ry="2.55" transform={'rotate(' + deg + ' 12 12)'} />
        ))}
      </g>
      <circle className="focus-mark__center" cx="12" cy="12" r="2.15" fill="currentColor" />
    </g>
  )
}

/** 张 / 扩张（含长张 / 阶梯张）：太阳 + 从内向外散开的光芒。 */
export function SunMark(): ReactElement {
  return (
    <g className="focus-mark__sun">
      <g className="focus-mark__rays focus-mark__rays--out" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round">
        {RAY_ANGLES.map((deg) => (
          <line key={deg} x1="12" y1="1.9" x2="12" y2="3.8" transform={'rotate(' + deg + ' 12 12)'} />
        ))}
      </g>
      <circle className="focus-mark__sun-core" cx="12" cy="12" r="3.1" fill="currentColor" />
      <g className="focus-mark__sun-rays" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        {RAY_ANGLES.map((deg) => (
          <line key={deg} x1="12" y1="6.7" x2="12" y2="4.4" transform={'rotate(' + deg + ' 12 12)'} />
        ))}
      </g>
    </g>
  )
}

export function FocusActionIcon({
  direction,
  action,
  className
}: {
  direction: FocusDirection
  action?: FocusActionKind | null
  className?: string
}): ReactElement {
  const open = direction === 'open'
  const classes = [
    'focus-mark',
    'focus-mark--' + direction,
    action === 'peak-lift' ? 'focus-mark--peak' : '',
    className ?? ''
  ].filter(Boolean).join(' ')
  return (
    <svg className={classes} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      {open ? <SunMark /> : <ChrysanthemumMark />}
    </svg>
  )
}

/** 三档难度徽标（统一 24×24、单色 currentColor、evenodd 填充；商标归各自厂商所有）：
 * 1 级 Grok / 3 级 ChatGPT 取自 Lobe Icons 的单色品牌矢量（MIT）；
 * 2 级 Claude Code 改用 Claude 经典星芒整枚轮廓（版权归 Anthropic，仅作难度品牌识别），
 * 不再使用像素字标。放在任何皮肤里都沿用按钮的前景色。 */
const CLAUDE_SPARK_PATH = 'M19.622 466.499l19.675-11.033.325-.966-.325-.539h-.973l-3.297-.2-11.243-.301-9.73-.401-9.46-.502-2.378-.501L0 449.097l.216-1.455 2-1.354 2.865.251 6.324.451 9.514.652 6.865.402L38 449.097h1.622l.216-.652-.54-.401-.433-.402-9.838-6.67-10.649-7.021-5.567-4.062-2.973-2.056-1.514-1.906-.648-4.212 2.702-3.009 3.676.25.919.251 3.73 2.859 7.946 6.168 10.378 7.623 1.514 1.254.609-.411.093-.291-.703-1.154-5.621-10.18-6-10.381-2.703-4.313-.703-2.558c-.272-1.073-.432-1.961-.432-3.059l3.081-4.213 1.73-.551 4.162.551 1.73 1.505 2.594 5.917 4.163 9.278 6.486 12.638 1.892 3.761 1.027 3.461.378 1.053h.649v-.602l.54-7.121.974-8.726.972-11.234.325-3.16 1.567-3.811 3.136-2.056 2.432 1.153 2 2.859-.27 1.855-1.19 7.724-2.324 12.086-1.513 8.124h.864l1.028-1.053 4.108-5.416 6.865-8.626 3.026-3.41 3.568-3.762 2.27-1.805h4.325l3.135 4.714-1.406 4.865-4.432 5.617-3.676 4.764-5.27 7.061-3.27 5.677.293.469.788-.068 11.892-2.557 6.432-1.154 7.676-1.304 3.46 1.605.378 1.655-1.352 3.36-8.216 2.006-9.621 1.956-14.328 3.373-.159.128.187.277 6.462.585 2.756.151h6.757l12.595.952 3.297 2.157L100 460.13l-.324 2.056-5.081 2.558-6.811-1.605-15.946-3.812-5.46-1.354h-.756v.452l4.54 4.463 8.379 7.523 10.432 9.729.54 2.407-1.35 1.906-1.406-.201-9.19-6.92-3.567-3.11-8-6.77h-.54v.702l1.837 2.708 9.784 14.694.487 4.514-.703 1.454-2.54.903-2.757-.502-5.784-8.074-5.892-9.027-4.757-8.124-.574.362-2.831 30.229-1.298 1.555L47.405 500l-2.54-1.906-1.352-3.11 1.352-6.168 1.621-8.024 1.298-6.369 1.189-7.924.726-2.647-.064-.177-.58.097-5.974 8.193L34 484.252l-7.19 7.673-1.729.702-2.973-1.554.27-2.759 1.676-2.457L34 473.219l6-7.873 3.95-4.646-.1-.45-.234-.096-26.427 17.228-4.703.601-2.054-1.905.27-3.11.974-1.003z'

const DIFFICULTY_BRANDS: Record<FocusDifficulty, { brand: string; label: string; path: string; transform?: string }> = {
  1: { brand: 'grok', label: 'Grok', path: 'M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815' },
  2: { brand: 'claude-code', label: 'Claude Code', path: CLAUDE_SPARK_PATH, transform: 'translate(0 -96) scale(.24)' },
  3: { brand: 'chatgpt', label: 'ChatGPT', path: 'M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z' }
}

export interface FocusDifficultyBrand {
  readonly brand: string
  readonly label: string
  readonly path: string
  /** 原始路径若不在 0..24 坐标系内，用该 transform 归一到 24×24 视图。 */
  readonly transform?: string
}

/** 难度品牌查询：难度按钮与小人的臀部 Logo 必须取同一份数据，保证品牌一致。 */
export function getFocusDifficultyBrand(level: FocusDifficulty): FocusDifficultyBrand {
  return DIFFICULTY_BRANDS[level]
}

/** 纯 SVG 品牌图形，可嵌入任意 SVG；难度按钮与共享小人复用同一条 path。 */
export function FocusBrandGlyph({ level }: { level: FocusDifficulty }): ReactElement {
  return (
    <path
      d={DIFFICULTY_BRANDS[level].path}
      transform={DIFFICULTY_BRANDS[level].transform}
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
    />
  )
}

export function FocusDifficultyIcon({
  level,
  className
}: {
  level: FocusDifficulty
  className?: string
}): ReactElement {
  const mark = DIFFICULTY_BRANDS[level]
  const classes = ['focus-difficulty-mark', 'focus-difficulty-mark--' + level, className ?? ''].filter(Boolean).join(' ')
  return (
    <svg
      className={classes}
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      data-brand={mark.brand}
      aria-hidden="true"
      focusable="false"
    >
      <FocusBrandGlyph level={level} />
    </svg>
  )
}
