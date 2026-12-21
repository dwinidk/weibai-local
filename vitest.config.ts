import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'dsh-plugin/src/**/*.test.ts'],
    environment: 'node'
  }
})