import { z } from 'zod'
import type { McpServer, RegisteredTool } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult, ToolAnnotations } from '@modelcontextprotocol/sdk/types.js'

/**
 * 未白本地 MCP 的工具面（tool surface）。
 *
 * 设计借鉴未白云端 MCP 的分层渐进披露：
 *   - 常驻面只放主路径高频工具 + platform_info + search_tools/call_tool；
 *   - 其余工具仍完整注册在进程内，但不出现在 tools/list，必须先用 search_tools 检索，
 *     再通过 call_tool 执行；
 *   - 检索是确定性的混合打分（中文口语/英文关键词、工具名、描述二元组、域加权），
 *     不依赖任何模型或外部服务——未白本体不内置 LLM。
 *
 * 想恢复旧的扁平面（全部工具一次下发）可显式设置 MCP_LAZY_TOOLS=off。
 */

export type LocalToolDomain = 'todo 待办' | 'notes 笔记' | 'platform 平台'

export const LOCAL_MCP_DOMAINS: Record<LocalToolDomain, readonly string[]> = {
  'todo 待办': [
    'list_todos',
    'get_todo',
    'get_todo_overview',
    'create_todo',
    'update_todo',
    'set_status',
    'delete_todo',
    'restore_todo',
    'batch_create_todos',
    'batch_update_todos',
    'batch_delete_todos'
  ],
  'notes 笔记': [
    'list_note_books',
    'list_note_folders',
    'list_notes',
    'search_notes',
    'grep_notes',
    'read_note',
    'create_note',
    'update_note',
    'move_note',
    'delete_note',
    'create_note_folder',
    'list_note_tags',
    'get_note_connections',
    'get_note_graph'
  ],
  'platform 平台': ['platform_info']
}

export const PLATFORM_INFO_TOOL_NAME = 'platform_info'
export const SEARCH_TOOLS_NAME = 'search_tools'
export const CALL_TOOL_NAME = 'call_tool'
export const LOCAL_MCP_SYNTHETIC_TOOLS = [SEARCH_TOOLS_NAME, CALL_TOOL_NAME] as const

/** 常驻热集：覆盖日常最高频的“看全局 / 待办读写 / 笔记读写”。 */
export const LOCAL_MCP_HOT_TOOLS: readonly string[] = [
  PLATFORM_INFO_TOOL_NAME,
  'get_todo_overview',
  'list_todos',
  'get_todo',
  'create_todo',
  'update_todo',
  'set_status',
  'list_notes',
  'search_notes',
  'read_note',
  'create_note',
  'update_note'
]

export function isLazyToolsEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.MCP_LAZY_TOOLS
  if (raw === undefined || raw.trim() === '') return true
  return !['0', 'false', 'off', 'no'].includes(raw.trim().toLowerCase())
}

export const LOCAL_MCP_DOMAIN_DETAILS: Record<LocalToolDomain, string> = {
  'todo 待办':
    '本地待办与事件：语义视图/概览、计划日与截止日、优先级、单次提醒、基础重复、一层子任务、关联笔记、回收站与批量操作。',
  'notes 笔记':
    '本地 Markdown 笔记：笔记库/文件夹、标签与属性、双向链接与关系图谱、全文/正则检索、分段读取、新建/更新/移动/移入回收站。',
  'platform 平台': '能力自描述 platform_info；更细的使用口径见 weibai://guide/* 资源。'
}

export const LOCAL_MCP_RESOURCES = [
  { uri: 'weibai://guide/todos', name: 'guide-todos', title: '待办工具使用口径', description: '待办/事件字段、日期语义、提醒与重复边界、版本冲突与批量结果说明。' },
  { uri: 'weibai://guide/notes', name: 'guide-notes', title: '笔记工具使用口径', description: '笔记 id、文件夹、标签/属性、双向链接与图谱、全文检索操作符、并发冲突与回收站说明。' },
  { uri: 'weibai://guide/toolface', name: 'guide-toolface', title: '工具面分层说明', description: '为什么按需加载、search_tools / call_tool 的正确用法与未白不内置 LLM 的边界。' }
] as const

interface DomainAlias {
  domain: LocalToolDomain
  aliases: readonly string[]
}

const DOMAIN_ALIASES: readonly DomainAlias[] = [
  { domain: 'todo 待办', aliases: ['todo', 'todos', 'task', 'tasks', '待办', '任务', '日程', '提醒'] },
  { domain: 'notes 笔记', aliases: ['note', 'notes', '笔记', '记录', '文档', '文件夹'] },
  { domain: 'platform 平台', aliases: ['platform', '平台', '帮助', 'info', 'help'] }
]

export const TOOL_KEYWORDS: Record<string, readonly string[]> = {
  list_todos: [
    '待办列表', '列出待办', '所有待办', '哪些待办', '查看待办', '查待办', '任务列表', '今天要做什么',
    '今天有什么安排', '今天有什么', '明天有什么安排', '明天有什么', '这周安排', '这周的安排', '这周有什么', '接下来几天', '即将到来', '已逾期', '逾期任务',
    '收集箱', '回收站', '已完成', '搜索待办', '按优先级', '按截止',
    'list todos', 'show todos', 'my tasks', 'to-do list', 'what is due', "what's due", 'overdue', 'upcoming', 'inbox', 'trash list'
  ],
  get_todo: [
    '待办详情', '任务详情', '查看待办详情', '打开待办', '读取待办', '看这条待办', '单条待办', '按id查任务',
    'todo detail', 'get todo', 'open task', 'task detail', 'get task'
  ],
  get_todo_overview: [
    '待办概览', '任务概览', '全局概览', '总览', '今天有什么待办', '今天有什么安排', '有多少待办',
    '多少任务', '现在几点', '现在几号', '几号了', '今天几号', '今天几号了', '现在什么时间', '当前时间', '今天日期', '当前日期', '起始状态',
    'overview', 'summary', 'today overview', 'current time', 'what time', 'what date', "today's date", 'how many tasks', 'triage'
  ],
  create_todo: [
    '新建待办', '创建待办', '添加待办', '加个待办', '记个待办', '记一下要做', '加一条', '添加一条', '记一条', '帮我记', '替我记', '提醒我', '别忘了',
    '安排任务', '添加任务', '加个日程', '创建日程', '安排会议', '开会', '约会', '交周报', '买牛奶', '截止',
    'todo', 'to-do', 'task', 'deadline', 'due', 'remind me', 'add task', 'create task', 'new todo', 'new task', 'add event', 'schedule meeting'
  ],
  update_todo: [
    '修改待办', '改待办', '编辑待办', '更新待办', '改任务', '推迟', '改时间', '改期', '重排', '改优先级',
    '调整截止', '改截止', '改提醒', '改重复', '改标题', '补充备注', '调整计划',
    'update task', 'update todo', 'edit todo', 'edit task', 'reschedule', 'postpone', 'change due', 'change priority', 'modify task'
  ],
  set_status: [
    '完成了', '做完了', '标记完成', '打勾', '勾选', '完成任务', '取消任务', '不做了', '重新打开', '重新开始',
    '标记为取消', '状态改为', '设为完成',
    'mark done', 'complete task', 'complete todo', 'done', 'cancel task', 'cancel todo', 'reopen task', 'set status', 'mark complete'
  ],
  delete_todo: [
    '删除待办', '删待办', '删掉任务', '删除任务', '移到回收站', '移入回收站', '移进回收站', '不要了', '清理待办',
    'delete todo', 'delete task', 'remove todo', 'remove task', 'trash todo', 'move to trash'
  ],
  restore_todo: [
    '恢复待办', '恢复任务', '恢复一下', '从回收站恢复', '撤销删除', '找回任务', '还原任务',
    'restore todo', 'restore task', 'undelete', 'recover task', 'untrash'
  ],
  batch_create_todos: [
    '批量新建', '批量创建', '批量添加', '一次加多个', '一次创建多条', '创建多个待办', '添加多条待办', '添加一堆任务',
    'batch create', 'create many todos', 'bulk create', 'bulk add tasks', 'add multiple todos'
  ],
  batch_update_todos: [
    '批量更新', '批量修改', '批量完成', '批量改期', '批量推迟', '批量设优先级', '批量移动', '批量改截止', '批量取消',
    '批量把', '批量标记', '批量勾选', '一次性完成', '批量处理',
    'batch update', 'bulk update', 'complete many', 'reschedule many', 'batch edit tasks', 'update multiple todos'
  ],
  batch_delete_todos: [
    '批量删除', '批量移到回收站', '批量移入回收站', '批量删待办', '一次删多个', '一次删掉多条', '一次删除多条', '一次性删', '删除多个待办', '清空一批待办',
    'batch delete', 'bulk delete', 'delete many todos', 'remove multiple tasks'
  ],
  list_note_books: [
    '笔记库', '笔记空间', '有哪些笔记库', '有哪些笔记本', '笔记总数', '书架', 'note books', 'notebooks', 'note vaults', 'list books', 'vault list'
  ],
  list_note_folders: [
    '笔记文件夹', '文件夹树', '目录结构', '有哪些文件夹', '查看文件夹', '笔记目录', 'note folders', 'folder tree', 'list folders', 'directory tree'
  ],
  list_notes: [
    '列出笔记', '所有笔记', '最近笔记', '有哪些笔记', '笔记列表', '查看笔记', '找找最近的笔记',
    'list notes', 'all notes', 'recent notes', 'show notes', 'browse notes'
  ],
  search_notes: [
    '搜索笔记', '搜索一下', '找笔记', '找一下', '我记得', '以前写过', '以前写的', '相关笔记', '检索笔记', '查笔记', '查找内容', '搜一下',
    'search notes', 'find note', 'find my notes', 'look for notes', 'look up notes', 'search'
  ],
  grep_notes: [
    '正则', '正则表达式', '正则检索', '精确匹配', '按表达式', '匹配模式', '包含某个词', '模式搜索',
    'grep', 'regex', 'regex search', 'pattern search', 'match text'
  ],
  read_note: [
    '读笔记', '读取笔记', '打开笔记', '看笔记内容', '看这篇', '读一下', '读一段', '原文', '笔记正文', '分段读取', '读全文', '看全文', '全文',
    'read note', 'open note', 'get note', 'note content', 'read note body'
  ],
  create_note: [
    '新建笔记', '创建笔记', '写笔记', '记笔记', '记一下', '记录一下', '记录下来', '灵感', '想法', '点子', '想到一个', '备忘', '随手记', '感悟',
    '保存笔记', '写篇笔记', 'new note', 'create note', 'save note', 'write down', 'jot down', 'note idea'
  ],
  update_note: [
    '修改笔记', '修改这篇', '修改内容', '编辑笔记', '编辑内容', '改一下笔记', '更新笔记', '改内容', '改标题', '重写', '补充内容', '修订笔记',
    'update note', 'edit note', 'modify note', 'rewrite note', 'replace note content'
  ],
  move_note: [
    '移动笔记', '移到文件夹', '移动到', '移动到目录', '归档', '改文件夹', '整理到文件夹',
    'move note', 'move to folder', 'organize folder', 'file note'
  ],
  delete_note: [
    '删除笔记', '删笔记', '删掉笔记', '删掉这篇', '删除这篇', '删掉那篇', '删除那篇', '删除文章', '移入回收站', '不要了',
    'delete note', 'remove note', 'trash note', 'delete article'
  ],
  create_note_folder: [
    '新建文件夹', '新建一个文件夹', '建一个文件夹', '创建个文件夹', '创建文件夹', '新建目录', '建个文件夹', '建个目录', '创建笔记文件夹',
    'new folder', 'create folder', 'make folder', 'mkdir'
  ],
  list_note_tags: [
    '标签列表', '有哪些标签', '查看标签', '标签统计', '标签云', '所有标签', '笔记标签',
    'list tags', 'note tags', 'all tags', 'tag list', 'tag cloud'
  ],
  get_note_connections: [
    '双向链接', '出链', '反链', '反向链接', '谁链接了我', '谁引用了我', '未链接提及', '提及', '笔记连接', '笔记关系',
    'backlinks', 'outgoing links', 'linked mentions', 'unlinked mentions', 'note connections', 'who links to'
  ],
  get_note_graph: [
    '关系图谱', '知识图谱', '图谱', '网络图', '全库图谱', '局部图谱', '链接关系图', '孤立笔记',
    'graph view', 'knowledge graph', 'note graph', 'local graph', 'global graph', 'orphans'
  ],
  platform_info: [
    '平台能力', '能力', '有哪些能力', '有哪些工具', '工具列表', '使用说明', '帮助', '平台信息', '版本',
    'capabilities', 'what can you do', 'platform info', 'help', 'version', 'tools list'
  ]
}

export const TOOL_ANNOTATIONS: Record<string, ToolAnnotations> = {
  list_todos: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  get_todo: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  get_todo_overview: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  create_todo: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  update_todo: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  set_status: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  delete_todo: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  restore_todo: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  batch_create_todos: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  batch_update_todos: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  batch_delete_todos: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  list_note_books: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  list_note_folders: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  list_notes: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  search_notes: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  grep_notes: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  read_note: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  create_note: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  update_note: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  move_note: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  delete_note: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  create_note_folder: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  list_note_tags: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  get_note_connections: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  get_note_graph: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  platform_info: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  search_tools: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
}

export interface ToolDescriptor {
  name: string
  title?: string
  description?: string
  inputSchema?: Record<string, unknown>
  annotations?: ToolAnnotations
}

export interface SearchToolResult {
  matched: number
  detail: 'brief' | 'full'
  domains: Array<{ domain: LocalToolDomain; tools: Array<Record<string, unknown>> }>
  already_visible?: Array<{ name: string; title?: string; about: string }>
  unknown_names?: string[]
  hint: string
}

export function zodToMcpJsonSchema(schema: unknown): Record<string, unknown> | undefined {
  if (!schema) return undefined
  try {
    const json = z.toJSONSchema(schema as z.ZodType, { io: 'input' }) as Record<string, unknown>
    delete json.$schema
    return json
  } catch {
    return { type: 'object', additionalProperties: true }
  }
}

export function describeRegisteredTool(name: string, tool: RegisteredTool): ToolDescriptor {
  return {
    name,
    ...(tool.title ? { title: tool.title } : {}),
    ...(tool.description ? { description: tool.description } : {}),
    ...(tool.inputSchema ? { inputSchema: zodToMcpJsonSchema(tool.inputSchema) } : {}),
    ...(tool.annotations ? { annotations: tool.annotations } : {})
  }
}

export function annotateRegisteredTool(name: string, tool: RegisteredTool): void {
  const annotations: ToolAnnotations = {
    ...(tool.annotations ?? {}),
    ...(TOOL_ANNOTATIONS[name] ?? { openWorldHint: false })
  }
  tool.update({ annotations })
}

export function domainOfTool(name: string): LocalToolDomain | 'other 其他' {
  for (const [domain, names] of Object.entries(LOCAL_MCP_DOMAINS) as Array<[LocalToolDomain, readonly string[]]>) {
    if (names.includes(name)) return domain
  }
  return 'other 其他'
}

export function resolveDomain(raw: string | undefined): LocalToolDomain | null {
  const text = (raw ?? '').trim().toLowerCase()
  if (!text) return null
  for (const entry of DOMAIN_ALIASES) {
    for (const alias of entry.aliases) {
      if (text === alias || text.startsWith(alias + ' ') || text.includes(alias)) return entry.domain
    }
    if (text === entry.domain.toLowerCase()) return entry.domain
  }
  return null
}

function domainHints(queryLower: string): Set<LocalToolDomain> {
  const hints = new Set<LocalToolDomain>()
  for (const entry of DOMAIN_ALIASES) {
    if (entry.aliases.some((alias) => queryLower.includes(alias))) hints.add(entry.domain)
  }
  return hints
}

function asciiTokens(text: string): Set<string> {
  const out = new Set<string>()
  for (const raw of (text || '').toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length <= 1) continue
    const token = raw.length > 3 && raw.endsWith('s') ? raw.slice(0, -1) : raw
    out.add(token)
  }
  return out
}

function cjkBigrams(text: string): Set<string> {
  const out = new Set<string>()
  for (const match of (text || '').matchAll(/[\u4e00-\u9fff]+/g)) {
    const chunk = match[0]
    if (chunk.length === 1) out.add(chunk)
    else for (let i = 0; i < chunk.length - 1; i += 1) out.add(chunk.slice(i, i + 2))
  }
  return out
}

function toolFeatures(tool: ToolDescriptor): { bigrams: Set<string>; ascii: Set<string> } {
  const props =
    tool.inputSchema && typeof tool.inputSchema.properties === 'object' && tool.inputSchema.properties !== null
      ? Object.keys(tool.inputSchema.properties as Record<string, unknown>)
      : []
  const text = [tool.name.replace(/_/g, ' '), tool.title ?? '', tool.description ?? '', ...props].join(' ')
  return { bigrams: cjkBigrams(text), ascii: asciiTokens(text) }
}

export function scoreTool(tool: ToolDescriptor, query: string): number {
  const q = query.trim().toLowerCase()
  if (!q) return 0
  const qTokens = asciiTokens(q)
  const qBigrams = cjkBigrams(q)
  const hints = domainHints(q)
  const features = toolFeatures(tool)
  let score = 0
  if (q.includes(tool.name.toLowerCase())) score += 100
  else score += 10 * Math.min(3, [...asciiTokens(tool.name)].filter((token) => qTokens.has(token)).length)
  const keywords = TOOL_KEYWORDS[tool.name] ?? []
  const hits = keywords.filter((kw) => q.includes(kw.toLowerCase()))
  if (hits.length > 0) score += 30 * hits.length + Math.max(...hits.map((kw) => kw.length))
  const overlap = [...qBigrams].filter((gram) => features.bigrams.has(gram)).length
  score += 5 * overlap
  if (hints.has(domainOfTool(tool.name) as LocalToolDomain)) score += 40
  return score
}

const SEARCH_MIN_SCORE = 20
const SEARCH_MAX_RESULTS = 10

function oneLine(description: string | undefined, limit = 72): string {
  const first = (description ?? '').trim().split(/\r?\n/)[0] ?? ''
  const stop = first.search(/[。；，]/)
  const cut = stop >= 0 ? first.slice(0, stop) : first
  return cut.slice(0, limit)
}

function briefTool(tool: ToolDescriptor): Record<string, unknown> {
  return {
    name: tool.name,
    ...(tool.title ? { title: tool.title } : {}),
    about: oneLine(tool.description)
  }
}

function fullTool(tool: ToolDescriptor): Record<string, unknown> {
  return {
    name: tool.name,
    ...(tool.title ? { title: tool.title } : {}),
    ...(tool.description ? { description: tool.description } : {}),
    inputSchema: tool.inputSchema ?? { type: 'object', properties: {} },
    ...(tool.annotations ? { annotations: tool.annotations } : {})
  }
}

function visibleBrief(tool: ToolDescriptor): { name: string; title?: string; about: string } {
  return {
    name: tool.name,
    ...(tool.title ? { title: tool.title } : {}),
    about: oneLine(tool.description)
  }
}

export interface SearchCatalogOptions {
  query?: string
  names?: string[]
  domain?: string
  detail?: 'brief' | 'full'
  visibleNames?: ReadonlySet<string>
  maxResults?: number
}

export function searchCatalog(
  catalog: readonly ToolDescriptor[],
  options: SearchCatalogOptions
): SearchToolResult {
  const detail = options.detail === 'brief' ? 'brief' : 'full'
  const visible = options.visibleNames ?? new Set<string>()
  const maxResults = Math.max(1, Math.min(20, options.maxResults ?? SEARCH_MAX_RESULTS))
  const byName = new Map(catalog.map((tool) => [tool.name, tool]))
  let selected: ToolDescriptor[] = []
  let already: ToolDescriptor[] = []
  let unknown: string[] = []
  let emptyHint = ''

  if (options.names && options.names.length > 0) {
    const seen = new Set<string>()
    for (const rawName of options.names) {
      const name = rawName.trim()
      if (!name || seen.has(name)) continue
      seen.add(name)
      const found = byName.get(name)
      if (!found) unknown.push(name)
      else if (visible.has(name)) already.push(found)
      else selected.push(found)
    }
  } else if (options.domain) {
    const domain = resolveDomain(options.domain)
    if (!domain) {
      unknown = [options.domain]
      emptyHint = '未知域。可用域：todos（待办）/ notes（笔记）/ platform（平台）。'
    } else {
      const all = catalog.filter((tool) => domainOfTool(tool.name) === domain)
      already = all.filter((tool) => visible.has(tool.name))
      selected = all.filter((tool) => !visible.has(tool.name)).sort((a, b) => a.name.localeCompare(b.name))
      emptyHint = '该域的全部工具都已常驻，可直接调用。'
    }
  } else {
    const query = (options.query ?? '').trim()
    if (!query) {
      emptyHint = '请提供 query（一句话意图）或 names（精确工具名）或 domain；不要空搜索。'
    } else {
      const scored = catalog
        .map((tool) => ({ tool, score: scoreTool(tool, query) }))
        .filter((entry) => entry.score >= SEARCH_MIN_SCORE)
        .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
      already = scored.filter((entry) => visible.has(entry.tool.name)).map((entry) => entry.tool)
      selected = scored
        .filter((entry) => !visible.has(entry.tool.name))
        .slice(0, maxResults)
        .map((entry) => entry.tool)
      if (selected.length === 0 && already.length === 0) {
        emptyHint = '没有匹配的工具。不要臆造工具名；可以换一种说法重新检索，或先调 platform_info 看完整能力域。'
      }
    }
  }

  const groups = new Map<LocalToolDomain, ToolDescriptor[]>()
  for (const tool of selected) {
    const domain = domainOfTool(tool.name)
    const key: LocalToolDomain = domain === 'other 其他' ? 'platform 平台' : domain
    const list = groups.get(key) ?? []
    list.push(tool)
    groups.set(key, list)
  }
  const domains = [...groups.entries()].map(([domain, tools]) => ({
    domain,
    tools: tools.map((tool) => (detail === 'brief' ? briefTool(tool) : fullTool(tool)))
  }))

  const alreadyVisible = already.length > 0 ? already.map(visibleBrief) : undefined
  let hint: string
  if (selected.length > 0) {
    hint =
      detail === 'brief'
        ? '需要完整参数时再调 search_tools(names=[...])；执行用 call_tool(name, arguments)。'
        : '用 call_tool(name, arguments) 调用；参数按上面的 inputSchema 传，不要编造未列出的字段。'
    if (alreadyVisible) hint += ' already_visible 里的工具已经在你的工具列表里，直接调用即可。'
  } else if (alreadyVisible && alreadyVisible.length > 0) {
    hint = '这些已经在你的工具列表里，直接调用即可（不需要再检索）。'
  } else if (unknown.length > 0) {
    hint = '这些名字不存在：' + unknown.join('、') + '。可用 search_tools(query=...) 重新检索。'
  } else {
    hint = emptyHint || '没有匹配的工具。不要臆造工具名。'
  }

  return {
    matched: selected.length,
    detail,
    domains,
    ...(alreadyVisible ? { already_visible: alreadyVisible } : {}),
    ...(unknown.length > 0 ? { unknown_names: unknown } : {}),
    hint
  }
}

export function domainCatalog(catalog: readonly ToolDescriptor[]): Array<{ domain: LocalToolDomain; tools: string[] }> {
  const namesByDomain = new Map<LocalToolDomain, string[]>()
  for (const tool of catalog) {
    const domain = domainOfTool(tool.name)
    const key: LocalToolDomain = domain === 'other 其他' ? 'platform 平台' : domain
    const list = namesByDomain.get(key) ?? []
    list.push(tool.name)
    namesByDomain.set(key, list)
  }
  return [...namesByDomain.entries()].map(([domain, tools]) => ({ domain, tools: tools.sort() }))
}

export function capabilityMapLines(catalog: readonly ToolDescriptor[]): string[] {
  return domainCatalog(catalog).map(({ domain, tools }) => '· ' + domain + '：' + tools.join(' / '))
}

export function buildInstructions(lazy: boolean, catalog: readonly ToolDescriptor[]): string {
  const lines = [
    '「未白本地版」是本机待办与笔记数据服务。未白不内置大模型、也不调用任何模型 API；你（Harness / MCP 客户端里的模型）负责理解用户意图和决定调用，未白只负责确定性的本地读写。',
    '',
    '【会话起步】',
    '· 涉及今天/明天/本周/逾期/现在几号，或不确定当前状态时，先调 get_todo_overview：它同时返回当前时间 now、时区 timezone 与 inbox/today/upcoming/overdue/open/completedThisWeek/trash 计数。',
    '· 不要凭空猜测 id：列表用 list_todos / list_notes / search_notes，单条完整内容用 get_todo / read_note。',
    '',
    '【任务与日期语义】',
    '· 任务 task：scheduledFor=计划何时做，dueAt=最晚何时完成；两者都可省略（进入收集箱），必须分开表达。',
    '· 只写 YYYY-MM-DD 表示本地全天（计划日存当天起点；截止日存当天最后一刻，当天不算逾期）；具体时刻用带时区的 ISO 8601（如 2026-12-24T18:00:00+08:00）。',
    '· 事件 event 用 startAt/endAt（带时区 ISO，同日、不跨天），不支持重复或子任务。',
    '· 完成用 set_status(done)，重新打开用 pending，取消用 cancelled；delete_todo 是移入回收站，可用 restore_todo 恢复；MCP 没有彻底删除。',
    '· 提醒为单次 remindAt，只在未白桌面端运行时由本地提醒服务触发；不要承诺退出应用后仍会提醒。重复任务在完成当前次后生成下一次，不支持复杂 RRULE、节假日或例外。',
    '· 修改尽量传 expectedVersion；冲突时读取 latest 再重试，不要覆盖其他窗口/客户端的修改。batch_update_todos / batch_delete_todos 逐项返回 results，可能部分成功，要检查 succeeded/failed。',
    '',
    '【工具路由】',
    ...capabilityMapLines(catalog),
    '· 待办/事件走 todo 工具；本地 Markdown 笔记走 notes 工具；不确定能力或参数时先调用 platform_info，或读取资源 weibai://guide/todos、weibai://guide/notes、weibai://guide/toolface。',
    '',
    '【诚实边界】',
    '· 只根据工具实际返回向用户汇报“已保存/已完成/已取消”；失败或部分成功要如实说明，不编造 id、不编造已执行动作。',
    '· 未白不分析用户未提供的文件，也不会主动发消息、发邮件或替用户做决定。',
    '',
    lazy
      ? '【工具面分层】当前只常驻一部分高频工具。上面工具地图里不在你当前工具列表中的工具，必须：\n1) search_tools(query=一句话意图) 或 search_tools(names=[工具名]) 取完整参数 schema（可加 domain="todos" / "notes"；brief 更省上下文）\n2) call_tool(name, arguments) 执行\n已经在工具列表里的常驻工具直接调用，不必搜索；检索零命中不要臆造工具名。'
      : '【工具面】当前为完整常驻模式，全部工具已直接可用。'
  ]
  return lines.join('\n')
}

export const LOCAL_MCP_GUIDES: Record<string, { title: string; description: string; content: string }> = {
  todos: {
    title: '待办工具使用口径',
    description: '待办/事件字段、日期语义、提醒与重复边界、版本冲突与批量结果说明。',
    content: [
      '# 未白本地待办：MCP 使用口径',
      '',
      '## 1. 会话开始与时间基准',
      '- 先调用 get_todo_overview()：返回 now、timezone 和 inbox / today / upcoming / overdue / open / completedThisWeek / trash 计数。',
      '- 所有相对日期（明天、下周一、今晚）都先用它给出的 now 换算，不要凭记忆猜当天日期。',
      '',
      '## 2. 两种对象',
      '- task：scheduledFor 是计划何时做；dueAt 是最晚何时完成；二者均可省略（进入收集箱）。',
      '- event：startAt / endAt 为带时区 ISO 时间，且须同一自然日；事件不支持重复、子任务与截止日。',
      '',
      '## 3. 日期输入',
      '- YYYY-MM-DD 表示本地全天：计划日存本地日初；截止日存当天最后一刻（因此当天内不算逾期，次日起算逾期）。',
      '- 具体时刻必须用带时区的 ISO 8601，例如 2026-12-24T18:00:00+08:00。',
      '- 时间范围查询：date 查某天；from/to 一起查闭开区间；不能与 view 同时使用。',
      '',
      '## 4. 视图与筛选',
      '- 语义视图：inbox（无日期任务）、today（当天锚点）、upcoming（锚点≥明天）、overdue（未完成且 dueAt<now）、open、completed、all、trash。',
      '- list_todos 支持 keyword（标题/描述子串）、priority/priorities、parentId、noteId、hasReminder、recurring、status、limit/cursor，以及 sort + order。',
      '- 默认不传 view 返回 open；trash 需显式传；get_todo(includeDeleted=true) 可读取回收站单条。',
      '',
      '## 5. 写入与并发',
      '- 新任务可带 idempotencyKey，相同键重试返回同一条，不会重复创建。',
      '- 更新/状态切换尽量带 expectedVersion；冲突错误里返回 latest 最新快照，读取后决定重试，不要盲目覆盖。',
      '- 优先级：0 无 / 1 低 / 2 中 / 3 高。子任务只支持一层，事件不能作为父任务。',
      '- 重复：仅 daily / weekly（可带 ISO 星期 1..7）/ monthly + interval；完成任务时生成下一条独立任务。',
      '- 提醒：单次 remindAt（带时区 ISO）；只在未白桌面端运行时由本地提醒服务触发。不要承诺应用退出后仍会提醒，也不要编造已发送通知。',
      '- 删除先软删移入回收站；restore_todo 恢复；彻底删除只在桌面回收站里由用户确认，MCP 不提供。',
      '',
      '## 6. 批量工具',
      '- batch_create_todos({todos:[...]})：1–50 条，原子；任意一条校验失败整批不落盘；相同 idempotencyKey 复用已有任务。',
      '- batch_update_todos({updates:[...]})：1–50 条，逐项独立执行，可能部分成功；查看每项 ok 以及 succeeded/failed；冲突项带 latest。',
      '- batch_delete_todos({ids:[...]})：批量软删除，逐项返回结果。',
      '',
      '## 7. 示例',
      '创建任务：create_todo({kind:"task", title:"交周报", scheduledFor:"2026-12-25", dueAt:"2026-12-26T18:00:00+08:00", priority:3, remindAt:"2026-12-26T09:00:00+08:00"})',
      '批量完成：batch_update_todos({updates:[{id:"...", status:"done", expectedVersion:3}, ...]})'
    ].join('\n')
  },
  notes: {
    title: '笔记工具使用口径',
    description: '笔记 id、文件夹、标签/属性、双向链接与图谱、全文检索操作符、并发冲突与回收站说明。',
    content: [
      '# 未白本地笔记：MCP 使用口径',
      '',
      '- 笔记是保存在本机数据目录里的 Markdown 文件；所有工具只操作本机笔记库，不访问网络。',
      '- 笔记 id 不是文件路径，从 list_notes / search_notes 的返回里取；文件夹是相对笔记库的路径（如 研发/MCP，根目录用 "" 表示），不存在的文件夹在写入时会自动创建。',
      '- tags 是 YAML tags 与正文 #tag 的合并；aliases/properties 来自 YAML frontmatter。未白保存时会保留未知 YAML 字段原文。',
      '',
      '## 查询',
      '- list_note_books：笔记库路径、总篇数与新笔记默认文件夹。',
      '- list_note_folders：文件夹树；count 包含子文件夹的笔记数。',
      '- list_notes({folder?, keyword?, tag?, limit?})：按更新时间倒序；folder 包含子文件夹；tag 同时匹配自身与嵌套子标签；keyword 搜标题/文件夹/摘要/标签/别名/属性/正文。返回项含 tags、aliases、updatedAtMs。',
      '- list_note_tags({})：全库标签及出现次数，按次数降序。',
      '- search_notes({query, limit?})：本地全文检索。空格分词为 AND；支持 "引号短语"、-排除、tag:、path:、folder:、title: 操作符；tag:研究 同时匹配 研究 与 研究/子方法。示例：tag:项目 "本地优先" -草稿。',
      '- grep_notes({pattern, limit?})：不区分大小写的正则检索正文，返回片段；需要正则/精确模式时用这个。',
      '- read_note({id, offset?, limit?, query?})：按段读取；offset 是段序号，limit 1–20，返回 chunks、content、nextOffset、totalChunks，以及 note.tags/aliases 与顶层 properties。长笔记分页读，不要一次索取全部。',
      '- get_note_connections({id})：返回该笔记的 outgoing（出链与解析结果）、backlinks（来源与上下文摘录）、unlinkedMentions（未链接的标题/别名提及）。',
      '- get_note_graph({noteId?, depth?, includeOrphans?, includeUnresolved?})：省略 noteId 返回全库图谱；提供 noteId 时按 depth（1–3）返回局部邻域。节点带 inDegree/outDegree/tags，边按 source→target 聚合计 count。',
      '',
      '## 写入',
      '- create_note({title, content?, folder?})：省略 folder 放用户设置的默认文件夹（初始为“未分类”）；传 folder: "" 表示放在笔记库根目录。',
      '- update_note({id, title?, content?, properties?, baseUpdatedAt?})：只传要改的字段；content 整体替换 Markdown 正文，不是追加。properties 按顶层键合并，值为 null 删除该键；tags/aliases 自动规范化；id/title/created/updated 为保留键不可写。',
      '- 并发保护：把上次读取的 updatedAtMs（或 updatedAt 的带毫秒 ISO 字符串）作为 baseUpdatedAt 传入。若已被其他窗口或 AI 修改，工具返回 isError 与 JSON {ok:false,code:"CONFLICT",message,latest}；先读 latest 再决定是否重试，不要盲目覆盖。',
      '- move_note({id, folder})：移动笔记，图片资源随笔记一起移动；其他笔记里显式带旧文件夹路径的 [[wikilink]] 会同步改写，纯标题链接保持不变。',
      '- 修改标题时，其他笔记中指向它的 [[旧标题#小节|别名]] 与 ![[旧标题]] 会自动回写为新标题，并保留锚点、别名与嵌入标记。',
      '- create_note_folder({folder})：创建文件夹，返回最新文件夹树。',
      '- delete_note({id})：把笔记移到回收站，MCP 没有恢复/彻底删除工具；需要恢复时请让用户在未白桌面笔记管理窗口操作。',
      '',
      '## 链接语法',
      '- 支持 [[标题]]、[[标题.md]]、[[文件夹/标题]]、[[标题#小节|别名]]、[[标题#^block]]、![[嵌入]]、[[#仅本文小节]]。',
      '- 围栏代码块、行内代码与 %%注释%% 中的伪链接/伪标签不会进入索引、图谱或未链接提及。',
      '- 新工具 list_note_tags、get_note_connections、get_note_graph 属按需工具；若不在当前常驻清单，先用 search_tools 检索，再通过 call_tool 调用。',
      '',
      '## 诚实边界',
      '- 只汇报实际成功的结果；不要编造笔记 id、文件路径、链接关系或未读取的正文。',
      '- 图谱与连接计数只代表当前本机笔记库里的解析结果；不要声称理解了未读取的内容。'
    ].join('\n')
  },

  toolface: {
    title: '工具面分层说明',
    description: '为什么按需加载、search_tools / call_tool 的正确用法与未白不内置 LLM 的边界。',
    content: [
      '# 未白本地 MCP：工具面分层（Progressive Disclosure）',
      '',
      '未白本身不是 AI、不内置 LLM，也不调用任何模型 API；它只提供确定性的本地数据读写。理解意图、决定调用哪个工具由 Harness / MCP 客户端里的模型完成。',
      '',
      '## 为什么分层',
      '- 把全部工具定义一次性放进上下文会随工具数量线性增长，挤压用户对话空间，也会让模型在几十个名字里选错。',
      '- 常驻面只保留高频主路径 + platform_info；其余工具按需检索。工具并没有消失，仍然可以通过 search_tools 找到并 call_tool 执行。',
      '',
      '## 三层用法',
      '1. 目录：search_tools(query="一句话意图", detail="brief") → 按域分组的名字 + 一行说明（最省上下文）。',
      '2. 参数：search_tools(names=["工具名"]) 或默认 detail="full" → 完整 description 与 inputSchema。',
      '3. 执行：call_tool(name, arguments) → 校验并转发到真实本地工具。',
      '',
      '- 已在工具列表里的常驻工具可直接调用；搜索命中常驻工具时会放进 already_visible，不要重复检索。',
      '- domain 可按域浏览：todos（待办）/ notes（笔记）/ platform（平台）；也接受中文别名。',
      '- 不确定有哪些能力时调 platform_info（返回版本、是否分层、域清单、常驻清单和本资源索引）。',
      '',
      '## 边界与失败语义',
      '- 搜索零命中就如实说没有该能力，不要臆造工具名；unknown_names 会列出不存在的名字。',
      '- call_tool 输入参数会按真实 schema 校验；校验失败错误里带 path 与原因，修正后再试。',
      '- 常驻/非常驻只影响是否出现在 tools/list，不改变权限、数据或工具行为。',
      '- 业务成功结果统一带 ok:true；失败结果带 isError:true，冲突错误是含 code/latest 的 JSON，其余简单错误可能是纯文本，先看 isError 再解析。',
      '- 环境变量 MCP_LAZY_TOOLS=off 可退回全部工具一次下发（兼容/调试模式）；默认开启分层。'
    ].join('\n')
  }
}

function textResult(payload: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] }
}

function errorResult(payload: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], isError: true }
}

export const platformInfoDescriptor: ToolDescriptor = {
  name: PLATFORM_INFO_TOOL_NAME,
  title: '未白能力说明',
  description:
    '未白本地版能力自描述：返回版本、是否启用工具面分层、当前常驻工具、全部能力域与工具名、资源指南。客户端工具表过期或不确定有哪些能力时先调它。',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: TOOL_ANNOTATIONS.platform_info
}

export interface PlatformInfoOptions {
  appVersion: string
  lazyMode: boolean
  catalog: readonly ToolDescriptor[]
  visibleNames: readonly string[]
}

export function buildPlatformInfo(options: PlatformInfoOptions): Record<string, unknown> {
  const domains = domainCatalog(options.catalog)
  const details: Record<string, string> = {}
  for (const { domain } of domains) details[domain] = LOCAL_MCP_DOMAIN_DETAILS[domain]
  return {
    ok: true,
    name: '未白本地版',
    version: options.appVersion,
    embedded_llm: false,
    model_policy: '未白不内置、不调用任何大模型；理解与决策由 Harness / MCP 客户端中的模型负责，本服务只做确定性的本地读写。',
    lazy_mode: options.lazyMode,
    total_tools: options.catalog.length,
    ...(options.lazyMode ? { always_visible: [...options.visibleNames] } : {}),
    domains: Object.fromEntries(domains.map(({ domain, tools }) => [domain, tools])),
    details,
    resources: LOCAL_MCP_RESOURCES.map((item) => ({ uri: item.uri, title: item.title })),
    hint: options.lazyMode
      ? '当前只有常驻工具在你的工具列表里。调用未列出的工具：先 search_tools(query 或 names 或 domain)，再 call_tool(name, arguments)；不要直接照本表拼名字调用。'
      : '当前为完整常驻模式，全部工具可直接调用。'
  }
}

export function registerPlatformInfoTool(server: McpServer, options: PlatformInfoOptions): void {
  server.registerTool(
    PLATFORM_INFO_TOOL_NAME,
    {
      title: '未白能力说明',
      description: platformInfoDescriptor.description,
      inputSchema: z.object({}),
      annotations: TOOL_ANNOTATIONS.platform_info
    },
    () => textResult(buildPlatformInfo(options))
  )
}

export const searchToolsInput = z.object({
  query: z.string().max(500).optional().describe('用一句自然语言说明你要做什么（中文/英文均可）'),
  names: z.array(z.string().trim().min(1).max(120)).max(20).optional().describe('精确工具名列表；已知名字、只想取完整 schema 时用'),
  domain: z.string().trim().min(1).max(40).optional().describe('按域浏览：todos/待办、notes/笔记、platform/平台'),
  detail: z.enum(['brief', 'full']).optional().describe('brief=名字+一行说明（省上下文）；full=完整参数 schema（默认）')
})

export function registerSearchTools(
  server: McpServer,
  options: { catalog: readonly ToolDescriptor[]; visibleNames: ReadonlySet<string> }
): void {
  server.registerTool(
    SEARCH_TOOLS_NAME,
    {
      title: '检索未白工具',
      description:
        '按需发现未白的待办/笔记工具（工具面分层）。用法：search_tools(query="一句话意图", detail="brief") 看候选；search_tools(names=["工具名"]) 取完整参数 schema；随后用 call_tool(name, arguments) 执行。已常驻的工具会出现在 already_visible，直接调用即可。',
      inputSchema: searchToolsInput,
      annotations: TOOL_ANNOTATIONS.search_tools
    },
    (args) =>
      textResult(
        searchCatalog(options.catalog, {
          ...(args.query !== undefined ? { query: args.query } : {}),
          ...(args.names !== undefined ? { names: args.names } : {}),
          ...(args.domain !== undefined ? { domain: args.domain } : {}),
          ...(args.detail !== undefined ? { detail: args.detail } : {}),
          visibleNames: options.visibleNames
        })
      )
  )
}

export const callToolInput = z.object({
  name: z.string().trim().min(1).max(120).describe('要执行的工具名（可来自 search_tools 的结果）'),
  arguments: z.record(z.string(), z.unknown()).nullable().optional().describe('传给该工具的参数对象；按工具 inputSchema 提供')
})

interface ZodLikeParse {
  safeParseAsync?: (value: unknown) => Promise<{ success: boolean; data?: unknown; error?: { issues?: Array<{ path?: Array<string | number>; message?: string }> } }>
  safeParse?: (value: unknown) => { success: boolean; data?: unknown; error?: { issues?: Array<{ path?: Array<string | number>; message?: string }> } }
}

function formatIssues(error: { issues?: Array<{ path?: Array<string | number>; message?: string }> } | undefined): string {
  return (error?.issues ?? [])
    .map((issue) => (issue.path && issue.path.length > 0 ? issue.path.join('.') : '参数') + ': ' + (issue.message ?? '不合法'))
    .join('; ')
}

export function registerCallTool(
  server: McpServer,
  callable: ReadonlyMap<string, RegisteredTool>,
  catalog: readonly ToolDescriptor[]
): void {
  server.registerTool(
    CALL_TOOL_NAME,
    {
      title: '调用未白工具',
      description:
        '执行一个未白本地工具（包括未常驻的待办/笔记工具）。通常先 search_tools(query 或 names) 拿到工具名与完整参数 schema，再 call_tool(name, arguments)。本代理只做参数校验与转发，不补参、不重试。',
      inputSchema: callToolInput,
      annotations: { openWorldHint: false }
    },
    async (args, extra): Promise<CallToolResult> => {
      const name = args.name.trim()
      const target = callable.get(name)
      if (!target) {
        return errorResult({
          ok: false,
          code: 'TOOL_NOT_FOUND',
          error: '未找到工具：' + name,
          available_domains: domainCatalog(catalog).map((item) => item.domain),
          hint:
            LOCAL_MCP_SYNTHETIC_TOOLS.includes(name as (typeof LOCAL_MCP_SYNTHETIC_TOOLS)[number])
              ? 'search_tools / call_tool 是元工具，直接调用即可，不需要经过 call_tool。'
              : '请先调用 search_tools(query=...) 或 search_tools(names=[...]) 确认工具名；不要臆造名字。'
        })
      }
      const rawArgs = args.arguments ?? {}
      let parsedArgs: unknown = rawArgs
      const schema = target.inputSchema as unknown as ZodLikeParse | undefined
      try {
        if (schema && typeof schema.safeParseAsync === 'function') {
          const parsed = await schema.safeParseAsync(rawArgs)
          if (!parsed.success) {
            return errorResult({
              ok: false,
              code: 'INVALID_ARGUMENTS',
              tool: name,
              error: '参数校验失败：' + formatIssues(parsed.error),
              hint: '调用 search_tools(names=["' + name + '"]) 查看完整 inputSchema 后重试。'
            })
          }
          parsedArgs = parsed.data
        } else if (schema && typeof schema.safeParse === 'function') {
          const parsed = schema.safeParse(rawArgs)
          if (!parsed.success) {
            return errorResult({
              ok: false,
              code: 'INVALID_ARGUMENTS',
              tool: name,
              error: '参数校验失败：' + formatIssues(parsed.error),
              hint: '调用 search_tools(names=["' + name + '"]) 查看完整 inputSchema 后重试。'
            })
          }
          parsedArgs = parsed.data
        }
      } catch (err) {
        return errorResult({
          ok: false,
          code: 'INVALID_ARGUMENTS',
          tool: name,
          error: '参数校验异常：' + (err instanceof Error ? err.message : String(err))
        })
      }
      try {
        const handler = target.handler as unknown as (
          value: unknown,
          requestExtra: unknown
        ) => CallToolResult | Promise<CallToolResult>
        const result = await handler(parsedArgs, extra)
        return result
      } catch (err) {
        return errorResult({
          ok: false,
          code: 'TOOL_ERROR',
          tool: name,
          error: err instanceof Error ? err.message : String(err),
          hint: '工具执行失败；请如实告知用户，不要编造成功结果。'
        })
      }
    }
  )
}

export function guideForResource(uri: string): { ok: true; domain: string; title: string; content: string } | { ok: false; error: string; available: string[] } {
  const prefix = 'weibai://guide/'
  const key = uri.startsWith(prefix) ? uri.slice(prefix.length) : ''
  const guide = LOCAL_MCP_GUIDES[key]
  if (!guide) {
    return { ok: false, error: '未知指南：' + uri, available: LOCAL_MCP_RESOURCES.map((item) => item.uri) }
  }
  return { ok: true, domain: key, title: guide.title, content: guide.content }
}
