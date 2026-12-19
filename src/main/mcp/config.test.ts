import { describe, expect, it } from 'vitest'
import { buildMcpConfig, MASK } from './config'
import { generateKey } from './key-store'

const key = generateKey()

describe('buildMcpConfig', () => {
  it('HTTP 完整配置包含密钥，掩码配置不包含', () => {
    const config = buildMcpConfig({
      transport: 'http',
      port: 47825,
      key,
      bridgePath: 'C:\\app\\bin\\mcp-stdio.mjs'
    })
    expect(config.full).toContain(key)
    expect(config.masked).not.toContain(key)
    expect(config.masked).toContain(MASK)
    expect(config.displayAddress).toBe(`http://127.0.0.1:47825/mcp?key=${MASK}`)

    const parsed = JSON.parse(config.full) as { mcpServers: { weibai: { url: string } } }
    expect(parsed.mcpServers.weibai.url).toBe(`http://127.0.0.1:47825/mcp?key=${key}`)
  })

  it('stdio 完整配置包含密钥与桥路径，预览脱敏', () => {
    const bridgePath = 'C:\\app\\bin\\mcp-stdio.mjs'
    const config = buildMcpConfig({ transport: 'stdio', port: 47828, key, bridgePath })
    expect(config.full).toContain(key)
    expect(config.masked).not.toContain(key)
    const maskedParsed = JSON.parse(config.masked) as {
      mcpServers: { weibai: { command: string; args: string[] } }
    }
    expect(maskedParsed.mcpServers.weibai.args[0]).toBe(bridgePath)
    expect(maskedParsed.mcpServers.weibai.args.join(' ')).not.toContain(key)
    expect(config.displayAddress).toContain('--key')
    expect(config.displayAddress).not.toContain(key)

    const parsed = JSON.parse(config.full) as {
      mcpServers: { weibai: { command: string; args: string[] } }
    }
    expect(parsed.mcpServers.weibai.command).toBe('node')
    expect(parsed.mcpServers.weibai.args.join(' ')).toContain('47828')
  })
})