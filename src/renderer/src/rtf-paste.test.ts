import { describe, expect, it } from 'vitest'
import { convertRtfToSemanticHtml } from './rtf-paste'

const HEADER =
  '{\\rtf1\\ansi{\\fonttbl{\\f0\\fnil\\fcharset134 Test;}}{\\colortbl;\\red0\\green0\\blue0;}' +
  '\\uc1\\pard\\f0\\cf1{\\*\\generator Riched20}\\fs22 ' +
  '{\\*\\listtable{\\list\\listid1}}{\\*\\listoverridetable{\\listoverride\\listid1\\ls1}}'
const FOOTER = '}'

describe('RTF 富文本剪贴板转语义 HTML', () => {
  it('非 RTF 输入返回 null', () => {
    expect(convertRtfToSemanticHtml('plain text')).toBeNull()
    expect(convertRtfToSemanticHtml('')).toBeNull()
  })

  it('还原标题、粗体、斜体和有序列表', () => {
    const rtf =
      HEADER +
      '{{\\fs56 Title One\\par }}' +
      '{{\\fs50 Section\\par }}' +
      '{Normal with {\\b bold} and {\\i italic}.\\par }' +
      '{{{\\listtext\\f0 1.\\tab}\\ls1\\ilvl1 {\\fi-400\\li400 First item\\par }}' +
      '{{\\listtext\\f0 2.\\tab}\\ls1\\ilvl1 {\\fi-400\\li400 Second item\\par }}}' +
      FOOTER
    const result = convertRtfToSemanticHtml(rtf)
    expect(result).not.toBeNull()
    expect(result?.semantic).toBe(true)
    expect(result?.html).toContain('<h1>Title One</h1>')
    expect(result?.html).toContain('<h2>Section</h2>')
    expect(result?.html).toContain(
      '<p>Normal with <strong>bold</strong> and <em>italic</em>.</p>'
    )
    expect(result?.html).toContain('<ol><li>First item</li><li>Second item</li></ol>')
  })

  it('解码 Unicode 转义、代理对和行内换行', () => {
    const rtf =
      HEADER +
      '{{\\u26631?\\u39064?}\\par }' +
      '{{\\b \\u29609?\\u23478?\\u65306?}\\line Body \\u55357?\\u56832?\\par }' +
      FOOTER
    const result = convertRtfToSemanticHtml(rtf)
    expect(result?.html).toContain('<p>标题</p>')
    expect(result?.html).toContain('<p><strong>玩家：</strong><br>Body 😀</p>')
  })

  it('连续编号从 1 重新开始时拆成两个有序列表', () => {
    const rtf =
      HEADER +
      '{{{\\listtext\\f0 1.\\tab}\\ls1\\ilvl1 {A\\par }}{{\\listtext\\f0 2.\\tab}\\ls1\\ilvl1 {B\\par }}' +
      '{{\\listtext\\f0 1.\\tab}\\ls1\\ilvl1 {C\\par }}}' +
      FOOTER
    const result = convertRtfToSemanticHtml(rtf)
    expect(result?.html).toBe('<ol><li>A</li><li>B</li></ol><ol><li>C</li></ol>')
  })

  it('纯语法高亮 RTF 不标记为语义富文本，避免误覆盖 Markdown 源码', () => {
    const rtf = HEADER + '{# Title\\par }{**bold** and plain\\par }' + FOOTER
    const result = convertRtfToSemanticHtml(rtf)
    expect(result?.semantic).toBe(false)
    expect(result?.html).toContain('# Title')
  })

  it('忽略字体表、颜色表等目的地并转义 HTML 特殊字符', () => {
    const rtf = HEADER + '{a &lt; b & c\\par }' + FOOTER
    const result = convertRtfToSemanticHtml(rtf)
    expect(result?.html).toBe('<p>a &amp;lt; b &amp; c</p>')
  })
})
