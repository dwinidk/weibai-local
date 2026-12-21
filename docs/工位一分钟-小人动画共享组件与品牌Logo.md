# 工位一分钟 · 小人动画共享组件与品牌 Logo

> 2026-12-21 落地。范围仅限表现层：不修改 `FocusActionKind`、难度定义、谱面生成、判定、输入与计分。

## 1. 产品规则

- **臀部 Logo 跟随难度，不跟随单次动作时长**：1 级 Grok、2 级 Claude Code、3 级 ChatGPT。同一局内，小人 Logo、难度按钮与结算文案保持同一品牌。
- **直接复用纯 SVG 路径**：`src/shared/focus-action-icon.tsx` 是品牌数据的唯一来源；`FocusDifficultyIcon`（难度按钮）和 `FocusBrandGlyph`（共享小人）渲染同一条 `path`，不使用 `foreignObject`。
- **Claude Code 使用整枚星芒**：2 级不再使用像素字标，改用 Claude 经典星芒满帧轮廓（原始 100×100，通过 `transform="translate(0 -96) scale(.24)"` 归一到 24×24）；版权与商标说明见 `THIRD_PARTY_NOTICES.md`。
- **Logo 与动作方向分离**：Logo 的图形由 `difficulty` 决定，颜色由 `direction` 决定。`lift` → `--ff-lift`，`open` → `--ff-open`；共享样式不写死皮肤色。
- **八种动作全部保留**：`quick-lift / quick-open` 快速弹动，`hold-lift / hold-open` 渐进并保持，`flutter` 连续快弹，`stairs-up / stairs-down` 阶梯分档，`peak-lift` 金冠双环。动作类型只改变能量环、弹跳与命中反馈，不改变品牌身份。

## 2. 共享组件

位于 `weibai-local/src/shared/`：

| 文件 | 职责 |
| --- | --- |
| `focus-figure.tsx` | 两端共用的 `FocusFigure` SVG 组件 |
| `focus-figure-motion.ts` | 八种动作 → `hipShift / torsoScale / shinScale` 的纯函数，以及关节坐标校验 |
| `focus-figure-styles.ts` | 共享 `FOCUS_FIGURE_CSS`，只消费宿主映射的 `--ff-*` 变量 |
| `focus-figure.test.tsx` | 品牌、八动作、关节连续性、分层与减少动效回归 |

`FocusFigure` 入参：

```ts
interface FocusFigureProps {
  phase: 'idle' | 'running' | 'paused' | 'finished'
  difficulty: 1 | 2 | 3
  action?: FocusActionKind | null
  direction?: 'lift' | 'open' | null
  holding?: boolean
  holdProgress?: number | null
  feedback?: FocusView['feedback'] | null
  boss?: boolean
}
```

## 3. 分层与 transform 所有权

| 元素 | 唯一 transform 控制者 |
| --- | --- |
| `.focus-figure__torso-part` | `transition`：`scaleY(var(--ff-torso-scale))`，原点 `(96, 31)` |
| `.focus-figure__pelvis-part` | `transition`：`translateY(var(--ff-hip-shift))` |
| `.focus-figure__shin-part` | `transition`：`scaleY(var(--ff-shin-scale))`，原点 `(71, 90)` |
| `.focus-figure__core-position` | `transition`：`translateY(var(--ff-hip-shift))`；不会被命中动画重挂载 |
| `.focus-figure__pulse` | `animation`：保持呼吸环 |
| `.focus-figure__hit` | `animation`：只做命中弹跳；按 `feedback.seq` 重挂载，位于位置层内部 |
| `.focus-figure__feedback` 子元素 | 各自的命中环 / 火星 / 阶梯 `animation` |

骨架基准（`FOCUS_FIGURE_RIG`）：

- 躯干：起点 `y=31`，高 `33`，`torsoScale = (33 + hipShift) / 33` → 末端始终 `64 + hipShift`；
- 骨盆 / 大腿：整体平移 `hipShift` → 起点 `64 + hipShift`，末端 `69 + hipShift`；
- 小腿：高 `21`，绕脚踝 `y=90` 缩放，`shinScale = (21 - hipShift) / 21` → 上端 `69 + hipShift`，末端固定 `y=90`；
- 脚掌路径 `M61 90h14` 不参与 transform，始终落地。

`hipShift` 沿用原有八动作数值；阶梯动作继续按 `ceil(progress * 3) / 3` 分三档。位置 / 骨架均走同一条 `110ms linear` CSS transform transition，不引入额外常驻 RAF。

## 4. 两端接入与皮肤

- **本地卡片**：`focus-game-ui.tsx` 在 intro / run / finish 渲染 `FocusFigure`，传入 `difficulty`、`boss`、方向、保持进度与反馈；`focus-game-styles.ts` 在 `FOCUS_GAME_CSS` 前拼接共享 CSS，并在 `.fg-figure` 上把 `--ff-*` 映射到 `--fg-lift/open/peak/accent` 等现有令牌。
- **DSH 宽版**：`dsh-plugin/src/focus-workbench.tsx` 在 idle / live 渲染同一个 `FocusFigure`；`dsh-plugin/src/styles.ts` 在 `WEIBAI_CSS` 前拼接共享 CSS，在 `.wb-tg-figure` 上把 `--ff-*` 映射到 `--wb-tg-*` / `--fgt-accent`；`.wb-tg-figure--live` 再覆盖左栏线稿色。
- **状态**：`paused` 保留当前动作与 `holdProgress` 姿态；`idle / finished` 回到零位移；`boss` 降低圆盘 / 光环 / 反馈存在感；`prefers-reduced-motion` 直接应用目标姿态并关闭粒子与过渡。
- **性能档**：本地 `balanced / lowPower` 关闭滤镜、呼吸环与命中粒子，但保留只做 transform 的位置过渡，避免 20–30fps React 重绘下跳格。

## 5. 验证

- `npm run typecheck` 通过；
- `npx vitest run --pool=threads`：47 个测试文件 / 290 个用例通过；
- `npm run build`、`npm run plugin:build` 通过；
- 合并后的本地 / DSH CSS 均通过 PostCSS 解析；
- 新增 `focus-figure.test.tsx` 覆盖：三档品牌与难度按钮路径一致、方向不改品牌、八动作标记、命中不碰位置层、关节连续与脚踝固定、暂停保留进度、共享样式无硬编码色值、减少动效规则。
