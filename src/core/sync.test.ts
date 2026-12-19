import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { NoteVault } from './note-vault'
import { TodoStore } from './store'

const roots: string[] = []
const disposers: Array<() => Promise<void>> = []

afterEach(async () => {
  for (const dispose of disposers.splice(0).reverse()) await dispose()
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function rootDir(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'weibai-sync-'))
  roots.push(root)
  return root
}

describe('EXE 与 DSH 插件共享数据目录', () => {
  it('两个 TodoStore 实例不会互相覆盖写入，并能收到对方变更', async () => {
    const root = await rootDir()
    const exe = new TodoStore(root)
    const plugin = new TodoStore(root)
    await exe.init()
    await plugin.init()
    exe.startWatching()
    plugin.startWatching()
    disposers.push(() => exe.dispose(), () => plugin.dispose())

    const seen: string[] = []
    const externalArrived = new Promise<void>((resolve) => {
      exe.subscribe((changes) => {
        for (const change of changes) {
          if (change.type === 'created') {
            seen.push(change.todo.title)
            if (change.todo.title === '来自 DSH 插件') resolve()
          }
        }
      })
    })

    const exeTodo = await exe.create({
      kind: 'task',
      title: '来自 EXE',
      dueAt: Date.now() + 60_000
    })
    const pluginTodo = await plugin.create({
      kind: 'task',
      title: '来自 DSH 插件',
      dueAt: Date.now() + 120_000
    })

    expect(plugin.list().map((todo) => todo.id)).toEqual(
      expect.arrayContaining([exeTodo.id, pluginTodo.id])
    )
    await externalArrived
    expect(seen).toContain('来自 DSH 插件')
    expect(exe.list().map((todo) => todo.id)).toEqual(
      expect.arrayContaining([exeTodo.id, pluginTodo.id])
    )
    const disk = JSON.parse(await readFile(join(root, 'todos.json'), 'utf8')) as {
      todos: unknown[]
    }
    expect(disk.todos).toHaveLength(2)
  }, 10_000)

  it('两个 NoteVault 实例写入前会重新读取磁盘，不会丢笔记', async () => {
    const root = await rootDir()
    const exe = new NoteVault(root)
    const plugin = new NoteVault(root)
    await exe.init()
    await plugin.init()
    disposers.push(() => exe.dispose(), () => plugin.dispose())

    const fromExe = await exe.create({ title: 'EXE 笔记', content: '原文' })
    const fromPlugin = await plugin.create({ title: '插件笔记', content: '插件内容' })
    const updated = await plugin.update({ id: fromExe.id, content: '由插件更新' })
    expect(updated.content).toBe('由插件更新')

    // exe 的写入队列随后执行时会先扫描磁盘，因此能读到插件刚创建和更新的内容。
    await exe.create({ title: 'EXE 第二篇', content: '继续写' })
    expect(exe.listMeta().map((note) => note.id)).toEqual(
      expect.arrayContaining([fromExe.id, fromPlugin.id])
    )
    expect(exe.get(fromExe.id)?.content).toBe('由插件更新')
    expect(exe.listMeta().length).toBe(3)
  }, 10_000)
})
