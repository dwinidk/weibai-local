# 未白本地版 - DSH 插件

把本机未白的待办和笔记能力提供给 DeepSeek Harness，与独立 EXE 共用同一份数据目录。

## 功能

- 16 个原生工具：待办增删改查、状态切换；笔记新建、查询、搜索、正则检索、读取、更新、移动、删除、文件夹。
- DSH 右侧 Sidebar 的「未白」页签：打开后自动进入全屏工作区，退出全屏后也可作为普通侧栏使用。
- 支持未白本地版三套皮肤：纸张（paper）、雾蓝（mist）、荧石（fluorite），并自动默认沿用本地 EXE 在 prefs.json 中保存的皮肤与主题偏好；亦可随时切换。
- 视觉复用未白本地版 tokens（宣纸、松绿、衬线标题、等宽元信息，支持浅色/深色）与云端笔记的三栏工作区结构：导航栏 / 笔记索引 / 编辑工作区，待办页为双栏卡片视图。
- 内置 Milkdown 富文本编辑器：支持标题、粗体、斜体、列表、引用、代码块、任务列表；保留 VS Code 预览复制（HTML/RTF）的格式还原。
- 图片支持：编辑器内粘贴或拖入 PNG/JPG 会自动保存到笔记资源目录，通过受 DSH 认证保护的接口显示，保存时仍写回笔记相对路径。
- 与 EXE 共用的跨进程写锁与文件监听：两个程序同时打开时不会用旧快照互相覆盖。
- 自动识别已安装未白 EXE 的数据目录。

## 构建与打包

在 `weibai-local` 目录运行：

```powershell
npm run plugin:build
npm run plugin:pack
```

产物为 `release/weibai-dsh-plugin-0.6.1.tgz`。

## 安装到 DSH profile

```powershell
dsh plugin --profile web add .\release\weibai-dsh-plugin-0.6.1.tgz
```

安装后若 DSH 已在运行：刷新页面；如果侧栏还没出现「未白」，打开 插件 -> 未白本地版，先关闭再开启一次即可让运行中的 DSH 识别新加入的浏览器端页签。

## 数据目录

优先级：

1. 组合包配置 `config.dataDir`
2. 环境变量 `WEIBAI_DATA_DIR` / `TODO_DATA_DIR`
3. Windows 已安装版未白的数据目录 `%LOCALAPPDATA%\Programs\weibai\data`
4. `%APPDATA%\weibai`（非 Windows 为 `~/.weibai/data`）

需要在 profile 的 `cordis.patch.yml` 指定自定义目录时，追加类似配置：

```yaml
- id: weibai
  name: weibai-dsh-plugin
  config:
    dataDir: D:\my-weibai-data
```

## 设计规范对齐

- 颜色、三套皮肤与日/夜模式取自本地版 notes-ui-spec 1.1.0 的 `--notes-*` / 皮肤 tokens；组件规则不写死颜色。
- 尺寸与排版对齐本地笔记管理器：Sidebar 210px（窄屏 180px）、索引 286px（窄屏 260px）、正文行宽 800px、正文 15px / 行高 2.05、标题 28px、列表与卡片圆角按皮肤区分。
- 面板表面保留三套皮肤的材质差异：纸张 4px 纸纹、雾蓝玻璃渐变与内高光、荧石斜向高光与酸黄强调。
- 遵循通用规范：16px 图标网格、1.4 描边、focus-visible 焦点环、`prefers-reduced-motion` 降级、aria 状态与滚动条规范。

## 说明

- 工具统一使用 `weibai_` 前缀，与云端未白 MCP 的 `mcp__weibai__*` 工具并存。
- 右侧栏已接入 Milkdown 编辑器和图片显示；图片查看器（放大、缩放、相册切换）以及与 EXE 相同的文件夹拖拽管理尚未迁移。
