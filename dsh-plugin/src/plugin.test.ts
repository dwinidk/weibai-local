import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { apply } from './index'
import { WeibaiRuntime } from './runtime'
import { createWeibaiTools } from './tools'
import type { DshToolDefinition } from './types'

const roots: string[] = []
const runtimes: WeibaiRuntime[] = []

async function setup(): Promise<{ runtime: WeibaiRuntime; tools: Map<string, DshToolDefinition> }> {
  const root = await mkdtemp(join(tmpdir(), 'weibai-dsh-plugin-'))
  roots.push(root)
  const runtime = new WeibaiRuntime({ dataDir: root })
  runtimes.push(runtime)
  const tools = new Map(createWeibaiTools(runtime).map((tool) => [tool.name, tool]))
  return { runtime, tools }
}

async function call(tool: DshToolDefinition, args: unknown): Promise<Record<string, unknown>> {
  return (await tool.execute(args, {})) as Record<string, unknown>
}

afterEach(async () => {
  for (const runtime of runtimes.splice(0)) await runtime.dispose()
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

describe('weibai-dsh-plugin', () => {
  it('注册 25 个工具且参数 schema 可直接被 DSH 校验', async () => {
    const { tools } = await setup()
    expect(tools.size).toBe(25)
    for (const tool of tools.values()) {
      expect(tool.description.length).toBeGreaterThan(5)
      expect(tool.parameters.type).toBe('object')
      expect(tool.output.schema.type).toBe('object')
      expect(tool.host).toBe('independent')
    }
    const createTodo = tools.get('weibai_create_todo')!
    const props = createTodo.parameters.properties as Record<string, unknown>
    expect(Object.keys(props)).toEqual(
      expect.arrayContaining(['kind', 'title', 'description', 'startAt', 'endAt', 'scheduledFor', 'dueAt', 'priority', 'remindAt', 'parentId', 'noteId', 'recurrence', 'idempotencyKey', 'attachments'])
    )
    expect(createTodo.parameters.required).toEqual(expect.arrayContaining(['kind', 'title']))
    const listNotes = tools.get('weibai_list_notes')!
    expect((listNotes.parameters.properties as Record<string, unknown>).limit).toBeTruthy()
    expect(listNotes.parameters.required ?? []).not.toContain('limit')
  })

  it('通过工具完成待办的新增、查询、修改、状态切换与删除', async () => {
    const { tools } = await setup()
    const when = Date.now() + 60 * 60 * 1000
    const dueAt = new Date(when).toISOString()
    const created = await call(tools.get('weibai_create_todo')!, {
      kind: 'task',
      title: 'DSH 插件测试待办',
      description: '来自插件测试',
      dueAt
    })
    const todo = created.todo as Record<string, unknown>
    expect(todo.title).toBe('DSH 插件测试待办')
    expect(todo.status).toBe('pending')
    expect(typeof todo.id).toBe('string')

    const listed = await call(tools.get('weibai_list_todos')!, {
      from: new Date(when - 60_000).toISOString(),
      to: new Date(when + 60_000).toISOString()
    })
    expect(listed.count).toBe(1)

    const updated = await call(tools.get('weibai_update_todo')!, {
      id: todo.id,
      title: '已修改的待办'
    })
    expect((updated.todo as Record<string, unknown>).title).toBe('已修改的待办')

    const status = await call(tools.get('weibai_set_status')!, { id: todo.id, status: 'done' })
    expect((status.todo as Record<string, unknown>).status).toBe('done')

    const removed = await call(tools.get('weibai_delete_todo')!, { id: todo.id })
    expect(removed.deleted).toBe(true)
    const after = await call(tools.get('weibai_list_todos')!, {
      from: new Date(when - 60_000).toISOString(),
      to: new Date(when + 60_000).toISOString()
    })
    expect(after.count).toBe(0)
  })

  it('通过工具完成批量创建、批量更新与批量移入回收站', async () => {
    const { tools } = await setup()
    const dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    const created = await call(tools.get('weibai_batch_create_todos')!, {
      todos: [
        { kind: 'task', title: '批量任务 A', dueAt, priority: 2, idempotencyKey: 'batch-a' },
        { kind: 'task', title: '批量任务 B' },
        { kind: 'task', title: '批量任务 A 重复', dueAt, idempotencyKey: 'batch-a' }
      ]
    })
    expect(created.createdCount).toBe(2)
    expect(created.deduplicatedCount).toBe(1)
    const items = created.items as Array<{ created: boolean; todo: Record<string, unknown> }>
    expect(items).toHaveLength(3)
    expect(items[0].todo.id).toBe(items[2].todo.id)

    const updated = await call(tools.get('weibai_batch_update_todos')!, {
      updates: [
        { id: items[0].todo.id, status: 'done' },
        { id: 'missing-id', title: '不会成功' }
      ]
    })
    expect(updated.succeeded).toBe(1)
    expect(updated.failed).toBe(1)
    const results = updated.results as Array<Record<string, unknown>>
    expect((results[0].todo as Record<string, unknown>).status).toBe('done')
    expect(results[1].ok).toBe(false)

    const removed = await call(tools.get('weibai_batch_delete_todos')!, {
      ids: [items[0].todo.id, items[1].todo.id]
    })
    expect(removed.succeeded).toBe(2)
    const trashed = await call(tools.get('weibai_list_todos')!, { view: 'trash' })
    expect(trashed.total).toBe(2)
  })

  it('通过工具完成笔记的新建、读取、搜索、正则检索、移动、文件夹与回收站删除', async () => {
    const { tools } = await setup()
    const folders = await call(tools.get('weibai_create_note_folder')!, { folder: '项目' })
    expect(Array.isArray(folders.folders)).toBe(true)

    const created = await call(tools.get('weibai_create_note')!, {
      title: '插件测试笔记',
      folder: '项目',
      content: '# 标题\n\n第一段包含关键词 alpha-42。\n\n第二段继续讨论高山与河流。'
    })
    const note = created.note as Record<string, unknown>
    expect(note.title).toBe('插件测试笔记')
    expect(note.folder).toBe('项目')
    expect(typeof note.id).toBe('string')

    const listed = await call(tools.get('weibai_list_notes')!, { folder: '项目', keyword: '高山' })
    expect(listed.count).toBe(1)
    const listedTodos = await call(tools.get('weibai_list_notes')!, { folder: '项目', keyword: '不存在' })
    expect(listedTodos.count).toBe(0)

    const read = await call(tools.get('weibai_read_note')!, { id: note.id, offset: 0, limit: 3 })
    expect(String(read.content)).toContain('alpha-42')
    expect(read.note).toBeTruthy()

    const search = await call(tools.get('weibai_search_notes')!, { query: '高山 河流', limit: 10 })
    expect(search.count).toBe(1)
    const grep = await call(tools.get('weibai_grep_notes')!, { pattern: 'alpha-[0-9]+', limit: 10 })
    expect(grep.count).toBe(1)

    const updated = await call(tools.get('weibai_update_note')!, {
      id: note.id,
      content: '# 更新后\n\n这里的内容已被 DSH 更新。'
    })
    expect(String((updated.note as Record<string, unknown>).content)).toContain('DSH 更新')

    const linkTarget = await call(tools.get('weibai_create_note')!, {
      title: '插件链接目标',
      content: '目标正文'
    })
    await call(tools.get('weibai_update_note')!, {
      id: note.id,
      content: '# 更新后\n\n这里引用 [[插件链接目标]] 与 #插件标签，并再次提到插件测试笔记。'
    })
    const tags = await call(tools.get('weibai_list_note_tags')!, {})
    expect(JSON.stringify(tags.tags)).toContain('插件标签')
    const connections = await call(tools.get('weibai_get_note_connections')!, { id: note.id })
    const outgoing = connections.outgoing as Array<Record<string, unknown>>
    expect(outgoing.some((item) => item.resolvedTitle === '插件链接目标')).toBe(true)
    const graph = await call(tools.get('weibai_get_note_graph')!, { noteId: note.id, depth: 1 })
    expect(graph.mode).toBe('local')
    const graphNodes = graph.nodes as Array<{ id: string }>
    expect(graphNodes.map((item) => item.id)).toEqual(
      expect.arrayContaining([note.id, (linkTarget.note as Record<string, unknown>).id])
    )
    const graphEdges = graph.edges as Array<Record<string, unknown>>
    expect(graphEdges.some((edge) => edge.source === note.id)).toBe(true)

    const moved = await call(tools.get('weibai_move_note')!, { id: note.id, folder: '归档' })
    expect((moved.note as Record<string, unknown>).folder).toBe('归档')
    const folderTree = await call(tools.get('weibai_list_note_folders')!, {})
    expect(Array.isArray(folderTree.folders)).toBe(true)
    const books = await call(tools.get('weibai_list_note_books')!, {})
    expect(books.books).toBeTruthy()

    const removed = await call(tools.get('weibai_delete_note')!, { id: note.id })
    expect(removed).toEqual({ deleted: true, id: note.id, trashed: true })
    const after = await call(tools.get('weibai_list_notes')!, { folder: '归档' })
    expect(after.count).toBe(0)
  })

  it('新笔记默认文件夹设置在 DSH 工具与列表接口中保持一致', async () => {
    const { runtime, tools } = await setup()
    const vault = await runtime.getVault()
    await vault.setDefaultFolder('收件箱/收集')

    const created = await call(tools.get('weibai_create_note')!, { title: '默认位置', content: '正文' })
    expect((created.note as Record<string, unknown>).folder).toBe('收件箱/收集')

    const books = await call(tools.get('weibai_list_note_books')!, {})
    expect(books.defaultFolder).toBe('收件箱/收集')

    const explicit = await call(tools.get('weibai_create_note')!, {
      title: '指定位置',
      folder: '归档'
    })
    expect((explicit.note as Record<string, unknown>).folder).toBe('归档')
  })

  it('Cordis 入口注册全部工具和受保护的 Web API 路由', async () => {
    const root = await mkdtemp(join(tmpdir(), 'weibai-dsh-apply-'))
    roots.push(root)
    const names: string[] = []
    const disposers: Array<() => void> = []
    let route: Record<string, unknown> | undefined
    const effect = (callback: () => void | (() => void)): void => {
      const dispose = callback()
      if (typeof dispose === 'function') disposers.push(dispose)
    }
    const tools = {
      register(tool: DshToolDefinition): () => void {
        names.push(tool.name)
        return () => undefined
      }
    }
    const ctx = {
      tools,
      effect,
      inject(deps: string[], callback: (scope: any) => void): void {
        expect(deps).toEqual(['webServer'])
        callback({
          tools,
          effect,
          webServer: {
            register(value: Record<string, unknown>): () => void {
              route = value
              return () => undefined
            }
          }
        })
      }
    }
    apply(ctx, { dataDir: root })
    expect(names).toHaveLength(25)
    expect(new Set(names).size).toBe(25)
    expect(route?.kind).toBe('prefix')
    expect(route?.path).toBe('/weibai-api')
    expect(route?.auth).toBe('required')
    expect(typeof route?.handler).toBe('function')
    for (const dispose of disposers.reverse()) dispose()
  })
})
