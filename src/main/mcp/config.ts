import type { McpTransport } from '../../shared/types'

export const MASK = '••••••'

export interface McpConfigFiles {
  full: string
  masked: string
  displayAddress: string
}

export interface McpConfigInput {
  transport: McpTransport
  port: number
  key: string
  bridgePath: string
}

export function buildMcpConfig(input: McpConfigInput): McpConfigFiles {
  const baseUrl = `http://127.0.0.1:${input.port}/mcp`
  const fullUrl = `${baseUrl}?key=${input.key}`
  const maskedUrl = `${baseUrl}?key=${MASK}`

  if (input.transport === 'stdio') {
    const full = {
      mcpServers: {
        weibai: {
          command: 'node',
          args: [input.bridgePath, '--url', baseUrl, '--key', input.key]
        }
      }
    }
    const masked = {
      mcpServers: {
        weibai: {
          command: 'node',
          args: [input.bridgePath, '--url', baseUrl, '--key', MASK]
        }
      }
    }
    return {
      full: JSON.stringify(full, null, 2),
      masked: JSON.stringify(masked, null, 2),
      displayAddress: `node ${input.bridgePath} --url ${baseUrl} --key ${MASK}`
    }
  }

  const full = { mcpServers: { weibai: { url: fullUrl } } }
  const masked = { mcpServers: { weibai: { url: maskedUrl } } }
  return {
    full: JSON.stringify(full, null, 2),
    masked: JSON.stringify(masked, null, 2),
    displayAddress: maskedUrl
  }
}