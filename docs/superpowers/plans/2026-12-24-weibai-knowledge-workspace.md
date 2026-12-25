# 未白本地版 v0.7 本地知识工作区 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 frontmatter 数据丢失等笔记互操作缺陷，并交付 Obsidian 风格的双向链接、标签/属性、全文检索、关系图谱、历史恢复与 MCP 知识查询能力。

**Architecture:** 新增共享纯函数层解析/序列化 Markdown 元数据、链接与查询，由 `NoteVault` 作为唯一领域 Owner 整合；桌面 UI、IPC 与 MCP/DSH 只消费同一份结果。先以失败单测锁定数据保真与语义，再逐层接入界面与工具面。

**Tech Stack:** Electron 45 / TypeScript 7 / React 19 / Vite 8 / electron-vite / Vitest 5 / Zod 4 / dayjs；现有 CSS Token 与 Milkdown/ProseMirror；无新运行时依赖。

**Spec:** `docs/superpowers/specs/2026-12-24-weibai-knowledge-workspace-design.md`
**Research:** `docs/research/2026-12-24-obsidian-capability-research.md`

## Global Constraints

- 所有生产代码改动位于 `weibai-local/`；不得暂存/回滚父仓库其他会话的脏改动。
- 不新增运行时依赖；不引入模型调用或网络请求。
- 不改现有笔记/待办持久化格式的既有含义；`id/title/created/updated` 为保留键。
- 新 UI 只能用 `--notes-*` / `--font-*` 等 Token，禁止组件内写死 hex；六套皮肤（纸张/雾蓝/荧石 × 日/夜）保持一致。
- 每个行为改动先写失败测试，验收后再进入下一任务；提交按任务边界分批，提交信息遵循 `feat(weibai-local): ...` / `fix(weibai-local): ...`。
- 当前在共享 master 工作区直接实施（项目约定无分支流、用户明确要求完成后更新 GitHub 和本地程序）；记录为 Ruling 而非静默偏离。

## Review Focus

1. **Obsidian vault 首次保存**：含未知 YAML 键、块列表、注释的笔记保存后被完整保留，且不意外新增空文件夹。
2. **代码块里的伪语法**：围栏代码、行内代码、URL 锚点里的 `#tag` / `[[link]]` 不得进入标签、链接、图谱或未链接提及。
3. **重命名与别名**：`[[旧标题#小节|显示名]]` 在标题大小写变化、中文、别名场景下都被更新且 alias/embed/heading 不损坏。
4. **多窗口并发**：MCP 带 `baseUpdatedAt` 的旧稿保存必须冲突而不是覆盖；历史恢复必须先备份当前版本。
5. **路径与特殊字符**：含空格/中文/括号的笔记标题、缺失目标、自链接、重复标题时解析和图谱稳定、不崩溃。

---

### Task 1: Frontmatter、标签、别名纯函数层

**Files:**
- Create: `src/shared/note-format.ts`
- Test: `src/shared/note-format.test.ts`
- Modify: `src/shared/notes.ts`（仅新增类型占位，若 Task 2 之前不被引用则随 Task 2 提交）

**Interfaces:**
- Produces: `parseNoteFrontmatter(raw: string): ParsedNoteFrontmatter`；`serializeFrontmatter(options: SerializeFrontmatterOptions): string`；`normalizeTag(raw: string): string | null`；`normalizeAliases(value: NotePropertyValue | undefined): string[]`；`extractBodyTags(content: string): string[]`；`uniqueTags(values: string[]): string[]`；`mergeTags(yamlTags: string[], bodyTags: string[]): string[]`。
- `ParsedNoteFrontmatter = { raw: string | null; body: string; properties: NoteProperties; managed: Record<string,string> }`；`managed` 保存 id/title/created/updated 的原始标量文本。
- `serializeFrontmatter({ raw, managed:{id,title,created,updated}, properties?, propertyUpdates? }): string` 返回 frontmatter 内部文本（不含 `---` 分隔线），未知条目原样保留。

- [x] **Step 1: 写失败测试** `src/shared/note-format.test.ts`，至少覆盖：
  - `tags` 缩进块列表 + 正文 `#项目/未白` 合并去重保留首次大小写；`#1984` 被忽略；行内代码/围栏代码/URL `https://x/#anchor` 中的伪标签被忽略。
  - 未知 YAML 键（如 `cssclasses`、`status`）及注释/块列表保存后仍在；`tags: [a, "b c"]` 与 `tags: a, b` 解析为数组；数字/布尔/null/多行值解析合理。
  - 开头 `---\n\n# 标题...\n---` 非 frontmatter 时 `raw=null, body=raw`。
  - `aliases` 单值/数组规范化；空标签、纯数字标签、非法字符被拒绝。
  - `serializeFrontmatter` 对 `propertyUpdates:{status:"done", old:null, tags:["x"]}` 更新/删除正确，原 `cssclasses` 行逐字保留，保留键不可能被 properties 覆盖。
- [x] **Step 2: 运行 `npx vitest run src/shared/note-format.test.ts --pool=threads`，确认因模块缺失失败。**
- [x] **Step 3: 在 `src/shared/notes.ts` 增加 `NotePropertyValue/NoteProperties` 类型；实现 `src/shared/note-format.ts`（解析条目、YAML 子集解码、标签扫描、序列化合并）。**
- [x] **Step 4: 重跑该测试与 `npm run typecheck`，预期全绿。**
- [x] **Step 5: 提交本任务文件。**

### Task 2: NoteVault 保留属性并修复外部 vault 副作用

**Files:**
- Modify: `src/shared/notes.ts`（`NoteMeta.tags/aliases`、`NoteRecord.properties`、`NoteUpdateInput.properties`）
- Modify: `src/core/note-vault.ts`（`ParsedFile/ScanCacheEntry/NoteEntry`、`parseNote/renderNote/metaFor/create/update/scan/openRoot`）
- Test: `src/core/note-vault.test.ts`（追加用例）

**Interfaces:**
- Consumes Task 1 的 `parseNoteFrontmatter`、`serializeFrontmatter`、`mergeTags`、`normalizeAliases`。
- Produces: 所有 NoteVault `NoteMeta` 带 `tags: string[]`、`aliases: string[]`；`NoteRecord.properties: NoteProperties`；`vault.update` 接受 `properties` 补丁（null 删除），保留键抛 `NoteVaultError`。

- [x] **Step 1: 追加失败测试**：
  - 将 `---\ntags:\n  - 研究\naliases: [笔记系统, PKM]\nstatus: active\ncssclasses:\n  - wide\n---\n正文 #灵感\n\n` 写入 vault 文件，`init` 后 `meta.tags` 含研究/灵感、`aliases` 正确、`properties.status==="active"`、正文不含 `---`；调用 `update({id, content:"新正文 #输出"})` 后读磁盘：`tags` 原块、`aliases`、`status`、`cssclasses` 与注释仍在，新增 `#输出` 被 meta.tags 收录。
  - `update({id, properties:{tags:["研究","AI"], status:"done", cssclasses:null}})` 后重读 vault，属性与标签按预期更新删除，未知字段 `cssclasses` 被删除，保留键更新抛错。
  - `vault.setRoot(existingObsidianVaultWithOnlyProjectsDir)` 后不产生 `未分类` 目录；`create` 默认笔记仍自动创建 `未分类`。
  - 现有测试“正文里的 --- 分隔线”保持通过。
- [x] **Step 2: 运行 `npx vitest run src/core/note-vault.test.ts --pool=threads`，确认新用例失败。**
- [x] **Step 3: 修改 `ParsedFile` 增加 `frontmatterRaw/properties`，`ScanCacheEntry/NoteEntry` 同步；重写 `parseNote` 用共享解析器；`renderNote` 用共享序列化器保留未知条目；`metaFor` 合并标签。`update` 在写之前校验并合并属性补丁，写后更新 entry。`openRoot` 删除无条件 `mkdir(未分类)`；保留 `.weibai/{history,trash}` 创建。**
- [x] **Step 4: 修复所有类型错误（`externalToNoteRecord` 后续 UI 任务前可先加空字段），跑该测试 + 全量 Vitest + typecheck。**
- [x] **Step 5: 提交。**

### Task 3: 双向链接解析、连接索引与图谱数据

**Files:**
- Create: `src/shared/note-links.ts`
- Create: `src/shared/note-graph.ts`
- Test: `src/shared/note-links.test.ts`、`src/shared/note-graph.test.ts`
- Modify: `src/shared/notes.ts`（`NoteLinkRef/NoteBacklink/NoteMention/NoteConnections/NoteGraph*`）
- Modify: `src/core/note-vault.ts`（`getConnections/getGraph/getTagCounts/rewriteInboundLinks` 接入 create/update/move/scan）
- Test: `src/core/note-vault.test.ts`（追加）

**Interfaces:**
- Produces in `note-links.ts`: `parseWikilinks(content: string): NoteLinkOccurrence[]`（含 `start/end`）、`resolveWikilink(target: string, notes: WikiResolvableNote[], source?: {id,folder}): {id,title}|null`、`rewriteWikilinks(content, replacer: (link: ParsedWikilink) => string | null): string`、`findUnlinkedMentions(...)`。
- Produces in `note-graph.ts`: `buildLocalGraph(graph, focusId, depth=1): NoteGraphPayload`、`layoutGraph(nodes, edges, {width,height,iterations?}): Record<string,{x,y}>`（有限、确定）、`fuzzyScore(query,text): number`。
- Produces in `NoteVault`: `getConnections(id: string): NoteConnections | null`、`getGraph(): NoteGraphPayload`、`getTagCounts(): NoteTagCount[]`。

- [x] **Step 1: 写 `note-links.test.ts` 失败测试**：解析 `[[目标]]`、`[[目标#标题|别名]]`、`[[folder/目标#^abc]]`、`![[嵌入]]`、`[[#仅本文]]`；代码围栏/行内代码/注释内不解析；解析目标优先级（路径、标题、文件名 stem、别名、同文件夹消歧）；回写保留 `!`/锚点/alias。
- [x] **Step 2: 写 `note-graph.test.ts` 失败测试**：BFS 1 跳/2 跳邻域、孤立节点、无向可达性；布局对同一输入确定性且所有坐标有限、落在边界内；模糊匹配子序列与连续加分。
- [x] **Step 3: 写 note-vault 集成失败测试**：A 链接 B 两次并嵌入一次 → `getConnections(B)` 的出链/反链上下文/未链接提及（正文提到 B 标题但不带链接、代码块里提到不算）；`getGraph` 节点度与 unresolved；标题 A“旧标题”→B 链接 `[[旧标题#小节|显示]]` 在 A 改名后自动变 `[[新标题#小节|显示]]`，嵌入 `![[旧标题]]` 同步，alias 不丢；move 更新显式路径入链；标题大小写变化触发回写。
- [x] **Step 4: 运行新测试确认失败（红）。**
- [x] **Step 5: 实现 `note-links.ts` / `note-graph.ts`；在 NoteVault 接入 `getConnections/getGraph/getTagCounts`，并在 `update` 标题变化后、`move` 文件夹变化后回写其他笔记入链（先保存被改写笔记历史；逐篇原子写；失败只 warn 不影响目标保存）。**
- [x] **Step 6: 跑新测试 + `src/core/note-vault.test.ts` + typecheck；全绿后提交。**

### Task 4: 全文检索操作符与标签过滤

**Files:**
- Create: `src/shared/note-search.ts`
- Test: `src/shared/note-search.test.ts`
- Modify: `src/core/note-vault.ts`（`search` 改用共享解析/评分；新增 `listNotes({folder?,keyword?,tag?})` 或在 adapter 可用）
- Modify: `src/main/mcp/note-tools.ts` 后续在 Task 7 接入；先为 Vault 测试。
- Test: `src/core/note-vault.test.ts`（追加）

**Interfaces:**
- Produces: `parseNoteQuery(query: string): NoteSearchQuery`；`matchesNoteQuery(doc: NoteSearchDoc, query: NoteSearchQuery): boolean`；`scoreNoteQuery(doc, query): number`；`querySnippetNeedle(query): string`。
- `NoteSearchDoc = {title, folder, file, content, tags, aliases, properties}`。

- [x] **Step 1: 写失败测试**：`tag:研究` 匹配 `研究` 与 `研究/子主题` 不匹配 `研究2`；`path:项目`/`folder:项目`/`title:周会`；引号短语 `"分布式 笔记"`；`-草稿` 排除；组合 `tag:研究 分布式 -草稿`；字段值缺失/空引号安全退化；评分标题>正文，同分按 updatedAt。
- [x] **Step 2: 运行确认红。**
- [x] **Step 3: 实现 `note-search.ts`；NoteVault.search 改为匹配标题/文件夹/文件/正文/标签/别名/属性并按分排序，片段围绕首个正向普通词或短语；仅有 tag 等字段时返回 excerpt。**
- [x] **Step 4: 跑测试与全量，绿后提交。**

### Task 5: 历史快照列表与可回退恢复

**Files:**
- Modify: `src/shared/notes.ts`（`NoteHistoryEntry`）
- Modify: `src/core/note-vault.ts`（`listHistory/restoreHistory`）
- Test: `src/core/note-vault.test.ts`（追加）

**Interfaces:**
- Produces: `vault.listHistory(id): Promise<NoteHistoryEntry[]>`；`vault.restoreHistory(id, file): Promise<NoteRecord>`。

- [x] **Step 1: 写失败测试**：创建 v1→更新 v2（含 tags/props）→更新 v3；`listHistory` 返回最新 20 份倒序含 savedAt/size/title/excerpt；`restoreHistory(id, v1file)` 后正文/标题/属性回到 v1，且恢复动作将 v3 又存入历史，可再恢复回 v3；非法文件名（`..\x.md`、`abc.md`、不存在）被拒绝；最多 20 份。
- [x] **Step 2: 运行确认红。**
- [x] **Step 3: 实现 `listHistory`（只读 `.weibai/history/<id>/*.md`，解析摘要）与 `restoreHistory`（白名单校验 → 读取解析 → 计算当前/快照 properties 差异 → 调用 `update` 保留当前历史 → 返回新记录）。**
- [x] **Step 4: 跑测试与全量，绿后提交。**

### Task 6: IPC、preload、AppApi 类型接线

**Files:**
- Modify: `src/shared/api.ts`、`src/main/note-ipc.ts`、`src/preload/index.ts`
- Test: `src/main/note-ipc.test.ts`（如现有 IPC 测试模式不可用则用 `src/core/note-vault.test.ts` 覆盖算法 + 最小 parse 单测；优先新增 IPC 校验纯函数测试）

**Interfaces:**
- 新增 IPC：`notes:connections`、`notes:graph`、`notes:history-list`、`notes:history-restore`。
- `AppApi` 新增 `getNoteConnections(id)`、`getNoteGraph()`、`listNoteHistory(id)`、`restoreNoteHistory(id,file)`；`updateNote` 输入 schema 新增 `properties`。

- [x] **Step 1: 先更新/新增测试验证 `properties` 输入解析拒绝保留键、嵌套对象与超限键；非法历史文件名在 IPC 层被拒。**
- [x] **Step 2: 运行确认红。**
- [x] **Step 3: 实现校验与 handler、dispose 移除新 handler、preload 转发与 `AppApi` 声明。**
- [x] **Step 4: 跑 `npm run typecheck` 与相关测试，绿后提交。**

### Task 7: MCP 与 DSH 工具面同步

**Files:**
- Modify: `src/main/mcp/note-tools.ts`、`src/main/mcp/toolface.ts`、`src/main/mcp/service.ts`（仅若需要）
- Modify: `src/main/mcp/toolface.test.ts`、`src/main/mcp/service.test.ts`
- Modify: `dsh-plugin/src/tools.ts`、`dsh-plugin/src/tools.test.ts`（如存在；否则 `dsh-plugin/src/plugin.test.ts`）、`dsh-plugin/src/client.tsx` 仅若工具列表硬编码、`dsh-plugin/package.json` 版本 0.11.0、`README.md` 产物名

**Interfaces:**
- 新增工具名：`list_note_tags`、`get_note_connections`、`get_note_graph`；目录总数 26，notes 域 14。
- `listNotesInput` 增加 `tag?: string`；`updateNoteInput` 增加 `baseUpdatedAt?: number|string` 与 `properties?: Record<string, NotePropertyValue>`。
- `read_note`/`list_notes`/`search_notes` 返回 `tags/aliases`，`read_note` 返回 `properties`；`update_note` 冲突返回 JSON 错误。

- [x] **Step 1: 更新失败测试**：toolface 新工具需在 `LOCAL_MCP_DOMAINS`、关键词、注解中；`platform_info` 报 `total_tools:26`、notes 域长度 14；guide-notes 提到操作符与新工具；MCP client 调用 `list_notes({tag})`、`get_note_connections`、`get_note_graph`、`update_note` 旧 `baseUpdatedAt` 返回 conflict JSON。
- [x] **Step 2: 运行 `npx vitest run src/main/mcp/toolface.test.ts src/main/mcp/service.test.ts --pool=threads`，确认红。**
- [x] **Step 3: 实现工具 schema/handler 与公开 note 序列化；更新 toolface 常量、关键词、注解、指南、测试旧计数 23→26、notes 域 11→14；`update_note` ISO/数字 baseUpdatedAt 解析与冲突结构化错误。**
- [x] **Step 4: 实现 DSH 原生 3 个只读工具与公开字段同步，更新插件版本/README；跑 `npm run plugin:pack` 前先 typecheck/test。**
- [x] **Step 5: 全量 Vitest + typecheck + build，绿后提交。**

### Task 8: 桌面 UI — 标签侧栏、全文搜索、知识面板

**Files:**
- Create: `src/renderer/src/NoteInspector.tsx`
- Create: `src/renderer/src/notes-knowledge.css`（仅使用 Token；主题变量必要时在 `styles.css` 已有 `--notes-outline-*` 补新 Token）
- Modify: `src/renderer/src/NotesManager.tsx`、`src/renderer/src/icons.tsx`、`src/renderer/src/main.tsx`（如 CSS 由 NotesManager import 则无需 main）
- Test: `src/renderer/src/notes-knowledge.test.tsx` 或纯 helper 测试 `src/renderer/src/note-search-view.test.ts`（过滤/标签计数/搜索结果显示纯函数）

**Interfaces:**
- `NoteInspectorProps = { selected: NoteRecord; connections: NoteConnections|null; loading: boolean; tab: InspectorTab; onTabChange(tab): void; outline: OutlineViewItem[]; activeHeading: string; onOutlineSelect(item): void; history: NoteHistoryEntry[]; historyLoading: boolean; onOpenNote(id): void; onCreateLink(target:string): void; onRestoreHistory(file): void }`。
- `InspectorTab = "links" | "properties" | "outline" | "history"`。

- [x] **Step 1: 先为可从组件抽出的纯 helper 写失败测试**：标签计数排序；按 folder+tag+search hit 交集过滤；结果摘要使用 hit.snippet；属性值格式化（数组逗号/布尔/空）。
- [x] **Step 2: 实现/调整 helper 并跑绿。**
- [x] **Step 3: NotesManager 状态接入：`tagFilter`、`searchHits`（160ms 防抖调用 `window.api.searchNotes`）、`connections`（选中/数据 revision 变化时加载）、`graphOpen`、`inspectorOpen`（默认 true）、`inspectorTab`、`history` 懒加载；`externalToNoteRecord` 补新字段。**
- [x] **Step 4: 侧栏加标签段与列表头 active tag chip；列表项展示标签与命中摘要。**
- [x] **Step 5: 实现 `NoteInspector` 四标签面板与顶栏图标按钮；历史恢复带确认、成功后刷新并在编辑器应用返回记录；未解析出链提供“创建”。**
- [x] **Step 6: 更新焦点模式逻辑：专注模式仍只显示大纲，非专注右栏显示 Inspector 可由顶栏折叠；大纲在 Inspector 中工作。**
- [x] **Step 7: 类型检查、现有测试、`npm run build`；之后 Task 9 视觉验证。**

### Task 9: 图谱视图与内联 wikilink

**Files:**
- Create: `src/renderer/src/NoteGraph.tsx`
- Modify: `src/renderer/src/NotesManager.tsx`、`src/renderer/src/NoteEditor.tsx`、`src/renderer/src/icons.tsx`、`src/renderer/src/notes-knowledge.css`
- Test: `src/shared/note-graph.test.ts`（Task 3 已覆盖布局/局部图）；可加 `src/renderer/src/note-graph-filter.test.ts` 覆盖过滤逻辑。

**Interfaces:**
- `NoteGraphProps = { graph: NoteGraphPayload; focusId: string|null; onOpenNote(id): void; onClose(): void }`。
- `NoteEditorProps` 新增 `onOpenWikilink?(target: string): void`。

- [x] **Step 1: 为图谱过滤纯函数写失败测试**（global/local、孤立节点开关、搜索匹配保留邻接关系、选中焦点）。
- [x] **Step 2: 实现 `NoteGraph`：SVG 渲染、viewBox/transform 缩放平移、悬停邻接高亮、工具栏、空态、`role=img` 与键盘可访问关闭按钮；接入 NotesManager `graphOpen` 状态，节点点击保存后打开笔记。**
- [x] **Step 3: 在 `NoteEditor` 添加 ProseMirror 装饰插件与 Ctrl/Cmd+点击回调；NotesManager 实现 `openWikilink`（已解析打开，未解析创建后打开）。**
- [x] **Step 4: 追加全部 CSS（只用 Token；六套主题检查；响应式 hide/压缩）。**
- [x] **Step 5: 跑 typecheck、Vitest、build；修复后提交。**

### Task 10: 视觉验收、文档与发布

**Files:**
- Create: `docs/releases/v0.7.0.md`
- Modify: `README.md`、`docs/superpowers/plans/2026-12-24-weibai-knowledge-workspace.md`（勾选）
- Modify: `package.json` version → `0.7.0`；`weibai-local-maintenance/v0.7-execution-ledger.md`（仓库外执行记录）

- [x] **Step 1: 以隔离临时数据目录启动构建后的应用或现有 shot 脚本，生成并人工查看截图**：知识面板/链接 tab、属性 tab、图谱、搜索结果、历史恢复；至少纸张日/夜 + 雾蓝/荧石各检查关键一处。根据截图修复溢出/对比度/遮挡。
- [x] **Step 2: 写 `docs/releases/v0.7.0.md` 与 README 更新（主要能力、MCP 工具数/操作符、已知限制）。**
- [x] **Step 3: 最终门禁：`npm run typecheck`、`npx vitest run --pool=threads`、`npm run build`、`git diff --check -- weibai-local`。记录实际输出。**
- [x] **Step 4: 关闭正在运行的未白窗口 → `npm run dist:local` 生成 `未白-portable.exe` 并部署到 `%LOCALAPPDATA%\Programs\weibai\未白-portable.exe`；校验文件哈希、版本信息、桌面快捷方式指向稳定安装路径；如能启动则检查进程/窗口。**
- [x] **Step 5: 提交父仓库 `weibai-local` 改动（只 add 本批路径）；同步 GitHub 镜像 `E:\deepseek-harness\weibai-local-github`（扁平快照，排除 `.git/node_modules/out/release/shots/.cache/.tmp`），提交 main，打 v0.7.0 标签并推送；核验 GitHub Releases / latest.json（若网络/认证/CI 失败，记录确凿错误并保留本地可发布提交）。**
- [x] **Step 6: 最终自检清单：对照 spec 目标/Review Focus 逐项勾选；报告尚未验证的外部限制。**

## Self-Review

- 范围覆盖调研到实现、UI、MCP、发布与本地安装，不混入明确暂缓项。
- 每项行为均有对应失败测试与验证命令；风险项（frontmatter 保真、代码块隔离、重命名回写、并发冲突、历史回退）在 Review Focus 单列。
- 接口名、字段名与设计文档一致，后续任务可按顺序消费前序产出。
