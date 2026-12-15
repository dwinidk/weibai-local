import type { McpActivity } from '../../shared/types'

export class ActivityLog {
  private readonly items: McpActivity[] = []

  constructor(private readonly limit = 50) {}

  push(activity: McpActivity): void {
    this.items.unshift(activity)
    if (this.items.length > this.limit) this.items.length = this.limit
  }

  recent(count: number): McpActivity[] {
    return this.items.slice(0, count)
  }

  all(): McpActivity[] {
    return [...this.items]
  }
}