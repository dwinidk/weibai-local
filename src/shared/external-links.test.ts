import { describe, expect, it } from 'vitest'
import {
  externalDocAssetUrl,
  fromExternalEditorMarkdown,
  toExternalEditorMarkdown
} from './external-links'

const DOC_ID = 'ext_0123456789ab'

describe('外部文档图片链接转换', () => {
  it('相对图片路径会编码到 weibai-ext 协议地址', () => {
    expect(externalDocAssetUrl(DOC_ID, '图 片/a b.png')).toBe(
      'weibai-ext://doc/ext_0123456789ab/' +
        encodeURIComponent('图 片') +
        '/' +
        encodeURIComponent('a b.png')
    )
    expect(toExternalEditorMarkdown('![图](./pic.png)', DOC_ID)).toBe(
      '![图](weibai-ext://doc/ext_0123456789ab/pic.png)'
    )
    expect(toExternalEditorMarkdown('![图](images/pic.png "标题")', DOC_ID)).toBe(
      '![图](weibai-ext://doc/ext_0123456789ab/images/pic.png "标题")'
    )
  })

  it('保存时把 weibai-ext 地址还原为相对路径', () => {
    expect(
      fromExternalEditorMarkdown('![图](weibai-ext://doc/ext_0123456789ab/pic.png)', DOC_ID)
    ).toBe('![图](./pic.png)')
    expect(
      fromExternalEditorMarkdown(
        '![图](weibai-ext://doc/ext_0123456789ab/images/pic.png "标题")',
        DOC_ID
      )
    ).toBe('![图](./images/pic.png "标题")')
  })

  it('远程图片、data URL、绝对路径与上级目录路径保持原样', () => {
    const markdown = [
      '![远程](https://example.com/a.png)',
      '![数据](data:image/png;base64,AAAA)',
      '![绝对](/root/a.png)',
      '![上级](../secret.png)',
      '![锚点](#section)'
    ].join('\n')
    expect(toExternalEditorMarkdown(markdown, DOC_ID)).toBe(markdown)
  })

  it('已编码的空格不会被二次编码，写回时保持合法的 Markdown 链接', () => {
    const opened = toExternalEditorMarkdown('![图](images/a%20b.png)', DOC_ID)
    expect(opened).toBe(
      '![图](weibai-ext://doc/ext_0123456789ab/images/a%20b.png)'
    )
    expect(fromExternalEditorMarkdown(opened, DOC_ID)).toBe('![图](./images/a%20b.png)')

    const chinese = toExternalEditorMarkdown('![图](./图%20片/a%20b.png)', DOC_ID)
    expect(chinese).toContain('weibai-ext://doc/ext_0123456789ab/')
    expect(fromExternalEditorMarkdown(chinese, DOC_ID)).toBe('![图](./图%20片/a%20b.png)')
  })
  it('只还原当前文档 id 的地址，其他文档地址保持原样', () => {
    const other = '![图](weibai-ext://doc/ext_ffffffffffff/pic.png)'
    expect(fromExternalEditorMarkdown(other, DOC_ID)).toBe(other)
  })
})
