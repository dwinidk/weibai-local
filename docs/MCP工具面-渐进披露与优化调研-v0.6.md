# 未白本地 MCP · 工具面渐进披露与优化调研（v0.6）

> 结论：未白本体不内置 LLM，接下来的“智能化”主要不在模型侧，而在 **MCP 工具面设计**：让 Harness 里的模型在更少上下文、更少猜测试错的前提下，找得到、看得懂、调得对本地工具。本轮先借鉴未白云端 MCP 的渐进披露机制，并对照行业方案落地第一版。

## 1. 为什么接下来重点是 MCP 工具面

- 未白本身不推理、不规划、不生成；理解用户意图和决定调用的都是 Harness 内的模型。
- 因此模型对我们能力的“体感”取决于三件事：**工具是否容易被发现、描述与 schema 是否清楚、执行结果是否可信可恢复**。
- 待办/笔记的剩余功能（如批量、提醒、重复、项目标签）最终都要通过同一套 MCP 工具暴露；如果不先解决工具面膨胀与上下文成本，每加一个能力都会让模型更慢、更容易选错。

## 2. 参考未白云端 MCP（shortnote-mcp）

云端 MCP 在 `shortnote-mcp` 中已经做过一轮较完整的工具面工程，核心不是“某个新工具”，而是一套分层机制：

1. **常驻热集 + 按需检索**：约 49 个工具时，只常驻 17 个主路径工具 + `platform_info` + `search_tools` + `call_tool`（配置注释约 9.2k 字符 vs 全集约 18k）。
2. **三层用法**：`search_tools(query, detail="brief")` 看目录；`search_tools(names=[...])` 取完整 schema；`call_tool(name, arguments)` 执行。
3. **中文口语检索**：自带 BM25/Regex 对非 ASCII 不友好，因此云端自写中文关键词 + 英文口语 + CJK 二元组 + 域加分的确定性打分，且每个注册工具都有双向契约测试。
4. **能力地图与行为约定**：服务端 `instructions` 写明意图路由、日期/时区、版本冲突、诚实边界；`platform_info` 返回版本、是否分层、常驻清单、能力域与资源索引。
5. **说明按需读**：域口径放 MCP Resources（`weibai://guide/{domain}`），更新日志放 `weibai://changelog`，避免常驻上下文；工具定义统一不生成空壳 `outputSchema`，减少约 5k 字符浪费。
6. **用数据校正热集**：`measure_tool_surface.py` 测量 `tools/list` 字符分解；工具调用计数只记名字/成功/耗时、不记参数内容，供 hot set 调整。

这套设计最值得本地借鉴的是：**工具没有减少，只是不常驻；检索与执行仍走标准 MCP 工具，对任何 MCP 客户端通用。**

## 3. 行业策略调研

| 策略 | 代表 | 做法与价值 | 对未白的取舍 |
| --- | --- | --- | --- |
| 延迟工具定义 / Tool Search | Anthropic Tool Search Tool；OpenAI 等客户端也在探索按需发现工具 | 工具定义不全部塞入模型上下文，由模型按需搜索（BM25/Regex/自定义检索）后再调用；工具多时显著降低首轮上下文并提高选对率 | **已采用**：本地 MCP 默认分层，内置中文/英文确定性检索；不依赖客户端是否支持新特性 |
| 程序化工具调用 / Code Mode | Anthropic Programmatic Tool Calling 等 | 让模型写一小段代码编排多次工具调用，减少往返与中间结果进入上下文 | **保留为下一步**：本地批量工具已减少大部分往返；待 Harness 稳定支持后可让 `list_todos detail=brief` + 批处理配合 |
| 分层指令 / Skills 式按需加载 | MCP Resources + 客户端 Skills 机制 | 第一层只给名称与一句话；需要时再读完整指南/参考文件 | **已采用**：`instructions` 只放稳定约定；`weibai://guide/todos`、`notes`、`toolface` 按需读 |
| MCP 原生能力完善 | MCP 2025-11-25 Tools 规范 | `tools/list_changed`、tool annotations（只读/破坏性/幂等/开放世界）、`structuredContent` + `outputSchema`、资源链接等 | **部分采用**：补全 annotations（全部本地工具 `openWorldHint:false`），使用 resources、instructions；结构化输出待评估 |
| Gateway / 聚合层过滤 | FastMCP search transform、MCP Gateway 类方案 | 网关聚合大量 MCP 服务，按会话/域筛选暴露工具 | **不引入外部网关**：本地单机、离线优先，直接把轻量等价能力内置到本地 MCP 进程 |

参考链接：
- Anthropic Tool Search Tool：https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Anthropic Programmatic Tool Calling：https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
- MCP Specification 2025-11-25 · Tools：https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- FastMCP：https://github.com/jlowin/fastmcp
- 未白云端参考实现：本工作区 `shortnote-mcp/server.py` 的 `HOT_TOOLS` / `WeibaiSearchTransform` / `_LAZY_INSTRUCTIONS` / `platform_info` / Resources 与 `scripts/verify/measure_tool_surface.py`、`layered_flow_smoke.py`。

## 4. 本次本地 MCP 落地（v0.6.0）

### 4.1 分层工具面

- 完整业务目录：11 个待办工具 + 11 个笔记工具 + `platform_info` = **23 个目录工具**；原 22 个工具名称、参数与行为全部保留。
- 常驻热集（直接出现在 `tools/list`）：`get_todo_overview`、`list_todos`、`get_todo`、`create_todo`、`update_todo`、`set_status`、`list_notes`、`search_notes`、`read_note`、`create_note`、`update_note`、`platform_info` + 元工具 `search_tools`、`call_tool`。
- 非常驻（11 个，仍在进程内注册并可调用）：`delete_todo`、`restore_todo`、3 个 `batch_*_todos`、`list_note_books`、`list_note_folders`、`grep_notes`、`move_note`、`delete_note`、`create_note_folder`。
- 新增 `search_tools`：支持 `query`（中/英文口语）、`names`（精确取 schema）、`domain`（todos/notes/platform，也认中文别名）、`detail="brief"|"full"`；已常驻命中放 `already_visible`，未知名字放 `unknown_names`，零命中明确提示不要臆造。
- 新增 `call_tool`：按真实工具的 Zod input schema 再次校验参数后执行；未知工具、参数错误、执行异常均返回结构化错误与下一步提示，不静默重试、不伪造成功。
- 新增 `platform_info`：返回版本、`embedded_llm:false`、`lazy_mode`、`total_tools`、`always_visible`、能力域工具清单、域摘要与资源索引。
- 默认开启分层；显式 `MCP_LAZY_TOOLS=off` 可回到全部 23 个工具一次下发的兼容模式。

### 4.2 服务端 instructions 与 Resources

- `instructions`（随 initialize 下发）写明：未白不内置/不调用大模型；先调 `get_todo_overview` 同时取当前时间/时区与全局计数；`scheduledFor` 与 `dueAt` 语义；本地全天 vs 带时区 ISO；单次提醒只在桌面运行时触发；重复只支持简单周期；`expectedVersion` 冲突处理；批量逐项结果；诚实汇报边界。
- 新增 3 个按需资源：`weibai://guide/todos`、`weibai://guide/notes`、`weibai://guide/toolface`；含字段语义、接口示例、并发/批量规则与分层用法，不占 `tools/list` 上下文。

### 4.3 工具注解与上下文友好的返回

- 全部工具补齐 MCP annotations：只读工具 `readOnlyHint:true`，删除类 `destructiveHint:true`，所有工具 `openWorldHint:false`（纯本机数据，不访问外部世界）。
- `list_todos` 新增 `detail="brief"`：只返回 id/标题/状态/优先级/日期字段/关联/版本等调度必需字段与 `attachmentCount`，省略 description、attachments 数组与时间戳；默认仍为 `full`，向后兼容。
- 成功响应统一带 `ok:true`（原字段全部保留，仅新增字段）；冲突错误带 `ok:false` 与 `latest`；`call_tool` 代理也标注 `openWorldHint:false`，与全部本地业务工具一致。
- `get_todo_overview` 描述明确为“时钟 + 全局概览入口”，让 Harness 用一次调用完成时间锚定与分诊。

## 5. 实测上下文收益

以完整安装（含笔记能力）启动本地 MCP 服务，客户端真实 `initialize` + `tools/list` + `listResources` 测得：

| 模式 | 常驻工具数 | `tools/list` JSON 字符 | 其中描述 / inputSchema | instructions 字符 | 工具面 + instructions 合计 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 扁平面（`MCP_LAZY_TOOLS=off`） | 23 | 17,399 | 1,487 / 10,908 | 1,556 | 18,955 |
| 分层默认（常驻 14） | 14 | 11,543 | 1,275 / 7,311 | 1,756 | 13,299 |

- `tools/list` 载荷减少 **5,856 字符（约 −33.7%）**；即使把新增的 instructions 也算入常驻上下文，仍减少 **5,656 字符（约 −29.8%）**。
- 另外按需内容不常驻：`platform_info` 约 1.7k 字符、3 条 guide 正文、其余 11 个工具 schema 只在搜索命中或按域浏览时进入上下文。
- 这是字符数而非精确 token；不同客户端的分词器不同，但量级和比例可直接作为回归基线。

## 6. “不内置 LLM，但依然更聪明”靠什么

1. **更好的发现性**：能力地图 + 中英文意图关键词 + 域加权 + 确定性排序，减少模型“记不住工具名/找不到工具”的失败；每个工具的关键词都有双向契约测试。
2. **更少犯语义错误**：instructions 与 guide 把日期、时区、计划日/截止日、提醒触发条件、重复生成规则写清楚，并由服务端 Zod schema 强校验。
3. **更省上下文**：渐进披露 + `detail=brief` + 资源按需读，把上下文留给用户目标与模型推理，而不是工具说明书。
4. **更少往返与更少算术**：`get_todo_overview` 一次拿时钟和分诊计数；批量创建/更新/删除减少多轮调用；`expectedVersion`、`latest`、幂等键减少冲突重试成本。
5. **可恢复、诚实**：结构化错误与下一步提示、部分成功逐项结果、资源里的使用口径；模型不必猜“到底保存成功没有”。

## 7. 仍未做 / 下一步

1. **DSH 插件原生工具面**：目前仍是 22 个原生工具平铺（未走 MCP 的 14 个常驻分层）；若 Harness 原生插件上下文也紧张，下一轮可在 `dsh-plugin` 复用同一 hot set + `weibai_search_tools` / `weibai_call_tool` 包装。
2. **真实调用频次校正 HOT_TOOLS**：本轮按主路径选定热集；后续可加只记工具名/耗时/成功率的本地统计（不记参数内容）来校正。
3. **结构化输出**：评估为关键只读工具增加 `structuredContent` + `outputSchema` 的收益/成本；当前沿用云端经验，不输出空壳 outputSchema。
4. **MCP Prompts / 程序化调用**：当前用 instructions + resources 已覆盖路由与口径；等 Harness 稳定支持程序化工具调用后，可把多步编排（先概览再批量改期等）做成更省上下文的调用路径。
5. **剩余确定性能力**：多提醒/贪睡、重复系列级操作、项目/标签等仍需数据模型与 UI 确认后再加 MCP 工具；新增时只需登记域与关键词，不再把全部 schema 常驻上下文。
