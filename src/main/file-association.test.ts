import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ execFile: vi.fn() }))

vi.mock('node:child_process', () => ({ execFile: m.execFile }))
vi.mock('electron', () => ({
  app: { isPackaged: true, getPath: () => 'C:/weibai' },
  shell: { openExternal: vi.fn(async () => true) }
}))

import { getMarkdownDefaultState } from './file-association'

describe.skipIf(process.platform !== 'win32')('默认 Markdown 程序检测', () => {
  beforeEach(() => {
    m.execFile.mockReset()
    m.execFile.mockImplementation((_file: string, _args: string[], _options: unknown, callback: (...args: unknown[]) => void) => {
      setTimeout(() => callback(null, '', ''), 10)
    })
  })

  it('并发请求共享一次 reg.exe 查询；结束后不保留长期缓存', async () => {
    const [first, second] = await Promise.all([
      getMarkdownDefaultState(),
      getMarkdownDefaultState()
    ])
    expect(m.execFile).toHaveBeenCalledTimes(4)
    expect(first).toEqual(second)
    const registrationArgs = m.execFile.mock.calls[3]?.[1] as string[]
    expect(registrationArgs[1]).toContain('Weibai.Markdown\\shell\\open\\command')
    expect(registrationArgs).toContain('/d')
    expect(registrationArgs).toContain('/e')

    const third = await getMarkdownDefaultState()
    expect(m.execFile).toHaveBeenCalledTimes(8)
    expect(third.status).toBe('registered')
  })
})
