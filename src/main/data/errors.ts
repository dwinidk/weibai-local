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