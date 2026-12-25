import { describe, expect, it } from 'vitest'
import {
  CALL_TOOL_NAME,
  LOCAL_MCP_DOMAINS,
  LOCAL_MCP_GUIDES,
  LOCAL_MCP_HOT_TOOLS,
  LOCAL_MCP_RESOURCES,
  LOCAL_MCP_SYNTHETIC_TOOLS,
  PLATFORM_INFO_TOOL_NAME,
  SEARCH_TOOLS_NAME,
  TOOL_ANNOTATIONS,
  TOOL_KEYWORDS,
  buildInstructions,
  buildPlatformInfo,
  domainCatalog,
  guideForResource,
  isLazyToolsEnabled,
  platformInfoDescriptor,
  resolveDomain,
  scoreTool,
  searchCatalog,
  type ToolDescriptor
} from './toolface'

const ALL_NAMES = [
  ...LOCAL_MCP_DOMAINS['todo 待办'],
  ...LOCAL_MCP_DOMAINS['notes 笔记'],
  PLATFORM_INFO_TOOL_NAME
]

const catalog: ToolDescriptor[] = ALL_NAMES.map((name) => ({
  name,
  description: name === PLATFORM_INFO_TOOL_NAME ? platformInfoDescriptor.description : '',
  ...(name === PLATFORM_INFO_TOOL_NAME ? { inputSchema: platformInfoDescriptor.inputSchema } : {})
}))

const visibleNames = new Set<string>(LOCAL_MCP_HOT_TOOLS)
const flatVisible = new Set<string>()

function namesFromResult(result: ReturnType<typeof searchCatalog>): string[] {
  return result.domains.flatMap((group) => group.tools.map((tool) => String(tool.name)))
}

function alreadyNames(result: ReturnType<typeof searchCatalog>): string[] {
  return (result.already_visible ?? []).map((tool) => tool.name)
}

describe('本地 MCP 工具面：关键词契约与检索', () => {
  it('每个能力域工具都有检索关键词，每个关键词都指向已注册工具', () => {
    for (const name of ALL_NAMES) {
      expect(TOOL_KEYWORDS[name], '缺少关键词：' + name).toBeTruthy()
      expect(TOOL_KEYWORDS[name]!.length, '关键词为空：' + name).toBeGreaterThan(0)
      expect(TOOL_ANNOTATIONS[name], '缺少 annotations：' + name).toBeTruthy()
      expect(TOOL_ANNOTATIONS[name]!.openWorldHint).toBe(false)
    }
    for (const [name, keywords] of Object.entries(TOOL_KEYWORDS)) {
      expect(ALL_NAMES, '关键词表出现未知工具：' + name).toContain(name)
      for (const keyword of keywords) expect(keyword.trim().length).toBeGreaterThan(0)
    }
  })

  it('每个工具都能被自己的关键词召回（常驻工具进入 already_visible）', () => {
    for (const name of ALL_NAMES) {
      const keyword = TOOL_KEYWORDS[name]![0]!
      expect(scoreTool(catalog.find((tool) => tool.name === name)!, keyword)).toBeGreaterThanOrEqual(20)
      const result = searchCatalog(catalog, { query: keyword, visibleNames, detail: 'brief' })
      expect([...namesFromResult(result), ...alreadyNames(result)], '无法召回 ' + name + ' via ' + keyword).toContain(name)
    }
  })

  it('代表性中文/英文说法命中正确工具', () => {
    const cases: Array<{ sentence: string; expected: string }> = [
      { sentence: '看看今天有什么待办', expected: 'get_todo_overview' },
      { sentence: '现在几号了', expected: 'get_todo_overview' },
      { sentence: '帮我看看这周的安排', expected: 'list_todos' },
      { sentence: '明天下班前提醒我交周报', expected: 'create_todo' },
      { sentence: '把任务推迟到明天', expected: 'update_todo' },
      { sentence: '把这份周报标记完成', expected: 'set_status' },
      { sentence: '把这条待办移到回收站', expected: 'delete_todo' },
      { sentence: '从回收站恢复刚才那条任务', expected: 'restore_todo' },
      { sentence: '一次批量新建多条待办', expected: 'batch_create_todos' },
      { sentence: '批量把这些任务标记完成', expected: 'batch_update_todos' },
      { sentence: '一次删掉多条待办', expected: 'batch_delete_todos' },
      { sentence: '列出笔记库和文件夹', expected: 'list_note_books' },
      { sentence: '列出笔记文件夹', expected: 'list_note_folders' },
      { sentence: '列出所有笔记', expected: 'list_notes' },
      { sentence: '搜索一下以前写的关于跑步的笔记', expected: 'search_notes' },
      { sentence: '用正则表达式搜一下包含 TODO 的笔记', expected: 'grep_notes' },
      { sentence: '读一下这篇笔记的全文', expected: 'read_note' },
      { sentence: '记一下今天想到的点子', expected: 'create_note' },
      { sentence: '修改这篇笔记的内容', expected: 'update_note' },
      { sentence: '把笔记移动到归档文件夹', expected: 'move_note' },
      { sentence: '删掉这篇笔记', expected: 'delete_note' },
      { sentence: '新建一个文件夹', expected: 'create_note_folder' },
      { sentence: 'what can you do', expected: PLATFORM_INFO_TOOL_NAME },
      { sentence: 'reschedule my task to tomorrow', expected: 'update_todo' },
      { sentence: 'bulk create todos for this week', expected: 'batch_create_todos' },
      { sentence: 'show all notes', expected: 'list_notes' },
      { sentence: 'move note to archive folder', expected: 'move_note' }
    ]
    for (const { sentence, expected } of cases) {
      const result = searchCatalog(catalog, { query: sentence, visibleNames, detail: 'brief' })
      expect([...namesFromResult(result), ...alreadyNames(result)], sentence).toContain(expected)
    }
  })

  it('非常驻工具默认直接返回完整 inputSchema，brief 只给名字与一行说明', () => {
    const brief = searchCatalog(catalog, {
      query: '一次批量新建多条待办',
      visibleNames,
      detail: 'brief'
    })
    const briefNames = namesFromResult(brief)
    expect(briefNames).toContain('batch_create_todos')
    const briefEntry = brief.domains
      .flatMap((group) => group.tools)
      .find((tool) => tool.name === 'batch_create_todos')!
    expect(briefEntry).toHaveProperty('about')
    expect(briefEntry).not.toHaveProperty('inputSchema')

    const full = searchCatalog(catalog, {
      query: '一次批量新建多条待办',
      visibleNames
    })
    const fullEntry = full.domains
      .flatMap((group) => group.tools)
      .find((tool) => tool.name === 'batch_create_todos')!
    expect(fullEntry).toHaveProperty('inputSchema')
    expect(fullEntry.about).toBeUndefined()
  })

  it('按精确名字与域浏览：常驻/未知/非常驻分别标注', () => {
    const byName = searchCatalog(catalog, {
      names: ['batch_create_todos', 'list_todos', 'ghost_tool'],
      visibleNames
    })
    expect(namesFromResult(byName)).toEqual(['batch_create_todos'])
    expect(alreadyNames(byName)).toEqual(['list_todos'])
    expect(byName.unknown_names).toEqual(['ghost_tool'])
    expect(byName.hint).toContain('call_tool')

    expect(resolveDomain('待办')).toBe('todo 待办')
    expect(resolveDomain('todos')).toBe('todo 待办')
    expect(resolveDomain('笔记')).toBe('notes 笔记')
    expect(resolveDomain('unknown-domain')).toBeNull()

    const domain = searchCatalog(catalog, { domain: '待办', visibleNames, detail: 'brief' })
    expect(namesFromResult(domain).sort()).toEqual([
      'batch_create_todos',
      'batch_delete_todos',
      'batch_update_todos',
      'delete_todo',
      'restore_todo'
    ])
    expect(alreadyNames(domain)).toContain('list_todos')
    expect(alreadyNames(domain)).toContain('create_todo')
    expect(alreadyNames(domain)).not.toContain('batch_create_todos')
  })

  it('零命中有明确语义，不返回无关工具；热集工具命中时提示直接调用', () => {
    const empty = searchCatalog(catalog, { query: '量子纠缠曲速引擎', visibleNames })
    expect(empty.matched).toBe(0)
    expect(empty.domains).toEqual([])
    expect(empty.hint).toContain('没有匹配的工具')
    expect(empty.hint).toContain('不要臆造')

    const noQuery = searchCatalog(catalog, { visibleNames })
    expect(noQuery.matched).toBe(0)
    expect(noQuery.hint).toContain('请提供 query')

    const hotOnly = searchCatalog(catalog, { query: '把周报标记完成', visibleNames })
    expect(hotOnly.matched).toBe(0)
    expect(alreadyNames(hotOnly)).toContain('set_status')
    expect(hotOnly.hint).toContain('直接调用即可')

    const flat = searchCatalog(catalog, { query: '一次批量新建多条待办', visibleNames: flatVisible })
    expect(namesFromResult(flat)).toContain('batch_create_todos')
  })
})

describe('本地 MCP 工具面：说明、分层与自描述', () => {
  it('MCP_LAZY_TOOLS 默认开，仅显式关闭才退回扁平面', () => {
    expect(isLazyToolsEnabled({})).toBe(true)
    expect(isLazyToolsEnabled({ MCP_LAZY_TOOLS: '' })).toBe(true)
    expect(isLazyToolsEnabled({ MCP_LAZY_TOOLS: 'on' })).toBe(true)
    expect(isLazyToolsEnabled({ MCP_LAZY_TOOLS: 'off' })).toBe(false)
    expect(isLazyToolsEnabled({ MCP_LAZY_TOOLS: '0' })).toBe(false)
    expect(isLazyToolsEnabled({ MCP_LAZY_TOOLS: 'FALSE' })).toBe(false)
  })

  it('instructions 不冒充内置模型，并携带关键语义、路由与分层用法', () => {
    const lazy = buildInstructions(true, catalog)
    expect(lazy).toContain('未白不内置大模型')
    expect(lazy).toContain('get_todo_overview')
    expect(lazy).toContain('scheduledFor')
    expect(lazy).toContain('dueAt')
    expect(lazy).toContain('expectedVersion')
    expect(lazy).toContain('search_tools')
    expect(lazy).toContain('call_tool')
    expect(lazy).toContain('todo 待办')
    expect(lazy).toContain('notes 笔记')
    expect(lazy.length).toBeLessThan(4500)

    const flat = buildInstructions(false, catalog)
    expect(flat).toContain('完整常驻模式')
    expect(flat).not.toContain('search_tools(query=一句话意图)')
  })

  it('platform_info 暴露能力地图、常驻清单、无内嵌模型声明与资源索引', () => {
    const lazyInfo = buildPlatformInfo({
      appVersion: '0.6.0-test',
      lazyMode: true,
      catalog,
      visibleNames: [...LOCAL_MCP_HOT_TOOLS, ...LOCAL_MCP_SYNTHETIC_TOOLS]
    })
    expect(lazyInfo).toMatchObject({
      ok: true,
      name: '未白本地版',
      version: '0.6.0-test',
      embedded_llm: false,
      lazy_mode: true,
      total_tools: 26
    })
    expect(lazyInfo.always_visible).toContain('search_tools')
    expect(lazyInfo.always_visible).toContain('platform_info')
    expect((lazyInfo.domains as Record<string, string[]>)['todo 待办']).toHaveLength(11)
    expect((lazyInfo.domains as Record<string, string[]>)['notes 笔记']).toHaveLength(14)
    expect((lazyInfo.resources as Array<{ uri: string }>).map((item) => item.uri)).toEqual([
      'weibai://guide/todos',
      'weibai://guide/notes',
      'weibai://guide/toolface'
    ])
    expect(String(lazyInfo.hint)).toContain('search_tools')

    const flatInfo = buildPlatformInfo({
      appVersion: '0.6.0-test',
      lazyMode: false,
      catalog,
      visibleNames: [...ALL_NAMES]
    })
    expect(flatInfo.lazy_mode).toBe(false)
    expect(flatInfo).not.toHaveProperty('always_visible')
    expect(String(flatInfo.hint)).toContain('完整常驻模式')
  })

  it('工具面地图与资源指南可读，未知资源有可用列表', () => {
    expect(domainCatalog(catalog).find((item) => item.domain === 'todo 待办')?.tools).toHaveLength(11)
    expect(domainCatalog(catalog).find((item) => item.domain === 'notes 笔记')?.tools).toHaveLength(14)
    expect(LOCAL_MCP_RESOURCES).toHaveLength(3)
    for (const key of ['todos', 'notes', 'toolface']) {
      expect(LOCAL_MCP_GUIDES[key]?.content.length).toBeGreaterThan(400)
    }
    const todos = guideForResource('weibai://guide/todos')
    expect(todos.ok).toBe(true)
    if (todos.ok) {
      expect(todos.content).toContain('scheduledFor')
      expect(todos.content).toContain('batch_update_todos')
      expect(todos.content).toContain('expectedVersion')
    }
    const notes = guideForResource('weibai://guide/notes')
    expect(notes.ok).toBe(true)
    if (notes.ok) expect(notes.content).toContain('整体替换')
    const unknown = guideForResource('weibai://guide/nope')
    expect(unknown.ok).toBe(false)
    if (!unknown.ok) expect(unknown.available).toContain('weibai://guide/todos')
    expect(TOOL_KEYWORDS[SEARCH_TOOLS_NAME]).toBeUndefined()
    expect(TOOL_KEYWORDS[CALL_TOOL_NAME]).toBeUndefined()
  })
})
