import { z } from 'zod'
import type { NoteMeta, NoteRecord } from '../../src/shared/notes'
import {
  batchCreateTodosInput,
  batchDeleteTodosInput,
  batchUpdateTodosInput,
  createToolHandlers,
  createTodoInput,
  deleteTodoInput,
  getTodoInput,
  getTodoOverviewInput,
  listTodosInput,
  restoreTodoInput,
  setStatusInput,
  updateTodoInput
} from '../../src/main/mcp/tools'
import {
  createNoteInput,
  deleteNoteInput,
  getNoteConnectionsInput,
  getNoteGraphInput,
  grepNotesInput,
  listNoteFoldersInput,
  listNoteTagsInput,
  listNotesInput,
  moveNoteInput,
  readNoteInput,
  searchNotesInput,
  updateNoteInput
} from '../../src/main/mcp/note-tools'
import { buildLocalGraph, filterGraph } from '../../src/shared/note-graph'
import { formatLocalIsoMs } from '../../src/main/mcp/time-args'
import type { DshToolDefinition, DshToolRunContext } from './types'
import type { WeibaiRuntime } from './runtime'

const noteFolderInput = z.object({
  folder: z.string().trim().min(1, '缺少文件夹名称').max(200, '文件夹名称最长 200 字')
})

const EMPTY_PARAMETERS = {
  type: 'object',
  properties: {},
  additionalProperties: false
}

const OBJECT_OUTPUT = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args: unknown, value: unknown) => [
    { type: 'text' as const, text: JSON.stringify(value ?? null, null, 2) }
  ]
}

function parametersOf(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { io: 'input' }) as Record<string, unknown>
  delete json.$schema
  return json
}

function parseInput<T>(schema: z.ZodType<T>, args: unknown): T {
  const parsed = schema.safeParse(args)
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '参数'}: ${issue.message}`)
      .join('; ')
    throw new Error(message || '参数不正确')
  }
  return parsed.data
}

interface McpCallResult {
  content?: Array<{ type?: string; text?: string }>
  isError?: boolean
}

function unwrapMcpResult(raw: unknown): unknown {
  const result = (raw ?? {}) as McpCallResult
  const text = (result.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('\n')
  if (result.isError) throw new Error(text || '未白操作失败')
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { text }
  }
}

function toPublicNote(note: NoteMeta): Record<string, unknown> {
  return {
    id: note.id,
    title: note.title,
    folder: note.folder,
    file: note.file,
    excerpt: note.excerpt,
    createdAt: formatLocalIsoMs(note.createdAt),
    updatedAt: formatLocalIsoMs(note.updatedAt),
    updatedAtMs: note.updatedAt,
    hasImage: note.hasImage,
    tags: [...note.tags],
    aliases: [...note.aliases]
  }
}

function toPublicRecord(note: NoteRecord): Record<string, unknown> {
  const properties: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(note.properties)) {
    properties[key] = Array.isArray(value) ? [...value] : value
  }
  return { ...toPublicNote(note), content: note.content, properties }
}

function parseBaseUpdatedAt(value: number | string | undefined): number | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'number') {
    if (Number.isFinite(value)) return value
    throw new Error('baseUpdatedAt 不是有效时间')
  }
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) throw new Error('baseUpdatedAt 需要是毫秒时间戳或 ISO 8601 时间')
  return parsed
}

function makeTool(
  name: string,
  description: string,
  parameters: Record<string, unknown>,
  run: (args: unknown, exec: DshToolRunContext) => Promise<unknown>
): DshToolDefinition {
  return {
    name,
    description,
    parameters,
    host: 'independent',
    output: OBJECT_OUTPUT,
    execute: (args, exec) => run(args, exec)
  }
}

export function createWeibaiTools(runtime: WeibaiRuntime): DshToolDefinition[] {
  const todoHandlers = async () => {
    const store = await runtime.getStore()
    return createToolHandlers(store, { onActivity: () => undefined, now: () => Date.now() })
  }

  const tools: DshToolDefinition[] = [
    makeTool(
      'weibai_list_todos',
      '查询本机未白的待办。支持语义视图（inbox/today/upcoming/overdue/open/completed/all/trash）、某一天或时间范围；keyword 跨日期搜索。不传条件返回全部未完成。',
      parametersOf(listTodosInput),
      async (args) => {
        const parsed = parseInput(listTodosInput, args)
        return unwrapMcpResult(await (await todoHandlers()).listTodos(parsed))
      }
    ),
    makeTool(
      'weibai_get_todo',
      '按 id 读取本机未白的一条待办；默认不返回回收站条目。',
      parametersOf(getTodoInput),
      async (args) => {
        const parsed = parseInput(getTodoInput, args)
        return unwrapMcpResult(await (await todoHandlers()).getTodo(parsed))
      }
    ),
    makeTool(
      'weibai_get_todo_overview',
      '查看本机未白待办概览：收集箱、今天、即将到来、已逾期、全部未完成、本周已完成与回收站数量。',
      parametersOf(getTodoOverviewInput),
      async (args) => {
        const parsed = parseInput(getTodoOverviewInput, args)
        return unwrapMcpResult(await (await todoHandlers()).getOverview())
      }
    ),
    makeTool(
      'weibai_create_todo',
      '在本机未白中创建待办。task 的 scheduledFor/dueAt 均可省略（进入收集箱），日期支持 YYYY-MM-DD 或带时区 ISO；event 需要 startAt/endAt。可带 priority、remindAt、parentId、noteId、recurrence、idempotencyKey。',
      parametersOf(createTodoInput),
      async (args) => {
        const parsed = parseInput(createTodoInput, args)
        return unwrapMcpResult(await (await todoHandlers()).createTodo(parsed))
      }
    ),
    makeTool(
      'weibai_update_todo',
      '修改本机未白中的一条待办。只传需要修改的字段；null 可清空可选时间/关联。建议传 expectedVersion。',
      parametersOf(updateTodoInput),
      async (args) => {
        const parsed = parseInput(updateTodoInput, args)
        return unwrapMcpResult(await (await todoHandlers()).updateTodo(parsed))
      }
    ),
    makeTool(
      'weibai_set_status',
      '设置本机未白待办的状态：pending（待办）、done（完成）或 cancelled（已取消）；完成时记录 completedAt。建议传 expectedVersion。',
      parametersOf(setStatusInput),
      async (args) => {
        const parsed = parseInput(setStatusInput, args)
        return unwrapMcpResult(await (await todoHandlers()).setStatus(parsed))
      }
    ),
    makeTool(
      'weibai_delete_todo',
      '把本机未白中的一条待办移入回收站，可用 weibai_restore_todo 恢复。',
      parametersOf(deleteTodoInput),
      async (args) => {
        const parsed = parseInput(deleteTodoInput, args)
        return unwrapMcpResult(await (await todoHandlers()).deleteTodo(parsed))
      }
    ),
    makeTool(
      'weibai_restore_todo',
      '从本机未白回收站恢复一条待办。',
      parametersOf(restoreTodoInput),
      async (args) => {
        const parsed = parseInput(restoreTodoInput, args)
        return unwrapMcpResult(await (await todoHandlers()).restoreTodo(parsed))
      }
    ),
    makeTool(
      'weibai_batch_create_todos',
      '原子批量创建 1–50 条本机待办；任意一项校验失败整批不写入，相同 idempotencyKey 复用已有任务。',
      parametersOf(batchCreateTodosInput),
      async (args) => {
        const parsed = parseInput(batchCreateTodosInput, args)
        return unwrapMcpResult(await (await todoHandlers()).batchCreateTodos(parsed))
      }
    ),
    makeTool(
      'weibai_batch_update_todos',
      '逐项更新 1–50 条本机待办，可批量完成、重排、改优先级等；每项独立返回结果并允许部分成功。',
      parametersOf(batchUpdateTodosInput),
      async (args) => {
        const parsed = parseInput(batchUpdateTodosInput, args)
        return unwrapMcpResult(await (await todoHandlers()).batchUpdateTodos(parsed))
      }
    ),
    makeTool(
      'weibai_batch_delete_todos',
      '批量把 1–50 条本机待办移入回收站，逐项返回结果并保留恢复能力。',
      parametersOf(batchDeleteTodosInput),
      async (args) => {
        const parsed = parseInput(batchDeleteTodosInput, args)
        return unwrapMcpResult(await (await todoHandlers()).batchDeleteTodos(parsed))
      }
    ),
    makeTool(
      'weibai_list_note_books',
      '查看本机未白的笔记库（笔记空间）、总篇数与新笔记默认文件夹。',
      EMPTY_PARAMETERS,
      async () => {
        const vault = await runtime.getVault()
        const payload = vault.getListPayload()
        const defaultFolder = await vault.resolveDefaultFolder()
        return { vault: payload.vaultPath, books: payload.books, defaultFolder, revision: payload.revision }
      }
    ),
    makeTool(
      'weibai_list_note_folders',
      '返回本机未白笔记库的文件夹树，count 为包含子文件夹的笔记数。',
      EMPTY_PARAMETERS,
      async () => {
        const vault = await runtime.getVault()
        const payload = vault.getListPayload()
        return { vault: payload.vaultPath, folders: payload.folders, revision: payload.revision }
      }
    ),
    makeTool(
      'weibai_list_note_tags',
      '查看本机未白笔记库的全部标签及出现次数（YAML tags 与正文 #tag 合并）。',
      parametersOf(listNoteTagsInput),
      async () => {
        const vault = await runtime.getVault()
        const tags = vault.getTagCounts()
        return { count: tags.length, tags }
      }
    ),
    makeTool(
      'weibai_get_note_connections',
      '查看本机一条笔记的出链、带上下文的反向链接与未链接的标题/别名提及。',
      parametersOf(getNoteConnectionsInput),
      async (args) => {
        const parsed = parseInput(getNoteConnectionsInput, args)
        const vault = await runtime.getVault()
        const connections = vault.getConnections(parsed.id)
        if (!connections) throw new Error('笔记不存在')
        return connections
      }
    ),
    makeTool(
      'weibai_get_note_graph',
      '查看本机未白笔记的关系图谱：省略 noteId 为全库，提供 noteId 时按 depth（1–3）返回局部邻域。',
      parametersOf(getNoteGraphInput),
      async (args) => {
        const parsed = parseInput(getNoteGraphInput, args)
        const vault = await runtime.getVault()
        if (parsed.noteId && !vault.get(parsed.noteId)) throw new Error('笔记不存在')
        let graph = parsed.noteId
          ? buildLocalGraph(vault.getGraph(), parsed.noteId, parsed.depth)
          : vault.getGraph()
        if (parsed.includeOrphans === false) {
          graph = filterGraph(graph, { mode: 'global', includeOrphans: false, query: '' })
        }
        if (parsed.includeUnresolved === false) graph = { ...graph, unresolved: [] }
        return {
          mode: parsed.noteId ? 'local' : 'global',
          focusId: parsed.noteId ?? null,
          depth: parsed.noteId ? parsed.depth : null,
          ...graph
        }
      }
    ),
    makeTool(
      'weibai_list_notes',
      '按最近更新时间倒序列出本机未白的笔记，可按文件夹（含子文件夹）、tag（含嵌套子标签）与关键字过滤；返回标签、别名与 updatedAtMs。',
      parametersOf(listNotesInput),
      async (args) => {
        const parsed = parseInput(listNotesInput, args)
        const vault = await runtime.getVault()
        const keyword = parsed.keyword?.trim().toLowerCase() ?? ''
        const folder =
          parsed.folder?.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') ?? ''
        const tag = parsed.tag?.trim().replace(/^#+/, '').toLowerCase() ?? ''
        const notes: Record<string, unknown>[] = []
        for (const meta of vault.listMeta()) {
          if (folder && !(meta.folder === folder || meta.folder.startsWith(`${folder}/`))) continue
          if (
            tag &&
            !meta.tags.some((item) => {
              const lower = item.toLowerCase()
              return lower === tag || lower.startsWith(`${tag}/`)
            })
          ) {
            continue
          }
          if (keyword) {
            const record = vault.get(meta.id)
            const haystack = `${meta.title}\n${meta.folder}\n${meta.excerpt}\n${meta.tags.join(' ')}\n${meta.aliases.join(' ')}\n${JSON.stringify(record?.properties ?? {})}\n${record?.content ?? ''}`
            if (!haystack.toLowerCase().includes(keyword)) continue
          }
          notes.push(toPublicNote(meta))
          if (notes.length >= parsed.limit) break
        }
        return {
          count: notes.length,
          folder: folder || null,
          notes,
          vault: vault.vaultPath(),
          revision: vault.currentRevision()
        }
      }
    ),
    makeTool(
      'weibai_search_notes',
      '本地全文检索本机未白笔记，支持引号短语、-排除及 tag:/path:/folder:/title: 操作符；tag:研究 同时匹配嵌套标签。',
      parametersOf(searchNotesInput),
      async (args) => {
        const parsed = parseInput(searchNotesInput, args)
        const vault = await runtime.getVault()
        const hits = vault.search(parsed.query, parsed.limit)
        return {
          query: parsed.query,
          count: hits.length,
          hits: hits.map((hit) => ({
            note: toPublicNote(hit.note),
            snippet: hit.snippet,
            score: hit.score
          }))
        }
      }
    ),
    makeTool(
      'weibai_grep_notes',
      '用正则表达式在本机未白笔记正文中检索（不区分大小写），返回命中的笔记与片段。',
      parametersOf(grepNotesInput),
      async (args) => {
        const parsed = parseInput(grepNotesInput, args)
        const vault = await runtime.getVault()
        const hits = await vault.grep(parsed.pattern, parsed.limit)
        return {
          pattern: parsed.pattern,
          count: hits.length,
          hits: hits.map((hit) => ({ note: toPublicNote(hit.note), snippet: hit.snippet }))
        }
      }
    ),
    makeTool(
      'weibai_read_note',
      '按 id 分段读取本机未白笔记的 Markdown 正文。offset 为段落序号，limit 为本次段数，query 可筛选段落。',
      parametersOf(readNoteInput),
      async (args) => {
        const parsed = parseInput(readNoteInput, args)
        const vault = await runtime.getVault()
        const payload = vault.readForMcp(parsed.id, parsed.offset, parsed.limit, parsed.query)
        if (!payload) throw new Error('笔记不存在')
        const record = vault.get(parsed.id)
        return {
          note: toPublicNote(payload.note),
          properties: record ? { ...record.properties } : {},
          chunks: payload.chunks,
          content: payload.content,
          offset: parsed.offset,
          nextOffset: payload.nextOffset,
          totalChunks: payload.totalChunks
        }
      }
    ),
    makeTool(
      'weibai_create_note',
      '在本机未白中创建一篇 Markdown 笔记。folder 为相对笔记库的文件夹路径；省略时放入用户设置的默认文件夹（初始为未分类，可设为根目录），传空字符串 "" 表示放在笔记库根目录；不存在时会自动创建。',
      parametersOf(createNoteInput),
      async (args) => {
        const parsed = parseInput(createNoteInput, args)
        const vault = await runtime.getVault()
        const note = await vault.create({
          title: parsed.title,
          content: parsed.content,
          folder: parsed.folder
        })
        return { note: toPublicRecord(note) }
      }
    ),
    makeTool(
      'weibai_update_note',
      '按 id 修改本机未白笔记的标题、正文或 YAML 属性（properties，null 删除键）；传 baseUpdatedAt（updatedAtMs 或 ISO）防止覆盖并发修改。',
      parametersOf(updateNoteInput),
      async (args) => {
        const parsed = parseInput(updateNoteInput, args)
        const vault = await runtime.getVault()
        try {
          const note = await vault.update({
            id: parsed.id,
            title: parsed.title,
            content: parsed.content,
            properties: parsed.properties,
            baseUpdatedAt: parseBaseUpdatedAt(parsed.baseUpdatedAt)
          })
          return { note: toPublicRecord(note) }
        } catch (err) {
          if (err instanceof Error && err.name === 'NoteConflictError') {
            const latest = vault.get(parsed.id)
            throw new Error(
              JSON.stringify({
                ok: false,
                code: 'CONFLICT',
                message: err.message,
                latest: latest ? toPublicRecord(latest) : null
              })
            )
          }
          throw err
        }
      }
    ),
    makeTool(
      'weibai_move_note',
      '把本机未白笔记移动到指定文件夹，文件夹不存在时自动创建，图片资源会一起移动。',
      parametersOf(moveNoteInput),
      async (args) => {
        const parsed = parseInput(moveNoteInput, args)
        const vault = await runtime.getVault()
        const note = await vault.move(parsed.id, parsed.folder)
        return { note: toPublicRecord(note) }
      }
    ),
    makeTool(
      'weibai_create_note_folder',
      '在本机未白笔记库中创建文件夹，返回最新的文件夹树。',
      parametersOf(noteFolderInput),
      async (args) => {
        const parsed = parseInput(noteFolderInput, args)
        const vault = await runtime.getVault()
        const folders = await vault.createFolder(parsed.folder)
        return { folders }
      }
    ),
    makeTool(
      'weibai_delete_note',
      '把本机未白笔记移到回收站，可在未白笔记管理窗口中恢复或彻底删除。',
      parametersOf(deleteNoteInput),
      async (args) => {
        const parsed = parseInput(deleteNoteInput, args)
        const vault = await runtime.getVault()
        const existing = vault.get(parsed.id)
        if (!existing) throw new Error('笔记不存在')
        await vault.remove(parsed.id)
        return { deleted: true, id: parsed.id, trashed: true }
      }
    )
  ]

  return tools
}
