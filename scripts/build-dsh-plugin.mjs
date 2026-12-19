import { mkdirSync } from 'node:fs'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { build } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pluginDir = resolve(root, 'dsh-plugin')
const distDir = resolve(pluginDir, 'dist')

await build({
  root: pluginDir,
  configFile: false,
  logLevel: 'info',
  ssr: { noExternal: true },
  build: {
    ssr: resolve(pluginDir, 'src/index.ts'),
    outDir: distDir,
    emptyOutDir: true,
    target: 'node20',
    minify: false,
    rollupOptions: {
      external: [/^node:/],
      output: {
        entryFileNames: 'index.js',
        format: 'es'
      }
    }
  }
})

const clientTempDir = resolve(pluginDir, '.client-build')
await build({
  root: pluginDir,
  configFile: false,
  logLevel: 'info',
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: clientTempDir,
    emptyOutDir: true,
    minify: false,
    target: 'es2022',
    lib: {
      entry: resolve(pluginDir, 'src/client.tsx'),
      formats: ['cjs'],
      fileName: () => 'client.raw.cjs'
    },
    rollupOptions: {
      external: ['react', 'react/jsx-runtime', 'react-dom'],
      output: { exports: 'named', inlineDynamicImports: true }
    }
  }
})

const raw = await readFile(resolve(clientTempDir, 'client.raw.cjs'), 'utf8')
const wrapped = [
  'window.__ModuleLoader__.load({',
  '  id: `weibai-dsh-plugin`,',
  '  factory: (require) => {',
  '    var module = { exports: {} };',
  '    var exports = module.exports;',
  '    Object.defineProperty(exports, Symbol.toStringTag, { value: `Module` });',
  raw,
  '    return module.exports;',
  '  }',
  '});',
  ''
].join('\n')
await writeFile(resolve(distDir, 'client.js'), wrapped, 'utf8')
await rm(clientTempDir, { recursive: true, force: true })
mkdirSync(resolve(root, 'release'), { recursive: true })
console.log('[plugin] 构建完成: dsh-plugin/dist/index.js, dsh-plugin/dist/client.js')
