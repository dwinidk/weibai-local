import { access, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { atomicWriteJson } from './atomic'
import { TodoConflictError, TodoNotFoundError, TodoValidationError } from './errors'
import { TodoStore } from './store'
import { dayRange } from '../shared/time'
import type { TodoStatus } from './schema'

const ts = (month: number, day: number, hour = 0, minute = 0): number =>
  new Date(2026, month - 1, day, hour, minute).valueOf()

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'todo-store-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

async function openStore(): Promise<TodoStore> {
  const store = new TodoStore(dir)
  await store.init()
  return store
}

async function listTmpFiles(): Promise<string[]> {
  const files = await readdir(dir)
  return files.filter((file) => file.includes('.tmp-'))
}

describe('TodoStore 持久化', () => {
  it('空目录初始化为空列表', async () => {
    const store = await openStore()
    expect(store.list()).toEqual([])
  })

  it('重启后数据不丢', async () => {
    const store = await openStore()
    const created = await store.create({
      kind: 'task',
      title: '交周报',
      dueAt: ts(12, 10, 18)
    })
    await store.setStatus(created.id, 'done')

    const reopened = await openStore()
    const todos = reopened.list()
    expect(todos).toHaveLength(1)
    expect(todos[0]).toMatchObject({
      id: created.id,
      kind: 'task',
      title: '交周报',
      status: 'done',
      source: 'manual',
      description: ''
    })
  })

  it('.bak 保留上一份数据，主文件损坏时回退', async () => {
    const store = await openStore()
    const first = await store.create({ kind: 'task', title: '第一条', dueAt: ts(12, 10, 9) })
    await store.create({ kind: 'task', title: '第二条', dueAt: ts(12, 10, 10) })

    const backup = JSON.parse(await readFile(join(dir, 'todos.json.bak'), 'utf8')) as {
      todos: Array<{ id: string }>
    }
    expect(backup.todos).toHaveLength(1)
    expect(backup.todos[0]?.id).toBe(first.id)

    await writeFile(join(dir, 'todos.json'), '{ 损坏的内容', 'utf8')

    const recovered = new TodoStore(dir)
    const result = await recovered.init()
    expect(result.recoveredFromBackup).toBe(true)
    expect(recovered.list()).toHaveLength(1)

    await recovered.create({ kind: 'task', title: '恢复后新增', dueAt: ts(12, 10, 11) })
    const reopened = await openStore()
    expect(reopened.list()).toHaveLength(2)
  })

  it('主文件与备份都损坏时隔离主文件并以空数据启动', async () => {
    const store = await openStore()
    await store.create({ kind: 'task', title: '仅此一条', dueAt: ts(12, 10, 9) })
    await writeFile(join(dir, 'todos.json'), 'broken', 'utf8')
    await writeFile(join(dir, 'todos.json.bak'), 'also broken', 'utf8')

    const fresh = new TodoStore(dir)
    const result = await fresh.init()
    expect(result.recoveredFromBackup).toBe(false)
    expect(result.quarantinedFile).toBeTruthy()
    expect(fresh.list()).toEqual([])

    const files = await readdir(dir)
    expect(files.some((file) => file.startsWith('todos.json.corrupt-'))).toBe(true)
  })

  it('正常写入后不残留临时文件', async () => {
    const store = await openStore()
    await store.create({ kind: 'task', title: 'A', dueAt: ts(12, 10, 9) })
    await store.create({ kind: 'task', title: 'B', dueAt: ts(12, 10, 10) })
    expect(await listTmpFiles()).toEqual([])
  })
})

describe('TodoStore 校验', () => {
  it('拒绝跨天事件', async () => {
    const store = await openStore()
    await expect(
      store.create({
        kind: 'event',
        title: '跨天事件',
        startAt: ts(12, 10, 23),
        endAt: ts(12, 11, 0, 30)
      })
    ).rejects.toBeInstanceOf(TodoValidationError)
  })

  it('拒绝结束时间不晚于开始时间的事件', async () => {
    const store = await openStore()
    await expect(
      store.create({
        kind: 'event',
        title: '倒序事件',
        startAt: ts(12, 10, 10),
        endAt: ts(12, 10, 9)
      })
    ).rejects.toBeInstanceOf(TodoValidationError)
    await expect(
      store.create({
        kind: 'event',
        title: '零长度事件',
        startAt: ts(12, 10, 10),
        endAt: ts(12, 10, 10)
      })
    ).rejects.toBeInstanceOf(TodoValidationError)
  })

  it('接受同一天首尾的事件', async () => {
    const store = await openStore()
    const todo = await store.create({
      kind: 'event',
      title: '全天事件',
      startAt: ts(12, 10, 0, 0),
      endAt: ts(12, 10, 23, 59)
    })
    expect(todo.kind).toBe('event')
  })

  it('标题必填且不超过 200 字，前后空白被裁剪', async () => {
    const store = await openStore()
    await expect(
      store.create({ kind: 'task', title: '   ', dueAt: ts(12, 10, 9) })
    ).rejects.toBeInstanceOf(TodoValidationError)
    await expect(
      store.create({ kind: 'task', title: 'x'.repeat(201), dueAt: ts(12, 10, 9) })
    ).rejects.toBeInstanceOf(TodoValidationError)

    const todo = await store.create({
      kind: 'task',
      title: '  交周报  ',
      dueAt: ts(12, 10, 18)
    })
    expect(todo.title).toBe('交周报')
  })

  it('描述不超过 5000 字', async () => {
    const store = await openStore()
    await expect(
      store.create({
        kind: 'task',
        title: '描述过长',
        dueAt: ts(12, 10, 9),
        description: 'x'.repeat(5001)
      })
    ).rejects.toBeInstanceOf(TodoValidationError)
  })

  it('任务可以没有日期，事件必须有起止时间', async () => {
    const store = await openStore()
    const inbox = await store.create({ kind: 'task', title: '收集箱任务' })
    expect(inbox.kind === 'task' && inbox.dueAt).toBeUndefined()
    await expect(
      store.create({ kind: 'event', title: '缺结束', startAt: ts(12, 10, 9) } as never)
    ).rejects.toBeInstanceOf(TodoValidationError)
  })

  it('更新时任务不能改为事件时间字段，事件不能改成截止时间', async () => {
    const store = await openStore()
    const event = await store.create({
      kind: 'event',
      title: '评审',
      startAt: ts(12, 10, 10),
      endAt: ts(12, 10, 11)
    })
    const task = await store.create({ kind: 'task', title: '周报', dueAt: ts(12, 10, 18) })

    await expect(store.update(event.id, { dueAt: ts(12, 10, 20) })).rejects.toBeInstanceOf(
      TodoValidationError
    )
    await expect(store.update(task.id, { startAt: ts(12, 10, 9) })).rejects.toBeInstanceOf(
      TodoValidationError
    )
  })

  it('更新事件仍受同天约束', async () => {
    const store = await openStore()
    const event = await store.create({
      kind: 'event',
      title: '评审',
      startAt: ts(12, 10, 10),
      endAt: ts(12, 10, 11)
    })
    await expect(store.update(event.id, { endAt: ts(12, 11, 11) })).rejects.toBeInstanceOf(
      TodoValidationError
    )
    const updated = await store.update(event.id, { endAt: ts(12, 10, 12) })
    expect(updated.kind === 'event' && updated.endAt).toBe(ts(12, 10, 12))
  })

  it('更新不存在的待办抛 not_found', async () => {
    const store = await openStore()
    await expect(store.update('missing', { title: 'x' })).rejects.toBeInstanceOf(TodoNotFoundError)
  })

  it('校验失败时不写盘', async () => {
    const store = await openStore()
    await store.create({ kind: 'task', title: '已有数据', dueAt: ts(12, 10, 9) })
    const before = await readFile(join(dir, 'todos.json'), 'utf8')

    await expect(
      store.create({ kind: 'task', title: '', dueAt: ts(12, 10, 9) })
    ).rejects.toBeInstanceOf(TodoValidationError)
    expect(await readFile(join(dir, 'todos.json'), 'utf8')).toBe(before)
  })
})

describe('TodoStore 增删改查', () => {
  it('支持状态切换', async () => {
    const store = await openStore()
    const todo = await store.create({ kind: 'task', title: '周报', dueAt: ts(12, 10, 18) })

    await store.setStatus(todo.id, 'done')
    expect(store.get(todo.id)?.status).toBe('done')
    await store.setStatus(todo.id, 'cancelled')
    expect(store.get(todo.id)?.status).toBe('cancelled')
    await expect(
      store.setStatus(todo.id, 'bogus' as TodoStatus)
    ).rejects.toBeInstanceOf(TodoValidationError)
  })

  it('按日期范围、状态、关键字过滤', async () => {
    const store = await openStore()
    await store.create({
      kind: 'task',
      title: 'MEETING Notes',
      description: '与设计对稿',
      dueAt: ts(12, 10, 9)
    })
    await store.create({ kind: 'task', title: '买牛奶', dueAt: ts(12, 10, 15) })
    await store.create({
      kind: 'event',
      title: '项目评审',
      startAt: ts(12, 11, 10),
      endAt: ts(12, 11, 11)
    })

    const { from, to } = dayRange('2026-12-10')
    expect(store.list({ from, to }).map((todo) => todo.title)).toEqual([
      'MEETING Notes',
      '买牛奶'
    ])
    expect(store.list({ status: 'pending' })).toHaveLength(3)
    expect(store.list({ status: 'done' })).toHaveLength(0)
    expect(store.list({ keyword: 'meeting' })).toHaveLength(1)
    expect(store.list({ keyword: '设计' })).toHaveLength(1)
    expect(store.list({ keyword: '  ' })).toHaveLength(3)
    expect(store.list({ keyword: '不存在' })).toHaveLength(0)

    const day10 = store.list({ from, to, keyword: 'meeting' })
    expect(day10).toHaveLength(1)
  })

  it('删除进入回收站，恢复保留附件，彻底删除才清理附件文件', async () => {
    const store = await openStore()
    await mkdir(store.imagesDir, { recursive: true })
    const attachmentFile = join(store.imagesDir, 'a.png')
    await writeFile(attachmentFile, 'png')

    const todo = await store.create({
      kind: 'task',
      title: '带附件',
      dueAt: ts(12, 10, 9),
      attachments: [{ id: 'img-1', file: 'images/a.png', addedAt: Date.now() }]
    })

    expect(await store.delete(todo.id)).toBe(true)
    expect(store.list().map((item) => item.id)).not.toContain(todo.id)
    expect(store.list({ view: 'trash' }).map((item) => item.id)).toEqual([todo.id])
    await access(attachmentFile)

    expect(await store.restore(todo.id)).toBe(true)
    expect(store.get(todo.id)?.deletedAt).toBeUndefined()
    expect(store.list().map((item) => item.id)).toContain(todo.id)
    await access(attachmentFile)

    expect(await store.delete(todo.id)).toBe(true)
    expect(await store.purge(todo.id)).toBe(true)
    await expect(access(attachmentFile)).rejects.toThrow()
    expect(await store.delete('missing')).toBe(false)
  })

  it('更新时被移除的附件文件也会清理', async () => {
    const store = await openStore()
    await mkdir(store.imagesDir, { recursive: true })
    const attachmentFile = join(store.imagesDir, 'b.png')
    await writeFile(attachmentFile, 'png')

    const todo = await store.create({
      kind: 'task',
      title: '带附件',
      dueAt: ts(12, 10, 9),
      attachments: [{ id: 'img-1', file: 'images/b.png', addedAt: Date.now() }]
    })
    const updated = await store.update(todo.id, { attachments: [] })
    expect(updated.attachments).toEqual([])
    await expect(access(attachmentFile)).rejects.toThrow()
  })

  it('附件路径越界会被拒绝', async () => {
    const store = await openStore()
    expect(() => store.attachmentPath('images/ok.png')).not.toThrow()
    expect(() => store.attachmentPath('../outside.png')).toThrow()
    expect(() => store.attachmentPath('images')).toThrow()
  })

  it('变更会按增量通知订阅者，取消订阅后不再通知', async () => {
    const store = await openStore()
    const events: Array<{ types: string[]; revision: number }> = []
    const unsubscribe = store.subscribe((changes, revision) => {
      events.push({ types: changes.map((change) => change.type), revision })
    })

    const created = await store.create({ kind: 'task', title: 'A', dueAt: ts(12, 10, 9) })
    expect(events).toEqual([{ types: ['created'], revision: 1 }])

    await store.update(created.id, { title: 'A2' })
    expect(events[1]).toEqual({ types: ['updated'], revision: 2 })

    await store.setStatus(created.id, 'done')
    expect(events[2]).toEqual({ types: ['updated'], revision: 3 })

    await store.delete(created.id)
    expect(events[3]).toEqual({ types: ['deleted'], revision: 4 })

    unsubscribe()
    await store.create({ kind: 'task', title: 'B', dueAt: ts(12, 10, 10) })
    expect(events).toHaveLength(4)
  })

  it('空补丁只产生一条 updated 并推进 revision', async () => {
    const store = await openStore()
    const created = await store.create({ kind: 'task', title: 'A', dueAt: ts(12, 10, 9) })
    const events: string[][] = []
    store.subscribe((changes) => events.push(changes.map((change) => change.type)))

    await store.update(created.id, {})
    expect(events).toEqual([['updated']])
    expect(store.getDayPayload('2026-12-10').revision).toBe(2)
  })

  it('getDayPayload 按本地日筛选并排序', async () => {
    const store = await openStore()
    const late = await store.create({ kind: 'task', title: '晚', dueAt: ts(12, 10, 20) })
    const early = await store.create({ kind: 'task', title: '早', dueAt: ts(12, 10, 8) })
    await store.create({ kind: 'task', title: '次日', dueAt: ts(12, 11, 9) })
    const event = await store.create({
      kind: 'event',
      title: '会',
      startAt: ts(12, 10, 10),
      endAt: ts(12, 10, 11)
    })

    const payload = store.getDayPayload('2026-12-10')
    const { from, to } = dayRange('2026-12-10')
    expect(payload.from).toBe(from)
    expect(payload.to).toBe(to)
    expect(payload.revision).toBe(4)
    expect(payload.todos.map((todo) => todo.id)).toEqual([early.id, event.id, late.id])
  })

  it('getDayPayload 拒绝非法日期', async () => {
    const store = await openStore()
    expect(() => store.getDayPayload('2026-02-30')).toThrow()
    expect(() => store.getDayPayload('12-10')).toThrow()
  })

  it('replaceAll 校验后整体替换', async () => {
    const store = await openStore()
    await store.create({ kind: 'task', title: '旧数据', dueAt: ts(12, 10, 9) })

    await store.replaceAll([
      {
        id: 'seed-1',
        kind: 'task',
        title: '新数据',
        description: '',
        status: 'pending',
        priority: 0,
        attachments: [],
        source: 'manual',
        createdAt: 1,
        updatedAt: 1,
        version: 1,
        dueAt: ts(12, 10, 10)
      }
    ])
    expect(store.list().map((todo) => todo.id)).toEqual(['seed-1'])

    await expect(store.replaceAll([{ id: 'bad' } as never])).rejects.toBeInstanceOf(
      TodoValidationError
    )
  })
})

describe('TodoStore 月视图与搜索', () => {
  it('月份范围只返回该月条目并携带 revision', async () => {
    const store = await openStore()
    await store.create({ kind: 'task', title: '月初', dueAt: ts(12, 1, 9) })
    await store.create({ kind: 'task', title: '月末', dueAt: ts(12, 31, 9) })
    await store.create({ kind: 'task', title: '下个月', dueAt: ts(1, 2, 9) })

    const from = new Date(2026, 11, 1).valueOf()
    const to = new Date(2027, 0, 1).valueOf()
    const payload = store.getRangePayload(from, to)
    expect(payload.todos.map((todo) => todo.title)).toEqual(['月初', '月末'])
    expect(payload.from).toBe(from)
    expect(payload.to).toBe(to)
    expect(payload.revision).toBe(store.currentRevision())
  })

  it('搜索命中标题与描述且忽略大小写，空关键词返回空', async () => {
    const store = await openStore()
    await store.create({ kind: 'task', title: '交周报', description: '含 Link+ 数据', dueAt: ts(12, 10, 9) })
    await store.create({ kind: 'task', title: '买牛奶', dueAt: ts(12, 10, 10) })

    expect(store.search('周报').map((todo) => todo.title)).toEqual(['交周报'])
    expect(store.search('link+').map((todo) => todo.title)).toEqual(['交周报'])
    expect(store.search('   ')).toEqual([])
    expect(store.search('不存在')).toEqual([])
  })
})


describe('TodoStore AI 可读写契约', () => {
  it('计划日与截止日分开，完成写入 completedAt，重新打开清空', async () => {
    const store = await openStore()
    const task = await store.create({
      kind: 'task',
      title: '写报告',
      scheduledFor: ts(12, 10, 14),
      dueAt: ts(12, 11, 18),
      priority: 2,
      noteId: 'note-1'
    })
    expect(task.kind).toBe('task')
    if (task.kind !== 'task') throw new Error('kind')
    expect(task.scheduledFor).toBe(ts(12, 10, 14))
    expect(task.dueAt).toBe(ts(12, 11, 18))
    expect(task.priority).toBe(2)
    expect(task.noteId).toBe('note-1')

    const cleared = await store.update(task.id, { dueAt: null, noteId: null })
    expect(cleared.kind === 'task' && cleared.dueAt).toBeUndefined()
    expect(cleared.noteId).toBeUndefined()
    expect(cleared.version).toBe(2)

    const done = await store.setStatus(task.id, 'done', { expectedVersion: 2 })
    expect(done.status).toBe('done')
    expect(done.completedAt).toBeTypeOf('number')
    expect(done.version).toBe(3)

    const reopened = await store.setStatus(task.id, 'pending', { expectedVersion: 3 })
    expect(reopened.completedAt).toBeUndefined()
    expect(reopened.status).toBe('pending')
  })

  it('idempotencyKey 重试不重复创建', async () => {
    const store = await openStore()
    const first = await store.create({ kind: 'task', title: '只建一次', idempotencyKey: 'call-1' })
    const second = await store.create({ kind: 'task', title: '只建一次', idempotencyKey: 'call-1' })
    expect(second.id).toBe(first.id)
    expect(store.list()).toHaveLength(1)
  })

  it('expectedVersion 不一致时抛出冲突并携带最新快照', async () => {
    const store = await openStore()
    const task = await store.create({ kind: 'task', title: '并发任务' })
    const latest = await store.update(task.id, { title: '用户刚改过' }, { expectedVersion: 1 })
    expect(latest.version).toBe(2)

    try {
      await store.update(task.id, { title: 'AI 旧稿' }, { expectedVersion: 1 })
      throw new Error('应当冲突')
    } catch (err) {
      expect(err).toBeInstanceOf(TodoConflictError)
      expect((err as TodoConflictError).latest.title).toBe('用户刚改过')
      expect((err as TodoConflictError).latest.version).toBe(2)
    }
    expect(store.get(task.id)?.title).toBe('用户刚改过')
  })

  it('视图、全局关键词、分页和概览返回一致口径', async () => {
    const store = await openStore()
    const now = ts(12, 10, 12)
    await store.create({ kind: 'task', title: '收集箱 灵感' })
    await store.create({ kind: 'task', title: '今天要做', scheduledFor: ts(12, 10, 15) })
    await store.create({ kind: 'task', title: '明天安排', scheduledFor: ts(12, 11, 9) })
    await store.create({ kind: 'task', title: '已经逾期', dueAt: ts(12, 9, 18) })
    const done = await store.create({ kind: 'task', title: '跨日期完成', dueAt: ts(12, 8, 9) })
    await store.setStatus(done.id, 'done')
    await store.create({ kind: 'task', title: '删除项' })
    const deleted = store.list().find((todo) => todo.title === '删除项')!
    await store.delete(deleted.id)

    expect(store.list({ view: 'inbox', now }).map((todo) => todo.title)).toEqual(['收集箱 灵感'])
    expect(store.list({ view: 'today', now }).map((todo) => todo.title)).toEqual(['今天要做'])
    expect(store.list({ view: 'upcoming', now }).map((todo) => todo.title)).toEqual(['明天安排'])
    expect(store.list({ view: 'overdue', now }).map((todo) => todo.title)).toEqual(['已经逾期'])
    expect(store.list({ view: 'completed', now }).map((todo) => todo.title)).toEqual(['跨日期完成'])
    expect(store.list({ view: 'trash', now }).map((todo) => todo.title)).toEqual(['删除项'])
    expect(store.list({ keyword: '跨日期', now }).map((todo) => todo.title)).toEqual(['跨日期完成'])

    const firstPage = store.queryTodos({ view: 'open', now, limit: 2 })
    expect(firstPage.total).toBe(4)
    expect(firstPage.todos).toHaveLength(2)
    expect(firstPage.hasMore).toBe(true)
    expect(firstPage.nextCursor).toBe('2')
    const secondPage = store.queryTodos({ view: 'open', now, limit: 2, cursor: firstPage.nextCursor ?? undefined })
    expect(secondPage.todos).toHaveLength(2)
    expect(secondPage.hasMore).toBe(false)

    const overview = store.overview(now, 'Asia/Shanghai')
    expect(overview.inbox).toBe(1)
    expect(overview.today).toBe(1)
    expect(overview.upcoming).toBe(1)
    expect(overview.overdue).toBe(1)
    expect(overview.open).toBe(4)
    expect(overview.trash).toBe(1)
    expect(overview.timezone).toBe('Asia/Shanghai')
    const realtimeOverview = store.overview(Date.now(), 'Asia/Shanghai')
    expect(realtimeOverview.completedThisWeek).toBe(1)
  })

  it('完成重复任务后生成下一次，原任务保留完成时间', async () => {
    const store = await openStore()
    const task = await store.create({
      kind: 'task',
      title: '每周复盘',
      scheduledFor: ts(12, 7, 9),
      recurrence: { frequency: 'weekly', interval: 1 }
    })
    const done = await store.setStatus(task.id, 'done')
    expect(done.status).toBe('done')
    const open = store.list({ view: 'open', now: ts(12, 7, 10) })
    const next = open.find((todo) => todo.id !== task.id)
    expect(next).toBeTruthy()
    expect(next?.status).toBe('pending')
    expect(next?.title).toBe('每周复盘')
    if (next?.kind !== 'task') throw new Error('next kind')
    expect(next.scheduledFor).toBe(ts(12, 14, 9))
    expect(next.recurrence).toEqual({ frequency: 'weekly', interval: 1 })
    expect(next.completedAt).toBeUndefined()
    expect(store.get(task.id)?.status).toBe('done')
  })

  it('能读取 v1 旧数据并补齐 priority/version，写入后升级为 v2', async () => {
    await writeFile(
      join(dir, 'todos.json'),
      JSON.stringify({
        version: 1,
        todos: [
          {
            id: 'legacy-1',
            kind: 'task',
            title: '旧版任务',
            description: '',
            status: 'pending',
            attachments: [],
            source: 'manual',
            createdAt: 1,
            updatedAt: 1,
            dueAt: ts(12, 10, 9)
          }
        ]
      }),
      'utf8'
    )
    const store = await openStore()
    const legacy = store.get('legacy-1')
    expect(legacy?.priority).toBe(0)
    expect(legacy?.version).toBe(1)
    await store.update('legacy-1', { priority: 1 })
    const saved = JSON.parse(await readFile(join(dir, 'todos.json'), 'utf8')) as {
      version: number
      todos: Array<{ priority: number; version: number }>
    }
    expect(saved.version).toBe(2)
    expect(saved.todos[0]?.priority).toBe(1)
    expect(saved.todos[0]?.version).toBe(2)
  })
})

describe('批量创建、筛选与排序', () => {
  it('batchCreate 原子创建并按幂等键去重', async () => {
    const store = await openStore()
    const first = await store.batchCreate([
      { kind: 'task', title: '批量 A', idempotencyKey: 'batch-key-a' },
      { kind: 'task', title: '批量 B' },
      { kind: 'task', title: '批量 A 重复', idempotencyKey: 'batch-key-a' }
    ])
    expect(first.createdCount).toBe(2)
    expect(first.deduplicatedCount).toBe(1)
    expect(first.items[0]?.created).toBe(true)
    expect(first.items[2]?.created).toBe(false)
    expect(first.items[2]?.todo.id).toBe(first.items[0]?.todo.id)
    expect(store.list()).toHaveLength(2)

    const second = await store.batchCreate([
      { kind: 'task', title: '批量 A 重试', idempotencyKey: 'batch-key-a' },
      { kind: 'task', title: '批量 C' }
    ])
    expect(second.createdCount).toBe(1)
    expect(second.deduplicatedCount).toBe(1)
    expect(second.items[0]?.todo.id).toBe(first.items[0]?.todo.id)
    expect(store.list()).toHaveLength(3)

    await expect(
      store.batchCreate([
        { kind: 'task', title: '合法项' },
        { kind: 'task', title: '' }
      ])
    ).rejects.toThrow(TodoValidationError)
    await expect(
      store.batchCreate([
        { kind: 'task', title: '合法但不应落盘' },
        { kind: 'task', title: '坏父任务', parentId: 'missing-parent' }
      ])
    ).rejects.toThrow(TodoValidationError)
    expect(store.list()).toHaveLength(3)
  })

  it('支持 noteId / hasReminder / recurring 组合筛选和排序', async () => {
    const store = await openStore()
    const alpha = await store.create({
      kind: 'task',
      title: 'Alpha',
      priority: 1,
      noteId: 'note-1',
      dueAt: ts(12, 20)
    })
    const beta = await store.create({
      kind: 'task',
      title: 'Beta',
      priority: 3,
      dueAt: ts(12, 18),
      remindAt: ts(12, 18, 9),
      recurrence: { frequency: 'daily', interval: 1 }
    })
    await store.create({ kind: 'task', title: 'Gamma', priority: 2 })

    expect(store.list({ noteId: 'note-1' }).map((todo) => todo.id)).toEqual([alpha.id])
    expect(store.list({ hasReminder: true }).map((todo) => todo.id)).toEqual([beta.id])
    expect(store.list({ recurring: true }).map((todo) => todo.id)).toEqual([beta.id])
    expect(store.list({ hasReminder: true, priority: 3 }).map((todo) => todo.id)).toEqual([beta.id])
    expect(store.list({ priorities: [1, 2] }).map((todo) => todo.title).sort()).toEqual(['Alpha', 'Gamma'])
    expect(store.list({ view: 'open', priorities: [2, 3] }).map((todo) => todo.title).sort()).toEqual(['Beta', 'Gamma'])
    expect(store.list({ sort: 'priority' }).map((todo) => todo.title)).toEqual(['Beta', 'Gamma', 'Alpha'])
    expect(store.list({ sort: 'priority', order: 'asc' }).map((todo) => todo.title)).toEqual(['Alpha', 'Gamma', 'Beta'])
    expect(store.list({ sort: 'due', order: 'asc' }).map((todo) => todo.title)).toEqual(['Beta', 'Alpha', 'Gamma'])
    expect(store.list({ sort: 'due', order: 'desc' }).map((todo) => todo.title)).toEqual(['Gamma', 'Alpha', 'Beta'])
    expect(store.list({ sort: 'title', order: 'asc' }).map((todo) => todo.title)).toEqual(['Alpha', 'Beta', 'Gamma'])
  })
})

describe('原子写', () => {
  it('序列化失败时原文件不变且不残留临时文件', async () => {
    const target = join(dir, 'atomic.json')
    await writeFile(target, '{"ok":true}', 'utf8')

    const circular: Record<string, unknown> = {}
    circular.self = circular
    await expect(atomicWriteJson(target, circular)).rejects.toThrow()
    expect(await readFile(target, 'utf8')).toBe('{"ok":true}')
    expect(await listTmpFiles()).toEqual([])
  })
})