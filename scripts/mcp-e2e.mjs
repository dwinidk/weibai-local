import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electronPath from 'electron'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const projectRoot = process.cwd()
const bridgePath = join(projectRoot, 'bin', 'mcp-stdio.mjs')
const key = `pb_${randomBytes(32).toString('base64url')}`
const root = await mkdtemp(join(tmpdir(), 'weibai-e2e-'))
const dataDir = join(root, 'data')
const pngDir = join(root, 'images')
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

let appProcess = null
let logs = ''

try {
  await mkdir(pngDir, { recursive: true })
  const pngOne = join(pngDir, 'one.png')
  const pngTwo = join(pngDir, 'two.png')
  await writeFile(pngOne, png)
  await writeFile(pngTwo, png)

  console.log('[e2e] 首次启动应用')
  let state = await launch()
  let client = await connectHttp(state.url)
  const tools = (await client.listTools()).tools.map((tool) => tool.name).sort()
  check(
    tools.join(',') ===
      'batch_create_todos,batch_delete_todos,batch_update_todos,create_note,create_note_folder,create_todo,delete_note,delete_todo,get_todo,get_todo_overview,grep_notes,list_note_books,list_note_folders,list_notes,list_todos,move_note,platform_info,read_note,restore_todo,search_notes,set_status,update_note,update_todo',
    `工具列表异常: ${tools.join(',')}`
  )

  const day = localDay(new Date())
  const event = await call(client, 'create_todo', {
    kind: 'event',
    title: '周会',
    description: '同步进度',
    startAt: atLocal(14, 0),
    endAt: atLocal(15, 0)
  })
  check(event.json.todo.id, '创建会议失败')

  const task = await call(client, 'create_todo', {
    kind: 'task',
    title: '测试任务',
    dueAt: atLocal(18, 0),
    attachments: [pngOne, pngTwo]
  })
  const attachments = task.json.todo.attachments
  check(attachments.length === 2, '附件数量应为 2')
  for (const attachment of attachments) {
    const copied = await readFile(join(dataDir, attachment.file))
    check(copied[0] === 0x89, `附件不是 PNG: ${attachment.file}`)
  }

  const updated = await call(client, 'update_todo', {
    id: event.json.todo.id,
    startAt: atLocal(16, 0),
    endAt: atLocal(17, 0)
  })
  check(updated.json.todo.startAt.includes('T16:00'), '改时间未生效')

  const done = await call(client, 'set_status', {
    id: task.json.todo.id,
    status: 'done'
  })
  check(done.json.todo.status === 'done', '改状态未生效')

  const listed = await call(client, 'list_todos', { date: day })
  const listedIds = listed.json.todos.map((todo) => todo.id)
  check(listedIds.includes(event.json.todo.id), '列表缺少会议')
  check(listedIds.includes(task.json.todo.id), '列表缺少任务')

  await expectFailure(
    client,
    'create_todo',
    {
      kind: 'event',
      title: '跨天会议',
      startAt: atLocal(23, 30),
      endAt: atLocal(0, 30, 1)
    },
    '事件不能跨天'
  )
  await expectFailure(
    client,
    'create_todo',
    {
      kind: 'event',
      title: '倒序会议',
      startAt: atLocal(15, 0),
      endAt: atLocal(15, 0)
    },
    '结束时间必须晚于开始时间'
  )
  await expectFailure(
    client,
    'create_todo',
    { kind: 'task', title: '', dueAt: atLocal(18, 0) },
    '标题不能为空'
  )
  await expectFailure(
    client,
    'set_status',
    { id: task.json.todo.id, status: 'unknown' },
    '状态'
  )
  await expectFailure(
    client,
    'update_todo',
    { id: 'missing-id', title: '不存在' },
    '未找到待办'
  )
  await expectFailure(
    client,
    'create_todo',
    {
      kind: 'task',
      title: '缺附件',
      dueAt: atLocal(18, 0),
      attachments: [join(root, 'missing.png')]
    },
    '附件不存在或超过 20MB'
  )

  const removed = await call(client, 'delete_todo', { id: task.json.todo.id })
  check(removed.json.deleted === true && removed.json.trashed === true, '移入回收站失败')
  for (const attachment of attachments) {
    await access(join(dataDir, attachment.file)).then(
      () => undefined,
      () => check(false, `回收站中的附件不应立即删除: ${attachment.file}`)
    )
  }
  const afterDelete = await call(client, 'list_todos', { date: day })
  check(
    !afterDelete.json.todos.some((todo) => todo.id === task.json.todo.id),
    '删除后列表仍包含任务'
  )

  const base = state.url
  check((await fetch(base)).status === 401, '无密钥请求应返回 401')
  check((await fetch(`${base}?key=wrong`)).status === 401, '错误密钥应返回 401')
  check(!logs.includes(key), '日志中出现了接入密钥')

  await client.close().catch(() => undefined)
  const firstPort = state.port
  await stopApp()
  check(await waitPortFree(firstPort), `退出后端口未释放: ${firstPort}`)

  console.log('[e2e] 重启应用并复用配置')
  state = await launch()
  check(state.port === firstPort, `重启后端口变化: ${firstPort} -> ${state.port}`)
  client = await connectHttp(state.url)
  check((await client.listTools()).tools.length === 23, '重启后工具列表异常')

  console.log('[e2e] 通过 stdio 桥调用')
  const bridge = await connectStdio(state.url)
  const bridgeTools = (await bridge.listTools()).tools.map((tool) => tool.name).sort()
  check(bridgeTools.length === 23, 'stdio 桥工具数量异常')
  const bridgeList = await call(bridge, 'list_todos', { date: day })
  check(Array.isArray(bridgeList.json.todos), 'stdio 桥调用失败')
  await bridge.close()
  await client.close().catch(() => undefined)

  check(!logs.includes(key), '日志中出现了接入密钥')

  console.log('[e2e] 通过')
} catch (err) {
  console.error('[e2e] 失败', err)
  process.exitCode = 1
} finally {
  await stopApp().catch(() => undefined)
  await rm(root, { recursive: true, force: true }).catch(() => undefined)
}

async function launch() {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  env.TODO_DATA_DIR = dataDir
  env.TODO_MCP_KEY = key
  env.TODO_SHELL_PREFS = join(dataDir, 'shell-prefs.json')
  // 本脚本验完整兼容面：显式关闭分层，让 23 个目录工具全部直接可见。
  env.MCP_LAZY_TOOLS = 'off'

  await rm(join(dataDir, 'mcp-connection.json'), { force: true })
  appProcess = spawn(electronPath, [projectRoot], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  appProcess.stdout.on('data', (chunk) => {
    logs += chunk.toString()
  })
  appProcess.stderr.on('data', (chunk) => {
    logs += chunk.toString()
  })

  const connection = await waitForConnection(join(dataDir, 'mcp-connection.json'), appProcess)
  return connection
}

async function waitForConnection(file, proc) {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(`应用提前退出，退出码 ${proc.exitCode}`)
    }
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      if (typeof parsed.url === 'string' && typeof parsed.port === 'number') {
        return parsed
      }
    } catch {
      // 文件尚未生成
    }
    await delay(200)
  }
  throw new Error('等待 mcp-connection.json 超时')
}

async function connectHttp(url) {
  const client = new Client({ name: 'weibai-e2e', version: '0.1.0' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${url}?key=${key}`)))
  return client
}

async function connectStdio(url) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [bridgePath, '--url', url, '--key', key],
    cwd: projectRoot,
    stderr: 'pipe'
  })
  const client = new Client({ name: 'weibai-e2e-stdio', version: '0.1.0' })
  await client.connect(transport)
  return client
}

async function call(client, name, args) {
  try {
    const result = await client.callTool({ name, arguments: args })
    const text =
      result.content?.find((item) => item.type === 'text')?.text ?? ''
    let json = {}
    try {
      json = JSON.parse(text)
    } catch {
      // 错误结果是纯文本
    }
    return { isError: result.isError === true, text, json }
  } catch (err) {
    return { isError: true, text: errorText(err), json: {} }
  }
}

async function expectFailure(client, name, args, needle) {
  const result = await call(client, name, args)
  check(result.isError, `${name} 应该失败但成功了`)
  check(
    result.text.includes(needle),
    `${name} 错误文案缺少「${needle}」: ${result.text}`
  )
}

async function stopApp() {
  const proc = appProcess
  appProcess = null
  if (!proc || proc.exitCode !== null) return
  await new Promise((resolve) => {
    execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], () => resolve(undefined))
  })
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 5000)
    proc.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

async function waitPortFree(port) {
  const deadline = Date.now() + 3000
  while (Date.now() < deadline) {
    if (await canListen(port)) return true
    await delay(80)
  }
  return false
}

function canListen(port) {
  return new Promise((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })
}

function atLocal(hour, minute = 0, dayOffset = 0) {
  const date = new Date()
  date.setDate(date.getDate() + dayOffset)
  date.setHours(hour, minute, 0, 0)
  return toLocalIso(date)
}

function localDay(date) {
  return toLocalIso(date).slice(0, 10)
}

function toLocalIso(date) {
  const pad = (value) => String(value).padStart(2, '0')
  const offset = -date.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const abs = Math.abs(offset)
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  )
}

function errorText(err) {
  return err instanceof Error ? err.message : String(err)
}

function check(condition, message) {
  if (!condition) throw new Error(message)
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}