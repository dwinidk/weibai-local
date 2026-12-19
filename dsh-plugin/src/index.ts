import { createWeibaiApiHandler } from './http'
import { WeibaiRuntime } from './runtime'
import { createWeibaiTools } from './tools'
import type { DshContext, DshToolDefinition, WeibaiPluginConfig } from './types'

export const name = 'weibai-dsh-plugin'
export const inject = ['tools']

export function apply(ctx: DshContext, config?: WeibaiPluginConfig): void {
  const runtime = new WeibaiRuntime(config)
  const tools = createWeibaiTools(runtime)
  for (const tool of tools) {
    const register = () => ctx.tools.register(tool)
    if (typeof ctx.effect === 'function') ctx.effect(register)
    else register()
  }
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => {
      void runtime.dispose()
    })
  }
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (scope) => {
      const handler = createWeibaiApiHandler(runtime)
      const registerRoute = () =>
        scope.webServer.register({
          kind: 'prefix',
          path: '/weibai-api',
          auth: 'required',
          handler
        })
      if (typeof scope.effect === 'function') scope.effect(registerRoute)
      else registerRoute()
    })
  }
  console.log(
    `[weibai-dsh-plugin] 已注册 ${tools.length} 个工具，数据目录: ${runtime.dataDir}（${runtime.dataDirInfo.source}）`
  )
}

export { WeibaiRuntime, createWeibaiTools }
export { createWeibaiApiHandler } from './http'
export type { DshContext, DshToolDefinition, WeibaiPluginConfig }
export { resolveSharedDataDir } from '../../src/core/data-dir'
