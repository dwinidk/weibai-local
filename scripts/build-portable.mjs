import electronBuilder from 'electron-builder'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)

/**
 * electron-builder 26.18.0 的 portable 目标默认会生成一个构建期固定的 KSUID，
 * 同一份便携版每次都解压到同一个 %TEMP% 目录：再次双击时外层启动器会先清空该目录，
 * 删掉正在运行实例的 dll / pak / 语言包，并发启动还会互相覆盖。
 *
 * 修复分两步：
 * 1. effectiveOptionComputed 删除 NsisTarget 写入的 UNPACK_DIR_NAME，让 portable.nsi
 *    回退到每次启动独有的 $PLUGINSDIR\app；
 * 2. 该 fallback 原模板只在 .onGUIInit 调用 InitPluginsDir，而便携包在 .onInit 里
 *    SetSilent silent，静默模式不会走 .onGUIInit，导致 $PLUGINSDIR 为空、启动器失败。
 *    因此构建前临时在 Section 的 StrCpy $INSTDIR 前补一次 InitPluginsDir（构建后还原模板）。
 */
function findPortableTemplate() {
  const candidates = []
  try {
    const pkg = require.resolve('app-builder-lib/package.json')
    candidates.push(path.join(path.dirname(pkg), 'templates', 'nsis', 'portable.nsi'))
  } catch {
    // 某些 npm 布局不允许解析 package.json，继续用 node_modules 约定路径。
  }
  candidates.push(path.join(root, 'node_modules', 'app-builder-lib', 'templates', 'nsis', 'portable.nsi'))
  candidates.push(path.join(root, 'node_modules', 'electron-builder', 'node_modules', 'app-builder-lib', 'templates', 'nsis', 'portable.nsi'))
  const found = candidates.find((candidate) => fs.existsSync(candidate))
  if (!found) throw new Error('未找到 app-builder-lib portable.nsi 模板')
  return found
}

function ensureInitPluginsDirInSilentFallback() {
  const file = findPortableTemplate()
  const original = fs.readFileSync(file)
  const text = original.toString('utf8')
  const marker = 'StrCpy $INSTDIR "$PLUGINSDIR\\app"'
  const index = text.indexOf(marker)
  if (index < 0) throw new Error('portable.nsi 模板结构已变化：找不到 $PLUGINSDIR\\app 回退行')
  const before = text.slice(Math.max(0, index - 120), index)
  if (/InitPluginsDir\s*$/.test(before)) return { file, original: null }
  const patched = text.slice(0, index) + 'InitPluginsDir\r\n  ' + text.slice(index)
  fs.writeFileSync(file, patched, 'utf8')
  return { file, original }
}

export async function buildPortable({ outDir, electronDist } = {}) {
  const config = {}
  if (outDir) config.directories = { output: outDir }
  if (electronDist) config.electronDist = electronDist
  const templatePatch = ensureInitPluginsDirInSilentFallback()
  try {
    await electronBuilder.build({
      targets: electronBuilder.Platform.WINDOWS.createTarget(['portable'], electronBuilder.Arch.x64),
      config,
      publish: 'never',
      effectiveOptionComputed: async (options) => {
        if (Array.isArray(options) && options[0] && typeof options[0] === 'object') {
          const hadUnpackDir = 'UNPACK_DIR_NAME' in options[0]
          delete options[0].UNPACK_DIR_NAME
          console.log(`[build-portable] NSIS UNPACK_DIR_NAME removed: ${hadUnpackDir}; InitPluginsDir patched: true`)
        }
        return false
      }
    })
  } finally {
    if (templatePatch.original) fs.writeFileSync(templatePatch.file, templatePatch.original)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildPortable()
}
