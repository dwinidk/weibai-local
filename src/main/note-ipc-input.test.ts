import { describe, expect, it } from 'vitest'
import { parseHistoryRestoreInput, parseNoteCreateInput, parseNoteUpdateInput } from './note-ipc-input'

describe('parseNoteUpdateInput', () => {
  it('接受标量、字符串数组与 null 删除的属性补丁', () => {
    const parsed = parseNoteUpdateInput({
      id: 'nt_demo',
      title: '新标题',
      content: '正文',
      baseUpdatedAt: 123,
      properties: {
        tags: ['研究', 'AI'],
        aliases: ['别名'],
        status: 'done',
        pinned: true,
        priority: 2,
        obsolete: null
      }
    })
    expect(parsed).toMatchObject({
      id: 'nt_demo',
      title: '新标题',
      content: '正文',
      baseUpdatedAt: 123
    })
    expect(parsed.properties).toEqual({
      tags: ['研究', 'AI'],
      aliases: ['别名'],
      status: 'done',
      pinned: true,
      priority: 2,
      obsolete: null
    })
  })

  it('拒绝保留键、嵌套对象、非字符串列表、非法属性名与超限属性数', () => {
    expect(() =>
      parseNoteUpdateInput({ id: 'nt_demo', properties: { title: '越权' } })
    ).toThrow(/保留/)
    expect(() =>
      parseNoteUpdateInput({ id: 'nt_demo', properties: { bad: { nested: true } } })
    ).toThrow(/属性/)
    expect(() =>
      parseNoteUpdateInput({ id: 'nt_demo', properties: { bad: ['ok', 3] } })
    ).toThrow(/属性/)
    expect(() =>
      parseNoteUpdateInput({ id: 'nt_demo', properties: { 'bad:name': 'x' } })
    ).toThrow(/属性/)
    const tooMany: Record<string, string> = {}
    for (let i = 0; i < 101; i += 1) tooMany[`k${i}`] = 'v'
    expect(() => parseNoteUpdateInput({ id: 'nt_demo', properties: tooMany })).toThrow(/100/)
    expect(() => parseNoteUpdateInput({ id: 'nt_demo', properties: [] })).toThrow(/属性/)
  })

  it('非法 baseUpdatedAt 被忽略为 undefined，缺 id 报错', () => {
    expect(parseNoteUpdateInput({ id: 'nt_demo', baseUpdatedAt: Number.NaN }).baseUpdatedAt).toBeUndefined()
    expect(() => parseNoteUpdateInput({ content: 'x' })).toThrow(/编号/)
  })
})

describe('parseHistoryRestoreInput', () => {
  it('只接受数字时间戳文件名', () => {
    expect(parseHistoryRestoreInput({ id: 'nt_demo', file: '1799999999999.md' })).toEqual({
      id: 'nt_demo',
      file: '1799999999999.md'
    })
    expect(() => parseHistoryRestoreInput({ id: 'nt_demo', file: '../x.md' })).toThrow(/不合法/)
    expect(() => parseHistoryRestoreInput({ id: 'nt_demo', file: 'abc.md' })).toThrow(/不合法/)
    expect(() => parseHistoryRestoreInput({ file: '1799999999999.md' })).toThrow(/编号/)
  })
})

describe('parseNoteCreateInput', () => {
  it('只保留合法的外部文档导入会话编号，普通创建不受影响', () => {
    expect(
      parseNoteCreateInput({
        title: '外部导入',
        content: '![图](./pic.png)',
        folder: '未分类',
        fromExternalDocId: 'ext_0123456789ab'
      })
    ).toEqual({
      title: '外部导入',
      content: '![图](./pic.png)',
      folder: '未分类',
      copyAssetsFrom: undefined,
      fromExternalDocId: 'ext_0123456789ab'
    })
    expect(parseNoteCreateInput({ title: '普通笔记' }).fromExternalDocId).toBeUndefined()
    expect(parseNoteCreateInput({ fromExternalDocId: '../secret' }).fromExternalDocId).toBeUndefined()
    expect(parseNoteCreateInput({ fromExternalDocId: 'ext_0123456789AB' }).fromExternalDocId).toBeUndefined()
  })
})
