/**
 * 本地应用左上角「未白 — 模块」的切换顺序。
 * 依次是 待办 → 笔记 → 锻炼 → 待办；DSH 顶栏的待办 / 笔记 / 锻炼也按同一顺序排列。
 */
export const WORKSPACE_MODULE_ORDER = ['todos', 'notes', 'focus'] as const

export type WorkspaceModule = (typeof WORKSPACE_MODULE_ORDER)[number]

export const WORKSPACE_MODULE_LABELS: Readonly<Record<WorkspaceModule, string>> = {
  todos: '待办',
  notes: '笔记',
  focus: '锻炼'
}

export function nextWorkspaceModule(current: WorkspaceModule): WorkspaceModule {
  const index = WORKSPACE_MODULE_ORDER.indexOf(current)
  return WORKSPACE_MODULE_ORDER[(index + 1) % WORKSPACE_MODULE_ORDER.length]!
}
