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
  grepNotesInput,
  listNoteFoldersInput,
  listNotesInput,
  moveNoteInput,
  readNoteInput,
  searchNotesInput,
  updateNoteInput
} from '../../src/main/mcp/note-tools'
import { formatLocalIso } from '../../src/main/mcp/time-args'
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
    createdAt: formatLocalIso(note.createdAt),
    updatedAt: formatLocalIso(note.updatedAt),
    hasImage: note.hasImage
  }
}

function toPublicRecord(note: NoteRecord): Record<string, unknown> {
  return { ...toPublicNote(note), content: note.content }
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
      '查看本机未白的笔记库（笔记空间）与总篇数。',
      EMPTY_PARAMETERS,
      async () => {
        const vault = await runtime.getVault()
        const payload = vault.getListPayload()
        return { vault: payload.vaultPath, books: payload.books, revision: payload.revision }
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
      'weibai_list_notes',
      '按最近更新时间倒序列出本机未白的笔记，可按文件夹（包含子文件夹）和关键字过滤。',
      parametersOf(listNotesInput),
      async (args) => {
        const parsed = parseInput(listNotesInput, args)
        const vault = await runtime.getVault()
        const keyword = parsed.keyword?.trim().toLowerCase() ?? ''
        const folder =
          parsed.folder?.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') ?? ''
        const notes: Record<string, unknown>[] = []
        for (const meta of vault.listMeta()) {
          if (folder && !(meta.folder === folder || meta.folder.startsWith(`${folder}/`))) continue
          if (keyword) {
            const record = vault.get(meta.id)
            const haystack = `${meta.title}\n${meta.folder}\n${meta.excerpt}\n${record?.content ?? ''}`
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
      '在标题、文件夹和正文中搜索本机未白笔记，返回命中的笔记与摘要片段。',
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
        return {
          note: toPublicNote(payload.note),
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
      '在本机未白中创建一篇 Markdown 笔记。folder 为相对笔记库的文件夹路径，省略时放入未分类文件夹。',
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
      '按 id 修改本机未白笔记的标题或整体替换 Markdown 正文，只传需要修改的字段。',
      parametersOf(updateNoteInput),
      async (args) => {
        const parsed = parseInput(updateNoteInput, args)
        const vault = await runtime.getVault()
        const note = await vault.update({
          id: parsed.id,
          title: parsed.title,
          content: parsed.content
        })
        return { note: toPublicRecord(note) }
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
