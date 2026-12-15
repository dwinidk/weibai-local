import { spawn, execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import electronPath from 'electron'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const projectRoot = process.cwd()
const appData = process.env.APPDATA ?? join(process.env.USERPROFILE ?? '', 'AppData', 'Roaming')
const connectionCandidates = [
  join(appData, 'weibai-dev', 'mcp-connection.json'),
  join(appData, 'weibai', 'mcp-connection.json')
]
const CONNECT_TIMEOUT_MS = 30_000
const POLL_INTERVAL_MS = 250
const key = `pb_${randomBytes(32).toString('base64url')}`

const env = { ...process.env, TODO_MCP_KEY: key }
delete env.ELECTRON_RUN_AS_NODE

await Promise.all(connectionCandidates.map((file) => rm(file, { force: true })))

const child = spawn(electronPath, [projectRoot], { env, stdio: ['ignore', 'inherit', 'inherit'] })

let client

try {
  const connection = await waitForConnection(connectionCandidates, child, CONNECT_TIMEOUT_MS)
  console.log(`[mcp-smoke] 发现服务: ${connection.url}`)

  client = new Client({ name: 'weibai-smoke', version: '0.1.0' })
  const upstream = new URL(connection.url)
  upstream.searchParams.set('key', key)
  const transport = new StreamableHTTPClientTransport(upstream)
  await client.connect(transport)

  const serverVersion = client.getServerVersion()
  const { tools } = await client.listTools()

  console.log(
    `[mcp-smoke] 已连接: ${serverVersion?.name ?? 'unknown'} ${serverVersion?.version ?? ''}`.trim()
  )
  console.log(`[mcp-smoke] 工具数量: ${tools.length}`)
  if (tools.length > 0) {
    console.log(`[mcp-smoke] 工具: ${tools.map((tool) => tool.name).join(', ')}`)
  }
  console.log('[mcp-smoke] 通过')
} catch (err) {
  console.error('[mcp-smoke] 失败', err)
  process.exitCode = 1
} finally {
  if (client) {
    try {
      await client.close()
    } catch {
      // 连接已断开时忽略
    }
  }
  await stopApp(child)
}

async function waitForConnection(files, proc, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(`应用提前退出，退出码 ${proc.exitCode}`)
    }
    for (const file of files) {
      try {
        const raw = await readFile(file, 'utf8')
        const parsed = JSON.parse(raw)
        if (typeof parsed.url === 'string' && parsed.url.length > 0) {
          return parsed
        }
      } catch {
        // 文件未生成或正在写入，继续等待
      }
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
  throw new Error(`等待 ${files.join(' / ')} 超时`)
}

async function stopApp(proc) {
  if (proc.exitCode !== null) return
  if (process.platform === 'win32') {
    await new Promise((resolve) => {
      execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], () => resolve(undefined))
    })
    return
  }
  proc.kill('SIGTERM')
}