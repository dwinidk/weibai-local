import type { IncomingMessage, ServerResponse } from 'node:http'

export type DshTextBlock = { type: 'text'; text: string }

export interface DshToolRunContext {
  signal?: AbortSignal
}

export interface DshToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  host?: 'bound' | 'explicit' | 'independent'
  output: {
    schema: Record<string, unknown>
    render: (args: unknown, value: unknown) => DshTextBlock[]
  }
  execute: (args: unknown, exec: DshToolRunContext) => Promise<unknown>
}

export interface DshWebRoute {
  kind: 'exact' | 'prefix'
  path: string
  auth?: 'anonymous' | 'required' | 'deny'
  handler: (
    req: IncomingMessage,
    res: ServerResponse,
    peer?: unknown
  ) => void | Promise<void>
}

export interface DshWebServer {
  register(route: DshWebRoute): () => void
}

export interface DshContext {
  tools: {
    register(tool: DshToolDefinition): () => void
  }
  webServer?: DshWebServer
  inject?: (deps: string[], callback: (scope: DshContext & { webServer: DshWebServer }) => void) => void
  effect?: (callback: () => void | (() => void)) => void
}

export interface WeibaiPluginConfig {
  dataDir?: string
}
