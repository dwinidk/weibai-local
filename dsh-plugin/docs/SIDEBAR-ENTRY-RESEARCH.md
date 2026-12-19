# DSH 左侧栏入口：开源插件调研

调研日期：2026-12-19。运行环境：DSH `0.3.0-rc.1`（Web profile）。

这份调研用于给**未白本地版** DSH 插件选择一个可靠的左侧栏入口。依据分两层：一是**当前安装的**官方包源码与实时 Client Slot 目录；二是公开 GitHub 仓库的默认分支。社区仓库的观点只代表其作者当时的实现，不当作 DSH 的稳定契约。

## 一句话结论

在 DSH 里给插件加一个**左侧栏常驻入口**，最干净的做法不是改 DOM，而是同时注册一对同名的 slot：

1. `sidebar.panellist`（`list`，root）提供入口的图标；
2. `main`（`keyed`，root）提供点击后显示的整页内容。

前者写 `id`，后者写 `key`，两者**必须严格相同**。侧栏行本身、标签、选中态、折叠窄轨、键盘焦点和“取消固定”都归宿主管；插件不需要也不能自己造一个侧栏按钮。

若还需要行尾数量，用同 `id` 的 `sidebar.panellist.trailing`；若要给宿主“更多”菜单加操作，用 `sidebar.panellist.actions`。普通内容插件不应接管整个 `sidebar`。

## 1. 官方插件怎么写的

### 1.1 自动化任务：最完整、最直接的可借鉴实现

`@deepseek-ai/dsh-client-ui-schedule` 注册 `PANEL_ID = 'schedules'`：

- `main`：`key: PANEL_ID`，页面组件 `TaskManagerPage`；
- `sidebar.panellist`：`id: PANEL_ID`、`order: 10`、`locale: MANAGER_NS`、`label: () => t('panel')`；
- 两处都在 `ctx.slots.inject(...)` 中注册，入口和页面分离。

它的 `TaskManagerIcon` 极简，只把宿主给的大小交给图标，且返回的是**直接的图标子节点**，不是额外包一层 `div`：

```tsx
export function TaskManagerIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return <IconClockOutlineRegular size={size} />
}
```

源码注释还专门说明：不要给图标包 inline wrapper，否则行内基线会被撑开。这种对宿主布局的尊重，比图标本身画什么更重要。

参考：

- [schedule 的注册与标签](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-schedule/src/client/index.ts)
- [TaskManagerIcon](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-schedule/src/client/TaskManagerIcon.tsx)

### 1.2 插件管理器：`main` 可以拥有子 slot

`@deepseek-ai/dsh-client-ui-plugin-manager` 的 `PANEL_ID = 'plugins'`：

- 在 `main` 注册一个较大的 `PluginManagerPage`，并在注册选项的 `children` 里声明 `plugins.tab`、`plugins.detail.*` 等子 slot；
- 在 `sidebar.panellist` 用 `id: 'plugins'`、`order: 0` 注册 `PluginsPanelIcon`；
- 页面内部和外部打开都走 `ctx.layout.selectPanel(PANEL_ID)`。

这里值得借鉴的是**入口只负责导航**：真正的页面能力和子扩展都在 `main` 的页面组件与它自己的子 slot 里，侧栏入口不持有业务状态。`plugins` 是宿主的保留入口（始终固定），普通插件应使用自己的新 id，例如本插件的 `weibai`。

参考：

- [plugin manager 的 main 与侧栏注册](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-plugin-manager/src/client/index.ts)
- [PluginsPanelIcon](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-plugin-manager/src/client/PluginsPanelIcon.tsx)

### 1.3 代码评审：入口加数量，且数量必须同 id

实验性插件 `@deepseek-ai/dsh-experimental-client-ui-forge` 用 `REVIEW_PANEL = 'forge-review'`：

- `main` 的 `key` 是 `forge-review`；
- `sidebar.panellist` 的 `id` 是 `forge-review`，`order: 20`，`label` 是随语言变化的 thunk；
- 再给 `sidebar.panellist.trailing` 注册一个 `id` 相同的计数组件（`ReviewNavCount`）。

`trailing` 拿到 `wide` 与 `active` 两个 owner prop，只放**不可交互**的附加内容。DSH 的侧栏宿主会在悬停/聚焦时把行尾让位给“取消固定”，所以不要在这里放按钮。没有挂载到任何行上的 trailing 不会显示。

参考：

- [forge review 的挂载与计数注册](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/experimental/client-ui-forge/src/client/review-page/review-mount.ts)
- [ReviewNavIcon / ReviewNavCount](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/experimental/client-ui-forge/src/client/review-page/ReviewNav.tsx)

### 1.4 官方契约规定了什么

`sidebar.panellist` 的实时目录（本次通过 `cordis_inspect` 的 `Slots.listSubTree` 读取）给出的要点：

- 注册字段：`id`（必填）、`order`（可选，升序）、`label`（字符串或每次投影时调用的 thunk）、`locale`；
- owner props：`{ size, active }`；图标应只使用这两个值来决定绘制；
- 同一 id 寻址 `main` 的同名 key；选不存在的 main 条目会抛错并保留当前选中态；
- 侧栏负责按钮、可访问名称、选中态和布局。

宿主中实际的 panel 列表在未修改时只有 `plugins`（0）和 `schedules`（10）；未白本地版装好后实时列出 `weibai`（30），`main` 中也出现同名 `weibai` 的 occupant，确认没有碰运气。

参考：

- [ui-sidebar README：全局面板入口](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-sidebar/README.zh.md)
- [ui-sidebar 的 slot 契约](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-sidebar/src/client/contract/slots.ts)

## 2. 社区里的几种做法

### 2.1 CueFlow：第三方插件的好起点

[Hope-Phenom/dsh-plugin-cueflow](https://github.com/Hope-Phenom/dsh-plugin-cueflow) 是一个节点式工作流编排面板。入口代码短而清楚：

```js
ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
  name: 'sidebar.panellist', id: 'cueflow', order: 60,
  label: () => t('nav'),
}, CueFlowIcon))

ctx.slots.inject('main', () => ctx.slots.register({
  name: 'main', key: 'cueflow', locale: NS,
}, CueFlowPanel))
```

同一段代码还展示了几个可靠习惯：

- `inject = ['slots', 'locale']`，不依赖某个客户端的私有对象；
- `ctx.effect(() => ctx.locale.register(NS, { zh, en }))` 注册自己的文案；
- `ctx.locale.bind(NS)` 得到读取当前语言的 `t`，侧栏 `label` 是 thunk，切语言会重新取值；
- 浏览器半边是 `window.__ModuleLoader__.load({ id, factory(require) { ... } })`，React 由 `require('react')` 取得。

它的调研文档也明确把 `sidebar.panellist` / `main` 称为公开契约，并拒绝把 DOM 锚点作为主方案。对新插件来说，这是最值得直接照抄的**结构**。

参考：

- [CueFlow 的 client plugin.js](https://github.com/Hope-Phenom/dsh-plugin-cueflow/blob/main/src/client/plugin.js)
- [CueFlow 的 DSH 入口调研](https://github.com/Hope-Phenom/dsh-plugin-cueflow/blob/main/docs/02-research-dsh.md)

### 2.2 dsh-panellist：强力的“管别人的入口”，但不适合当新插件的底座

[qwq1999/dsh-panellist](https://github.com/qwq1999/dsh-panellist) 是一个全局导航管理插件：允许用户隐藏、排序、分组、改名、换图标。它自己说得很清楚——DSH 的面板列表是**只读投影**，官方没有提供“修改别人注册项”的 API。

其源码采用了两条强耦合路线：

1. 从 `entriesOfSlot('sidebar.panellist')` 拿回存储的 entry 对象，直接写 `order`、`label`、`component` 这几个字段，再注册/注销一个 throwaway 项来“推一下”宿主的 ledger 订阅；
2. 为了把项“隐藏”，再用少量 CSS/DOM 把某些行从轨道上拿掉；分组行自身仍通过公开 slot 注册。

此外还有 page-global 的单例锁、图标 wrapper 登记表、自检探针等大量兼容层。这是很强的社区作品，但它对槽位实现内部形状的依赖显然也比普通页面插件多。

**可借鉴：** 把“打开面板 / 固定入口”归用户管是对的；新插件自身应以稳定 `id` 暴露，不要自己抢 DOM、也不要依赖“我不会被隐藏”。

**不必借鉴：** 一个只提供自己页面的插件，不应该为了“把入口放进左栏”而直接写注册表内部字段。

参考：

- [dsh-panellist 的中文说明](https://github.com/qwq1999/dsh-panellist/blob/main/README.zh-CN.md)
- [它的 rail adapter 源码](https://github.com/qwq1999/dsh-panellist/blob/main/src/client/registry/rail.tsx)

### 2.3 dsh-leftpanel / dsh-compactUI：外观优秀，但走的是 DOM 重投影

- [guicaiyue/dsh-leftpanel](https://github.com/guicaiyue/dsh-leftpanel) 把左栏面板入口合成一行“集合”，展开成双列卡片，并允许隐藏/显示。
- [ifengz/dsh-compactUI](https://github.com/ifengz/dsh-compactUI) 做 Codex 风格紧凑侧栏：内联搜索、置顶区，以及从 More 浮层把入口“加回侧栏”。

这两个插件的共同点是**改造现有导航外壳**，而不是新增一个入口。它们的实现依赖宿主 DOM：克隆原按钮、`MutationObserver`/`requestAnimationFrame` 补齐、按 `aria-label` 文案找回真实按钮再 `.click()`；compactUI 的 README 自己也提示类名片段和 aria 文案变化时需要跟进。leftpanel 还结合了 Host 路由保存显隐/集合状态。

**可借鉴：** 用户确实需要“收进更多、按需固定、显示数量、紧凑分组”这些导航体验；官方当前的 `sidebar.panellist.actions` + trailing 已经提供了部分正式能力。

**不必借鉴：** 对于一个初版页面插件，DOM 克隆/移动 React 节点的风险与维护成本太高；先让自己的入口和页面遵循公开 slot，再由宿主的更多/固定机制整理。

参考：

- [dsh-leftpanel](https://github.com/guicaiyue/dsh-leftpanel)
- [dsh-compactUI 的“实现方式”](https://github.com/ifengz/dsh-compactUI)

### 2.4 DSH-better-sidebar：工作台级插件，提供“入口平台”而非单个入口

[omdsh-dev/DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar) 是目前最受关注的社区侧栏项目之一。它把文件树、Git、终端、线索、任务拓扑、底部面板等做成一套可配置工作台，并通过 `ctx.provide('betterSidebar', service)` 把 tab / file viewer 注册能力开放给其它插件；同时给设置贡献自己的分区。

它值得学的是**产品层面的分工**：外壳服务拥有一套清晰 service，功能 tab 通过 service 注册，入口配置集中管理。但它远不只是一个 `sidebar.panellist` 条目，要替换更多界面并承担更多宿主耦合；把它的整套逻辑搬来做“一张页面”的小插件，会过重。我们只借用“入口、页面、状态各自负责”的边界感。

参考：

- [DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar)
- [client 入口与 betterSidebar 服务的建立](https://github.com/omdsh-dev/DSH-better-sidebar/blob/main/src/client/index.tsx)

### 2.5 dsh-sidebar-shelves：接管“侧栏会话区”的另一种尺度

[YL404/dsh-sidebar-shelves](https://github.com/YL404/dsh-sidebar-shelves) 用 `sidebar.workspaces`、`conversation.hero.workspace`、`conversation.header.leading` 等 slot 把会话行做成两行卡片，有置顶、自动归档、项目图标、活跃任务计数。它展示了一个事实：`sidebar.workspaces` 是**单占位**，接管它就要承担原有工作区/会话列表的全部体验；这不是“给我的页面加个入口”，而是“重做整个侧栏主体”。它也说明浏览器状态（置顶、设置）用 `localStorage` 足够，而需要从日志重建的计数用 Host projection。

参考：[dsh-sidebar-shelves](https://github.com/YL404/dsh-sidebar-shelves)

## 3. 给新左侧栏入口插件的实践清单

1. **选对席位**：只加一个全局面板，用 `sidebar.panellist` + `main`；不要去占 `sidebar` 或 `sidebar.workspaces`。
2. **保持同名**：`id`、`main.key`、trailing 的 `id` 用同一个稳定字符串，并带自己的前缀。
3. **选一个不冲突的 `order`**：未白本地版用 30；当前 profile 实测注册的有内置插件(0)、自动化任务(10)，所以它排在二者之后。官方实验包还提供 order 20 的评审入口，只有启用那个 bundle 时才会出现。
4. **只给图标**：`sidebar.panellist` 的组件返回 `size` 大小的图标，颜色用 `currentColor`，不画整行按钮，不做点击处理，不加 wrapper。
5. **标签做成 locale-aware**：注册 `locale` 并给 `label: () => t('nav')`，不要在注册时写死当前语言。
6. **主面板自足**：`main` 是 root scope，不自动带会话上下文。样式独占一份容器并铺满 `100%` 高度，自己滚内容，不改全局布局。
7. **用宿主主题 token**：颜色用 `--dsw-alias-*`、字体用 `--dsw-font-family`、圆角用 `--dsw-radius-*`；SVG 图标里的固定色只属于 artwork。
8. **生命周期交给 `ctx.effect` / `ctx.slots.inject`**：locale、样式、监听器都要有 cleanup；不要往 `document.body` 塞一个第二应用。
9. **可选增强**：`sidebar.panellist.trailing` 只放非交互内容（数量/状态标记），没有内容时返回 `null`；`sidebar.panellist.actions` 只用于 More 菜单操作。
10. **先验证真实页面**：除语法与 manifest 外，在运行中的 DSH 里确认侧栏出现、点击打开、刷新仍可用，再谈视觉与扩展。

## 4. 未白本地版具体借用了什么

| 来源的启发 | 在本插件中的落点 |
| --- | --- |
| 官方 schedule：入口与页面是独立的两个注册 | `sidebar.panellist` 注册 `WeibaiNavIcon`；`main` 的 `key` 与侧栏 `id` 均为 `weibai` |
| 官方 icon 注释：图标是行内的直接子节点 | `WeibaiNavIcon` 返回一个 `<svg width={size} height={size}>`，不添加 wrapper，`aria-hidden` 由图标自己标记 |
| 官方 plugin manager：入口只负责导航 | `main` 直接渲染既有的 `WeibaiPanel`；不向它注入 `enterFullscreen`，所以不会抢占或改变右侧栏 |
| 官方 schedule / plugin manager：right tab 与 main 可以是独立入口 | 原 `sidebar.right.pane.tab` + `sidebarRightTabs` 保留，左侧主面板是新增入口，不改旧入口的 `enterFullscreen` 逻辑 |
| CueFlow：在使用槽位前先确认公开合同 | 两个新注册都走 `ctx.slots.inject(...)`；ID 和 key 是同名 `weibai`，不碰其它插件的注册项或 DOM |
| dsh-panellist：入口是共享、可被整理的 | 新入口用普通 `sidebar.panellist` 注册，交由宿主的固定/取消固定与更多菜单管理；插件不假设自己总在固定位置 |
| 图标与入口风格 | 以未白品牌已有的四角框 + 中心菱形为母题，给侧栏画了 16px 的 `WeibaiNavIcon`；不复制别的插件图标 |

## 5. 复核入口时实际看到的值

通过 `cordis_inspect` 实时读取（未白插件的 `dist/client.js` 在当前页面加载后）：

- `sidebar.panellist` 的 occupants：
  - `plugins` — order `0`
  - `schedules` — order `10`
  - `weibai` — order `30`
- `main` 的 occupants 中包含 `weibai`。
- 页面可访问性树中出现 `Button "未白本地版"`；点击后页面中出现 `wb-app`、未白导航（待办 / 笔记）与「未白」品牌标题。
- 既有的右侧栏 `sidebar.right.pane.tab` 仍由原注册保留（key 为 `weibai-dsh-plugin`）。

这比只看 manifest 或只看“插件已安装”更能证明入口真的接到了宿主。

## 6. 参考链接

官方（均为同一仓库 `deepseek-ai/deepseek-harness`）：

- [ui-sidebar 中文说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-sidebar/README.zh.md)
- [ui-sidebar slot 契约](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-sidebar/src/client/contract/slots.ts)
- [ui-schedule 注册代码](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-schedule/src/client/index.ts)
- [ui-plugin-manager 注册代码](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/client/ui-plugin-manager/src/client/index.ts)
- [forge review 的挂载代码](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/experimental/client-ui-forge/src/client/review-page/review-mount.ts)
- [Web Client Slots 说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/slots.zh.md)

社区：

- [Hope-Phenom/dsh-plugin-cueflow](https://github.com/Hope-Phenom/dsh-plugin-cueflow)
- [qwq1999/dsh-panellist](https://github.com/qwq1999/dsh-panellist)
- [guicaiyue/dsh-leftpanel](https://github.com/guicaiyue/dsh-leftpanel)
- [ifengz/dsh-compactUI](https://github.com/ifengz/dsh-compactUI)
- [omdsh-dev/DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar)
- [YL404/dsh-sidebar-shelves](https://github.com/YL404/dsh-sidebar-shelves)

本机核对过的官方源码版本为 DSH `0.3.0-rc.1` 的安装包（`@deepseek-ai/dsh-client-ui-sidebar`、`dsh-client-ui-schedule`、`dsh-client-ui-plugin-manager`、`dsh-experimental-client-ui-forge`）。社区链接为默认分支，当前实现可能随版本变化。
