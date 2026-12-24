import dayjs from 'dayjs'
import type { Todo } from '../../shared/todo'

interface SimpleTodoListProps {
  title: string
  hint: string
  emptyTitle: string
  emptyHint: string
  todos: readonly Todo[]
  mode: 'inbox' | 'trash'
  loaded: boolean
  error: string | null
  onToggleDone?: (todo: Todo) => void
  onEdit?: (todo: Todo) => void
  onDelete?: (todo: Todo) => void
  onRestore?: (todo: Todo) => void
  onPurge?: (todo: Todo) => void
}

function priorityText(priority: number): string {
  if (priority === 3) return '高优先级'
  if (priority === 2) return '中优先级'
  if (priority === 1) return '低优先级'
  return ''
}

export default function SimpleTodoList({
  title,
  hint,
  emptyTitle,
  emptyHint,
  todos,
  mode,
  loaded,
  error,
  onToggleDone,
  onEdit,
  onDelete,
  onRestore,
  onPurge
}: SimpleTodoListProps) {
  return (
    <section className="simple-todos" aria-label={title}>
      <div className="simple-todos__head">
        <div>
          <strong>{title}</strong>
          <span>{todos.length} 项</span>
        </div>
        <p>{hint}</p>
      </div>
      {error ? (
        <p className="simple-todos__empty">{error}</p>
      ) : !loaded ? (
        <p className="simple-todos__empty">正在读取数据…</p>
      ) : todos.length === 0 ? (
        <div className="simple-todos__empty">
          <strong>{emptyTitle}</strong>
          <span>{emptyHint}</span>
        </div>
      ) : (
        <ul className="simple-todos__list">
          {todos.map((todo) => (
            <li key={todo.id} className="simple-todo">
              {mode === 'inbox' && onToggleDone ? (
                <button
                  type="button"
                  className="simple-todo__check"
                  aria-label={'完成“' + todo.title + '”'}
                  title="标记完成"
                  onClick={() => onToggleDone(todo)}
                />
              ) : null}
              <div className="simple-todo__body">
                <div className="simple-todo__title">{todo.title}</div>
                {todo.description ? (
                  <div className="simple-todo__desc">{todo.description}</div>
                ) : null}
                <div className="simple-todo__meta">
                  {priorityText(todo.priority) ? <span>{priorityText(todo.priority)}</span> : null}
                  {todo.noteId ? <span>来自笔记</span> : null}
                  {todo.parentId ? <span>子任务</span> : null}
                  {todo.remindAt !== undefined ? (
                    <span>提醒 {dayjs(todo.remindAt).format('M月D日 HH:mm')}</span>
                  ) : null}
                  {todo.status === 'done' && todo.completedAt !== undefined ? (
                    <span>完成于 {dayjs(todo.completedAt).format('M月D日 HH:mm')}</span>
                  ) : null}
                  {mode === 'trash' && todo.deletedAt !== undefined ? (
                    <span>删除于 {dayjs(todo.deletedAt).format('M月D日 HH:mm')}</span>
                  ) : null}
                </div>
              </div>
              <div className="simple-todo__actions">
                {mode === 'inbox' ? (
                  <>
                    {onEdit ? (
                      <button type="button" onClick={() => onEdit(todo)}>
                        编辑
                      </button>
                    ) : null}
                    {onDelete ? (
                      <button type="button" className="is-danger" onClick={() => onDelete(todo)}>
                        移入回收站
                      </button>
                    ) : null}
                  </>
                ) : (
                  <>
                    {onRestore ? (
                      <button type="button" onClick={() => onRestore(todo)}>
                        恢复
                      </button>
                    ) : null}
                    {onPurge ? (
                      <button
                        type="button"
                        className="is-danger"
                        onClick={() => {
                          if (window.confirm('彻底删除“' + todo.title + '”？此操作不可恢复。')) {
                            onPurge(todo)
                          }
                        }}
                      >
                        彻底删除
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
