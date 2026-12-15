import { copyFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const source = join(root, 'bin', 'mcp-stdio.mjs')
const target = join(root, 'out', 'bin', 'mcp-stdio.mjs')

// 桥接脚本只依赖 node 内置模块，直接复制即可被打包为随包资源。
await mkdir(dirname(target), { recursive: true })
await copyFile(source, target)

console.log(`[bridge] 已生成 ${target}`)