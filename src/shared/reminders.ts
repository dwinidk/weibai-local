import type { Todo } from './todo'

export interface DueReminder {
  key: string
  todo: Todo
  remindAt: number
}

/** 找出已到点、未完成且尚未触发过的提醒。 */
export function collectDueReminders(
  todos: readonly Todo[],
  now: number,
  fired: Readonly<Record<string, true>>,
  notBefore?: number
): DueReminder[] {
  const due: DueReminder[] = []
  for (const todo of todos) {
    if (todo.status !== 'pending' || todo.deletedAt !== undefined) continue
    if (todo.remindAt === undefined || todo.remindAt > now) continue
    if (notBefore !== undefined && todo.remindAt < notBefore) continue
    const key = todo.id + ':' + todo.remindAt
    if (fired[key]) continue
    due.push({ key, todo, remindAt: todo.remindAt })
  }
  return due.sort((a, b) => a.remindAt - b.remindAt)
}
