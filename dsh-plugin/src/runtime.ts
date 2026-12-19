import { resolveSharedDataDir, type SharedDataDirInfo } from '../../src/core/data-dir'
import { NoteVault } from '../../src/core/note-vault'
import { TodoStore } from '../../src/core/store'
import type { WeibaiPluginConfig } from './types'

/** 每次 DSH 插件激活拥有一份核心服务实例，按需初始化待办与笔记。 */
export class WeibaiRuntime {
  readonly dataDirInfo: SharedDataDirInfo
  private storePromise: Promise<TodoStore> | null = null
  private vaultPromise: Promise<NoteVault> | null = null
  private store: TodoStore | null = null
  private vault: NoteVault | null = null
  private disposed = false
  private disposePromise: Promise<void> | null = null

  constructor(config?: WeibaiPluginConfig) {
    this.dataDirInfo = resolveSharedDataDir({ dataDir: config?.dataDir })
  }

  get dataDir(): string {
    return this.dataDirInfo.dir
  }

  async getStore(): Promise<TodoStore> {
    if (this.disposed) throw new Error('未白插件已卸载')
    if (!this.storePromise) {
      this.storePromise = (async () => {
        const store = new TodoStore(this.dataDir)
        await store.init()
        store.startWatching()
        this.store = store
        return store
      })()
      this.storePromise.catch((err: unknown) => {
        console.error('[weibai-dsh-plugin] 初始化待办数据失败', err)
      })
    }
    return this.storePromise
  }

  async getVault(): Promise<NoteVault> {
    if (this.disposed) throw new Error('未白插件已卸载')
    if (!this.vaultPromise) {
      this.vaultPromise = (async () => {
        const vault = new NoteVault(this.dataDir)
        await vault.init()
        this.vault = vault
        return vault
      })()
      this.vaultPromise.catch((err: unknown) => {
        console.error('[weibai-dsh-plugin] 初始化笔记库失败', err)
      })
    }
    return this.vaultPromise
  }

  dispose(): Promise<void> {
    if (this.disposePromise) return this.disposePromise
    this.disposed = true
    this.disposePromise = (async () => {
      const pendingStore = this.storePromise
      const pendingVault = this.vaultPromise
      if (pendingStore) await pendingStore.catch(() => undefined)
      if (pendingVault) await pendingVault.catch(() => undefined)
      if (this.store) await this.store.dispose?.()
      if (this.vault) await this.vault.dispose()
      this.store = null
      this.vault = null
    })()
    return this.disposePromise
  }
}
