import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  WEIBAI_MARKDOWN_PROG_ID,
  buildMarkdownAssociationEntries,
  buildMarkdownOpenCommand,
  buildRegAddArgs,
  computeMarkdownDefaultState,
  parseUserChoiceProgId,
  resolveLauncherPath,
  resolveUserChoiceProgId
} from './markdown-association'

describe('markdown 文件关联注册信息', () => {
  it('portable 版优先使用外层启动器 PORTABLE_EXECUTABLE_FILE', () => {
    const portableFile = resolve('C:/Apps/weibai/未白-portable.exe')
    expect(
      resolveLauncherPath({
        isPackaged: true,
        execPath: 'C:/Users/me/AppData/Local/Temp/plug/未白.exe',
        env: { PORTABLE_EXECUTABLE_FILE: portableFile }
      })
    ).toBe(portableFile)
  })

  it('非 portable 打包版使用 process.execPath，开发模式不注册', () => {
    expect(
      resolveLauncherPath({ isPackaged: true, execPath: resolve('installed/未白.exe'), env: {} })
    ).toBe(resolve('installed/未白.exe'))
    expect(resolveLauncherPath({ isPackaged: false, execPath: 'electron.exe', env: {} })).toBeNull()
  })

  it('打开命令固定引用启动器并传入 %1', () => {
    const exe = resolve('C:/Program Files/未白/未白-portable.exe')
    expect(buildMarkdownOpenCommand(exe)).toBe(`"${exe}" "%1"`)
  })

  it('生成的注册表项包含 ProgID、打开命令、OpenWithProgids 与 Capabilities', () => {
    const exe = resolve('weibai/未白-portable.exe')
    const entries = buildMarkdownAssociationEntries(exe)
    const byKey = (key: string, name: string | null = null) =>
      entries.find((entry) => entry.key === key && entry.name === name)

    expect(byKey(`Software\\Classes\\${WEIBAI_MARKDOWN_PROG_ID}`)?.data).toBe('Markdown 文档')
    expect(byKey(`Software\\Classes\\${WEIBAI_MARKDOWN_PROG_ID}\\shell\\open\\command`)?.data).toBe(
      `"${exe}" "%1"`
    )
    expect(byKey('Software\\Classes\\.md\\OpenWithProgids', WEIBAI_MARKDOWN_PROG_ID)?.type).toBe(
      'REG_NONE'
    )
    expect(byKey('Software\\Weibai\\Capabilities\\FileAssociations', '.md')?.data).toBe(
      WEIBAI_MARKDOWN_PROG_ID
    )
    expect(byKey('Software\\RegisteredApplications', '未白')?.data).toBe(
      'Software\\Weibai\\Capabilities'
    )
    // 不直接写入 .md 的默认值，也不碰 UserChoice。
    expect(entries.some((entry) => entry.key === 'Software\\Classes\\.md' && entry.name === null)).toBe(
      false
    )
    expect(entries.some((entry) => entry.key.includes('UserChoice'))).toBe(false)
  })

  it('buildRegAddArgs 正确区分默认值与命名值', () => {
    expect(
      buildRegAddArgs({
        key: 'Software\\Classes\\Weibai.Markdown\\shell\\open\\command',
        name: null,
        type: 'REG_SZ',
        data: '"C:\\x\\未白.exe" "%1"'
      })
    ).toEqual([
      'add',
      'HKCU\\Software\\Classes\\Weibai.Markdown\\shell\\open\\command',
      '/ve',
      '/t',
      'REG_SZ',
      '/d',
      '"C:\\x\\未白.exe" "%1"',
      '/f'
    ])
    expect(
      buildRegAddArgs({
        key: 'Software\\Classes\\.md\\OpenWithProgids',
        name: WEIBAI_MARKDOWN_PROG_ID,
        type: 'REG_NONE',
        data: ''
      })
    ).toEqual([
      'add',
      'HKCU\\Software\\Classes\\.md\\OpenWithProgids',
      '/v',
      WEIBAI_MARKDOWN_PROG_ID,
      '/t',
      'REG_NONE',
      '/d',
      '',
      '/f'
    ])
  })

  it('优先读取 Windows 11 的 UserChoiceLatest / UserChoiceConsumer，忽略遗留的旧 UserChoice', () => {
    const reg = (progId: string): string =>
      [
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.md\\UserChoiceLatest\\ProgId',
        '    Hash    REG_SZ    ignored=',
        `    ProgId    REG_SZ    ${progId}`,
        ''
      ].join('\r\n')

    // 新版 Windows 里旧的 UserChoice 可能仍停在别的应用，必须以新键为准。
    expect(
      resolveUserChoiceProgId({
        latest: reg(WEIBAI_MARKDOWN_PROG_ID),
        consumer: reg('imaMD.old'),
        legacy: reg('imaMD.legacy')
      })
    ).toBe(WEIBAI_MARKDOWN_PROG_ID)
    expect(
      resolveUserChoiceProgId({
        latest: null,
        consumer: reg(WEIBAI_MARKDOWN_PROG_ID),
        legacy: reg('imaMD.legacy')
      })
    ).toBe(WEIBAI_MARKDOWN_PROG_ID)
    expect(
      resolveUserChoiceProgId({
        latest: reg('Other.Editor'),
        consumer: null,
        legacy: reg(WEIBAI_MARKDOWN_PROG_ID)
      })
    ).toBe('Other.Editor')
    expect(
      resolveUserChoiceProgId({
        latest: null,
        consumer: null,
        legacy: reg('imaMD.legacy')
      })
    ).toBe('imaMD.legacy')
  })
  it('解析 UserChoice 的 ProgId 并计算默认状态', () => {
    const output = [
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.md\\UserChoice',
      '    ProgId    REG_SZ    imaMD.KEGRYP2ZP3J6CRQ5CJPSN754PI',
      ''
    ].join('\r\n')
    expect(parseUserChoiceProgId(output)).toBe('imaMD.KEGRYP2ZP3J6CRQ5CJPSN754PI')
    expect(parseUserChoiceProgId('no value here')).toBeNull()

    const launcher = resolve('未白-portable.exe')
    expect(
      computeMarkdownDefaultState({
        userChoiceProgId: WEIBAI_MARKDOWN_PROG_ID,
        registered: true,
        launcherPath: launcher
      }).status
    ).toBe('default')
    expect(
      computeMarkdownDefaultState({
        userChoiceProgId: 'imaMD.other',
        registered: true,
        launcherPath: launcher
      }).status
    ).toBe('registered')
    expect(
      computeMarkdownDefaultState({
        userChoiceProgId: null,
        registered: false,
        launcherPath: launcher
      }).status
    ).toBe('not-registered')

    // Windows 仍指向未白，但注册的打开命令已过期：不能误报为 default。
    const staleDefault = computeMarkdownDefaultState({
      userChoiceProgId: WEIBAI_MARKDOWN_PROG_ID,
      registered: false,
      launcherPath: launcher
    })
    expect(staleDefault.status).toBe('not-registered')
    expect(staleDefault.message).toContain('重新注册')
  })
})
