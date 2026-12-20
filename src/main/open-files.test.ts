import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { extractMarkdownPaths, primaryMarkdownPath } from './open-files'

describe('命令行 Markdown 参数解析', () => {
  it('从打包版 argv 中提取 .md / .markdown 并忽略开关与其他文件', () => {
    const cwd = resolve('work/docs')
    const result = extractMarkdownPaths(
      [
        'C:/Apps/weibai/未白-portable.exe',
        'C:/docs/with space/说明.md',
        '--inspect=9229',
        'notes.txt',
        './sub/readme.markdown',
        'UPPER.MD'
      ],
      { startIndex: 1, cwd }
    )
    expect(result).toEqual([
      resolve('C:/docs/with space/说明.md'),
      resolve(cwd, 'sub/readme.markdown'),
      resolve(cwd, 'UPPER.MD')
    ])
  })

  it('开发模式跳过 app 入口参数，并去掉重复路径', () => {
    const cwd = resolve('work/docs')
    const result = extractMarkdownPaths(
      ['electron.exe', 'out/main/index.js', 'Doc.md', './doc.md', 'doc.MD'],
      { startIndex: 2, cwd, dedupeCaseInsensitive: true }
    )
    expect(result).toEqual([resolve(cwd, 'Doc.md')])
  })

  it('没有 Markdown 文件时返回空，primaryMarkdownPath 只取第一个', () => {
    expect(extractMarkdownPaths(['app.exe', '--flag', 'image.png'], { startIndex: 1, cwd: 'C:/' })).toEqual([])
    expect(primaryMarkdownPath(['app.exe', 'a.md', 'b.md'], { startIndex: 1, cwd: resolve('C:/docs') })).toBe(
      resolve('C:/docs/a.md')
    )
    expect(primaryMarkdownPath(['app.exe'], { startIndex: 1, cwd: 'C:/' })).toBeNull()
  })
})
