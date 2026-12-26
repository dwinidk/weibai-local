import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { NoteMeta, NoteProperties, NoteRecord } from '../../shared/notes'
import { NoteConflictError, NoteVaultError, type NoteVault } from '../../core/note-vault'
import { buildLocalGraph, filterGraph } from '../../shared/note-graph'
import { formatLocalIsoMs } from './time-args'
import type { ToolHooks } from './tools'

const noteIdSchema = z.string().min(1, '缺少笔记 id')
const folderSchema = z.string().max(200, '文件夹名称最长 200 字')

export const listNotesInput = z.object({
  folder: folderSchema.optional(),
  keyword: z.string().max(200, '关键字最长 200 字').optional(),
  tag: z.string().trim().max(120, '标签最长 120 字').optional(),
  limit: z.number().int().min(1).max(200).default(50)
})

export const listNoteFoldersInput = z.object({})

export const listNoteTagsInput = z.object({})

export const getNoteConnectionsInput = z.object({
  id: noteIdSchema
})

export const getNoteGraphInput = z.object({
  noteId: noteIdSchema.optional(),
  depth: z.number().int().min(1).max(3).default(1),
  includeOrphans: z.boolean().default(true),
  includeUnresolved: z.boolean().default(true)
})

export const searchNotesInput = z.object({
  query: z.string().trim().min(1, '查询不能为空').max(200),
  limit: z.number().int().min(1).max(50).default(20)
})

export const grepNotesInput = z.object({
  pattern: z.string().min(1, '表达式不能为空').max(200),
  limit: z.number().int().min(1).max(50).default(20)
})

export const readNoteInput = z.object({
  id: noteIdSchema,
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(20).default(3),
  query: z.string().max(200).optional()
})

export const createNoteInput = z.object({
  title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字'),
  content: z.string().max(4 * 1024 * 1024, '正文不能超过 4MB').optional(),
  folder: folderSchema.optional()
})

const notePropertyValueSchema = z.union([
  z.string().max(100_000, '属性文本过长'),
  z.number(),
  z.boolean(),
  z.array(z.string().max(1000, '列表项过长')).max(200, '列表最多 200 项'),
  z.null()
])

export const updateNoteInput = z
  .object({
    id: noteIdSchema,
    title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字').optional(),
    content: z.string().max(4 * 1024 * 1024, '正文不能超过 4MB').optional(),
    properties: z.record(z.string(), notePropertyValueSchema).optional(),
    baseUpdatedAt: z.union([z.number(), z.string().min(1).max(64)]).optional()
  })
  .superRefine((value, ctx) => {
    if (
      value.title === undefined &&
      value.content === undefined &&
      value.properties === undefined
    ) {
      ctx.addIssue({ code: 'custom', message: '没有需要更新的内容' })
    }
  })

export const moveNoteInput = z.object({
  id: noteIdSchema,
  folder: folderSchema
})

export const deleteNoteInput = z.object({
  id: noteIdSchema
})

export type ListNotesArgs = z.infer<typeof listNotesInput>
export type ListNoteTagsArgs = z.infer<typeof listNoteTagsInput>
export type GetNoteConnectionsArgs = z.infer<typeof getNoteConnectionsInput>
export type GetNoteGraphArgs = z.infer<typeof getNoteGraphInput>
export type SearchNotesArgs = z.infer<typeof searchNotesInput>
export type GrepNotesArgs = z.infer<typeof grepNotesInput>
export type ReadNoteArgs = z.infer<typeof readNoteInput>
export type CreateNoteArgs = z.infer<typeof createNoteInput>
export type UpdateNoteArgs = z.infer<typeof updateNoteInput>
export type MoveNoteArgs = z.infer<typeof moveNoteInput>
export type DeleteNoteArgs = z.infer<typeof deleteNoteInput>
export type CreateNoteFolderArgs = z.infer<typeof folderSchema>

interface PublicNote {
  id: string
  title: string
  folder: string
  file: string
  excerpt: string
  createdAt: string
  updatedAt: string
  updatedAtMs: number
  hasImage: boolean
  tags: string[]
  aliases: string[]
}

export function registerNoteTools(server: McpServer, vault: NoteVault, hooks: ToolHooks): void {
  server.registerTool(
    'list_note_books',
    {
      title: '查看笔记库',
      description: '返回当前笔记库（笔记空间）、总篇数与新笔记默认文件夹。',
      inputSchema: listNoteFoldersInput,
      annotations: { readOnlyHint: true }
    },
    async () => {
      try {
        const payload = vault.getListPayload()
        const defaultFolder = await vault.resolveDefaultFolder()
        hooks.onActivity({ at: hooks.now(), action: 'list', title: '笔记库' })
        return ok({ vault: payload.vaultPath, books: payload.books, defaultFolder, revision: payload.revision })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'list_note_folders',
    {
      title: '查看笔记文件夹',
      description: '返回笔记文件夹树，文件夹按层级嵌套，count 为包含子文件夹的笔记数。',
      inputSchema: listNoteFoldersInput,
      annotations: { readOnlyHint: true }
    },
    () => {
      try {
        const payload = vault.getListPayload()
        hooks.onActivity({ at: hooks.now(), action: 'list', title: '笔记文件夹' })
        return ok({ vault: payload.vaultPath, folders: payload.folders, revision: payload.revision })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'list_note_tags',
    {
      title: '查看笔记标签',
      description: '汇总当前笔记库的标签及出现次数（YAML tags 与正文 #tag 合并，嵌套标签分别计数）。',
      inputSchema: listNoteTagsInput,
      annotations: { readOnlyHint: true }
    },
    () => {
      try {
        const tags = vault.getTagCounts()
        hooks.onActivity({ at: hooks.now(), action: 'list', title: '笔记标签' })
        return ok({ count: tags.length, tags })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'get_note_connections',
    {
      title: '查看笔记连接',
      description:
        '返回指定笔记的出链、反向链接（含来源与上下文摘录）以及正文中未链接的标题/别名提及。',
      inputSchema: getNoteConnectionsInput,
      annotations: { readOnlyHint: true }
    },
    (args) => {
      try {
        const connections = vault.getConnections(args.id)
        if (!connections) return fail('笔记不存在')
        hooks.onActivity({ at: hooks.now(), action: 'list', title: '笔记连接' })
        return ok(connections)
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'get_note_graph',
    {
      title: '查看笔记关系图谱',
      description:
        '返回笔记关系图：省略 noteId 为全库图；提供 noteId 时按 depth（1–3）截取局部邻域。可过滤孤立节点与未解析链接。',
      inputSchema: getNoteGraphInput,
      annotations: { readOnlyHint: true }
    },
    (args) => {
      try {
        if (args.noteId && !vault.get(args.noteId)) return fail('笔记不存在')
        let graph = args.noteId
          ? buildLocalGraph(vault.getGraph(), args.noteId, args.depth)
          : vault.getGraph()
        if (args.includeOrphans === false) {
          graph = filterGraph(graph, { mode: 'global', includeOrphans: false, query: '' })
        }
        if (args.includeUnresolved === false) graph = { ...graph, unresolved: [] }
        hooks.onActivity({ at: hooks.now(), action: 'list', title: '关系图谱' })
        return ok({
          mode: args.noteId ? 'local' : 'global',
          focusId: args.noteId ?? null,
          depth: args.noteId ? args.depth : null,
          ...graph
        })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'list_notes',
    {
      title: '查询笔记',
      description:
        '按最近更新时间倒序列出笔记，可按文件夹（含子文件夹）、tag（含嵌套子标签）与关键字过滤。返回标题、摘要、文件夹、标签、别名、时间与笔记 id。',
      inputSchema: listNotesInput,
      annotations: { readOnlyHint: true }
    },
    (args) => {
      try {
        const keyword = args.keyword?.trim().toLowerCase() ?? ''
        const folder = args.folder?.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') ?? ''
        const tag = args.tag?.trim().replace(/^#+/, '').toLowerCase() ?? ''
        const notes: PublicNote[] = []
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
          if (notes.length >= args.limit) break
        }
        hooks.onActivity({ at: hooks.now(), action: 'list', title: '笔记列表' })
        return ok({
          count: notes.length,
          folder: folder || null,
          notes,
          vault: vault.vaultPath(),
          revision: vault.currentRevision()
        })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'search_notes',
    {
      title: '搜索笔记',
      description:
        '本地全文检索，返回命中笔记、相关度与摘要片段。支持引号短语、-排除，以及 tag: / path: / folder: / title: 操作符；tag:研究 同时匹配嵌套标签 研究/子主题。',
      inputSchema: searchNotesInput,
      annotations: { readOnlyHint: true }
    },
    (args) => {
      try {
        const hits = vault.search(args.query, args.limit)
        hooks.onActivity({ at: hooks.now(), action: 'list', title: `搜索：${args.query}` })
        return ok({
          query: args.query,
          count: hits.length,
          hits: hits.map((hit) => ({
            note: toPublicNote(hit.note),
            snippet: hit.snippet,
            score: hit.score
          }))
        })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'grep_notes',
    {
      title: '按表达式检索笔记',
      description: '用正则表达式在笔记正文中检索（不区分大小写），返回命中的笔记和片段。',
      inputSchema: grepNotesInput,
      annotations: { readOnlyHint: true }
    },
    async (args) => {
      try {
        const hits = await vault.grep(args.pattern, args.limit)
        hooks.onActivity({ at: hooks.now(), action: 'list', title: `检索：${args.pattern}` })
        return ok({
          pattern: args.pattern,
          count: hits.length,
          hits: hits.map((hit) => ({ note: toPublicNote(hit.note), snippet: hit.snippet }))
        })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'read_note',
    {
      title: '读取笔记',
      description:
        '按 id 分段读取 Markdown 正文。offset 为段落序号，limit 为本次读取段数；nextOffset 为下一段序号，null 表示读完。query 可按关键字筛选段落。',
      inputSchema: readNoteInput,
      annotations: { readOnlyHint: true }
    },
    (args) => {
      try {
        const payload = vault.readForMcp(args.id, args.offset, args.limit, args.query)
        if (!payload) return fail('笔记不存在')
        hooks.onActivity({ at: hooks.now(), action: 'list', title: payload.note.title })
        return ok({
          note: toPublicNote(payload.note),
          properties: cloneProperties(vault.get(args.id)?.properties ?? {}),
          chunks: payload.chunks,
          content: payload.content,
          offset: args.offset,
          nextOffset: payload.nextOffset,
          totalChunks: payload.totalChunks
        })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'create_note',
    {
      title: '新建笔记',
      description:
        '创建一篇 Markdown 笔记。folder 为相对笔记库的文件夹路径；省略时放入用户设置的默认文件夹（初始为“未分类”，可设为根目录），传空字符串 "" 表示放在笔记库根目录；不存在时会自动创建。',
      inputSchema: createNoteInput
    },
    async (args) => {
      try {
        const note = await vault.create({
          title: args.title,
          content: args.content,
          folder: args.folder
        })
        hooks.onActivity({ at: hooks.now(), action: 'create', title: note.title })
        return ok({ note: toPublicRecord(note) })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'update_note',
    {
      title: '更新笔记',
      description:
        '按 id 修改标题、整体替换 Markdown 正文或合并 YAML 属性（properties；值为 null 删除该键）。只提供服务需要修改的字段。传入 baseUpdatedAt（updatedAtMs 或 ISO 时间）可在笔记被其他窗口/AI 修改时得到冲突，而不是覆盖。',
      inputSchema: updateNoteInput
    },
    async (args) => {
      try {
        const baseUpdatedAt = parseBaseUpdatedAt(args.baseUpdatedAt)
        const note = await vault.update({
          id: args.id,
          title: args.title,
          content: args.content,
          properties: args.properties,
          baseUpdatedAt
        })
        hooks.onActivity({ at: hooks.now(), action: 'update', title: note.title })
        return ok({ note: toPublicRecord(note) })
      } catch (err) {
        if (err instanceof NoteConflictError) {
          const latest = vault.get(args.id)
          return failJson({
            ok: false,
            code: 'CONFLICT',
            message: err.message,
            latest: latest ? toPublicRecord(latest) : null
          })
        }
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'move_note',
    {
      title: '移动笔记',
      description: '把笔记移动到指定文件夹，文件夹不存在时会自动创建；图片资源会一起移动。',
      inputSchema: moveNoteInput
    },
    async (args) => {
      try {
        const note = await vault.move(args.id, args.folder)
        hooks.onActivity({ at: hooks.now(), action: 'update', title: note.title })
        return ok({ note: toPublicRecord(note) })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'create_note_folder',
    {
      title: '新建笔记文件夹',
      description: '在笔记库中创建一个文件夹，返回最新的文件夹树。',
      inputSchema: z.object({ folder: folderSchema }),
      annotations: { destructiveHint: false }
    },
    async (args) => {
      try {
        const folders = await vault.createFolder(args.folder)
        hooks.onActivity({ at: hooks.now(), action: 'create', title: `文件夹：${args.folder}` })
        return ok({ folders })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )

  server.registerTool(
    'delete_note',
    {
      title: '删除笔记',
      description: '把笔记移到回收站（可在笔记管理窗口中恢复或彻底删除）。',
      inputSchema: deleteNoteInput,
      annotations: { destructiveHint: true }
    },
    async (args) => {
      try {
        const existing = vault.get(args.id)
        if (!existing) return fail('笔记不存在')
        await vault.remove(args.id)
        hooks.onActivity({ at: hooks.now(), action: 'delete', title: existing.title })
        return ok({ deleted: true, id: args.id, trashed: true })
      } catch (err) {
        return fail(describeError(err))
      }
    }
  )
}

function toPublicNote(note: NoteMeta): PublicNote {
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

function toPublicRecord(note: NoteRecord): PublicNote & { content: string; properties: NoteProperties } {
  return { ...toPublicNote(note), content: note.content, properties: cloneProperties(note.properties) }
}

function cloneProperties(properties: NoteProperties): NoteProperties {
  const copy: NoteProperties = {}
  for (const [key, value] of Object.entries(properties)) {
    copy[key] = Array.isArray(value) ? [...value] : value
  }
  return copy
}

function parseBaseUpdatedAt(value: number | string | undefined): number | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'number') {
    if (Number.isFinite(value)) return value
    throw new NoteVaultError('baseUpdatedAt 不是有效时间')
  }
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) throw new NoteVaultError('baseUpdatedAt 需要是毫秒时间戳或 ISO 8601 时间')
  return parsed
}

function ok(payload: unknown): CallToolResult {
  const normalized =
    typeof payload === 'object' && payload !== null && !Array.isArray(payload)
      ? { ok: true, ...(payload as Record<string, unknown>) }
      : payload
  return {
    content: [{ type: 'text', text: JSON.stringify(normalized, null, 2) }]
  }
}

function fail(message: string): CallToolResult {
  return {
    content: [{ type: 'text', text: message }],
    isError: true
  }
}

function failJson(payload: Record<string, unknown>): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    isError: true
  }
}

function describeError(err: unknown): string {
  if (err instanceof NoteVaultError) return err.message
  // 未预期异常可能带绝对路径或底层系统细节，只记录到主进程日志，不通过 MCP 返回。
  console.error('[mcp] 笔记工具内部错误', err)
  return '笔记操作失败'
}
