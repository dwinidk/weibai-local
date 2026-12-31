import { execFile } from 'node:child_process'
import { app, shell } from 'electron'
import {
  WEIBAI_MARKDOWN_PROG_ID,
  buildMarkdownAssociationEntries,
  buildMarkdownOpenCommand,
  buildRegAddArgs,
  computeMarkdownDefaultState,
  resolveLauncherPath,
  resolveUserChoiceProgId
} from '../core/markdown-association'
import type { MarkdownDefaultState } from '../shared/notes'

const FILE_EXTS_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.md'
const USER_CHOICE_KEYS = {
  latest: `${FILE_EXTS_KEY}\\UserChoiceLatest`,
  consumer: `${FILE_EXTS_KEY}\\UserChoiceConsumer`,
  legacy: `${FILE_EXTS_KEY}\\UserChoice`
}
const PROG_KEY = `HKCU\\Software\\Classes\\${WEIBAI_MARKDOWN_PROG_ID}`
const PROG_COMMAND_KEY = `${PROG_KEY}\\shell\\open\\command`

interface RegResult {
  ok: boolean
  stdout: string
  stderr: string
}

function runExe(file: string, args: string[], timeout = 10000): Promise<RegResult> {
  return new Promise((resolvePromise) => {
    execFile(
      file,
      args,
      { windowsHide: true, timeout, encoding: 'utf8' },
      (error, stdout, stderr) => {
        resolvePromise({
          ok: !error,
          stdout: String(stdout ?? ''),
          stderr: String(stderr ?? '')
        })
      }
    )
  })
}

function currentLauncherPath(): string | null {
  return resolveLauncherPath({ isPackaged: app.isPackaged, execPath: process.execPath })
}

function unsupported(message: string, launcherPath: string | null): MarkdownDefaultState {
  return { status: 'unsupported', progId: null, launcherPath, message }
}

let markdownDefaultInFlight: Promise<MarkdownDefaultState> | null = null

/**
 * 读取当前 .md 的默认应用状态，以及未白注册的打开命令是否指向当前启动器。
 * 同一时刻的并发调用共享一次 reg.exe 查询；结果不做长期缓存，用户切换默认应用后仍能读到新值。
 */
export function getMarkdownDefaultState(): Promise<MarkdownDefaultState> {
  if (markdownDefaultInFlight) return markdownDefaultInFlight
  const request = readMarkdownDefaultState().finally(() => {
    if (markdownDefaultInFlight === request) markdownDefaultInFlight = null
  })
  markdownDefaultInFlight = request
  return request
}

async function readMarkdownDefaultState(): Promise<MarkdownDefaultState> {
  const launcherPath = currentLauncherPath()
  if (process.platform !== 'win32') return unsupported('文件关联当前仅支持 Windows', launcherPath)
  if (!launcherPath) return unsupported('开发模式不写入系统关联，请使用打包版', null)

  const [latest, consumer, legacy, registration] = await Promise.all([
    runExe('reg.exe', ['query', USER_CHOICE_KEYS.latest, '/s']),
    runExe('reg.exe', ['query', USER_CHOICE_KEYS.consumer, '/s']),
    runExe('reg.exe', ['query', USER_CHOICE_KEYS.legacy, '/s']),
    runExe('reg.exe', [
      'query',
      PROG_COMMAND_KEY,
      '/f',
      buildMarkdownOpenCommand(launcherPath),
      '/d',
      '/e'
    ])
  ])
  const userChoiceProgId = resolveUserChoiceProgId({
    latest: latest.ok ? latest.stdout : null,
    consumer: consumer.ok ? consumer.stdout : null,
    legacy: legacy.ok ? legacy.stdout : null
  })
  const registered = registration.ok
  return computeMarkdownDefaultState({ userChoiceProgId, registered, launcherPath })
}

/**
 * 将未白注册到当前用户的文件关联候选中。
 * 不会也不能改写 UserChoice：Windows 要求用户本人在默认应用设置中确认。
 */
export async function registerMarkdownAssociation(): Promise<MarkdownDefaultState> {
  const launcherPath = currentLauncherPath()
  if (process.platform !== 'win32') return unsupported('文件关联当前仅支持 Windows', launcherPath)
  if (!launcherPath) return unsupported('开发模式不写入系统关联，请使用打包版', null)

  for (const entry of buildMarkdownAssociationEntries(launcherPath)) {
    const result = await runExe('reg.exe', buildRegAddArgs(entry))
    if (!result.ok) {
      console.error('[main] 写入文件关联失败', entry.key, result.stderr)
      return {
        status: 'error',
        progId: null,
        launcherPath,
        message: '写入文件关联失败，请检查系统权限后重试'
      }
    }
  }
  await notifyShellAssociationsChanged()
  // 注册完成后的状态必须重新查询，不能复用注册前偶然仍在进行的读取。
  markdownDefaultInFlight = null
  return getMarkdownDefaultState()
}

export async function openDefaultAppsSettings(): Promise<boolean> {
  if (process.platform !== 'win32') return false
  try {
    await shell.openExternal('ms-settings:defaultapps')
    return true
  } catch (err) {
    console.warn('[main] 无法打开系统默认应用设置', err)
    return false
  }
}

async function notifyShellAssociationsChanged(): Promise<void> {
  const typeDef =
    'using System; using System.Runtime.InteropServices; public static class WbAssoc { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2); }'
  const script = `Add-Type -TypeDefinition '${typeDef}'; [WbAssoc]::SHChangeNotify(0x08000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero)`
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  await runExe(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
    8000
  ).catch(() => undefined)
}
