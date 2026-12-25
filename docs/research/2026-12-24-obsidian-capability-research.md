# 未白本地版 · 同类产品能力调研（Obsidian 专项）

> 调研日期：2026-12-24 / 2026-12-25（Asia/Shanghai）
> 调研对象：Obsidian 1.13.x（本机安装版 + 官方 Help 文档）、Logseq、Joplin、SiYuan、Anytype、Todoist、TickTick。
> 目的：为未白本地版 v0.7 的“本地知识工作区”迭代识别应参考、应具备、应暂缓与不应照搬的能力。

## 1. 结论摘要

1. 未白本地版已经具备本地优先、纯 Markdown、文件夹、富文本/源码编辑、大纲、专注模式、外部 `.md` 打开、图片、冲突检测与自动更新等基础，方向与 Obsidian 的“文件归用户所有”一致。
2. 与 Obsidian 的最大差距不在编辑器，而在**知识连接层**：反向链接 / 出链、可解析的 `[[内部链接]]`、标签与 YAML Properties、全文检索操作符、关系图谱、历史快照恢复入口，以及这些信息对 AI 的 MCP 暴露。
3. 调研同时发现一个必须先修的数据兼容问题：当前 `NoteVault` 会把笔记 frontmatter 中除内置字段外的 `tags`、`aliases` 等自定义属性在保存时重写丢失。对 Obsidian 用户而言这是不可接受的；v0.7 应先改为“完整保留并结构化解析 YAML 属性”，再谈能力扩展。
4. 应采取“**渐进增强的本地知识层**”，而不是一次复制 Obsidian 全部功能：首批做链接、属性、搜索、图谱、历史恢复、MCP 知识接口；Canvas / Bases / 插件市场 / 云同步作为后续评估，不进入本迭代。
5. 待办能力上，Todoist / TickTick 的快速收集、自然语言日期、灵活视图、多提醒是已知方向；未白 v0.5 第一批已覆盖高级字段、智能视图和筛选，第二批（多提醒/系列重复/快捷收集/多选/拖拽）保留为后续里程碑，不与本轮知识层混杂。

## 2. Obsidian 能力地图（官方文档口径）

| 能力域 | Obsidian 实际能力 | 对未白的参考价值 | v0.7 处置 |
|---|---|---|---|
| 本地存储 | 一个文件夹即 vault；Markdown 纯文本；`​.obsidian` 存 vault 设置；外部编辑器改动自动刷新；可用 Git/网盘同步；支持打开 vault 外单文件 | 未白已采用同构思路（本地 Markdown + `.weibai` 元数据 + 外部文件编辑），应继续保证“离开未白仍可读” | 保持并修复互操作细节 |
| 内部链接 | `[[笔记]]`、`[[笔记.md]]`、`[[路径/笔记]]`、`[[笔记#标题]]`、`[[笔记#^块]]`、`[[目标|别名]]`；`![[...]]` 嵌入；重命名文件时自动更新全库链接；不存在的链接可创建新笔记 | 知识网络的核心入口；比普通文件夹更贴近“第二大脑” | **必做**：解析、解析目标、点击打开/创建、重命名回写 |
| 反向链接/出链 | Backlinks 面板分 Linked mentions / Unlinked mentions；Outgoing links 显示本文出链、未解析链接、未链接提及；可显示上下文 | 让笔记从孤立文档变成可回溯网络，也便于 AI 找上下文 | **必做**：`getNoteConnections` 数据层 + 右侧知识面板 |
| 图谱 | Global / Local Graph；节点大小与引用数相关；可过滤搜索、标签、附件、孤立笔记；可缩放、拖动、点击打开；有分组颜色和力参数 | 提供全局结构感；对 50–300 篇本地笔记足够实用 | **必做首版**：全局/局部、搜索、孤立节点开关、缩放平移、点击打开 |
| 标签 | 正文 `#tag` 与 YAML `tags` 均可；标签可嵌套 `#a/b`；大小写不敏感；至少含一个非数字字符；Tags view 汇总计数；`tag:` 搜索会包含子标签 | 低成本组织跨文件夹主题；未白已有文件夹，缺跨切面维度 | **必做**：YAML + 正文标签解析、计数、筛选、搜索 |
| Properties | YAML frontmatter 键值；类型包括 Text/List/Number/Checkbox/Date/Date & time/Tags；可查询、模板合并、重命名；`tags/aliases/cssclasses` 为常见默认键 | 让笔记可被结构化检索，也是 Bases/模板的基础 | **必做基础**：保留原 YAML、解析类型、读取/展示；编辑能力至少覆盖标签/属性安全更新 |
| 全文搜索 | 多词 AND、`OR`、`-` 排除、引号短语、括号；`file:`/`path:`/`tag:`/`line:`/`section:`/`block:` 等操作符；属性搜索；大小写/正则/排序 | 当前未白 UI 只搜标题/摘要/文件夹，MCP 仅简单分词；需要可预测的本地查询 | **必做子集**：全文、引号短语、`-` 排除、`tag:`、`path:`/`folder:`、`title:`、`has:link` |
| 快速切换/命令面板 | `Ctrl+O` 模糊查找标题/别名，无匹配回车新建；`Ctrl+P` 模糊执行命令并记住最近使用 | 键盘效率是重度笔记用户的核心体验 | **P1 后续**：本轮先完成搜索/筛选；Ctrl+O 可在 v0.8 做 |
| 日记/模板 | Daily notes 按日期规则建笔记；Templates 支持 `{{title}}`、`{{date}}`、`{{time}}` 与自定义格式，插入时合并属性 | 与未白的日期待办天然互补 | **P1 后续**：本轮记录设计，不混入首批 |
| 历史恢复 | File recovery 自动保存完整快照，可查看、对比、恢复；默认保留 7 天 | 未白 `NoteVault` 已在 `.weibai/history/<id>/` 保存最近 20 份但**没有入口** | **必做**：历史列表 + 恢复（当前版本也会先入历史，可回退） |
| Canvas / Bases | Canvas 用开放 JSON Canvas 做无限画布；Bases 用 `.base` 文件把属性做成表格/列表/卡片/看板/地图视图 | 很强但数据模型和交互量都大，会稀释本轮知识连接主线 | **暂缓**：先在调研与架构中预留属性读取能力 |
| 插件/主题/工作区 | 社区插件、主题、CSS snippets、快捷键、保存工作区布局 | 未白已有多皮肤与 DSH 插件，但开放插件体系与安全成本高 | **不照搬**；保持内置能力可控、皮肤 token 化 |
| 同步/发布/剪藏 | Sync（E2EE 商业服务）、Publish、Web Clipper、网页查看器 | 涉及账号、云服务、浏览器扩展，与未白“本地优先、无需登录”定位不同 | **不做**；继续本地文件可被用户自行同步 |

### 2.1 关键官方依据

- Obsidian Help · Internal links / Backlinks / Outgoing links：`https://help.obsidian.md/linking-notes-and-files/internal-links`、`https://help.obsidian.md/plugins/backlinks`、`https://help.obsidian.md/plugins/outgoing-links`（官方文档源：`github.com/obsidianmd/obsidian-help`）。
- Obsidian Help · Tags / Properties / Graph view / Search：`https://help.obsidian.md/editing-and-formatting/tags`、`https://help.obsidian.md/editing-and-formatting/properties`、`https://help.obsidian.md/plugins/graph-view`、`https://help.obsidian.md/plugins/search`。
- Obsidian Help · How Obsidian stores data / Manage notes / File recovery / Quick switcher / Daily notes / Templates / Canvas / Bases：`https://help.obsidian.md/files-and-folders/how-obsidian-stores-data`、`https://help.obsidian.md/plugins/file-recovery`、`https://help.obsidian.md/plugins/canvas`、`https://help.obsidian.md/bases`。
- Obsidian 官网：`https://obsidian.md/`（定位：free, flexible, private thoughts；本地 Markdown）。

## 3. 相邻产品补充观察

| 产品 | 官方定位/代表能力 | 对未白的启发 |
|---|---|---|
| Logseq | 隐私优先、开源知识管理；Markdown/Org 大纲、块引用、PDF 批注、任务管理、插件主题生态 | 块级引用/大纲很适合思考，但未白正文是文档式 Markdown，本轮不做块 ID；保留“上下文引用”思路用于反链摘录 |
| Joplin | 开源笔记；Markdown/富文本、Web Clipper、插件/主题、E2EE 同步、开放格式 | 说明“本地优先 + 可扩展导入/剪藏”是成熟路线；未白已有系统剪贴板/图片粘贴，本轮不新增浏览器扩展 |
| SiYuan | 开源本地优先；Markdown、块级双向链接、提及、PDF 标注、数据库、闪卡、可选 E2EE 同步 | 再次验证双向链接/提及/结构化属性是本地笔记的核心；数据库/闪卡暂缓 |
| Anytype | 本地加密、离线优先、对象/关系、图谱与数据库视图、模版 | “图谱 + 对象关系”有长期价值，但其对象模型与未白文件模型差异大，不照搬 |
| Todoist | 快速捕获、自然语言提醒、项目/标签/筛选、多视图（列表/日历/看板） | 未白待办下一步应补快速收集、自然语言日期和多提醒；本轮只保留待办第二批计划 |
| TickTick | 快速添加、多端、日历多视图、重复/提醒、习惯 | 与未白“待办 + 日历”接近；提示重复任务系列化与提醒渠道仍需后续补齐 |

官方来源：`https://logseq.com/` 与 `https://github.com/logseq/logseq`；`https://joplinapp.org/`；`https://b3log.org/siyuan/en/`；`https://anytype.io/`；`https://www.todoist.com/features`；`https://www.ticktick.com/features`。

## 4. 未白本地版现状与差距（v0.6.0 基线）

### 已有优势

- 本地优先：Electron + React + TypeScript，数据在 `%LOCALAPPDATA%\Programs\weibai\data`；无账号、无模型调用。
- 笔记：纯 Markdown、标题即文件名、文件夹树、 Milkdown 富文本/轻量源码双模式、大纲、专注写作、图片资源、回收站、外部 `.md` 原地编辑、冲突检测、最多 20 份历史快照写入、可选任意 vault 目录。
- 待办：四视图、高级字段、附件、智能视图、筛选排序、提醒服务、重复任务、撤回站、MCP/DSH 工具面渐进披露。
- MCP：23 个目录工具，默认 12 个热工具 + 2 个元工具，带 `platform_info` 与指南资源。

### 已确认的缺口与问题

1. **P0 数据兼容缺陷**：`parseNote` 虽识别 `tags/aliases` 等键，但 `NoteRecord` 不保存这些属性；`renderNote` 每次保存只重写 `id/title/created/updated`，其余 YAML 属性会静默丢失。仅有 `cssclasses` 等未知键的 frontmatter 甚至不会被识别为 frontmatter。
2. **P0 外部 vault 副作用**：`openRoot` 无条件创建 `未分类/`，用户把现有 Obsidian vault 设为笔记库时会多出一个空目录。
3. **P1 无链接语义**：正文 `[[...]]` 只是纯文本，无解析、出链、反链、未链接提及或重命名联动。
4. **P1 无标签/属性消费面**：没有标签计数与筛选、属性展示；MCP 的 `list_notes/search_notes/read_note` 不返回标签/别名/属性。
5. **P1 搜索能力弱**：桌面笔记列表只过滤 `title/excerpt/folder/file` 不搜索正文；无 `tag:`/`path:`/短语/排除操作符。
6. **P1 历史不可达**：快照已经写入磁盘，但 IPC/UI/MCP 都无法查看或恢复。
7. **P2 图谱缺失**：没有全局/局部知识关系视图。
8. **P2 知识入口少**：缺少快速切换、模板/日记；待办第二批尚未实现。

## 5. 取舍建议：未白应该“参考并具备”什么

### 5.1 v0.7 必做（本轮范围）

- **Obsidian 兼容的 Markdown 元数据层**：frontmatter 原样保留未知属性；解析 Text / Number / Checkbox / Date 文本 / List；正文标签与 YAML 标签合并；解析 aliases。
- **双向链接**：解析 `[[目标#标题|别名]]` 与 `![[嵌入]]`，按路径/标题/文件名/别名解析；输出出链、反链上下文、未链接提及；标题重命名后自动更新全库指向它的 wikilink。
- **标签与属性 UI**：侧栏标签计数与筛选；右侧知识面板显示属性；列表/搜索揭示标签；对未解析链接提供“创建并打开”。
- **全文搜索操作符**：正文全文、短语、`-` 排除、`tag:`（含子标签）、`path:`/`folder:`、`title:`；桌面搜索与 MCP 共用同一解析器。
- **知识图谱**：全库/局部、节点大小按反链数、搜索过滤、孤立节点开关、缩放/平移、点击打开。
- **历史快照入口**：列出快照、恢复旧版；恢复前自动把当前版保存为新快照，可再次回退。
- **MCP 知识接口**：新增标签面板、链接/反链查询、全库/局部图谱查询；列表/读取/搜索返回 tags/aliases/properties；更新支持 `baseUpdatedAt` 冲突保护。
- **缺陷修复**：frontmatter 数据丢失、空 `未分类` 副作用、历史不可达、搜索与 MCP 元数据不一致。

### 5.2 明确暂缓（写入后续路线，不在本轮硬塞）

- Canvas 无限画布、Bases 数据库视图、块级引用/块 ID、PDF 标注：工作量大且需要新数据模型。
- 社区插件市场/主题商店/任意脚本执行：破坏安全边界。
- 云同步、账号、发布站点、Web Clipper：偏离本地优先与无需登录定位。
- 待办第二批：多提醒/贪睡/错过通知、重复系列级编辑、全局快速收集、多选批量、拖拽改期。
- 快速切换、命令面板、日记模板：在知识层落地后作为 v0.8 的高性价比体验层。

## 6. 对未白产品定位的校准

未白本地版不是“另一个 Obsidian”：它不追求插件生态或出版平台，而是把**本地待办 + 本地 Markdown 笔记 + 给 Harness 的确定性 MCP 工具**做成一个安静的个人工作台。Obsidian 给我们的关键启示是：文件归用户所有只是底线，真正让笔记产生复利的是**可解析的连接、可迁移的元数据、可追溯的历史，以及让 AI 能按结构查询而不是盲目读全文**。v0.7 围绕这四条展开。
