# 未白本地版 · Weibai Local

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

未白本地版是一个本地优先的待办与笔记桌面应用，同时提供 DeepSeek Harness（DSH）插件和一枚藏在顶栏里的两分钟工位节拍小游戏。桌面应用与 DSH 插件共用同一份本机数据，无需登录，数据保存在本机。

## 主要能力

- **工位一分钟 · EP.06（隐藏小游戏）**：左上角「未白 — 模块」循环到第三模块「锻炼」。本地应用是贴边侧栏的卡片版：64px 深色顶栏带独立的「收起卡片」，上半是深色练习卡（准备态大标题；开始后收成「Tigang / 工位练习」+ 坐姿小人 + 32px 倒计时 + 只含「↑ 收紧 / ↓ 放松」的整幅轨道 + 真正的暂停 / 继续 / 重置），下半是始终显示、承接高窗口余量的浅色五段位区；DSH 插件则是三区宽版工作台：准备态是深色介绍左栏与浅色图纸 / 轨道预览；开始后左栏收成较小的「Tigang · 工位练习」、大号坐姿小人与真正的「暂停练习」，右栏由横向占满的跟拍轨道独占——轨道只放「↑ 收紧 / ↓ 放松」两种动作条，剩余时间与保持状态在上方，固定判定反馈与轻量跟拍键在下方，底部保留完整五段位轴。配色随纸张 / 雾蓝 / 荧石和日夜切换，每个皮肤只用一枚强调色。两端共用同一套会话与规则，都是真实的 2 分钟 / 120 BPM 五段位节拍提拉训练：点按「快收」、按住「提住 / 保持」、跟上「收50% → 拉满!」，第四关还会遇到「老板路过」。全程静音，最佳纪录只保存在本机；本地应用与 DSH 插件共用同一套规则与谱面。**老板键**：本地应用运行中按 `Esc`、点顶栏「收起卡片」或点击面板外即可整张收起，游戏在后台继续；36×250 收起磁贴的进度条槽位会换成三颗暖陶土色三点「思考中」标记，随收紧聚拢上提、放松摊开回落（收 50% 只做半程，老板路过时自动收敛变淡），重新展开即回到当前进度。
- **待办与时间切换**：待办清单与完成进度；「全部 / 按日」范围切换、本周日期条、前一天 / 今天 / 后一天、月历弹层与每日活动点；按日视图会按日期筛选列表，并把快速添加的待办写入所选日期。
- **待办与笔记**：文件夹、笔记索引、Markdown 编辑器、专注写作模式与本文目录。
- **未白工作区**：桌面应用与 DSH 插件共用未白的三栏笔记工作区和顶栏交互。
- **用未白打开本地 Markdown**：支持从资源管理器接收 `.md` / `.markdown`；笔记库内文件直接打开，库外文件原地编辑并写回原文件，带冲突检测、外部修改监听与图片支持。
- **三套皮肤**：纸张（paper）、雾蓝（mist）、荧石（fluorite），支持浅色 / 深色主题。
- **DSH 插件**：左侧栏「未白本地版」入口、右侧栏「未白」页签，以及 16 个待办 / 笔记原生工具。
- **本地与隐私**：数据保存在本机数据目录，不需要登录；桌面应用和 DSH 插件读取同一份数据。

本地卡片版的布局、暂停 / 重置与实拍验证见 [docs/工位一分钟-本地卡片版界面升级.md](docs/工位一分钟-本地卡片版界面升级.md)；DSH 宽版见 [docs/工位一分钟-DSH锻炼页界面升级.md](docs/工位一分钟-DSH锻炼页界面升级.md)。

DSH 插件的详细功能、左侧栏入口实现和限制见 [dsh-plugin/README.md](dsh-plugin/README.md)；关于入口的公开 slot 调研见 [dsh-plugin/docs/SIDEBAR-ENTRY-RESEARCH.md](dsh-plugin/docs/SIDEBAR-ENTRY-RESEARCH.md)。

## 开源与许可证

本项目以 [MIT License](LICENSE) 开源。你可以自由使用、修改、分发和商用，但请保留版权与许可声明。

- 许可证全文：[LICENSE](LICENSE)
- 第三方开源归属与许可：[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)（磁贴三点动画的 `think` 轨道数学改编自 MIT 许可的 [corner-dots](https://github.com/sentacraft/corner-dots)）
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

- 桌面端：`未白-portable.exe`（固定文件名，便于注册文件关联）
- DSH 插件：`weibai-dsh-plugin-0.7.1.tgz`

## 用未白打开本地 Markdown（.md）

桌面端支持从 Windows 资源管理器接收 `.md` / `.markdown` 文件（一次传入多个时只打开第一个）：

- **笔记库内的文件**：直接按路径映射到现有笔记并打开。
- **笔记库外的文件**：以「外部文件」模式原地编辑，保存直接写回原文件；标题来自 frontmatter、正文首个标题或文件名，保存时保留原 frontmatter、BOM 与 CRLF/LF 换行风格。
- **冲突与外部修改**：保存前按修改时间检测冲突；文件被其他程序改动时，未白提示重新加载，不会静默覆盖。
- **图片**：外部文档的相对图片只在原文件所在目录内加载；粘贴/拖入的图片保存在原文件旁的 `<文件名>.assets/` 目录。
- **导入到笔记库**：外部文件横幅中的「导入到笔记库」可把当前内容另存为库内笔记，原文件保持不动。
- **历史版本**：外部文件每次保存前的版本保存在数据目录的 `external-history/<文档 id>/`（最多 20 份）。

### 设为 .md 的默认打开方式

Windows 8 及以上不允许程序静默改写默认应用，因此未白只注册当前用户（HKCU）的 ProgID / OpenWithProgids / Capabilities 候选，最后一步由用户在系统里确认一次：

1. 使用固定文件名的便携版 `release/未白-portable.exe`，放到固定目录（例如 `%LOCALAPPDATA%\Programs\weibai\未白-portable.exe`，与 `data` 同级）。文件名不要带版本号，否则升级后旧的关联路径会失效。
2. 打开未白 → 进入「笔记」管理窗口 → 左下角点击「默认打开 .md」→「未白（点击注册）」。
3. 未白会打开 Windows 的「设置 → 应用 → 默认应用」；在按文件类型选择 `.md` 的分组里选择「未白」。也可以右键任意 `.md` → 打开方式 → 选择其他应用 → 未白 → 始终使用此应用。
4. 如果移动了 `未白-portable.exe` 的位置，重新点击一次「默认打开 .md」刷新注册路径。

> 未白不会写 `UserChoice`，也不会修改 `.md` 的文件类型默认值；如果当前默认应用是别的编辑器，Windows 仍以用户在系统设置里的选择为准。

状态检测兼容新旧 Windows：优先读取 Windows 11 的 `UserChoiceLatest` / `UserChoiceConsumer`，再回退旧版 `UserChoice`，因此升级前遗留在旧键里的历史默认应用不会让未白误报「尚未设为默认」。便携启动器的文件描述为「未白本地版」，在系统默认应用与「打开方式」列表中会显示这个名字。

命令行验证：`.\release\未白-portable.exe "C:\docs\demo.md"`。若未白已在运行，会复用同一实例并切换到该文档。

## 安装 DSH 插件

在 DSH 的 **插件 → 添加插件** 中选择 `release/weibai-dsh-plugin-0.7.1.tgz`，或在本目录运行：

```powershell
dsh plugin --profile web add .\release\weibai-dsh-plugin-0.7.1.tgz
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

- 桌面端与 DSH 插件的笔记保存都会携带 `baseUpdatedAt`；若同一篇笔记已被其他窗口或 EXE 修改，旧稿保存会返回冲突（HTTP 409）并保留未保存草稿，不会静默覆盖，请重新打开笔记后再保存。
- DSH 插件左侧主面板与右侧栏页签共用 `WeibaiPanel`，但不是同一份内存状态；未保存草稿会暂存在当前标签页的 `sessionStorage`。
- 桌面端打包脚本当前只面向 Windows；其他平台的运行与打包尚未验证。
