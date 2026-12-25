# 未白本地版 v0.7「本地知识工作区」设计文档

> 日期：2026-12-24
> 状态：已由执行者依据用户“完全自主、无需逐项确认”的授权自行批准并进入实现
> 调研依据：`docs/research/2026-12-24-obsidian-capability-research.md`
> 前端设计参考：用户提供的 Figma Make 文件 `Redesign the Tigang Mini-Game`（`https://www.figma.com/make/rKZxL4tP8057eLh1NFJA6R/Redesign-the-Tigang-Mini-Game?p=f`），本次通过其对话入口追加“未白 — 笔记 · 知识工作区 / 图谱”设计状态。

## 1. 意图（Why）

未白本地版已经是可用的本地待办 + Markdown 笔记桌面应用，但笔记之间仍彼此孤立：没有可解析的双向链接，frontmatter 的自定义属性会在保存时丢失，桌面搜索不检索正文，历史快照有写入却无恢复入口，AI 也只能逐篇读取。v0.7 把笔记从“带文件夹的文档列表”升级为**可追溯、可检索、可被 Harness 结构化理解的本地知识工作区**，同时保持无需登录、不内置模型、文件可脱离未白使用。

## 2. 目标与成功标准

### 目标

1. 打开现有 Obsidian / Markdown vault 后，保存笔记不会丢失任何 YAML 属性；只读访问不额外创建空文件夹。
2. 用户可以在未白内查看、筛选并利用标签、别名和结构化属性。
3. `[[目标#标题|别名]]` / `![[目标]]` 被解析为知识连接：看得到出链、反链上下文、未链接提及，可点击跳转/创建未解析目标；更改标题时自动更新全库入链。
4. 笔记列表能进行正文全文与 `tag:` / `path:` / `folder:` / `title:` / 引号短语 / `-排除` 检索。
5. 提供全库与局部关系图谱，支持搜索、孤立节点开关、缩放/平移与点击打开。
6. 可查看历史快照并恢复；恢复前自动备份当前版本。
7. MCP 暴露同样确定性的知识查询能力，并让 `update_note` 支持 `baseUpdatedAt` 冲突保护。

### 非目标（本轮明确不做）

- 不做 Canvas、Bases、块级引用/块 ID、PDF 批注。
- 不做云同步、发布、账号、浏览器剪藏扩展、插件市场或远端脚本执行。
- 不引入 LLM、Embedding 或任何在线推理；所有解析/排序/图谱均为确定性本地算法。
- 不重写现有待办交互；不实现待办第二批（多提醒/系列重复/快捷收集/多选/拖拽）。

### 反目标（即使功能可用也不能接受）

- 保存后丢失用户原有 YAML 字段、标签、别名或注释性内容。
- 打开 Obsidian vault 后擅自在其中创建无关空文件夹或向 Obsidian 的 `.obsidian` 写数据。
- 为图谱/索引上传笔记内容或调用外部服务。
- 链接解析误伤代码块、行内代码或 URL 片段。
- 历史恢复不可逆地覆盖当前版本。

## 3. 约束

- 技术栈保持 Electron + TypeScript + React + Vite（electron-vite）、Zod、dayjs；不新增运行时依赖。
- 所有笔记数据仍以明文 Markdown 存在用户所选目录；`.weibai/` 只存历史、回收站、写锁等本机元数据。
- 前端只用现有 `--notes-*` / `--font-*` / 主题 CSS Token，不在新组件内写死颜色；兼容纸张/雾蓝/荧石 × 日/夜六套组合；遵循 `weibai-ui-design` 与 UI 规范。
- 保留现有 IPC/DSH 兼容字段；新增字段均为向后兼容的可选或附加字段。
- 现有 400 项测试、typecheck、build 必须继续通过；新核心逻辑先写失败测试再实现。
- 工作区可能包含其他会话的未提交改动：只暂存/提交 `weibai-local/` 下本次涉及文件。

## 4. 备选方案与选择

### 方案 A：一次性对标 Obsidian 全量能力

包含 Canvas、Bases、块引用、插件系统、日记/模板/命令面板等。优点是想象空间大；缺点是数据模型多、前端体量巨大、测试面广，单轮很难做稳，且会稀释未白“待办 + 笔记 + MCP”的定位。**否决。**

### 方案 B：渐进式本地知识层（选中）

先修数据兼容，再建立统一的确定性 Markdown 分析层（frontmatter/tags/links/search），把结果同时供给桌面 UI、图谱和 MCP。范围包含双向链接、标签/属性、全文检索、图谱、历史恢复与 Harness 查询接口；Canvas/Bases 等明确留到后续。优点是每项能力共享同一事实源、可独立测试、对用户和 AI 都立即产生价值，风险可控。**采用。**

### 方案 C：只补待办第二批

多提醒、重复系列、快捷收集等价值明确，但用户本次点名要求调研 Obsidian 等笔记应用并识别需具备的能力；且现有笔记数据兼容缺陷优先级更高。**本轮不选，保留为后续里程碑。**

## 5. 架构设计

### 5.1 分层与单一事实源

```text
src/shared/note-format.ts    纯函数：YAML frontmatter 解析/序列化、标签、别名、wikilink 解析与回写
src/shared/note-search.ts    纯函数：检索查询解析、匹配、评分
src/shared/note-graph.ts     纯函数：图谱构建辅助、确定性力导向布局、模糊匹配（供后续快速切换复用）
src/shared/notes.ts          共享 DTO 类型（NoteMeta/Record/Connections/Graph/History 等）
src/core/note-vault.ts       唯一笔记领域实现：扫描、保留属性保存、索引连接、搜索、历史、观察者通知
src/main/note-ipc.ts         IPC 边界与输入校验；只调用 NoteVault
src/preload/index.ts + shared/api.ts   暴露给渲染进程的强类型 API
src/main/mcp/note-tools.ts   MCP 适配：调用同一 NoteVault，不重复业务规则
src/renderer/src/NotesManager.tsx      工作区状态与三栏/右侧知识面板整合
src/renderer/src/NoteInspector.tsx     右侧链接/属性/大纲/历史面板
src/renderer/src/NoteGraph.tsx         图谱视图（SVG、平移/缩放/悬停/选择）
src/renderer/src/NoteEditor.tsx         Milkdown 中 wikilink 装饰与 Ctrl/Cmd+点击
dsh-plugin/src/tools.ts      DSH 原生工具同步新能力（若本轮完成包构建）
```

NoteVault 仍是笔记领域唯一 Owner；UI 与 MCP 都通过它获取同一份解析结果。Markdown 文件格式是持久化事实源；Vault 内存索引是可重建投影。

### 5.2 数据模型（共享 DTO）

```ts
export type NotePropertyValue = string | number | boolean | string[] | null
export type NoteProperties = Record<string, NotePropertyValue>

export interface NoteMeta {
  // 现有字段保持不变
  id: string; title: string; folder: string; file: string; excerpt: string
  createdAt: number; updatedAt: number; hasImage: boolean; thumbnailUrl: string | null
  tags: string[]       // YAML tags ∪ 正文 #tag，大小写不敏感去重，保留首次写法
  aliases: string[]    // 来自 YAML aliases
}
export interface NoteRecord extends NoteMeta {
  content: string      // 已剥离 frontmatter 的正文
  properties: NoteProperties  // 用户 YAML 属性（含 tags/aliases，不含未白保留键）
}

export interface NoteLinkRef {
  raw: string; target: string; heading: string | null; blockId: string | null
  alias: string | null; embed: boolean; resolvedId: string | null; resolvedTitle: string | null
}
export interface NoteBacklink { sourceId: string; sourceTitle: string; sourceFolder: string; sourceFile: string; context: string; link: NoteLinkRef }
export interface NoteMention { sourceId: string; sourceTitle: string; sourceFolder: string; sourceFile: string; context: string }
export interface NoteConnections { noteId: string; outgoing: NoteLinkRef[]; backlinks: NoteBacklink[]; unlinkedMentions: NoteMention[] }
export interface NoteGraphNode { id: string; title: string; folder: string; tags: string[]; inDegree: number; outDegree: number; degree: number }
export interface NoteGraphEdge { source: string; target: string; count: number }
export interface NoteGraphUnresolved { target: string; sources: string[]; count: number }
export interface NoteTagCount { tag: string; count: number }
export interface NoteGraphPayload { nodes: NoteGraphNode[]; edges: NoteGraphEdge[]; unresolved: NoteGraphUnresolved[]; tags: NoteTagCount[]; revision: number }
export interface NoteHistoryEntry { file: string; savedAt: number; size: number; title: string; excerpt: string }
```

`NoteUpdateInput` 增加：

```ts
properties?: Record<string, NotePropertyValue>
// 值为 null 表示删除该用户属性；键 id/title/created/updated 为保留键，拒绝写入。
// 传入 properties 时按顶层键合并；未出现的现有属性保持不变。
```

### 5.3 Frontmatter 解析与保存算法

1. `parseNoteFrontmatter(raw)` 仅接受位于文件开头的 `---` 块；逐行拆为顶层 `key: value` 与缩进/`- ` 续行。若无任何合法键值或出现无法归属到键的非注释行，则整块视为正文（保留现有“正文开头分隔线不吞正文”测试语义）。
2. 属性值支持 YAML 子集：标量字符串（单/双引号）、数字、布尔、null、行内 `[a, b]` 列表、缩进 `- item` 块列表、`|`/`>` 多行文本；复杂嵌套 YAML 不解析为对象，但**原始行仍原样保留**，不会被丢弃。
3. `tags` / `aliases` 规范化为字符串数组：去掉前导 `#`、去空白、大小写不敏感去重、标签至少含一个非数字字符；只允许字母/数字/Unicode 标记/下划线/连字符/斜线/常见 Emoji。`tags: a, b` 的未加引号标量按逗号拆分。
4. 保存 `renderNote` 时：总是重写未白保留键 `id/title/created/updated`；除被 `properties` 补丁修改/删除的键外，其余 frontmatter 条目按原始行逐字保留（包括注释与块列表缩进）。补丁值由串行器规范化编码为合法 YAML。
5. 笔记 `content` 始终为不含 frontmatter 的正文；编辑器不会把 YAML 混入 Milkdown 文档。`updatedAt = max(frontmatter.updated, 文件 mtime)`，保持外部编辑器改正文后列表排序正确。
6. `metaFor` 计算：`aliases = normalized(properties.aliases)`；`tags = unique(yaml tags + extractBodyTags(content))`。

### 5.4 Wikilink 语义

- 语法：`[[target]]`、`[[target|alias]]`、`[[target#heading]]`、`[[target#^block]]`、`[[#仅本文标题]]`、`![[embed]]`；不解析围栏代码块、行内代码和 `%%注释%%` 内的伪链接。
- 目标解析顺序（大小写不敏感，Windows 语义）：
  1. `target` 为空 → 当前笔记（仅标题锚点）；
  2. `target` 含 `/`：按 vault 相对路径（去掉 `.md`）精确匹配；
  3. 标题 `meta.title` 精确匹配；
  4. 文件名 stem 精确匹配（处理同名标题自动 ` (2)` 后缀）；
  5. `aliases` 精确匹配。
  同级多候选时优先同文件夹，再按相对路径字典序稳定选择。
- 重命名联动：`update` 检测 `title` 变化并成功落盘后，对库内其他笔记的 wikilink 逐条用**旧快照**解析；凡解析到被改笔记 id 的链接，保留 `!`、锚点与 `|alias`，把 target 改为新标题（若原 target 为显式路径则改为新目录路径；若原 target 使用旧文件名 stem 且标题不同则改为新 stem）。标题大小写变化也联动。
- 移动文件夹联动：显式带路径的入链改为新路径；纯标题链接保持不动。
- 链接回写是派生文本更新：每篇被改写的笔记先存一份历史快照，再原子写入；单篇失败记录警告但不得破坏已保存的目标笔记。

### 5.5 连接、未链接提及与图谱

- `getConnections(id)` 每次按当前 entries 计算，保证与保存一致：
  - `outgoing`：扫描本文所有 wikilink 出现顺序，填入当前解析结果（未解析 `resolvedId=null`）。
  - `backlinks`：扫描其他笔记的每个链接出现；解析到当前 id 时附上所在行上下文（裁剪至约 180 字）。
  - `unlinkedMentions`：在屏蔽代码块/行内代码/注释/wikilink 区域后的正文里查找当前笔记标题或别名（长度≥2）的未链接出现；按来源与位置去重，附上下文；排除当前笔记自身。
- `getGraph()`：节点为全部笔记；边按 `source -> target` 聚合，`count` 为出现次数；自链接不进入边；未解析目标聚合为 `unresolved`；`tags` 为全库计数。`inDegree`/`outDegree` 以有效链接出现次数统计（自链接除外）。
- `getTagCounts()`：按 `meta.tags` 汇总，计数降序再按 locale 排序。

### 5.6 检索语法（共享解析器）

- 词法：空白分词；双引号短语；前导 `-` 表示排除；字段前缀 `tag:`、`path:`、`folder:`、`title:`。
- 语义：多个子句为 AND；`tag:foo` 同时匹配 `foo` 与嵌套 `foo/...`（大小写不敏感）；`path:` 匹配 `folder/file`；`folder:` 只匹配文件夹；无前缀词匹配标题、文件夹、文件名、别名、标签、属性值、正文；引号内保留空格作为一个子串。
- 空查询返回空命中；非法/不完整字段前缀退化为普通词，不抛错。
- `score`：标题命中权重最高，其次标签/别名、路径、正文出现次数；同分按 `updatedAt` 降序。
- 摘要片段：优先围绕首个正向普通词/短语；仅标签过滤时使用笔记 excerpt。
- MCP `search_notes` 与桌面搜索共用该语义；`grep_notes` 继续独立提供正则能力。

### 5.7 历史快照

- 现有 `saveHistory` 每个 `update` 前复制原始 `.md`（含 frontmatter）至 `.weibai/history/<id>/<epochMs>.md`，保留最新 20 份。
- `listHistory(id)` 返回文件名、时间、字节数、标题、摘要，按时间倒序。
- `restoreHistory(id, file)`：校验文件名 `/^\d+\.md$/` 且位于该笔记历史目录，读取快照并解析；先把当前版通过正常 `update` 流程备份，再写回旧标题/正文；对当前属性集合与快照属性差异生成补丁（快照有而当前无→设置；当前有而快照无→`null` 删除）。恢复成功返回最新 NoteRecord，并增加 revision。

### 5.8 IPC / API 增量

- `notes:connections` (id) → `NoteConnections`；
- `notes:graph` () → `NoteGraphPayload`；
- `notes:history-list` (id) → `NoteHistoryEntry[]`；
- `notes:history-restore` ({id,file}) → `NoteRecord`；
- `notes:update` 校验可选 `properties` 对象（只允许 JSON 标量/字符串数组/null，键长 ≤80，最多 100 键）。
- `window.api` 与 `AppApi` 新增 `getNoteConnections`、`getNoteGraph`、`listNoteHistory`、`restoreNoteHistory`。
- 现有 `notes:list/search/get/create/update/move/delete` 字段只增不改。

### 5.9 MCP / DSH 适配

- 新增目录工具（默认非常驻，经 `search_tools` / `call_tool` 发现）：
  - `list_note_tags({})` → `{tags:[{tag,count}]}`
  - `get_note_connections({id})` → 出链/反链/未链接提及
  - `get_note_graph({noteId?, depth?, includeUnresolved?})` → 全库或指定笔记局部图（depth 1–3）与标签计数
- `list_notes` 增加可选 `tag` 过滤，返回项新增 `tags`/`aliases`。
- `search_notes` 描述与行为升级为共享查询语法；`read_note`/`update_note` 返回 `tags`/`aliases`/`properties`，`read_note` 保留原分段字段。
- `update_note` 增加可选 `baseUpdatedAt`（epoch 毫秒数字或 ISO 字符串），解析后传给 `NoteVault.update`；冲突返回 `isError` 且文本为 JSON `{ok:false,code:"CONFLICT",message,latest:{...}}`。
- `platform_info`、能力域清单、关键词、注解、`weibai://guide/notes` 同步更新；工具总数由 23 增至 26（notes 域 11→14），热集仍 12 + 2 元工具。
- DSH 插件：同步新增三个原生只读工具并将 `toPublicNote` 带入标签/别名/属性；插件版本在打包时递增并同步 README 产物名（若构建/测试阻塞则保留旧插件包并在发布说明标注，不阻断主程序）。

## 6. 前端设计

### 6.1 布局

- 保留三栏骨架与专注写作模式：左笔记库（含文件夹 + 新增标签段）、中笔记列表、主编辑区、右侧知识面板。
- 非专注模式下右侧知识面板默认展开（宽屏），可通过顶栏「切换知识面板」图标折叠；窄窗口自动压缩或由用户折叠。专注模式仍只保留正文与「本文目录」。
- 顶栏右侧新增图标按钮：知识面板开关、关系图谱、历史版本（与现有专注按钮、窗口控制并列，带 aria-label/title）。
- 图谱模式在同一主区域切换为全幅 SVG 图谱，不新开窗口；点击节点返回对应笔记。

### 6.2 左侧标签与中间搜索

- 标签段位于文件夹树下方、同一滚动容器内：标题「标签」+ 计数；每项 `#tag` 与篇数；点击切换 `tagFilter`；当前项高亮；列表头显示可清除的标签 chip。
- 搜索框占位改为「搜索笔记，支持 tag:项目 path:阅读」；输入非空时调用 `getNotes`后端全文检索（约 160ms 防抖），保留原列表位置不闪烁；结果项摘要换成命中片段。
- 搜索关键词与文件夹、标签筛选为交集；清空搜索恢复本地列表。
- 笔记行元信息显示最多 2 个标签 chip，剩余以 `+N` 表示；不增加行高负担。

### 6.3 右侧知识面板

标签页按钮（mono 10px）：「链接」「属性」「大纲」「历史」。
- **链接**：出链（含未解析，按钮“创建”）、反向链接（来源标题 + 上下文摘录）、未链接提及（来源标题 + 上下文）。空态给出 Obsidian 风格提示。
- **属性**：展示别名、全部标签与用户属性键值；值以纯文本/逗号列表呈现。底部显示文件相对路径与更新时间。若实现编辑，仅通过 `updateNote.properties` 提交并保持未保存草稿安全；只读展示是最低要求。
- **大纲**：复用现有标题收集与滚动定位，在非专注模式也可见。
- **历史**：懒加载 `listHistory(selected.id)`；每条显示时间、标题摘要、大小与「恢复」按钮；确认后调用 `restoreNoteHistory`，成功后更新编辑器并提示；401/错误显示可读 toast。

### 6.4 图谱交互

- 视图模式：`global` / `local`（默认 `local` 且聚焦当前笔记；无当前笔记时全局）。局部图 BFS 取 depth=1（UI 可扩展 2 层，但首版 UI 仅显示 1 跳更清晰）。
- 布局：确定性力导向；每次输入数据/过滤变化重新计算，减少抖动。节点半径由 `inDegree` 映射（6–14px），选中/悬停高亮相邻边与节点。
- 工具栏（卡片内 flex）：模式切换「局部 / 全库」、搜索框、复选「显示孤立笔记」、缩放 − / 重置 / +。滚轮围绕指针缩放，空白拖动平移；范围限制 0.55–2.2。
- 点击节点：先保存当前草稿，再关闭图谱并打开该笔记；悬停显示标题/文件夹/标签/入链出链信息。
- 空库/无连接给出安静空态，不显示假节点。

### 6.5 Milkdown 内联链接

- 通过 ProseMirror `Decoration.inline` 为正文中的 wikilink 加 `.nm-wikilink` 样式；`![[...]]` 加 `.is-embed`；不改变 Markdown 文本。
- `Ctrl/Cmd + 点击` 触发 `onOpenWikilink(target)`：已解析则保存当前草稿后打开；未解析则创建同名笔记（若 target 带路径则在对应文件夹）并打开。普通点击保持光标定位与编辑能力。
- 轻量 textarea 大文档模式不做内联装饰，但右侧出链仍可导航。

### 6.6 设计参考

Figma Make 窗口被要求保留现有待办原型并新增「待办 / 笔记 / 图谱」切换、三栏笔记工作区、右侧四标签知识面板与力导向图谱。实现时以其信息层级、间距与状态表达为参考，最终颜色与字体全部落到未白本地版现有 Token 与六套皮肤中，不直接粘贴 Figma 的 CSS。

## 7. 数据安全、错误处理与性能

- **写入原子性**：沿用 `atomicWriteText` + 文件锁；更新前扫描磁盘，`baseUpdatedAt` 不匹配抛 `NoteConflictError`。
- **frontmatter 保真**：未知字段原样保留；仅更新保留键与显式补丁键。不得因解析器不支持复杂 YAML 而重排或删除原文。
- **路径安全**：历史文件名白名单、禁止 `..`；标签/属性键拒绝换行/冒号/保留键。
- **性能**：扫描并发保持 8；连接/图谱按需计算，不放进每次 `listMeta` 热路径；`tags/aliases` 在扫描解析时计算，复杂度 O(正文长度)。对 1,000 篇、平均 5KB 的本地笔记，图谱计算目标 <300ms（后续如超阈值再引入增量索引）。
- **错误**：IPC 参数非法给出中文可读错误；MCP 冲突结构化；UI 失败保留草稿并 toast，不静默丢弃。

## 8. 测试策略

1. 纯函数单测：frontmatter 保真/标签/别名（YAML 块列表、行内列表、引号、未知字段、CRLF、代码块内伪标签）；wikilink 解析（alias/heading/block/embed/code 忽略/嵌套标签）；重写；检索语法；图谱布局确定性与 BFS；模糊匹配。
2. NoteVault 集成测试（临时真实目录）：未知 YAML 属性保存后仍在；正文与 YAML 标签合并；打开已有 vault 不产生 `未分类`；连接/反链/未链接提及；重命名更新入链且保留 alias/heading；移动更新显式路径；标签筛选与搜索；历史列出/恢复且当前版本可回退；外部修改 still detected。
3. IPC/MCP 单测与集成：新工具 schema/输出；冲突 JSON；工具面总数/notes 域清单/guide；`platform_info`；`list_notes tag`；`update_note baseUpdatedAt`。
4. 渲染层：如需可对图谱布局/过滤等纯函数测试；组件依赖浏览器 API，重点用真实 Electron 截图做视觉验收。
5. 全量门禁：`npm run typecheck`、`npx vitest run --pool=threads`、`npm run build`、UI 截图（至少纸张日/夜 + 一种其他皮肤，图谱/知识面板/搜索/历史状态）、`npm run dist:local`、安装副本版本校验。

## 9. 迁移与兼容

- 不需要数据迁移脚本。旧笔记无 Weibai 内置 frontmatter 时继续按路径哈希得到稳定 id；下次保存会补全保留键，同时原样保留旧属性。
- `NoteMeta` 新增必填 `tags/aliases`，所有由 NoteVault 产出的对象均带空数组默认；外部文档转换 `externalToNoteRecord` 补 `tags:[],aliases:[],properties:{}`。
- 旧 MCP 调用方：所有原字段保留；`update_note` 不传新参数时行为不变（但仍建议传 `baseUpdatedAt`）。
- 旧 DSH 插件连接新版应用无需改动；新版插件新增能力向后兼容。

## 10. 交付物

- 源码、测试、CSS、IPC、MCP/DSH 更新（限定 `weibai-local/`）。
- 调研报告、本设计文档、实施计划、v0.7.0 发布说明、README 能力/已知限制更新。
- 可安装的本地便携版更新（`%LOCALAPPDATA%\Programs\weibai\未白-portable.exe`）与桌面快捷方式校验。
- GitHub `dwinidk/weibai-local` 同步、v0.7.0 标签与 Release 工作流核验（受网络/凭据实际状态约束时如实记录）。
