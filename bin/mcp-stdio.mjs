#!/usr/bin/env node
import http from 'node:http'
import { parseArgs } from 'node:util'

// 桥接进程只做透明转发：stdin 的 JSON-RPC 逐条 POST 到本机服务，
// 再把响应写回 stdout。刻意不依赖 MCP SDK，避免其 SSE 连接在
// Node/Windows 退出时触发 libuv 断言崩溃，也省去打包依赖。
const { values } = parseArgs({
  options: {
    url: { type: 'string' },
    host: { type: 'string' },
    port: { type: 'string' },
    key: { type: 'string' }
  }
})

const key = values.key
if (!key) {
  console.error('mcp-stdio: 缺少 --key 参数')
  process.exit(2)
}

const host = values.host ?? '127.0.0.1'
const port = values.port ?? '47825'
const endpoint = new URL(values.url ?? `http://${host}:${port}/mcp`)
endpoint.searchParams.set('key', key)

const agent = new http.Agent({ keepAlive: false })

process.stdin.setEncoding('utf8')
let buffer = ''
let queue = Promise.resolve()

process.stdin.on('data', (chunk) => {
  buffer += chunk
  let index
  while ((index = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, index).trim()
    buffer = buffer.slice(index + 1)
    if (!line) continue
    queue = queue.then(() => forward(line))
  }
})

process.stdin.on('end', () => {
  shutdown()
})

function writeLine(text) {
  process.stdout.write(`${text}\n`)
}

function post(text) {
  return new Promise((resolve, reject) => {
    const payload = Buffer.from(text, 'utf8')
    const req = http.request(
      endpoint,
      {
        method: 'POST',
        agent,
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          'content-length': payload.length
        }
      },
      (res) => resolve(res)
    )
    req.on('error', reject)
    req.end(payload)
  })
}

function collectIds(payload) {
  const entries = Array.isArray(payload) ? payload : [payload]
  return entries
    .filter((entry) => entry && typeof entry === 'object' && 'id' in entry && entry.id != null)
    .map((entry) => entry.id)
}

function respondError(payload, message) {
  for (const id of collectIds(payload)) {
    writeLine(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message } }))
  }
}

async function forward(text) {
  let payload
  try {
    payload = JSON.parse(text)
  } catch {
    return
  }
  let res
  try {
    res = await post(text)
  } catch (err) {
    respondError(payload, `无法连接本地服务 (${errorLabel(err)})`)
    return
  }
  if (res.statusCode === 401 || res.statusCode === 403) {
    return new Promise((resolve) => {
      res.resume()
      res.on('end', () => {
        respondError(payload, '未授权：请重新复制配置接入')
        resolve()
      })
      res.on('error', resolve)
    })
  }
  const contentType = String(res.headers['content-type'] ?? '')
  if (contentType.includes('text/event-stream')) {
    return new Promise((resolve) => {
      let pending = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => {
        pending += chunk
        let index
        while ((index = pending.indexOf('\n')) >= 0) {
          emitSseLine(pending.slice(0, index))
          pending = pending.slice(index + 1)
        }
      })
      res.on('end', () => {
        emitSseLine(pending)
        resolve()
      })
      res.on('error', resolve)
    })
  }
  return new Promise((resolve) => {
    let body = ''
    res.setEncoding('utf8')
    res.on('data', (chunk) => {
      body += chunk
    })
    res.on('end', () => {
      if (body.trim()) writeLine(body.trim())
      resolve()
    })
    res.on('error', resolve)
  })
}

function emitSseLine(line) {
  const clean = line.replace(/\r$/, '')
  if (!clean.startsWith('data:')) return
  const data = clean.slice(5).trim()
  if (data) writeLine(data)
}

function errorLabel(err) {
  if (err && typeof err === 'object') {
    if ('code' in err && err.code) return String(err.code)
    if ('name' in err && err.name) return String(err.name)
  }
  return 'unknown'
}

function shutdown() {
  queue.then(() => {
    agent.destroy()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)