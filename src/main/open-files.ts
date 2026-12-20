import { resolve } from 'node:path'

export interface ExtractOpenOptions {
  /** argv 中第一个用户参数的索引：打包版为 1（argv[0] 是 exe），开发版通常为 2。 */
  startIndex: number
  cwd: string
  dedupeCaseInsensitive?: boolean
}

const MARKDOWN_FILE = /\.(md|markdown)$/i

/**
 * 从命令行参数中提取要交给未白打开的 Markdown 文件。
 * 只接受 .md / .markdown，忽略开关参数，并把相对路径按 cwd 解析为绝对路径。
 */
export function extractMarkdownPaths(
  argv: readonly string[],
  options: ExtractOpenOptions
): string[] {
  const ignoreCase = options.dedupeCaseInsensitive ?? process.platform === 'win32'
  const result: string[] = []
  const seen = new Set<string>()
  const start = Math.max(0, options.startIndex)
  for (const arg of argv.slice(start)) {
    if (typeof arg !== 'string' || !arg || arg.startsWith('-')) continue
    if (!MARKDOWN_FILE.test(arg)) continue
    const absolute = resolve(options.cwd, arg)
    const key = ignoreCase ? absolute.toLowerCase() : absolute
    if (seen.has(key)) continue
    seen.add(key)
    result.push(absolute)
  }
  return result
}

/** 未白当前只有一个编辑窗口，一次启动只打开第一个 Markdown 文件。 */
export function primaryMarkdownPath(
  argv: readonly string[],
  options: ExtractOpenOptions
): string | null {
  return extractMarkdownPaths(argv, options)[0] ?? null
}
