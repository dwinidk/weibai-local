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

## 仅作调研参考、未打包进项目的开源项目

以下项目在选型阶段阅读过 README / 源码结构，但**没有**复制代码或素材进本仓库：

- **Dos7t3r/claude-code-classic-spark**（代码 MIT；从 Claude Desktop 提取的动画美术 © Anthropic PBC，不在 MIT 范围内）：提供 Claude Desktop `WorkingMark` 三点动效的 110 帧 / 30fps / 48×48 / 3.667 秒、暖陶土色 `#D97757` 等事实依据。因美术许可限制，仅在本地作为动作与颜色参考，不打包、不重分发素材。
- **Dos7t3r/dsh-spark-motion**（代码 MIT；打包的 Claude 动画美术 © Anthropic PBC）：展示用 CSS `mask-position` 逐帧播放竖排精灵图的技巧，并记录了与 DSH 原生鲸鱼图标的替换方式；因目标组件、素材许可与本需求不同，未采用。
- **Piebald-AI/tweakcc**（MIT）：Claude Code 终端界面的主题、思考动词与 `cli-spinners` 预设定制工具，并非桌面端三点动效；未采用。
- **Nwflower/dsh-claude-style**（仓库许可 NOASSERTION）：DSH 的 Claude Desktop 风格主题，含自绘四点 CSS 轨道；与三点形状不同且许可不明确，未采用。
