interface RtfState {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  fontSize: number
  listId: number
  listLevel: number
  inListText: boolean
  ucSkip: number
  skip: boolean
}

interface TextRun {
  type: 'text'
  text: string
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
}

interface BreakRun {
  type: 'break'
}

type InlineRun = TextRun | BreakRun

interface ParagraphBlock {
  type: 'paragraph'
  runs: InlineRun[]
}

interface HeadingBlock {
  type: 'heading'
  level: number
  runs: InlineRun[]
}

interface ListItemBlock {
  type: 'listItem'
  ordered: boolean
  start?: number
  listId: number
  runs: InlineRun[]
}

type Block = ParagraphBlock | HeadingBlock | ListItemBlock

export interface RtfHtmlResult {
  html: string
  semantic: boolean
}

const DEFAULT_FONT_SIZE = 22
const SKIP_DESTINATIONS = new Set([
  'fonttbl',
  'colortbl',
  'stylesheet',
  'info',
  'listtable',
  'listoverridetable',
  'pict',
  'object',
  'header',
  'footer',
  'generator',
  'xmlnstbl',
  'latentstyles',
  'datastore',
  'themedata',
  'colorschememapping',
  'filetbl',
  'revtbl',
  'rsidtbl'
])

function createState(): RtfState {
  return {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    fontSize: DEFAULT_FONT_SIZE,
    listId: 0,
    listLevel: 0,
    inListText: false,
    ucSkip: 1,
    skip: false
  }
}

function headingLevel(fontSize: number, baseFontSize: number): number {
  if (!Number.isFinite(fontSize) || !Number.isFinite(baseFontSize) || baseFontSize <= 0) {
    return 0
  }
  const ratio = fontSize / baseFontSize
  if (ratio >= 2.4) return 1
  if (ratio >= 1.9) return 2
  if (ratio >= 1.45) return 3
  if (ratio >= 1.2) return 4
  return 0
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderRuns(runs: InlineRun[]): string {
  let html = ''
  for (const run of runs) {
    if (run.type === 'break') {
      html += '<br>'
      continue
    }
    if (!run.text) continue
    let piece = escapeHtml(run.text)
    if (run.strike) piece = `<s>${piece}</s>`
    if (run.underline) piece = `<u>${piece}</u>`
    if (run.italic) piece = `<em>${piece}</em>`
    if (run.bold) piece = `<strong>${piece}</strong>`
    html += piece
  }
  return html
}

function renderBlocks(blocks: Block[]): string {
  const html: string[] = []
  let index = 0
  while (index < blocks.length) {
    const block = blocks[index]
    if (!block) break
    if (block.type === 'heading') {
      html.push(`<h${block.level}>${renderRuns(block.runs)}</h${block.level}>`)
      index += 1
      continue
    }
    if (block.type === 'paragraph') {
      html.push(`<p>${renderRuns(block.runs)}</p>`)
      index += 1
      continue
    }
    const ordered = block.ordered
    const listId = block.listId
    const start = block.start
    let items = ''
    let previousStart = start
    while (index < blocks.length) {
      const item = blocks[index]
      if (!item || item.type !== 'listItem' || item.ordered !== ordered) break
      if (item.listId !== listId) break
      if (
        ordered &&
        items.length > 0 &&
        item.start !== undefined &&
        previousStart !== undefined &&
        item.start <= previousStart
      ) {
        break
      }
      if (ordered && item.start !== undefined) previousStart = item.start
      items += `<li>${renderRuns(item.runs)}</li>`
      index += 1
    }
    const tag = ordered ? 'ol' : 'ul'
    const startAttr = ordered && start !== undefined && start !== 1 ? ` start="${start}"` : ''
    html.push(`<${tag}${startAttr}>${items}</${tag}>`)
  }
  return html.join('')
}

/** 将 VS Code Markdown 预览等富文本复制产生的 RTF 转为可粘贴的语义 HTML。 */
export function convertRtfToSemanticHtml(rtf: string): RtfHtmlResult | null {
  if (typeof rtf !== 'string' || !rtf.trimStart().startsWith('{\\rtf')) return null

  const stateStack: RtfState[] = [createState()]
  let state = stateStack[0]!
  let baseFontSize = DEFAULT_FONT_SIZE
  let textBuffer = ''
  let runs: InlineRun[] = []
  let paragraphFontSize = 0
  let listMarker = ''
  let semantic = false
  const blocks: Block[] = []
  let index = 0

  const appendText = (text: string): void => {
    if (!text || state.skip) return
    if (state.inListText) listMarker += text
    else textBuffer += text
  }

  const flushText = (): void => {
    if (!textBuffer) return
    const text = textBuffer
    textBuffer = ''
    if (state.skip) return
    if (state.inListText) {
      listMarker += text
      return
    }
    paragraphFontSize = Math.max(paragraphFontSize, state.fontSize)
    if ((state.bold || state.italic || state.underline || state.strike) && text.trim() !== '') {
      semantic = true
    }
    const last = runs[runs.length - 1]
    if (
      last &&
      last.type === 'text' &&
      last.bold === state.bold &&
      last.italic === state.italic &&
      last.underline === state.underline &&
      last.strike === state.strike
    ) {
      last.text += text
      return
    }
    runs.push({
      type: 'text',
      text,
      bold: state.bold,
      italic: state.italic,
      underline: state.underline,
      strike: state.strike
    })
  }

  const finalizeParagraph = (): void => {
    flushText()
    const hasContent = runs.some((run) => run.type === 'break' || run.text.trim() !== '')
    if (hasContent) {
      if (state.listId > 0) {
        const marker = listMarker.trim()
        const orderedMatch = /^\(?(\d+)[.)]?$/.exec(marker)
        const ordered = orderedMatch !== null
        blocks.push({
          type: 'listItem',
          ordered,
          start: orderedMatch ? Number(orderedMatch[1]) : undefined,
          listId: state.listId,
          runs: [...runs]
        })
        semantic = true
      } else {
        const level = headingLevel(paragraphFontSize, baseFontSize)
        if (level > 0) {
          blocks.push({ type: 'heading', level, runs: [...runs] })
          semantic = true
        } else {
          blocks.push({ type: 'paragraph', runs: [...runs] })
        }
      }
    }
    runs = []
    paragraphFontSize = 0
    listMarker = ''
  }

  while (index < rtf.length) {
    const ch = rtf[index]!
    if (ch === '{') {
      flushText()
      const nextState: RtfState = { ...state }
      stateStack.push(nextState)
      state = nextState
      index += 1
      continue
    }
    if (ch === '}') {
      flushText()
      if (stateStack.length === 2) finalizeParagraph()
      if (stateStack.length > 1) {
        stateStack.pop()
        state = stateStack[stateStack.length - 1]!
      }
      index += 1
      continue
    }
    if (ch === '\r' || ch === '\n') {
      index += 1
      continue
    }
    if (ch !== '\\') {
      appendText(ch)
      index += 1
      continue
    }

    const next = rtf[index + 1]
    if (next === undefined) {
      index += 1
      continue
    }
    if (next === '\\' || next === '{' || next === '}') {
      appendText(next)
      index += 2
      continue
    }
    if (next === '*') {
      flushText()
      state.skip = true
      index += 2
      continue
    }
    if (next === "'") {
      const code = parseInt(rtf.slice(index + 2, index + 4), 16)
      if (Number.isFinite(code)) appendText(String.fromCharCode(code))
      index += 4
      continue
    }
    if (next === '~') {
      appendText('\u00a0')
      index += 2
      continue
    }
    if (next === '-' || next === '_') {
      if (next === '_') appendText('-')
      index += 2
      continue
    }
    if (next === '\r' || next === '\n') {
      finalizeParagraph()
      index += next === '\r' && rtf[index + 2] === '\n' ? 3 : 2
      continue
    }
    if (!/[a-zA-Z]/.test(next)) {
      index += 2
      continue
    }

    let end = index + 1
    while (end < rtf.length && /[a-zA-Z]/.test(rtf[end]!)) end += 1
    const word = rtf.slice(index + 1, end)
    let cursor = end
    if (rtf[cursor] === '-') cursor += 1
    while (cursor < rtf.length && /[0-9]/.test(rtf[cursor]!)) cursor += 1
    let param: number | undefined
    if (cursor > end && !(cursor === end + 1 && rtf[end] === '-')) {
      const parsed = Number(rtf.slice(end, cursor))
      if (Number.isFinite(parsed)) param = parsed
    }
    if (rtf[cursor] === ' ') cursor += 1
    index = cursor

    if (word === 'bin' && param !== undefined) {
      index += Math.max(0, param)
      continue
    }
    if (word === 'u' && param !== undefined) {
      if (!state.skip) {
        const unit = param < 0 ? param + 65536 : param
        appendText(String.fromCharCode(unit))
      }
      let skipCount = Math.max(0, state.ucSkip)
      while (skipCount > 0 && index < rtf.length) {
        if (rtf[index] === '\\' && rtf[index + 1] === "'") index += 4
        else if (rtf[index] === '\\' && index + 1 < rtf.length) index += 2
        else index += 1
        skipCount -= 1
      }
      continue
    }

    if (SKIP_DESTINATIONS.has(word)) {
      flushText()
      state.skip = true
      continue
    }

    switch (word) {
      case 'uc':
        state.ucSkip = param !== undefined && param >= 0 ? param : 1
        break
      case 'fs':
        flushText()
        if (param !== undefined && param > 0) {
          state.fontSize = param
          if (stateStack.length === 2) baseFontSize = param
        }
        break
      case 'b':
        flushText()
        state.bold = param === undefined || param !== 0
        break
      case 'i':
        flushText()
        state.italic = param === undefined || param !== 0
        break
      case 'ul':
        flushText()
        state.underline = param === undefined || param !== 0
        break
      case 'ulnone':
        flushText()
        state.underline = false
        break
      case 'strike':
        flushText()
        state.strike = param === undefined || param !== 0
        break
      case 'plain':
        flushText()
        state.bold = false
        state.italic = false
        state.underline = false
        state.strike = false
        state.fontSize = baseFontSize
        break
      case 'pard':
        flushText()
        state.listId = 0
        state.listLevel = 0
        state.inListText = false
        break
      case 'ls':
        state.listId = param ?? 0
        break
      case 'ilvl':
        state.listLevel = param ?? 0
        break
      case 'listtext':
        flushText()
        listMarker = ''
        state.inListText = true
        break
      case 'par':
      case 'sect':
      case 'page':
        finalizeParagraph()
        break
      case 'line':
        flushText()
        if (!state.skip) runs.push({ type: 'break' })
        break
      case 'tab':
        if (!state.skip && !state.inListText) textBuffer += '\t'
        break
      case 'cell':
        if (!state.skip) textBuffer += '\t'
        break
      case 'row':
        finalizeParagraph()
        break
      case 'bullet':
        appendText('\u2022')
        break
      case 'emdash':
        appendText('\u2014')
        break
      case 'endash':
        appendText('\u2013')
        break
      case 'lquote':
        appendText('\u2018')
        break
      case 'rquote':
        appendText('\u2019')
        break
      case 'ldblquote':
        appendText('\u201c')
        break
      case 'rdblquote':
        appendText('\u201d')
        break
      default:
        break
    }
  }

  if (textBuffer) {
    flushText()
    finalizeParagraph()
  }

  return { html: renderBlocks(blocks), semantic }
}
