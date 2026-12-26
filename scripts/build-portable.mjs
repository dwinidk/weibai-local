import electronBuilder from 'electron-builder'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * electron-builder 26.18.0 的 portable 目标在 unpackDirName=false 时仍会生成 KSUID，
 * 导致同一份便携版每次都解压到同一个 %TEMP% 目录：再次双击时外层启动器会先清空该目录，
 * 删掉正在运行实例的 dll / pak / 语言包，并发启动还会互相覆盖。
 * 通过 PackagerOptions.effectiveOptionComputed 在生成 NSIS 脚本前移除 UNPACK_DIR_NAME，
 * 让 portable.nsi 回退到每次启动独有的 $PLUGINSDIR，互不干扰。
 */
export async function buildPortable({ outDir, electronDist } = {}) {
  const config = {}
  if (outDir) config.directories = { output: outDir }
  if (electronDist) config.electronDist = electronDist
  await electronBuilder.build({
    targets: electronBuilder.Platform.WINDOWS.createTarget(['portable'], electronBuilder.Arch.x64),
    config,
    publish: 'never',
    effectiveOptionComputed: async (options) => {
      if (Array.isArray(options) && options[0] && typeof options[0] === 'object') {
        const hadUnpackDir = 'UNPACK_DIR_NAME' in options[0]
        delete options[0].UNPACK_DIR_NAME
        console.log(`[build-portable] NSIS UNPACK_DIR_NAME removed: ${hadUnpackDir}`)
      }
      return false
    }
  })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildPortable()
}
