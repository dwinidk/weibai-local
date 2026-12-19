# DSH 新版浏览器崩溃排查（2026-12-19）

## 结论

本次检查到的是 **两次 Microsoft Edge Beta 浏览器主进程挂起（crashpad_hang）**，不是未白插件渲染进程的 OOM 或 JS 崩溃。现有证据不能把两次挂起归因于未白插件；不能完全排除系统资源压力等间接因素，但转储中的进程类型、模块与异常码都指向 Edge 浏览器进程自身。

## 证据

Crashpad 报告目录：`%LOCALAPPDATA%\Microsoft\Edge\User Data\Crashpad\reports`

| 项目 | 第一次 | 第二次 |
|---|---|---|
| 报告文件 | `d84fad8d-c338-444c-a8e9-ef21c12dc878.dmp` | `f76a3025-0ff4-4c99-894c-4d912f71cdca.dmp` |
| 本地时间 | 2026-12-19 16:27:16 | 2026-12-19 16:34:58 |
| 进程 PID | 27692 | 15708 |
| Edge 版本 | 160.0.4443.21 | 160.0.4443.27 |
| Crashpad 类型 | `crashpad_hang` | `crashpad_hang` |
| ProcessType | `browser` | `browser` |
| HangSource | `4332ECD07759793F528C51CD013DABF5953B07B9` | 同左 |
| StackHash | `0` | `0` |
| 异常码 | `0x517a7ed` | `0x517a7ed` |
| 异常地址所在模块 | `msedge_elf.dll + 0x1cdb6a` | `msedge_elf.dll + 0x1cf480` |
| 进程创建时间 | 07:57:31 UTC（本地 15:57:31） | 08:30:44 UTC（本地 16:30:44） |

补充旁证：

- `Crashpad\watson_metadata` 中两条记录都明确写着 `crashpad_hang`、`ProcessType=browser`、相同 `HangSource` 与 `StackHash=0`，并分别带有 `process_id=27692`、`process_id=15708`。
- Windows 应用事件日志的 Edge 事件 `[15708:30976:1219/163115.480:INFO:chrome\browser\extensions\extension_garbage_collector.cc:212]` 说明 PID 15708 是浏览器进程，而不是 DSH 标签页的渲染进程。
- 两次转储之间 Edge 从 160.0.4443.21 升级到 160.0.4443.27，但挂起来源哈希和 `StackHash=0` 完全相同，说明触发点跨版本稳定存在。
- 没有发现与未白插件相关的渲染进程崩溃转储或 OOM 记录；转储模块列表与线程结构（75 线程、加载 oneauth/telclient/twinapi 等 Edge 浏览器 UI 模块）也符合浏览器主进程。
- 当时 Edge 同时打开了 10 个标签页，包括多个内容较重的页面；未白工作区只是其中之一（`http://127.0.0.1:3080`）。

## 未白插件的可能性评估

未白 DSH 插件的客户端是运行在标签页渲染进程里的普通 React/DOM/Milkdown 代码，服务端是 DSH webServer 上的本地 HTTP 路由；它没有原生模块、GPU/WebGL 调用或浏览器进程 API，正常情况下不能让 `msedge.exe` 浏览器主进程在 `msedge_elf.dll` 中挂起。

仍可能存在的间接路径是标签页内存/CPU 压力或同步存储卡顿。本次对插件做了取证与加固：

1. 笔记索引、文件夹栏、待办视图改为 `memo`，编辑器每次按键不再协调整页列表。
2. 未保存草稿的 `sessionStorage` 写入由每键同步写改为 350ms 防抖，卸载时只从最新 ref 落一次，并在保存/切换/放弃时清除。
3. `/overview` 刷新加入请求序号守卫，乱序响应直接丢弃；通知与目录收集定时器在卸载时清理。
4. Milkdown 编辑器增加错误边界，局部渲染异常不会让面板整体白屏。
5. 大笔记（本机约 173KB）实测可正常打开；专注模式目录 56 个标题可正常生成、跳转与滚动高亮。

## 如果再次出现

1. 记录崩溃时间、Edge 版本与当时是否正在使用未白；对比 `Crashpad\reports` 是否新增 `ProcessType=browser` 的 `crashpad_hang`。
2. 在 `edge://crashes` 查看/上传崩溃记录；在 `edge://version` 确认是否为 Beta 通道。
3. 用 Edge Stable 打开同一 DSH 会话对照；若只在 Beta 复现，基本可判定为 Edge Beta 自身问题。
4. 若只在打开未白时出现，请记录当前笔记大小、是否含大图、以及任务管理器里对应 DSH 标签页渲染进程的内存曲线，再针对渲染进程排查。
