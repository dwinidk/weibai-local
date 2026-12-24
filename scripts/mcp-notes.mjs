import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electronPath from 'electron'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const projectRoot = process.cwd()
const key = `pb_${randomBytes(32).toString('base64url')}`
const root = await mkdtemp(join(tmpdir(), 'weibai-mcp-notes-'))
const dataDir = join(root, 'data')
let appProcess = null
let logs = ''
let client = null
let bridge = null

const NOTES_MARK = '# 周会记录\n\n## 要点\n\n- 进度正常\n- [ ] 补交周报\n\n正文包含 **加粗** 与 `inline`。\n\n```js\nconsole.log(1)\n```\n'

let failures = 0
function check(condition, message) {
  if (condition) {
    console.log(`  ok - ${message}`)
  } else {
    failures += 1
    console.error(`  FAIL - ${message}`)
  }
}

try {
  await mkdir(dataDir, { recursive: true })
  await writeFile(join(dataDir, 'prefs.json'), JSON.stringify({ version: 1, theme: 'day' }))
  const state = await launch()

  client = new Client({ name: 'weibai-mcp-notes', version: '0.1.0' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${state.url}?key=${key}`)))

  const tools = (await client.listTools()).tools.map((tool) => tool.name).sort()
  console.log(`工具总数: ${tools.length}`)
  console.log(tools.join(', '))
  const expected = [
    'batch_create_todos',
    'batch_delete_todos',
    'batch_update_todos',
    'create_note',
    'create_note_folder',
    'create_todo',
    'delete_note',
    'delete_todo',
    'get_todo',
    'get_todo_overview',
    'grep_notes',
    'list_note_books',
    'list_note_folders',
    'list_notes',
    'list_todos',
    'move_note',
    'platform_info',
    'read_note',
    'restore_todo',
    'search_notes',
    'set_status',
    'update_note',
    'update_todo'
  ]
  check(tools.length === 23, '扁平兼容面工具数量为 23（11 待办 + 11 笔记 + platform_info）')
  check(expected.every((name) => tools.includes(name)), '笔记相关工具全部注册')

  // 1. 新建笔记（自动创建文件夹）
  const created = await call('create_note', {
    title: 'MCP 笔记冒烟',
    folder: '研发/MCP',
    content: NOTES_MARK
  })
  check(!created.isError, `create_note 成功: ${created.text.slice(0, 80)}`)
  const noteId = created.json.note?.id
  check(typeof noteId === 'string' && noteId.startsWith('nt_'), '返回笔记 id')
  check(created.json.note?.folder === '研发/MCP', '文件夹为研发/MCP')
  check(created.json.note?.content === NOTES_MARK, '返回正文与写入一致')

  // 2. 读取（分页与关键字过滤）
  const read1 = await call('read_note', { id: noteId, limit: 1 })
  check(!read1.isError, 'read_note 成功')
  check(read1.json.totalChunks > 1, `正文分段数 > 1（${read1.json.totalChunks}）`)
  check(read1.json.nextOffset === 1, 'nextOffset 指向下一段')
  const read2 = await call('read_note', { id: noteId, offset: read1.json.nextOffset, limit: 20 })
  check(read2.json.nextOffset === null, '翻页读完 nextOffset 为 null')
  const filtered = await call('read_note', { id: noteId, query: '周报', limit: 20 })
  check(
    filtered.json.chunks.length > 0 &&
      filtered.json.chunks.every((chunk) => chunk.text.includes('周报')),
    'query 过滤段落生效'
  )

  // 3. 列表 / 搜索 / 正则检索
  const listed = await call('list_notes', { folder: '研发', limit: 10 })
  check(listed.json.notes.some((note) => note.id === noteId), '按父文件夹列出笔记')
  const keywordList = await call('list_notes', { keyword: '补交周报', limit: 10 })
  check(keywordList.json.notes.some((note) => note.id === noteId), '关键字过滤命中正文')
  const searched = await call('search_notes', { query: '周会', limit: 10 })
  check(searched.json.hits.some((hit) => hit.note.id === noteId && hit.snippet.length > 0), 'search_notes 命中且带摘要')
  const grepped = await call('grep_notes', { pattern: 'console\\.log\\(\\d+\\)', limit: 10 })
  check(grepped.json.hits.some((hit) => hit.note.id === noteId), 'grep_notes 正则命中')

  // 3.1 高危回溯正则必须限时中止，且不能拖垮主进程
  const stress = await call('create_note', {
    title: '正则回溯压力',
    content: `${'a'.repeat(32)}!`
  })
  const stressId = stress.json.note?.id
  const regexStartedAt = Date.now()
  const stressed = await call('grep_notes', { pattern: '(a+)+$', limit: 5 })
  check(
    stressed.isError && /复杂|超时/.test(stressed.text) && Date.now() - regexStartedAt < 1500,
    `高危正则被限时终止（耗时 ${Date.now() - regexStartedAt}ms）`
  )
  const alive = await call('list_note_books', {})
  check(!alive.isError, '正则超时后本地服务仍可响应')
  if (stressId) await call('delete_note', { id: stressId })

  // 4. 更新笔记并核对磁盘文件
  const updatedContent = `${NOTES_MARK}\n补充一段：已同步。\n`
  const updated = await call('update_note', { id: noteId, content: updatedContent })
  check(!updated.isError && updated.json.note.content === updatedContent, 'update_note 更新正文')
  const renamed = await call('update_note', { id: noteId, title: 'MCP 笔记冒烟（已改）' })
  check(renamed.json.note.title === 'MCP 笔记冒烟（已改）', 'update_note 更新标题')

  const diskFile = await findFile(join(dataDir, 'notes', '研发', 'MCP'), (name) => name.endsWith('.md'))
  check(diskFile !== null, 'Markdown 文件已落盘')
  if (diskFile) {
    const text = await readFile(diskFile, 'utf8')
    check(text.includes('title: "MCP 笔记冒烟（已改）"'), 'frontmatter 标题已更新')
    check(text.includes('已同步。'), '磁盘正文包含新增段落')
  }

  // 5. 文件夹与移动
  const folder = await call('create_note_folder', { folder: '研发/归档' })
  check(!folder.isError, 'create_note_folder 成功')
  const moved = await call('move_note', { id: noteId, folder: '研发/归档' })
  check(moved.json.note.folder === '研发/归档', 'move_note 返回新文件夹')
  const inArchive = await call('list_notes', { folder: '研发/归档', limit: 10 })
  check(inArchive.json.notes.some((note) => note.id === noteId), '移动后按新文件夹可查')
  const folders = await call('list_note_folders', {})
  check(findFolder(folders.json.folders, '研发/归档'), '文件夹树包含研发/归档')
  const books = await call('list_note_books', {})
  check(books.json.books.length >= 1 && books.json.revision >= 1, 'list_note_books 返回笔记库')

  // 6. 参数校验与错误处理
  await expectFailure('create_note', { title: '   ' }, '标题不能为空')
  await expectFailure('update_note', { id: noteId }, '没有需要更新的内容')
  await expectFailure('read_note', { id: 'nt_missing' }, '笔记不存在')
  await expectFailure('search_notes', { query: '   ' }, '查询不能为空')
  await expectFailure('grep_notes', { pattern: '([', limit: 5 }, '不是合法的正则表达式')

  // 7. 删除进回收站
  const removed = await call('delete_note', { id: noteId })
  check(removed.json.deleted === true && removed.json.trashed === true, 'delete_note 删除进回收站')
  const afterDelete = await call('list_notes', { limit: 50 })
  check(!afterDelete.json.notes.some((note) => note.id === noteId), '删除后列表不再出现')
  const trashEntry = await findFile(join(dataDir, 'notes', '.weibai', 'trash'), (name) => name === 'note.md')
  check(trashEntry !== null, '回收站中存在笔记文件')
  await expectFailure('delete_note', { id: noteId }, '笔记不存在')

  // 8. stdio 桥同样暴露笔记工具
  await client.close()
  client = null
  bridge = new Client({ name: 'weibai-mcp-notes-stdio', version: '0.1.0' })
  await bridge.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(projectRoot, 'bin', 'mcp-stdio.mjs'), '--url', state.url, '--key', key],
      cwd: projectRoot,
      stderr: 'pipe'
    })
  )
  const bridgeTools = (await bridge.listTools()).tools.map((tool) => tool.name)
  check(bridgeTools.length === 23, 'stdio 桥工具数量为 23')
  const bridgeCreated = await callOn(bridge, 'create_note', { title: '桥接笔记', content: 'stdio 桥写入\n' })
  check(!bridgeCreated.isError && bridgeCreated.json.note?.title === '桥接笔记', 'stdio 桥可创建笔记')

  check(!logs.includes(key), '应用日志未泄露密钥')
  console.log(failures === 0 ? '\n[notes-mcp] 全部通过' : `\n[notes-mcp] 失败 ${failures} 项`)
} catch (err) {
  console.error('[notes-mcp] 异常', err)
  failures += 1
} finally {
  await bridge?.close().catch(() => undefined)
  await client?.close().catch(() => undefined)
  await stopApp()
  await rm(root, { recursive: true, force: true }).catch(() => undefined)
  process.exit(failures === 0 ? 0 : 1)
}

async function launch() {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  env.TODO_DATA_DIR = dataDir
  env.TODO_MCP_KEY = key
  env.TODO_SHELL_PREFS = join(dataDir, 'shell-prefs.json')
  env.MCP_LAZY_TOOLS = 'off'
  await rm(join(dataDir, 'mcp-connection.json'), { force: true })
  appProcess = spawn(electronPath, [projectRoot], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  appProcess.stdout.on('data', (chunk) => (logs += chunk.toString()))
  appProcess.stderr.on('data', (chunk) => (logs += chunk.toString()))
  const file = join(dataDir, 'mcp-connection.json')
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (appProcess.exitCode !== null) throw new Error(`应用提前退出: ${appProcess.exitCode}`)
    try {
      const parsed = JSON.parse(await readFile(file, 'utf8'))
      if (parsed.url && parsed.port) return parsed
    } catch {
      // 尚未生成
    }
    await delay(200)
  }
  throw new Error('等待 mcp-connection.json 超时')
}

async function call(name, args) {
  return callOn(client, name, args)
}

async function callOn(target, name, args) {
  const result = await target.callTool({ name, arguments: args })
  const text = result.content?.find((item) => item.type === 'text')?.text ?? ''
  let json = {}
  try {
    json = JSON.parse(text)
  } catch {
    // 错误结果为纯文本
  }
  return { isError: result.isError === true, text, json }
}

async function expectFailure(name, args, needle) {
  const result = await call(name, args)
  const hit = result.isError && (needle === '' || result.text.includes(needle))
  check(hit, `${name} 失败文案包含「${needle || '任意错误'}」: ${result.text.slice(0, 100)}`)
}

async function findFile(dir, predicate) {
  try {
    await stat(dir)
  } catch {
    return null
  }
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, item.name)
    if (item.isDirectory()) {
      const nested = await findFile(full, predicate)
      if (nested) return nested
    } else if (predicate(item.name)) {
      return full
    }
  }
  return null
}

function findFolder(nodes, path) {
  for (const node of nodes ?? []) {
    if (node.path === path) return true
    if (findFolder(node.children, path)) return true
  }
  return false
}

async function stopApp() {
  const proc = appProcess
  appProcess = null
  if (!proc || proc.exitCode !== null) return
  await new Promise((resolve) => execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], () => resolve(undefined)))
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 5000)
    proc.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}