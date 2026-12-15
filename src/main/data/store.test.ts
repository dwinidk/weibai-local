import { access, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { atomicWriteJson } from './atomic'
import { TodoNotFoundError, TodoValidationError } from './errors'
import { TodoStore } from './store'
import { dayRange } from '../../shared/time'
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

  it('任务必须有截止时间，事件必须有起止时间', async () => {
    const store = await openStore()
    await expect(
      store.create({ kind: 'task', title: '缺截止' } as never)
    ).rejects.toBeInstanceOf(TodoValidationError)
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

  it('删除待办并清理附件文件', async () => {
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
        attachments: [],
        source: 'manual',
        createdAt: 1,
        updatedAt: 1,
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