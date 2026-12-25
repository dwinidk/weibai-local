# Third-Party Notices · 第三方开源声明

未白本地版以 MIT License 发布。下列第三方作品被引用、改编或仅在研究与设计阶段参考；它们各自保留原许可与版权。

## 本次「磁贴三点隐晦提示」实际使用的代码

### corner-dots

- 项目：<https://github.com/sentacraft/corner-dots>
- 版本：commit `f29d2b31362d8f2124797d67c4db711325cdd311`（v0.1.0，2026-12-15）
- 作者：SentaCraft
- 许可证：MIT License
- 使用方式：`src/shared/focus-stealth.ts` 中的 `sampleThinkRing()` 改编自该项目 `src/corner-dots.ts` 的 `think` 态参数方程（三颗点相隔 120° 位于同一 3D 倾斜圆环，48×48 视口，3.667 秒周期）。未白在其外层叠加了原创的提肛包络（收拢 / 上提 / 明度 / 老板降幅）与游戏状态映射。
- 说明：corner-dots 是独立重实现，仓库内不含 Anthropic 的美术素材。

MIT License

Copyright (c) 2026 SentaCraft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## 本次「三档难度 + 公版古典节拍音乐」实际使用的素材

### Lobe Icons（难度徽标品牌矢量）

- 项目：<https://github.com/lobehub/lobe-icons>
- 许可证：MIT License（Copyright (c) 2023 LobeHub）
- 使用方式：`src/shared/focus-action-icon.tsx` 中 `Grok`（1 级）、`OpenAI`（3 级）难度徽标直接使用该项目的单色 24×24 路径。仅作难度档位识别，未暗示 xAI 或 OpenAI 对本项目的认可或合作。
- 商标声明：Grok 为 xAI 的商标，Claude / Claude Code 为 Anthropic 的商标，ChatGPT / OpenAI 为 OpenAI 的商标；相关商标与品牌标识权利归各自权利人所有。

### Claude 经典星芒（2 级 Claude Code 难度徽标）

- 权利归属：Claude / Claude Code 名称与星芒图形为 Anthropic PBC 的商标与品牌资产；该图形不适用 Lobe Icons 的 MIT 许可。
- 使用方式：按产品要求，`src/shared/focus-action-icon.tsx` 仅使用项目内部留存的 Claude Desktop 经典星芒研究档案中「满帧」静态轮廓（100×100 归一到 24×24），作为难度 2 按钮与小人臀部 Logo 的品牌识别；未打包其动画序列、位图素材或其他 Anthropic 美术内容。
- 同样不暗示 Anthropic 对本项目的认可或合作。

MIT License

Copyright (c) 2023 LobeHub

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### 公版古典节拍音乐（本项目原创 Web Audio 合成编曲）

`src/shared/focus-music.ts` 内置三首可选的 120 BPM、60 小节（120 秒）节拍音乐。**没有打包任何第三方录音、采样或受版权保护的歌曲**；全部由本项目用 Web Audio 振荡器 / 噪声实时合成，配器、节奏型与鼓组均为原创：

| 曲目 | 古典作品（已进入公有领域） | 作曲家 | 作品年份 | 说明 |
|---|---|---|---|---|
| 欢乐颂 | 《第九交响曲》第四乐章主题 | 路德维希·范·贝多芬（1770–1827） | 1824 | 4/4 进行曲编曲，120 BPM |
| 命运交响曲 | 《第五交响曲》第一乐章命运动机 | 路德维希·范·贝多芬 | 1808 | 120 BPM 鼓点编曲 |
| 在山魔王的宫殿里 | 《培尔·金特》组曲第 4 首主题动机 | 爱德华·格里格（1843–1907） | 1875 | 120 BPM 小调鼓点编曲，旋律为节拍化改编 |

- **《西游记》片头曲《云宫迅音》未加入**：该曲（许镜清作曲）及原版录音仍在著作权保护期内，不符合“不要有版权”的要求；本项目未使用其旋律、配器或录音。若未来用户提供已获授权的本地音频，可另行设计导入功能，默认发行包不会携带。
- **开源太鼓 / 音游仓库调研结论**：TJAPlayer3、OpenTaiko、Etterna、osu! 等开源模拟器通常不随仓库分发官方《太鼓の達人》歌曲或可无条件再分发的完整流行曲；社区谱面音频多需用户自备且版权状态各异。`ppy/osu-resources`、`Quaver.Resources` 的默认素材为 CC-BY-NC 4.0，与本项目 MIT 许可不兼容。本项目因此没有复制任何开源/官方曲目，而是采用公版古典旋律做原创合成编曲。

## 仅作调研参考、未打包进项目的开源项目

以下项目在选型阶段阅读过 README / 源码结构，但**没有**复制代码或素材进本仓库：

- **Dos7t3r/claude-code-classic-spark**（代码 MIT；从 Claude Desktop 提取的动画美术 © Anthropic PBC，不在 MIT 范围内）：提供 Claude Desktop `WorkingMark` 三点动效的 110 帧 / 30fps / 48×48 / 3.667 秒、暖陶土色 `#D97757` 等事实依据。因美术许可限制，仅在本地作为动作与颜色参考，不打包、不重分发素材。
- **Dos7t3r/dsh-spark-motion**（代码 MIT；打包的 Claude 动画美术 © Anthropic PBC）：展示用 CSS `mask-position` 逐帧播放竖排精灵图的技巧，并记录了与 DSH 原生鲸鱼图标的替换方式；因目标组件、素材许可与本需求不同，未采用。
- **Piebald-AI/tweakcc**（MIT）：Claude Code 终端界面的主题、思考动词与 `cli-spinners` 预设定制工具，并非桌面端三点动效；未采用。
- **Nwflower/dsh-claude-style**（仓库许可 NOASSERTION）：DSH 的 Claude Desktop 风格主题，含自绘四点 CSS 轨道；与三点形状不同且许可不明确，未采用。

## 音游动作与动画研究参考（2026-12-21）

八动作两键玩法的动画节奏与交互模式参考了以下开源项目；本项目仅借鉴通用的音游设计模式与时间 / 缓动经验，未复制其源代码、角色、美术或音频素材：

- [ppy/osu](https://github.com/ppy/osu) — MIT；osu!taiko 规则集的 Don / Katsu、输入鼓面、命中爆炸、DrumRoll、Swell 与角色反应。
- [TJAPlayer3-Develop/TJAPlayer3-Develop](https://github.com/TJAPlayer3-Develop/TJAPlayer3-Develop) — MIT；太鼓模拟器的命中 / 大音符 / 烟花与连打数字反馈节奏。
- [etternagame/etterna](https://github.com/etternagame/etterna) — MIT；长条 Head / Body / Cap / Tail 与 active / inactive 音符皮肤结构。
- [Quaver/Quaver](https://github.com/Quaver/Quaver) — MPL-2.0；长按高光呼吸、轨道高光平滑与判定文字上顶思路（未复制文件）。
- [polina4096/apex](https://github.com/polina4096/apex) — MIT；轻量太鼓客户端的鼓面与判定反馈结构参考。
- [gtensha/OpenTaiko](https://github.com/gtensha/OpenTaiko) — GPL-3.0；仅作玩法研究，未复制代码。

**默认美术资源未使用**：`ppy/osu-resources` 与 `Quaver/Quaver.Resources` 的默认贴图许可为 CC-BY-NC 4.0，与本项目 MIT 许可不兼容；本项目未复制或打包其中任何贴图。TJAPlayer3 仓库中混有第三方角色 / 字体 / 原作风格素材，本项目仅研究其皮肤状态机；Etterna 的社区皮肤不假定可无条件转授权；Apex、OpenTaiko 与《太鼓の達人》官方素材均未复制。所有音块（实心 / 空心圆、长条、阶梯形长条、判定鼓面、节拍线）均由本项目用原创 CSS / 内联 SVG 绘制。

## 笔记阅读与源码模式实际使用的字体（2026-12-25，v0.7.4）

### IBM Plex Mono

- 项目：<https://github.com/IBM/plex>（Google Fonts 分发：<https://fonts.google.com/specimen/IBM+Plex+Mono>）
- 版权：Copyright © 2017 IBM Corp. with Reserved Font Name "Plex"
- 许可证：SIL Open Font License 1.1；完整许可证文本见 `src/renderer/src/assets/fonts/IBM-PLEX-MONO-OFL.txt`。
- 使用方式：`src/renderer/src/assets/fonts/ibm-plex-mono-{400,500,600}-{latin,latin-ext}.woff2` 为随应用本地打包的字体子集，用于笔记行内代码与显式 Markdown 源码模式。字体未经修改，仅按 Google Fonts 的 unicode-range 拆分为子集文件。
