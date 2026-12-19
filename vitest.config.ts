import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'dsh-plugin/src/**/*.test.ts'],
    environment: 'node'
  }
})