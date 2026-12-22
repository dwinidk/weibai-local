import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const UPDATE_ASSET_KEY = 'windows-x64-portable'
const VERSION_RE = /^\d{1,9}\.\d{1,9}\.\d{1,9}(?:-[0-9A-Za-z.-]+)?$/
const ASSET_NAME_RE = /^[^<>:"/\\|?*\u0000-\u001f]+\.exe$/i
const MAX_NOTES_CHARS = 12_000

function parseArgs(argv) {
  const options = {}
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]
    const value = argv[index + 1]
    if (!flag.startsWith('--')) throw new Error(`未知参数：${flag}`)
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`参数 ${flag} 缺少取值`)
    }
    const key = flag.slice(2)
    if (!['artifact', 'asset-name', 'output', 'notes-file', 'notes-output', 'published-at'].includes(key)) {
      throw new Error(`未知参数：${flag}`)
    }
    options[key] = value
    index += 1
  }
  return options
}

async function hashFile(filePath) {
  const hash = createHash('sha256')
  await new Promise((resolvePromise, rejectPromise) => {
    const stream = createReadStream(filePath)
    stream.on('error', rejectPromise)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', resolvePromise)
  })
  return hash.digest('hex')
}

async function fileExists(filePath) {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const version = String(pkg.version ?? '')
  if (!VERSION_RE.test(version)) throw new Error(`package.json 的版本号无效：${version}`)
  const tag = `v${version}`

  const artifact = resolve(root, options.artifact ?? join('release', '未白-portable.exe'))
  const output = resolve(root, options.output ?? join('release', 'latest.json'))
  const assetName = options['asset-name'] ?? basename(artifact)
  if (assetName.length === 0 || assetName.length > 200 || !ASSET_NAME_RE.test(assetName)) {
    throw new Error(`发布资产名称无效：${assetName}`)
  }

  let artifactInfo
  try {
    artifactInfo = await stat(artifact)
  } catch {
    throw new Error(`找不到打包产物：${artifact}\n请先运行 npm run dist:local（或 npm run dist）后再生成发布清单。`)
  }
  if (!artifactInfo.isFile() || artifactInfo.size <= 0) {
    throw new Error(`打包产物无效：${artifact}`)
  }

  const notesCandidate = resolve(
    root,
    options['notes-file'] ?? join('docs', 'releases', `v${version}.md`)
  )
  let notes
  if (await fileExists(notesCandidate)) {
    notes = (await readFile(notesCandidate, 'utf8')).replace(/\r\n/g, '\n').trim()
  } else {
    notes = [
      `未白 v${version} 本地版更新`,
      '',
      '- 支持从 GitHub Releases 自动检查、下载并校验更新。',
      '- 更新不会修改本地待办、笔记与设置。'
    ].join('\n')
  }
  if (notes.length > MAX_NOTES_CHARS) {
    notes = notes.slice(0, MAX_NOTES_CHARS).trimEnd()
    console.warn(`[release] 更新说明超过 ${MAX_NOTES_CHARS} 字符，已截断`)
  }

  const publishedAt = options['published-at'] ?? new Date().toISOString()
  if (!Number.isFinite(Date.parse(publishedAt))) throw new Error(`发布时间无效：${publishedAt}`)

  const sha256 = await hashFile(artifact)
  const metadata = {
    schemaVersion: 1,
    version,
    tag,
    title: `未白 v${version}`,
    publishedAt,
    notes,
    assets: {
      [UPDATE_ASSET_KEY]: {
        name: assetName,
        size: artifactInfo.size,
        sha256
      }
    }
  }

  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, `${JSON.stringify(metadata, null, 2)}\n`, 'utf8')

  const notesOutput = resolve(
    root,
    options['notes-output'] ?? join(dirname(options.output ?? join('release', 'latest.json')), 'release-notes.md')
  )
  await mkdir(dirname(notesOutput), { recursive: true })
  await writeFile(notesOutput, `${notes}\n`, 'utf8')

  console.log(`[release] 版本：v${version}`)
  console.log(`[release] 安装包：${artifact}`)
  console.log(`[release] 发布资产名：${assetName}`)
  console.log(`[release] 大小：${artifactInfo.size} bytes`)
  console.log(`[release] SHA-256：${sha256}`)
  console.log(`[release] 更新清单：${output}`)
  console.log(`[release] 发布说明：${notesOutput}`)
}

main().catch((err) => {
  console.error(`[release] ${err instanceof Error ? err.message : String(err)}`)
  process.exit(1)
})