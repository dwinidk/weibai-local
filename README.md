# 未白本地版 · Weibai Local

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

未白本地版是一个本地优先的待办与笔记桌面应用，同时提供 DeepSeek Harness（DSH）插件。桌面应用与 DSH 插件共用同一份本机数据，无需登录，数据保存在本机。

## 主要能力

- **待办与时间切换**：待办清单与完成进度；「全部 / 按日」范围切换、本周日期条、前一天 / 今天 / 后一天、月历弹层与每日活动点；按日视图会按日期筛选列表，并把快速添加的待办写入所选日期。
- **待办与笔记**：文件夹、笔记索引、Markdown 编辑器、专注写作模式与本文目录。
- **未白工作区**：桌面应用与 DSH 插件共用未白的三栏笔记工作区和顶栏交互。
- **三套皮肤**：纸张（paper）、雾蓝（mist）、荧石（fluorite），支持浅色 / 深色主题。
- **DSH 插件**：左侧栏「未白本地版」入口、右侧栏「未白」页签，以及 16 个待办 / 笔记原生工具。
- **本地与隐私**：数据保存在本机数据目录，不需要登录；桌面应用和 DSH 插件读取同一份数据。

DSH 插件的详细功能、左侧栏入口实现和限制见 [dsh-plugin/README.md](dsh-plugin/README.md)；关于入口的公开 slot 调研见 [dsh-plugin/docs/SIDEBAR-ENTRY-RESEARCH.md](dsh-plugin/docs/SIDEBAR-ENTRY-RESEARCH.md)。

## 开源与许可证

本项目以 [MIT License](LICENSE) 开源。你可以自由使用、修改、分发和商用，但请保留版权与许可声明。

- 许可证全文：[LICENSE](LICENSE)
- 贡献指南：[CONTRIBUTING.md](CONTRIBUTING.md)
- 安全策略：[SECURITY.md](SECURITY.md)

## 安全与隐私

- 本仓库不包含 API Key、访问令牌、密码、Cookie、私钥或用户本地数据。
- 本地数据目录不会提交到 Git；发布前请检查 `git status` 与待提交文件，避免误提交 `.env`、密钥或笔记内容。
- 桌面端 MCP 服务仅监听 `127.0.0.1` 并使用随机本机密钥，请勿把密钥粘贴到公开 Issue。
- 如发现安全问题，请按 [SECURITY.md](SECURITY.md) 私下报告，不要在公开 Issue 中披露细节。

## 开发

需要 Node.js 20+。桌面端打包脚本当前面向 Windows。

```powershell
npm install
npm run dev        # 启动 Electron 开发窗口
npm test           # 运行 Vitest
npm run typecheck  # TypeScript 检查
```

## 构建与打包

```powershell
npm run build       # Electron 构建产物到 out/
npm run dist:local  # 生成本地可用的便携版 EXE
npm run plugin:pack # 生成 DSH 插件包
```

产物写入 `release/`：

- 桌面端：`未白-0.1.0-portable.exe`
- DSH 插件：`weibai-dsh-plugin-0.6.4.tgz`

## 安装 DSH 插件

在 DSH 的 **插件 → 添加插件** 中选择 `release/weibai-dsh-plugin-0.6.4.tgz`，或在本目录运行：

```powershell
dsh plugin --profile web add .\release\weibai-dsh-plugin-0.6.4.tgz
```

安装完成后，左侧栏的 **未白本地版** 入口即可打开未白工作区。插件兼容 DSH `>=0.3.0-rc.1 <0.4.0`。

## 数据目录

插件与桌面端会自动识别同一份数据目录，优先级如下：

1. DSH 插件配置 `config.dataDir`
2. 环境变量 `WEIBAI_DATA_DIR` / `TODO_DATA_DIR`
3. 已安装版未白：`%LOCALAPPDATA%\Programs\weibai\data`
4. 其他平台 / 回退位置：`%APPDATA%\weibai\data`（非 Windows 为 `~/.weibai/data`）

本地数据目录不会被提交到 Git。重新构建或清除缓存之前，请先备份笔记与待办。

## 目录结构

| 路径 | 作用 |
| --- | --- |
| `src/` | Electron 主进程、渲染层与本地核心逻辑 |
| `dsh-plugin/` | DeepSeek Harness 插件源码、说明、测试与文档 |
| `scripts/` | 桌面端与插件构建脚本 |
| `bin/` | 本地 MCP stdio 入口 |
| `build/` | 应用图标与打包资源 |

## 参与贡献

欢迎提交 Issue 与 Pull Request。开始前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)，并确保提交内容不包含凭据、个人绝对路径或真实用户数据。

## 已知限制

- Web 笔记保存目前不发送 `baseUpdatedAt`；如果 DSH 与桌面端或其他窗口同时编辑同一篇笔记，后保存的旧稿可能覆盖新内容。请避免并发编辑同一篇。
- DSH 插件左侧主面板与右侧栏页签共用 `WeibaiPanel`，但不是同一份内存状态；未保存草稿会暂存在当前标签页的 `sessionStorage`。
- 桌面端打包脚本当前只面向 Windows；其他平台的运行与打包尚未验证。
