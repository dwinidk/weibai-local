import { resolve } from 'node:path'
import type { MarkdownDefaultState } from '../shared/notes'

export const WEIBAI_MARKDOWN_PROG_ID = 'Weibai.Markdown'
export const MARKDOWN_EXTENSION = '.md'

export type RegistryValueType = 'REG_SZ' | 'REG_NONE'

export interface RegistryValue {
  /** HKCU 下的相对键路径。 */
  key: string
  /** null 表示键的默认值。 */
  name: string | null
  type: RegistryValueType
  data: string
}

/**
 * 注册表里的打开命令必须指向稳定的外层启动器：
 * portable 运行时 process.execPath 位于临时解压目录，不能用于文件关联。
 */
export function resolveLauncherPath(input: {
  isPackaged: boolean
  execPath: string
  env?: NodeJS.ProcessEnv
}): string | null {
  if (!input.isPackaged) return null
  const env = input.env ?? process.env
  const portableFile = env.PORTABLE_EXECUTABLE_FILE?.trim()
  if (portableFile) return resolve(portableFile)
  if (!input.execPath) return null
  return resolve(input.execPath)
}

/** 注册表打开命令：始终引用稳定的外层启动器，并把被打开文件作为唯一参数传入。 */
export function buildMarkdownOpenCommand(launcherPath: string): string {
  return `"${resolve(launcherPath)}" "%1"`
}

/**
 * 只写当前用户（HKCU）的 ProgID / OpenWithProgids / Capabilities。
 * Windows 8+ 的默认应用由 UserChoice 的哈希保护，程序不能静默改写；
 * 这里只把未白注册成合法候选，最终选择由用户在系统设置里确认。
 */
export function buildMarkdownAssociationEntries(launcherPath: string): RegistryValue[] {
  const exe = resolve(launcherPath)
  const progKey = `Software\\Classes\\${WEIBAI_MARKDOWN_PROG_ID}`
  return [
    { key: progKey, name: null, type: 'REG_SZ', data: 'Markdown 文档' },
    { key: `${progKey}\\DefaultIcon`, name: null, type: 'REG_SZ', data: `"${exe}",0` },
    { key: `${progKey}\\shell`, name: null, type: 'REG_SZ', data: 'open' },
    { key: `${progKey}\\shell\\open`, name: null, type: 'REG_SZ', data: '用未白打开' },
    {
      key: `${progKey}\\shell\\open\\command`,
      name: null,
      type: 'REG_SZ',
      data: buildMarkdownOpenCommand(exe)
    },
    {
      key: `Software\\Classes\\${MARKDOWN_EXTENSION}\\OpenWithProgids`,
      name: WEIBAI_MARKDOWN_PROG_ID,
      type: 'REG_NONE',
      data: ''
    },
    { key: 'Software\\Weibai\\Capabilities', name: null, type: 'REG_SZ', data: '未白 Markdown' },
    { key: 'Software\\Weibai\\Capabilities', name: 'ApplicationName', type: 'REG_SZ', data: '未白' },
    {
      key: 'Software\\Weibai\\Capabilities',
      name: 'ApplicationDescription',
      type: 'REG_SZ',
      data: '未白本地版 · Markdown 编辑器'
    },
    {
      key: 'Software\\Weibai\\Capabilities\\FileAssociations',
      name: MARKDOWN_EXTENSION,
      type: 'REG_SZ',
      data: WEIBAI_MARKDOWN_PROG_ID
    },
    {
      key: 'Software\\RegisteredApplications',
      name: '未白',
      type: 'REG_SZ',
      data: 'Software\\Weibai\\Capabilities'
    }
  ]
}

export function buildRegAddArgs(entry: RegistryValue): string[] {
  const args = ['add', `HKCU\\${entry.key}`]
  if (entry.name === null) args.push('/ve')
  else args.push('/v', entry.name)
  args.push('/t', entry.type, '/d', entry.data, '/f')
  return args
}

/** 解析 `reg query ...UserChoice /v ProgId` 的输出。 */
export function parseUserChoiceProgId(output: string): string | null {
  const match = /^\s*ProgId\s+REG_SZ\s+(.+?)\s*$/im.exec(output)
  const value = match?.[1]?.trim()
  return value ? value : null
}

export interface UserChoiceRegistryOutputs {
  latest?: string | null
  consumer?: string | null
  legacy?: string | null
}

/**
 * Windows 11 新版会把最终选择写入 UserChoiceLatest / UserChoiceConsumer，
 * 旧的 UserChoice 可能仍保留升级前的应用。优先读取新版键，再回退旧键。
 */
export function resolveUserChoiceProgId(outputs: UserChoiceRegistryOutputs): string | null {
  for (const output of [outputs.latest, outputs.consumer, outputs.legacy]) {
    if (!output) continue
    const progId = parseUserChoiceProgId(output)
    if (progId) return progId
  }
  return null
}

export function computeMarkdownDefaultState(input: {
  userChoiceProgId: string | null
  registered: boolean
  launcherPath: string
}): MarkdownDefaultState {
  if (input.userChoiceProgId === WEIBAI_MARKDOWN_PROG_ID) {
    if (input.registered) {
      return {
        status: 'default',
        progId: input.userChoiceProgId,
        launcherPath: input.launcherPath,
        message: '未白已是 .md 的默认打开方式'
      }
    }
    return {
      status: 'not-registered',
      progId: input.userChoiceProgId,
      launcherPath: input.launcherPath,
      message: '系统默认项仍指向未白，但注册的打开路径已失效；请点击重新注册'
    }
  }
  if (input.registered) {
    return {
      status: 'registered',
      progId: input.userChoiceProgId,
      launcherPath: input.launcherPath,
      message: '未白已注册为候选应用；Windows 要求在「默认应用」里由你选择一次未白'
    }
  }
  return {
    status: 'not-registered',
    progId: input.userChoiceProgId,
    launcherPath: input.launcherPath,
    message: '尚未注册为 .md 的打开方式'
  }
}
