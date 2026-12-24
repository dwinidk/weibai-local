# 未白本地版 · Weibai Local

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> 把待办和笔记安静地留在本机，让 AI 在需要时搭把手，把注意力还给你。

未白是一款本地优先的待办与笔记工具。它相信工具应该少打扰、可掌控、数据属于自己：不用登录，不靠推送制造焦虑，重要内容留在自己的电脑里；AI 不是新的负担，而是在你需要时帮忙整理和推进。未白想做的，是帮你把重要的事看清、做完，然后把注意力还给生活。

它同时提供 DeepSeek Harness（DSH）插件和一枚藏在顶栏里的两分钟工位节拍小游戏；桌面应用与 DSH 插件共用同一份本机数据，无需登录，数据保存在本机。

## 主要能力

- **工位一分钟 · EP.06（隐藏小游戏）**：左上角「未白 — 模块」循环到第三模块「锻炼」。本地应用是贴边侧栏的卡片版，DSH 是三区宽版工作台，两端共用同一套会话、动作模型与规则：64px 深色顶栏带独立的「收起卡片」；练习卡上方是坐姿小人、32px 倒计时与当前动作，下方是太鼓式动作轨道和「暂停练习 / ↑提 F / ↓张 J」三键区（DSH 宽版把大号小人放左栏、整幅轨道放右栏、两枚鼓面键在面板底部），段位区/段位轨始终显示。玩法为两键八动作，轨道是左侧判定鼓面 + 向右排开的**水平太鼓式传送带**（120 BPM 节拍线同步左移）：**提 = 原创菊花图标**，外圈光线从外向内聚拢；**张 / 扩张 = 原创太阳图标**，光芒从内向外散开。**短提**（30px 暖珊瑚实心菊花圆片 Don）、**短张**（25px 冷青空心太阳鼓环 Katsu）、**长提**（珊瑚菊花圆头 + 向右按剩余毫秒流尽的长条）、**长张**（冷青空心太阳圆头 + 虚线呼吸长条）、**连拍**（小号菊花 / 太阳交替）、**阶梯提 / 阶梯张**（圆角方形菊花 / 太阳音块 + 三段阶梯长条）、**强提 / 顶峰**（金色大菊花圆片 + 双环爆发）。坐姿小人臀部核心显示当前难度的品牌 Logo（1 级 Grok / 2 级 Claude Code / 3 级 ChatGPT；Claude Code 使用整枚星芒轮廓），动作方向只决定 Logo 颜色（提 = 暖珊瑚、张 = 冷青），臀部、骨盆与核心随八种动作微抬 / 微放，脚掌保持落地；当方块进入靶心且按键同步命中时，靶心会出现白色星芒 + 动作色光核的 220ms 闪光（漏拍、空按与自动结算不闪）。方块按距命中毫秒线性排开、不使用带长文字的大胶囊；长条只占自己的未来时长并在尾部留安全距，已过线方块立即离场，因此不会互相压住；坐姿小人的核心升降、方向箭头、按拍脉冲与命中粒子均按动作类型区分，并尊重减少动效偏好。原有 97 个提拍、两分钟、120 BPM、五段位、老板彩蛋与本机 97 发力上限保留；张（放松到位）只在真正休息点出现，按难度为 17 / 21 / 39 次（旧版 93 次逐拍派生已减掉），参与连击与判定但不占发力次数。右上角难度按钮在 **1 级 Grok / 2 级 Claude Code / 3 级 ChatGPT** 徽标间轮换：1 级只保留短提/长提，2 级加入连拍与阶梯提，3 级八动作齐全且判定窗更紧；用户选择会保存在本机。配色随纸张 / 雾蓝 / 荧石和日夜切换，每个皮肤保留自己的强调色，并用暖珊瑚（提）、冷青（张）、金色（强提）区分动作。默认播放公版古典原创合成编曲《欢乐颂》，可在轨道头切换《命运交响曲》《在山魔王的宫殿里》或无音乐；暂停、收起或切到无音乐即停声，恢复后按当前进度接回。最佳纪录只保存在本机。**老板键**：本地应用运行中按 `Esc`、点顶栏「收起卡片」或点击面板外即可整张收起，游戏在后台继续；36×250 收起磁贴的进度条槽位会换成三颗暖陶土色三点「思考中」标记，提/连拍/阶梯提时聚拢上提、长提时更紧，张/舒展时摊开回落（收 50% 只做半程，老板路过时自动收敛变淡），重新展开即回到当前进度。
- **AI 可读写待办**：任务可没有日期（进入「收集箱」）；「计划做」与「最晚完成」分开，日期既可为全天也可带时刻；支持完成时间、优先级、一层子任务、关联笔记、单次系统提醒与简单重复（完成后生成下一次）。删除先进入「回收站」，可恢复或彻底删除；MCP 提供按语义视图查询、全局搜索、概览、幂等创建、版本冲突提示与回收站恢复。桌面端采用新的四视图待办页：日 / 月 / 收集箱 / 回收站，包含周历与紧凑月历、当日／当月完成进度、日期圆点、实时全局搜索、侧栏内新建／编辑页、底栏操作反馈、限制在卡片内的回收站彻底删除确认；编辑与状态切换带版本校验。返回、取消或按 Esc 不保存，回到列表时恢复滚动位置和入口焦点。计划日/截止日、优先级、提醒、重复等高级字段仍保留在本地数据层与 MCP 接口中。
- **待办与笔记**：文件夹、笔记索引、Markdown 编辑器、专注写作模式与本文目录。笔记文件按文章标题命名（旧版「日期-短编号」文件在打开笔记库时自动迁移；同名自动追加序号，改标题时文件、图片目录与链接同步改名），在系统资源管理器里可以直接按文章名找到文件。
- **未白工作区**：桌面应用与 DSH 插件共用未白的三栏笔记工作区和顶栏交互；桌面端笔记管理窗口是独立可缩放窗口，支持拖动边缘调整大小、双击顶栏最大化/还原，并可在笔记信息栏、底部文件路径或侧栏「笔记位置」旁一键在资源管理器中显示当前文件 / 打开笔记库文件夹。打开独立的笔记管理窗口时，贴边磁贴不会隐藏：外壳会先折回 36×250 磁贴并始终保持 screen-saver 置顶（压在普通笔记窗口上方），应用启动后磁贴始终存在；笔记窗口打开期间点击磁贴仍可展开 / 收起，关闭笔记窗口后恢复此前展开的面板。
- **用未白打开本地 Markdown**：支持从资源管理器接收 `.md` / `.markdown`；笔记库内文件直接打开，库外文件原地编辑并写回原文件，带冲突检测、外部修改监听与图片支持。
- **三套皮肤 · 日 / 夜双模式**：纸张（paper）、雾蓝（mist）、荧石（fluorite）各有白天与黑夜配色，共 6 种组合；待办新界面、笔记、锻炼卡片、磁贴与 DSH 插件共用皮肤语言，并各自保留材质、圆角与强调色。
- **DSH 插件**：左侧栏「未白本地版」入口、右侧栏「未白」页签，以及 19 个待办 / 笔记原生工具。
- **从 GitHub 自动更新**：桌面便携版会在启动后自动检查 [dwinidk/weibai-local](https://github.com/dwinidk/weibai-local) 的 GitHub Releases，并每 6 小时复查一次；发现新版本后在后台下载安装包、校验 SHA-256，下载完成后可查看版本说明并确认重启更新。更新只替换程序本身，不会改动本地待办、笔记与设置。
- **本地与隐私**：数据保存在本机数据目录，不需要登录；桌面应用和 DSH 插件读取同一份数据。

八种提肛动作、动画设计与开源音游调研见 [docs/工位一分钟-提肛动作与音游动画研究.md](docs/工位一分钟-提肛动作与音游动画研究.md)，共享小人动画组件与品牌 Logo 规则见 [docs/工位一分钟-小人动画共享组件与品牌Logo.md](docs/工位一分钟-小人动画共享组件与品牌Logo.md)；本地卡片版布局与实拍验证见 [docs/工位一分钟-本地卡片版界面升级.md](docs/工位一分钟-本地卡片版界面升级.md)；DSH 宽版见 [docs/工位一分钟-DSH锻炼页界面升级.md](docs/工位一分钟-DSH锻炼页界面升级.md)。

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
npm run build        # Electron 构建产物到 out/
npm run dist:local   # 打包，并自动部署安装副本 + 重建 / 校验桌面快捷方式
npm run deploy:local # 不重新打包，只把 release 产物部署到安装位置并修复快捷方式
npm run plugin:pack  # 生成 DSH 插件包
```

产物写入 `release/`：

- 桌面端：`未白-portable.exe`（固定文件名，便于注册文件关联）
- DSH 插件：`weibai-dsh-plugin-0.8.0.tgz`

**本地打包后的安装副本与桌面快捷方式**：`npm run dist:local` 在写完 `release/未白-portable.exe` 后会调用 `scripts/deploy-local.ps1`：先把产物原子替换到稳定路径 `%LOCALAPPDATA%\Programs\weibai\未白-portable.exe`，再创建 / 校验桌面 `未白.lnk` 指向这个稳定路径，并清理指向旧 `未白-<旧版本>-portable.exe` 或 `weibai-local\release\` 的旧快捷方式。因此快捷方式永远不指向会过期的构建目录文件名。

- 请在普通用户终端运行，并先**完全退出未白（含托盘）**；EXE 被占用时替换会失败，但旧安装副本和快捷方式会保持可用，不会留下半截文件。
- 也可以直接双击项目根目录的 `deploy-local.cmd`（或 `release\update-installed.cmd`），它们会自动切换到脚本所在目录，不依赖终端当前路径。
- **Windows CMD 注意**：`cd E:\...` 不会跨盘符切换，必须用 `cd /d E:\deepseek-harness\test1\weibai-local`，或先输入 `E:` 再 `cd ...`；PowerShell 则用 `Set-Location E:\...`。
- **PowerShell 执行策略注意**：如果 `npm run deploy:local` 报「无法加载 npm.ps1，因为在此系统上禁止运行脚本」，不是项目脚本的问题；直接在项目目录运行 `.\deploy-local.cmd`（或双击它），或用 `npm.cmd run deploy:local`。`deploy-local.cmd` 只对本次部署进程使用 `-ExecutionPolicy Bypass`，不会修改系统全局策略。
- 若打包在受限终端 / 自动化环境里进行，安装副本和快捷方式可能无法写入：`release` 产物仍会正常生成并打印提示；之后双击 `release\update-installed.cmd` 或运行 `npm run deploy:local` 即可补上。
- SmartScreen 仍由 Windows 对 EXE 的数字签名与信誉决定，与快捷方式修复是两件事；未签名版本的签名方案见上文 / 项目发布说明。

## 从 GitHub 自动更新

桌面便携版从 [`dwinidk/weibai-local`](https://github.com/dwinidk/weibai-local) 的 GitHub Releases 获取更新，更新源固定在程序内，不读取用户可修改的下载地址：

- **自动检查**：打包版启动约 2.5 秒后检查一次，运行期间每 6 小时检查一次；也可以在「更多 → 检查更新」中手动检查并查看版本说明。
- **后台下载**：发现新版本后自动下载 `Weibai-portable.exe` 到 `%APPDATA%\weibai\updates\`，按发布清单校验文件大小和 SHA-256；下载失败可重试，下次启动会复用已校验的完整缓存，异常退出遗留的未完成分片会自动清理。
- **确认后替换**：下载完成后显示「重启并更新」。未白退出后由独立更新进程把安装目录里的 `未白-portable.exe` 原子替换为新版并重新打开；旧程序备份为 `未白-portable.exe.bak`，替换或启动失败时自动回滚。待办、笔记、设置与 `data\` 目录不受影响。
- **保存草稿**：重启前会先请求笔记窗口把未保存草稿写入磁盘；若存在保存冲突或窗口无响应，会中止重启并提示先处理。
- **查看日志**：更新替换日志位于 `%APPDATA%\weibai\updates\apply-update.log`。
- **适用范围**：应用内自动替换仅支持 Windows 便携版；开发模式、非便携安装或非 Windows 平台只会检查版本并显示 GitHub Releases 链接，需手动下载。

> **从旧版本迁移**：`0.1.0` 及更早版本没有内置更新器，需要手动安装一次 `0.2.0`（运行 `npm run dist:local`，或从 GitHub Releases 下载并放到固定安装位置）。从 `0.2.0` 起即可在应用内接收后续更新。

### 发布新版本（维护者）

> 重要：本工作区的 `origin` 是 Gitee 仓库，推 Gitee 不会触发 GitHub Release，应用内更新也看不到。用户的应用只读取 GitHub 仓库 `dwinidk/weibai-local` 的 Releases。发布时必须同步 GitHub 并核验线上清单。

1. 将 `package.json` 的 `version` 更新为新版本号（例如 `0.4.4`），并在 `docs/releases/v0.4.4.md` 写清本版更新说明。
2. 同步更新 Git 项目介绍（本 README 开头的价值主张）与 GitHub 仓库描述；更新说明和项目介绍都属于发版内容，不能只改代码。
3. 将 `weibai-local/` 的源码同步到 GitHub 仓库 `dwinidk/weibai-local`（根目录对应本目录内容）默认分支 `main`，再创建并推送与 `package.json` 完全一致的版本标签：

   ```powershell
   git tag -a v0.4.4 -m "未白 v0.4.4"
   git push github v0.4.4
   ```

4. GitHub Actions（`.github/workflows/release.yml`）会执行类型检查、测试、便携版打包与发布清单生成，并创建 GitHub Release。标签必须与 `package.json` 版本一致；发布资产为 `Weibai-portable.exe` 与 `latest.json`。
5. 发布后必须核验 `https://github.com/dwinidk/weibai-local/releases/latest` 的版本、说明与 `latest.json` 哈希；只有完成发布的正式 Release 才会被自动更新看到。本地可先运行 `npm run dist:local`、`npm run release:meta` 预演清单。

更新包未做代码签名，Windows SmartScreen 可能按文件声誉提示；更新器只接受 `https://github.com/dwinidk/weibai-local/releases/` 下的发布资产，并在替换前校验 SHA-256。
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

在 DSH 的 **插件 → 添加插件** 中选择 `release/weibai-dsh-plugin-0.8.0.tgz`，或在本目录运行：

```powershell
dsh plugin --profile web add .\release\weibai-dsh-plugin-0.8.0.tgz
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
