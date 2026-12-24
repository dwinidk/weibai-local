import type { Todo } from './schema'

export class TodoValidationError extends Error {
  readonly code = 'validation' as const

  constructor(message: string) {
    super(message)
    this.name = 'TodoValidationError'
  }
}

export class TodoNotFoundError extends Error {
  readonly code = 'not_found' as const

  constructor(id: string) {
    super(`未找到待办: ${id}`)
    this.name = 'TodoNotFoundError'
  }
}

export class TodoConflictError extends Error {
  readonly code = 'conflict' as const

  constructor(
    message: string,
    readonly latest: Todo
  ) {
    super(message)
    this.name = 'TodoConflictError'
  }
}
