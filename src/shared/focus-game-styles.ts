import { FOCUS_FIGURE_CSS } from './focus-figure-styles'

export const FOCUS_GAME_CSS = FOCUS_FIGURE_CSS + `/* 未白工位练习 · 卡片版（本地应用贴边侧栏）
   参照「Tigang 卡片版」设计：上半深色练习卡 + 下半浅色段位区。
   玩法仍为既有 97 拍：动作条只用 ↑ 收紧 / ↓ 放松，段位与时刻由同一会话时钟派生。 */
.fg-root {
  --fg-host-bg: #e9eddf;
  --fg-host-muted: #4b6049;
  --fg-card-bg: #1d2b23;
  --fg-card-glow: #344838;
  --fg-card-border: #526850;
  --fg-card-shadow: 0 8px 20px rgb(32 44 37 / 10%);
  --fg-ink: #f1f5ec;
  --fg-muted: rgb(228 238 219 / 62%);
  --fg-dim: rgb(228 238 219 / 38%);
  --fg-accent: #d9f576;
  --fg-accent-rgb: 217 245 118;
  --fg-accent-ink: #23301b;
  --fg-accent-hover: #e8ff97;
  --fg-accent-shadow: #899c46;
  --fg-paper: #213328;
  --fg-paper-grid: rgb(228 238 219 / 9%);
  --fg-figure-line: #e4eedb;
  --fg-figure-aux: rgb(228 238 219 / 28%);
  --fg-lane-bg: #17241d;
  --fg-lane-field: #16231b;
  --fg-lane-grid: #304433;
  --fg-lane-line: #adbe9e;
  --fg-lane-line-hot: #d9f576;
  --fg-lane-text: #eef5e9;
  --fg-lane-muted: #b7c6b8;
  --fg-relax-bg: #335643;
  --fg-relax-text: #eef5e9;
  --fg-contract-later-bg: rgb(217 245 118 / 13%);
  --fg-contract-later-border: rgb(217 245 118 / 34%);
  --fg-contract-later-text: #e9f1de;
  --fg-rank-bg: #eff2e8;
  --fg-rank-border: #c4cfbd;
  --fg-rank-ink: #23301f;
  --fg-rank-muted: #4b6049;
  --fg-rank-track: #ced8c7;
  --fg-rank-fill: #59783f;
  --fg-rank-passed: #7c927a;
  --fg-rank-faint: #9aac9a;
  --fg-rank-current: #d9f576;
  --fg-rank-current-ring: rgb(35 48 27 / 25%);
  --fg-control-hover: #35483a;
  --fg-control-hover-text: #f1f5ec;
  --fg-control-pressed: #d7e5c3;
  --fg-control-pressed-text: #23301b;
  --fg-kbd-border: rgb(228 238 219 / 22%);
  --fg-kbd-bg: rgb(255 255 255 / 6%);
  --fg-font: var(--font-body, "Noto Sans SC", "Microsoft YaHei UI", "PingFang SC", "Segoe UI", sans-serif);
  --fg-mono: var(--font-mono, "DM Mono", "Cascadia Mono", "SFMono-Regular", Consolas, monospace);
  --fg-ease-out: cubic-bezier(.22, 1, .36, 1);
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 20px;
  box-sizing: border-box;
  background-color: var(--fg-host-bg);
  color-scheme: light;
  font-family: var(--fg-font);
  scrollbar-width: thin;
  scrollbar-color: var(--fg-rank-border) transparent;
}
.fg-root *, .fg-root *::before, .fg-root *::after { box-sizing: border-box; }
.fg-root button { font-family: inherit; }
.fg-root button:focus-visible { outline: 2px solid var(--fg-accent); outline-offset: 2px; }
.fg-shell { width: 100%; max-width: 368px; margin: 0 auto; flex: 1 0 auto; min-height: 100%; display: flex; flex-direction: column; gap: 14px; }

/* ── 纸张皮肤 ─────────────────────────────────────────── */
[data-skin='paper'] .fg-root {
  --fg-host-bg: #efeadd;
  --fg-host-muted: #5e6e62;
  --fg-card-bg: #1b2922;
  --fg-card-glow: #2c4234;
  --fg-card-border: #465a50;
  --fg-ink: #f3f0e4;
  --fg-muted: rgb(243 240 228 / 62%);
  --fg-dim: rgb(243 240 228 / 38%);
  --fg-accent: #c9d69b;
  --fg-accent-rgb: 201 214 155;
  --fg-accent-ink: #1e2b22;
  --fg-accent-hover: #d8e3af;
  --fg-accent-shadow: #7b8d57;
  --fg-paper: #1f2c26;
  --fg-paper-grid: rgb(243 240 228 / 9%);
  --fg-figure-line: #f3f0e4;
  --fg-figure-aux: rgb(243 240 228 / 28%);
  --fg-lane-bg: #17261f;
  --fg-lane-field: #101c16;
  --fg-lane-grid: #293d30;
  --fg-lane-line: #b2c1a8;
  --fg-lane-line-hot: #c9d69b;
  --fg-lane-text: #eef3e9;
  --fg-lane-muted: #b8c8ba;
  --fg-relax-bg: #2f4a39;
  --fg-relax-text: #eef3e9;
  --fg-contract-later-bg: rgb(201 214 155 / 14%);
  --fg-contract-later-border: rgb(201 214 155 / 36%);
  --fg-contract-later-text: #edf2e3;
  --fg-rank-bg: #f4f0e4;
  --fg-rank-border: #d7d0bf;
  --fg-rank-ink: #26352d;
  --fg-rank-muted: #5e6e62;
  --fg-rank-track: #d7d0bf;
  --fg-rank-fill: #6e8062;
  --fg-rank-passed: #8c9d86;
  --fg-rank-faint: #9aa89b;
  --fg-rank-current: #c9d69b;
  --fg-rank-current-ring: rgb(38 53 45 / 30%);
  --fg-control-hover: #35483a;
  --fg-control-hover-text: #f3f0e4;
  --fg-control-pressed: #d7e2bc;
  --fg-control-pressed-text: #1e2b22;
  --fg-kbd-border: rgb(243 240 228 / 22%);
  --fg-kbd-bg: rgb(255 255 255 / 6%);
}

/* ── 雾蓝皮肤 ─────────────────────────────────────────── */
[data-skin='mist'] .fg-root {
  --fg-host-bg: #e3eef1;
  --fg-host-muted: #58717b;
  --fg-card-bg: #13252d;
  --fg-card-glow: #213c46;
  --fg-card-border: #3f5962;
  --fg-ink: #eef5f5;
  --fg-muted: rgb(238 245 245 / 62%);
  --fg-dim: rgb(238 245 245 / 38%);
  --fg-accent: #a8d9dc;
  --fg-accent-rgb: 168 217 220;
  --fg-accent-ink: #152b31;
  --fg-accent-hover: #bce7e8;
  --fg-accent-shadow: #5f8f95;
  --fg-paper: #172b34;
  --fg-paper-grid: rgb(238 245 245 / 9%);
  --fg-figure-line: #eef5f5;
  --fg-figure-aux: rgb(238 245 245 / 28%);
  --fg-lane-bg: #10212a;
  --fg-lane-field: #0b1a22;
  --fg-lane-grid: #223e49;
  --fg-lane-line: #a9c3ca;
  --fg-lane-line-hot: #a8d9dc;
  --fg-lane-text: #e9f3f5;
  --fg-lane-muted: #b2c9cf;
  --fg-relax-bg: #274854;
  --fg-relax-text: #e9f3f5;
  --fg-contract-later-bg: rgb(168 217 220 / 13%);
  --fg-contract-later-border: rgb(168 217 220 / 36%);
  --fg-contract-later-text: #e7f2f4;
  --fg-rank-bg: #edf5f7;
  --fg-rank-border: #c4d8dd;
  --fg-rank-ink: #203740;
  --fg-rank-muted: #58717b;
  --fg-rank-track: #c4d8dd;
  --fg-rank-fill: #5d858b;
  --fg-rank-passed: #7d9ea4;
  --fg-rank-faint: #93abb2;
  --fg-rank-current: #a8d9dc;
  --fg-rank-current-ring: rgb(32 55 64 / 28%);
  --fg-control-hover: #294650;
  --fg-control-hover-text: #eef5f5;
  --fg-control-pressed: #cde8ea;
  --fg-control-pressed-text: #152b31;
  --fg-kbd-border: rgb(238 245 245 / 22%);
  --fg-kbd-bg: rgb(255 255 255 / 6%);
}

/* ── 夜间：保持「深练习卡 + 浅段位纸面」的对比 ───────── */
[data-theme='night'] .fg-root {
  --fg-host-bg: #141915;
  --fg-host-muted: #c5d1bf;
  --fg-card-bg: #1c2420;
  --fg-card-glow: #2a3a2e;
  --fg-card-border: #3f5145;
  --fg-ink: #ecf1e5;
  --fg-muted: rgb(236 241 229 / 62%);
  --fg-dim: rgb(236 241 229 / 38%);
  --fg-rank-bg: #e6ebdd;
  --fg-rank-border: #b5c1ac;
  --fg-rank-ink: #233127;
  --fg-rank-muted: #536650;
  --fg-rank-track: #c0cbb6;
  --fg-rank-current-ring: rgb(35 49 39 / 26%);
}
[data-theme='night'][data-skin='paper'] .fg-root {
  --fg-host-bg: #161b17;
  --fg-host-muted: #b6c1b8;
  --fg-card-bg: #1a231e;
  --fg-card-glow: #283b30;
  --fg-card-border: #3c4b42;
  --fg-ink: #eceee6;
  --fg-muted: rgb(236 238 230 / 62%);
  --fg-dim: rgb(236 238 230 / 38%);
  --fg-accent: #cfdda0;
  --fg-accent-rgb: 207 221 160;
  --fg-accent-ink: #1c271e;
  --fg-accent-hover: #dce8b2;
  --fg-accent-shadow: #6e7d4f;
  --fg-paper: #19231d;
  --fg-paper-grid: rgb(236 238 230 / 8%);
  --fg-figure-line: #eceee6;
  --fg-figure-aux: rgb(236 238 230 / 26%);
  --fg-lane-bg: #14211b;
  --fg-lane-field: #0f1a14;
  --fg-lane-grid: #283b2f;
  --fg-lane-line: #b7c8aa;
  --fg-lane-line-hot: #cfdda0;
  --fg-lane-text: #edf3e9;
  --fg-lane-muted: #b0c1b3;
  --fg-relax-bg: #2a4535;
  --fg-relax-text: #edf3e9;
  --fg-contract-later-bg: rgb(207 221 160 / 13%);
  --fg-contract-later-border: rgb(207 221 160 / 34%);
  --fg-contract-later-text: #eaf1e1;
  --fg-rank-bg: #e9e4d6;
  --fg-rank-border: #c8c1ad;
  --fg-rank-ink: #25332c;
  --fg-rank-muted: #5c6b60;
  --fg-rank-track: #d0c9b8;
  --fg-rank-fill: #8fa27f;
  --fg-rank-passed: #8e9f89;
  --fg-rank-faint: #a3b0a5;
  --fg-rank-current: #cfdda0;
  --fg-rank-current-ring: rgb(37 51 44 / 28%);
  --fg-control-hover: #35483a;
  --fg-control-hover-text: #eceee6;
  --fg-control-pressed: #dce8b2;
  --fg-control-pressed-text: #1c271e;
  --fg-kbd-border: rgb(236 238 230 / 20%);
  --fg-kbd-bg: rgb(255 255 255 / 5%);
}
[data-theme='night'][data-skin='mist'] .fg-root {
  --fg-host-bg: #0f1b22;
  --fg-host-muted: #aec6cc;
  --fg-card-bg: #12232b;
  --fg-card-glow: #1d3843;
  --fg-card-border: #304f5a;
  --fg-ink: #e6f1f3;
  --fg-muted: rgb(230 241 243 / 60%);
  --fg-dim: rgb(230 241 243 / 36%);
  --fg-accent: #9ed3d6;
  --fg-accent-rgb: 158 211 214;
  --fg-accent-ink: #12262c;
  --fg-accent-hover: #b3e2e4;
  --fg-accent-shadow: #4d7a82;
  --fg-paper: #142831;
  --fg-paper-grid: rgb(230 241 243 / 8%);
  --fg-figure-line: #e6f1f3;
  --fg-figure-aux: rgb(230 241 243 / 26%);
  --fg-lane-bg: #0c1b23;
  --fg-lane-field: #08151c;
  --fg-lane-grid: #1e3944;
  --fg-lane-line: #9fbcc4;
  --fg-lane-line-hot: #9ed3d6;
  --fg-lane-text: #e4eff1;
  --fg-lane-muted: #a7c1c8;
  --fg-relax-bg: #224552;
  --fg-relax-text: #e4eff1;
  --fg-contract-later-bg: rgb(158 211 214 / 13%);
  --fg-contract-later-border: rgb(158 211 214 / 34%);
  --fg-contract-later-text: #e1eef0;
  --fg-rank-bg: #e5eff1;
  --fg-rank-border: #bdd2d8;
  --fg-rank-ink: #1f353e;
  --fg-rank-muted: #566f79;
  --fg-rank-track: #bdd2d8;
  --fg-rank-fill: #7daeb3;
  --fg-rank-passed: #7e9da4;
  --fg-rank-faint: #94abb2;
  --fg-rank-current: #9ed3d6;
  --fg-rank-current-ring: rgb(31 53 62 / 28%);
  --fg-control-hover: #23414c;
  --fg-control-hover-text: #e6f1f3;
  --fg-control-pressed: #b3e2e4;
  --fg-control-pressed-text: #12262c;
  --fg-kbd-border: rgb(230 241 243 / 20%);
  --fg-kbd-bg: rgb(255 255 255 / 5%);
}

/* ── 深色练习卡 ───────────────────────────────────────── */
.fg-card {
  flex: none;
  position: relative;
  width: 100%;
  padding: 18px 16px 16px;
  overflow: hidden;
  isolation: isolate;
  border: 1px solid var(--fg-card-border);
  border-radius: 16px;
  background:
    radial-gradient(120% 85% at 50% 0%, var(--fg-card-glow) 0%, transparent 58%),
    var(--fg-card-bg);
  box-shadow: var(--fg-card-shadow);
  color: var(--fg-ink);
}
.fg-icon { width: 16px; height: 16px; display: block; flex: none; }
.fg-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

/* Prepare */
.fg-intro { display: flex; flex-direction: column; align-items: center; text-align: center; }
.fg-eyebrow { margin: 0; display: inline-flex; align-items: center; gap: 6px; color: var(--fg-muted); font: 500 11px/1.5 var(--fg-mono); letter-spacing: .10em; white-space: nowrap; }
.fg-eyebrow i { font-style: normal; color: var(--fg-dim); margin: 0 1px; }
.fg-eyebrow span:last-child { font-family: var(--fg-font); font-size: 12px; letter-spacing: .08em; }
.fg-intro__title { margin: 12px 0 0; color: var(--fg-ink); font-family: var(--fg-font); font-size: 34px; font-weight: 900; line-height: 1.1; letter-spacing: -.055em; }
.fg-intro__title em { font-style: normal; color: var(--fg-accent); }
.fg-intro__sub { margin: 8px 0 0; color: var(--fg-muted); font-size: 14px; line-height: 1.65; }
.fg-figure { position: relative; width: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 12px; border: 1px solid rgb(255 255 255 / 7%); background-color: var(--fg-paper); background-image: linear-gradient(var(--fg-paper-grid) 1px, transparent 1px), linear-gradient(90deg, var(--fg-paper-grid) 1px, transparent 1px); background-size: 18px 18px; }
.fg-figure--intro { height: 146px; margin-top: 16px; padding: 15px 8px 6px; }
.fg-figure--run { height: 112px; margin-top: 10px; padding: 10px 8px 4px; }
.fg-figure--finish { height: 118px; margin-top: 14px; padding: 10px 8px 4px; }
.fg-figure__tag { position: absolute; top: 10px; left: 12px; font: 500 10px/1 var(--fg-mono); letter-spacing: .12em; color: var(--fg-dim); }
.fg-figure__boss { position: absolute; top: 8px; right: 10px; z-index: 3; display: inline-flex; align-items: center; min-height: 24px; padding: 0 9px; border: 1px solid rgb(var(--fg-accent-rgb) / 55%); border-radius: 999px; background: var(--fg-card-bg); color: var(--fg-accent); font-size: 11px; font-weight: 650; line-height: 1.2; white-space: nowrap; animation: fg-fade-in 200ms ease-out both; }
/* 共享小人：本地皮肤令牌 → FocusFigure 的 --ff-* 接口；尺寸由外层 FigureFrame 控制。 */
.fg-figure {
  --ff-lift: var(--fg-lift);
  --ff-lift-rgb: var(--fg-lift-rgb);
  --ff-lift-ink: var(--fg-lift-ink);
  --ff-open: var(--fg-open);
  --ff-open-rgb: var(--fg-open-rgb);
  --ff-open-ink: var(--fg-open-ink);
  --ff-peak: var(--fg-peak);
  --ff-peak-rgb: var(--fg-peak-rgb);
  --ff-peak-ink: var(--fg-peak-ink);
  --ff-accent: var(--fg-accent);
  --ff-accent-rgb: var(--fg-accent-rgb);
  --ff-accent-ink: var(--fg-accent-ink);
  --ff-stroke: var(--fg-figure-line);
  --ff-aux: var(--fg-figure-aux);
  --ff-ease: var(--fg-ease-out);
  --ff-furniture-opacity: 1;
  --ff-soft-opacity: .62;
}
.fg-figure--intro .focus-figure { width: 176px; height: 108px; }
.fg-figure--run .focus-figure { width: 136px; height: 83px; }
.fg-figure--finish .focus-figure { width: 148px; height: 90px; }

.fg-intro__meta { margin: 13px 0 0; display: inline-flex; align-items: center; gap: 8px; color: var(--fg-muted); font: 500 12px/1 var(--fg-mono); letter-spacing: .06em; }
.fg-intro__meta i { font-style: normal; color: var(--fg-dim); }
.fg-start, .fg-again { min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 0 20px; border: 1px solid rgb(255 255 255 / 22%); border-radius: 10px; background: var(--fg-accent); color: var(--fg-accent-ink); font-family: var(--fg-font); font-size: 14px; font-weight: 700; line-height: 1; letter-spacing: .02em; cursor: pointer; box-shadow: 0 3px 0 var(--fg-accent-shadow); transition: transform 140ms ease, background-color 140ms ease, box-shadow 140ms ease; }
.fg-start { width: 100%; margin-top: 16px; }
.fg-start:hover, .fg-again:hover { background: var(--fg-accent-hover); }
.fg-start:active, .fg-again:active { transform: translateY(1px); box-shadow: 0 2px 0 var(--fg-accent-shadow); }
.fg-best { margin: 10px 0 0; color: var(--fg-dim); font: 500 11px/1.55 var(--fg-mono); letter-spacing: .01em; }

/* Running / paused */
.fg-run { display: flex; flex-direction: column; }
.fg-runhead { min-height: 32px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.fg-runhead__title { margin: 0; display: inline-flex; align-items: center; gap: 6px; color: var(--fg-muted); font: 500 11px/1.4 var(--fg-mono); letter-spacing: .09em; }
.fg-runhead__title span:first-child { color: var(--fg-ink); font-weight: 600; letter-spacing: .07em; }
.fg-runhead__title i { font-style: normal; color: var(--fg-dim); }
.fg-runhead__title span:last-child { font-family: var(--fg-font); font-size: 12px; letter-spacing: .08em; }
.fg-reset { width: 44px; height: 44px; margin: -6px -8px -6px 0; display: inline-flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 999px; background: transparent; color: var(--fg-muted); cursor: pointer; transition: background-color 140ms ease, color 140ms ease; }
.fg-reset:hover { background: var(--fg-control-hover); color: var(--fg-control-hover-text); }
.fg-reset .fg-icon { width: 17px; height: 17px; }
.fg-readout { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-top: 2px; }
.fg-readout__item { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.fg-readout__item--action { align-items: flex-end; text-align: right; }
.fg-label { color: var(--fg-dim); font-size: 12px; line-height: 1.4; letter-spacing: .04em; }
.fg-clock { color: var(--fg-ink); font: 600 32px/1 var(--fg-mono); letter-spacing: -.035em; font-variant-numeric: tabular-nums; }
.fg-actionnow { color: var(--fg-ink); font-family: var(--fg-font); font-size: 18px; font-weight: 700; line-height: 1.25; letter-spacing: .01em; white-space: nowrap; }
.fg-actionnow.is-relax, .fg-actionnow.is-paused { color: var(--fg-muted); }
.fg-railbox { margin-top: 12px; padding: 9px 10px 8px; border-radius: 12px; background: var(--fg-lane-bg); }
.fg-railhead { min-height: 22px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 2px; }
.fg-railhead__title { color: var(--fg-lane-text); font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .02em; }
.fg-railhead__bpm { display: inline-flex; align-items: center; gap: 5px; color: var(--fg-lane-muted); font: 500 11px/1 var(--fg-mono); letter-spacing: .04em; }
.fg-railhead__bpm i { width: 5px; height: 5px; border-radius: 50%; background: var(--fg-lane-muted); }
.fg-rail { position: relative; height: 240px; margin-top: 7px; overflow: hidden; border-radius: 8px; background-color: var(--fg-lane-field); background-image: linear-gradient(to bottom, var(--fg-lane-grid) 1px, transparent 1px), linear-gradient(to right, var(--fg-lane-grid) 1px, transparent 1px); background-size: 100% 25%, 33.333% 100%; contain: layout paint; }
.fg-actionbar { position: absolute; left: 46px; right: 46px; z-index: 2; height: 22px; display: flex; align-items: center; justify-content: center; padding: 0 10px; border: 1px solid transparent; border-radius: 7px; font-family: var(--fg-font); font-size: 14px; font-weight: 600; line-height: 1; letter-spacing: .02em; white-space: nowrap; transform: translateY(-50%); pointer-events: none; will-change: top, opacity; transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease; }
.fg-actionbar.is-contract { background: var(--fg-accent); border-color: rgb(255 255 255 / 26%); color: var(--fg-accent-ink); }
.fg-actionbar.is-contract.is-imminent { border-color: rgb(255 255 255 / 42%); }
.fg-actionbar.is-contract.is-later { background: rgb(var(--fg-accent-rgb) / 82%); border-color: rgb(var(--fg-accent-rgb) / 58%); color: var(--fg-accent-ink); }
.fg-actionbar.is-relax { background: var(--fg-relax-bg); border-color: rgb(255 255 255 / 10%); color: var(--fg-relax-text); }
.fg-actionbar.is-relax.is-imminent { border-color: rgb(var(--fg-accent-rgb) / 48%); }
.fg-card[data-fg-mode='paused'] .fg-actionbar { opacity: .55 !important; }
.fg-hitline { position: absolute; left: 10px; right: 10px; top: 76%; z-index: 5; height: 2px; border-radius: 2px; background: var(--fg-lane-line); transition: background-color 140ms ease; pointer-events: none; }
.fg-hitline.is-hot { background: var(--fg-lane-line-hot); }
.fg-hitline em { position: absolute; right: 2px; top: 6px; padding: 1px 4px; border-radius: 4px; background: var(--fg-lane-field); color: var(--fg-lane-muted); font-size: 10px; font-style: normal; font-weight: 500; line-height: 1.2; letter-spacing: .03em; }
.fg-rail__static { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; }
.fg-rail__static span { color: var(--fg-lane-muted); font-size: 11px; }
.fg-rail__static strong { color: var(--fg-lane-text); font-size: 20px; font-weight: 650; line-height: 1.2; }
.fg-rail__static small { color: var(--fg-dim); font: 500 11px/1.4 var(--fg-mono); }
.fg-railmeta { min-height: 22px; margin-top: 6px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.fg-nexthint { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg-lane-muted); font-size: 12px; line-height: 1.4; }
.fg-judgeslot { flex: none; min-width: 58px; min-height: 20px; display: inline-flex; align-items: center; justify-content: flex-end; }
.fg-judge { font-family: var(--fg-font); font-size: 13px; font-weight: 650; line-height: 1.2; white-space: nowrap; animation: fg-feedback-in 160ms ease-out both; }
.fg-judge.is-perfect { color: var(--fg-accent); }
.fg-judge.is-good { color: var(--fg-ink); }
.fg-judge.is-miss { color: var(--fg-muted); }
.fg-controls { margin-top: 12px; display: flex; align-items: stretch; gap: 8px; }
.fg-pausebtn { flex: 1 1 106px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 14px; border: 1px solid rgb(255 255 255 / 20%); border-radius: 10px; background: var(--fg-accent); color: var(--fg-accent-ink); font-family: var(--fg-font); font-size: 14px; font-weight: 700; line-height: 1; letter-spacing: .02em; cursor: pointer; box-shadow: 0 3px 0 var(--fg-accent-shadow); transition: transform 140ms ease, background-color 140ms ease, box-shadow 140ms ease; }
.fg-pausebtn:hover { background: var(--fg-accent-hover); }
.fg-pausebtn:active { transform: translateY(1px); box-shadow: 0 2px 0 var(--fg-accent-shadow); }
.fg-follow { flex: 0 1 auto; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 10px; border: 0; border-radius: 10px; background: transparent; color: var(--fg-muted); font-family: var(--fg-font); font-size: 14px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; transition: background-color 140ms ease, color 140ms ease; }
.fg-follow:hover { background: var(--fg-control-hover); color: var(--fg-control-hover-text); }
.fg-follow.is-pressed, .fg-follow.is-pressed:hover { background: var(--fg-control-pressed); color: var(--fg-control-pressed-text); }
.fg-follow.is-disabled, .fg-follow:disabled { opacity: .45; cursor: default; pointer-events: none; }
.fg-follow .fg-icon--kbd { width: 16px; height: 13px; }
.fg-follow kbd { min-width: 36px; height: 24px; display: inline-flex; align-items: center; justify-content: center; padding: 0 6px; border: 1px solid var(--fg-kbd-border); border-radius: 6px; background: var(--fg-kbd-bg); color: var(--fg-muted); font: 500 11px/1 var(--fg-mono); box-shadow: 0 1px 0 rgb(0 0 0 / 25%); }
.fg-follow.is-pressed kbd { border-color: rgb(35 48 27 / 28%); color: var(--fg-control-pressed-text); background: rgb(255 255 255 / 32%); box-shadow: none; }

/* Finish */
.fg-finish { display: flex; flex-direction: column; align-items: center; text-align: center; }
.fg-finish__episode { margin: 0; align-self: flex-start; color: var(--fg-muted); font: 500 11px/1.4 var(--fg-mono); letter-spacing: .10em; }
.fg-finish__title { margin: 14px 0 0; display: inline-flex; align-items: baseline; justify-content: center; flex-wrap: wrap; gap: 4px 10px; color: var(--fg-ink); line-height: 1.05; letter-spacing: -.03em; }
.fg-finish__title strong { color: var(--fg-accent); font: 600 36px/1 var(--fg-mono); letter-spacing: -.05em; }
.fg-finish__title span { font-family: var(--fg-font); font-size: 25px; font-weight: 800; }
.fg-finish__rank { margin: 10px 0 0; color: var(--fg-muted); font-size: 13px; line-height: 1.6; }
.fg-finish__summary { margin: 14px 0 0; color: var(--fg-ink); font-size: 14px; font-weight: 600; line-height: 1.6; }
.fg-finish__summary b { color: var(--fg-accent); font-family: var(--fg-mono); font-size: 17px; font-weight: 700; }
.fg-finish__detail { margin: 7px 0 0; color: var(--fg-muted); font-size: 12px; line-height: 1.5; text-wrap: balance; }
.fg-finish__best { margin: 7px 0 0; color: var(--fg-dim); font: 500 11px/1.55 var(--fg-mono); }
.fg-finish__actions { width: 100%; margin-top: 16px; display: flex; align-items: stretch; gap: 8px; }
.fg-finish__actions .fg-again { flex: 1; }
.fg-quiet-btn { flex: 0 0 auto; min-height: 44px; padding: 0 16px; border: 1px solid rgb(228 238 219 / 20%); border-radius: 10px; background: transparent; color: var(--fg-muted); font-family: var(--fg-font); font-size: 14px; font-weight: 500; cursor: pointer; transition: background-color 140ms ease, color 140ms ease; }
.fg-quiet-btn:hover { background: var(--fg-control-hover); color: var(--fg-control-hover-text); }

/* ── 浅色段位区 ───────────────────────────────────────── */
.fg-ranks {
  flex: 1 0 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 16px;
  border: 1px solid var(--fg-rank-border);
  border-radius: 16px;
  background: var(--fg-rank-bg);
  color: var(--fg-rank-ink);
}
.fg-ranks__head { flex: none; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; }
.fg-ranks__title { min-width: 0; display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 8px; }
.fg-ranks__title h3 { margin: 0; color: var(--fg-rank-ink); font-family: var(--fg-font); font-size: 14px; font-weight: 700; line-height: 1.4; letter-spacing: .03em; }
.fg-ranks__en { color: var(--fg-rank-muted); font: 500 10px/1.3 var(--fg-mono); letter-spacing: .12em; }
.fg-ranks__title strong { color: var(--fg-rank-muted); font: 500 11px/1.3 var(--fg-mono); letter-spacing: .06em; }
.fg-ranks__title strong b { color: var(--fg-rank-ink); font-weight: 700; }
.fg-ranks__next { color: var(--fg-rank-muted); font-size: 12px; line-height: 1.4; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fg-ranks__bar { flex: none; height: 4px; margin-top: 12px; overflow: hidden; border-radius: 999px; background: var(--fg-rank-track); }
.fg-ranks__bar i { display: block; width: 0; height: 100%; border-radius: inherit; background: var(--fg-rank-fill); transition: width 160ms linear; }
.fg-ranks__list { flex: 1 0 auto; margin: 10px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; }
.fg-rankrow { flex: 1 0 36px; min-height: 36px; display: flex; align-items: center; gap: 10px; border-top: 1px solid rgb(75 96 73 / 10%); }
.fg-rankrow:first-child { border-top: 0; }
.fg-rankrow__node { position: relative; width: 16px; height: 16px; flex: none; display: block; }
.fg-rankrow__node::before { content: ""; position: absolute; left: 3px; top: 3px; width: 10px; height: 10px; border: 1.5px solid var(--fg-rank-faint); border-radius: 50%; background: var(--fg-rank-bg); }
.fg-rankrow.is-reached .fg-rankrow__node::before { border-color: var(--fg-rank-passed); background: var(--fg-rank-passed); }
.fg-rankrow.is-current .fg-rankrow__node::before { left: 0; top: 0; width: 16px; height: 16px; border: 2px solid var(--fg-rank-current); background: var(--fg-rank-bg); box-shadow: 0 0 0 1px var(--fg-rank-current-ring); }
.fg-rankrow.is-current .fg-rankrow__node::after { content: ""; position: absolute; left: 5px; top: 5px; width: 6px; height: 6px; border-radius: 50%; background: var(--fg-rank-current); }
.fg-rankrow__name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg-rank-muted); font-size: 14px; font-weight: 500; line-height: 1.35; }
.fg-rankrow.is-reached .fg-rankrow__name { color: var(--fg-rank-ink); }
.fg-rankrow.is-current .fg-rankrow__name { color: var(--fg-rank-ink); font-weight: 750; }
.fg-rankrow.is-unreached .fg-rankrow__name { color: var(--fg-rank-faint); }
.fg-rankrow__time { flex: none; color: var(--fg-rank-muted); font: 500 12px/1.4 var(--fg-mono); letter-spacing: .02em; font-variant-numeric: tabular-nums; }
.fg-rankrow.is-unreached .fg-rankrow__time { color: var(--fg-rank-faint); }

.fg-hostnote { flex: none; margin: 0; display: flex; align-items: center; justify-content: center; gap: 6px; color: var(--fg-host-muted); font-size: 12px; line-height: 1.5; letter-spacing: .03em; text-align: center; }
.fg-hostnote .fg-icon { width: 15px; height: 15px; }

@keyframes fg-fade-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }
@keyframes fg-feedback-in { from { opacity: .35; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .fg-root *, .fg-root *::before, .fg-root *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
  .focus-figure.is-boss .focus-figure__keys rect { transform: none; }
}


/* ── 两键音游动作色：提（暖 Don）/ 张（冷 Katsu）/ 强提（金） ───── */
.fg-root {
  --fg-lift: #ff9c7e;
  --fg-lift-rgb: 255 156 126;
  --fg-lift-ink: #2b1711;
  --fg-open: #7adad6;
  --fg-open-rgb: 122 218 214;
  --fg-open-ink: #0f2625;
  --fg-peak: #ffd166;
  --fg-peak-rgb: 255 209 102;
  --fg-peak-ink: #2a200b;
}
[data-skin='paper'] .fg-root {
  --fg-lift: #e89a78;
  --fg-lift-rgb: 232 154 120;
  --fg-lift-ink: #2a1811;
  --fg-open: #83c9c7;
  --fg-open-rgb: 131 201 199;
  --fg-open-ink: #102726;
  --fg-peak: #e0bd6a;
  --fg-peak-rgb: 224 189 106;
  --fg-peak-ink: #281f0c;
}
[data-skin='mist'] .fg-root {
  --fg-lift: #ff9e82;
  --fg-lift-rgb: 255 158 130;
  --fg-lift-ink: #2b1812;
  --fg-open: #8bdfe2;
  --fg-open-rgb: 139 223 226;
  --fg-open-ink: #0f282b;
  --fg-peak: #ffd27d;
  --fg-peak-rgb: 255 210 125;
  --fg-peak-ink: #2a210c;
}
[data-theme='night'] .fg-root {
  --fg-lift: #ffa388;
  --fg-lift-rgb: 255 163 136;
  --fg-lift-ink: #2b1711;
  --fg-open: #86dcd8;
  --fg-open-rgb: 134 220 216;
  --fg-open-ink: #0f2625;
  --fg-peak: #ffd670;
  --fg-peak-rgb: 255 214 112;
  --fg-peak-ink: #2a200b;
}
[data-theme='night'][data-skin='paper'] .fg-root {
  --fg-lift: #efa17f;
  --fg-lift-rgb: 239 161 127;
  --fg-lift-ink: #2a1811;
  --fg-open: #8fd1cd;
  --fg-open-rgb: 143 209 205;
  --fg-open-ink: #102726;
  --fg-peak: #e8c777;
  --fg-peak-rgb: 232 199 119;
  --fg-peak-ink: #281f0c;
}
[data-theme='night'][data-skin='mist'] .fg-root {
  --fg-lift: #ffa78b;
  --fg-lift-rgb: 255 167 139;
  --fg-lift-ink: #2b1812;
  --fg-open: #8fe3e6;
  --fg-open-rgb: 143 227 230;
  --fg-open-ink: #0f282b;
  --fg-peak: #ffd684;
  --fg-peak-rgb: 255 214 132;
  --fg-peak-ink: #2a210c;
}

.fg-actionnow.is-lift { color: var(--fg-lift); }
.fg-actionnow.is-open { color: var(--fg-open); }
.fg-actionnow.is-peak-lift { color: var(--fg-peak); }
.fg-actionnow.is-rest { color: var(--fg-muted); }

/* ── 轨道：动作音符（圆形/空心/长条/阶梯/大音符） ───────── */
.fg-note { position: absolute; left: 50%; z-index: 2; display: flex; align-items: center; justify-content: center; transform: translate(-50%, -50%); pointer-events: none; will-change: top, opacity; }
.fg-note__head { position: relative; z-index: 2; min-width: 56px; height: 22px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 0 10px; border: 1px solid transparent; border-radius: 999px; color: var(--fg-lift-ink); font-family: var(--fg-font); font-size: 12px; font-weight: 700; line-height: 1; letter-spacing: .02em; white-space: nowrap; box-sizing: border-box; }
.fg-note__glyph { font: 700 12px/1 var(--fg-mono); }
.fg-note.is-quick-lift .fg-note__head { background: var(--fg-lift); border-color: rgb(255 255 255 / 30%); box-shadow: 0 1px 0 rgb(0 0 0 / 22%); }
.fg-note.is-flutter .fg-note__head { min-width: 50px; height: 18px; padding: 0 8px; gap: 3px; background: rgb(var(--fg-lift-rgb) / 88%); border-color: rgb(255 255 255 / 22%); font-size: 11px; }
.fg-note.is-flutter .fg-note__glyph { font-size: 11px; }
.fg-note.is-quick-open .fg-note__head { min-width: 54px; height: 20px; background: rgb(18 37 34 / 72%); border: 1.5px solid var(--fg-open); color: var(--fg-open); }
.fg-note.is-quick-open .fg-note__glyph { color: var(--fg-open); }
.fg-note.is-hold .fg-note__head { min-width: 62px; height: 24px; background: var(--fg-lift); border-color: rgb(255 255 255 / 32%); }
.fg-note.is-hold.is-open .fg-note__head { background: var(--fg-card-bg); border: 1.5px solid var(--fg-open); color: var(--fg-open); }
.fg-note.is-stairs-up .fg-note__head { min-width: 72px; background: linear-gradient(90deg, rgb(var(--fg-lift-rgb) / 70%) 0 33%, rgb(var(--fg-lift-rgb) / 90%) 33% 66%, var(--fg-lift) 66% 100%); border-color: rgb(255 255 255 / 34%); }
.fg-note.is-stairs-down .fg-note__head { min-width: 72px; background: linear-gradient(90deg, rgb(var(--fg-open-rgb) / 14%) 0 33%, rgb(var(--fg-open-rgb) / 28%) 33% 66%, rgb(var(--fg-open-rgb) / 50%) 66% 100%); border: 1.5px solid var(--fg-open); color: var(--fg-open); }
.fg-note.is-peak-lift .fg-note__head { min-width: 74px; height: 26px; padding: 0 12px; background: var(--fg-peak); color: var(--fg-peak-ink); border: 2px solid rgb(255 255 255 / 58%); box-shadow: 0 0 0 2px rgb(var(--fg-peak-rgb) / 28%); font-size: 13px; }
.fg-note.is-peak-lift .fg-note__glyph { color: var(--fg-peak-ink); font-size: 12px; }
.fg-note.is-imminent .fg-note__head { border-color: rgb(255 255 255 / 68%); filter: brightness(1.06); }
.fg-note.is-active .fg-note__head { box-shadow: 0 0 0 2px rgb(255 255 255 / 18%), 0 2px 7px rgb(0 0 0 / 24%); }
.fg-card[data-fg-mode='paused'] .fg-note { opacity: .5 !important; }
.fg-note.is-passed { pointer-events: none; }
.fg-note.is-passed .fg-note__head { filter: grayscale(.35); }

.fg-note__beam { position: absolute; left: 50%; bottom: 100%; width: 8px; height: var(--fg-beam-h, 80px); transform: translateX(-50%); overflow: hidden; border: 1px solid rgb(var(--fg-lift-rgb) / 54%); border-bottom: 0; border-radius: 5px 5px 0 0; background: linear-gradient(to top, rgb(var(--fg-lift-rgb) / 78%), rgb(var(--fg-lift-rgb) / 22%)); box-sizing: border-box; }
.fg-note.is-open .fg-note__beam { border: 1px dashed rgb(var(--fg-open-rgb) / 82%); border-bottom: 0; background: linear-gradient(to top, rgb(var(--fg-open-rgb) / 56%), rgb(var(--fg-open-rgb) / 14%)); }
.fg-note.is-stairs-up .fg-note__beam { background-image: repeating-linear-gradient(to top, transparent 0 22px, rgb(255 255 255 / 46%) 22px 24px), linear-gradient(to top, rgb(var(--fg-lift-rgb) / 78%), rgb(var(--fg-lift-rgb) / 22%)); }
.fg-note.is-stairs-down .fg-note__beam { background-image: repeating-linear-gradient(to top, transparent 0 22px, rgb(var(--fg-open-rgb) / 52%) 22px 24px), linear-gradient(to top, rgb(var(--fg-open-rgb) / 36%), rgb(var(--fg-open-rgb) / 8%)); }
.fg-note.is-peak-lift .fg-note__beam { width: 10px; border-color: rgb(var(--fg-peak-rgb) / 68%); background: linear-gradient(to top, rgb(var(--fg-peak-rgb) / 82%), rgb(var(--fg-peak-rgb) / 22%)); }
.fg-note__beam::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 100%; background: linear-gradient(to top, rgb(255 255 255 / 48%), rgb(255 255 255 / 16%)); opacity: 0; transform: scaleY(var(--fg-hold-scale, 0)); transform-origin: bottom; }
.fg-note.is-active .fg-note__beam::after { opacity: 1; }
.fg-note.is-active .fg-note__beam { border-color: rgb(255 255 255 / 64%); }

/* ── 两键鼓面 + 暂停 ───────────────────────────────────── */
.fg-controls { margin-top: 12px; display: grid; grid-template-columns: minmax(108px, 1.2fr) minmax(0, 1fr) minmax(0, 1fr); align-items: stretch; gap: 7px; }
.fg-pausebtn { width: auto; min-width: 0; padding: 0 6px; gap: 5px; white-space: nowrap; }
.fg-pausebtn .fg-icon { width: 14px; height: 14px; }
.fg-pad { min-width: 0; min-height: 46px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 0 6px; border: 1px solid rgb(var(--fg-lift-rgb) / 44%); border-radius: 10px; background: rgb(var(--fg-lift-rgb) / 11%); color: var(--fg-lift); font-family: var(--fg-font); font-size: 14px; font-weight: 750; line-height: 1; white-space: nowrap; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; transition: background-color 90ms ease, color 90ms ease, border-color 90ms ease, transform 90ms ease; }
.fg-pad--lift { border-color: rgb(var(--fg-lift-rgb) / 44%); background: rgb(var(--fg-lift-rgb) / 11%); color: var(--fg-lift); }
.fg-pad--open { border-color: rgb(var(--fg-open-rgb) / 44%); background: rgb(var(--fg-open-rgb) / 10%); color: var(--fg-open); }
.fg-pad.is-next { border-color: rgb(var(--fg-lift-rgb) / 72%); box-shadow: inset 0 0 0 1px rgb(var(--fg-lift-rgb) / 22%); }
.fg-pad--open.is-next { border-color: rgb(var(--fg-open-rgb) / 72%); box-shadow: inset 0 0 0 1px rgb(var(--fg-open-rgb) / 22%); }
.fg-pad:hover:not(:disabled) { background: rgb(var(--fg-lift-rgb) / 18%); }
.fg-pad--open:hover:not(:disabled) { background: rgb(var(--fg-open-rgb) / 17%); }
.fg-pad.is-down, .fg-pad.is-down:hover { background: var(--fg-lift); border-color: rgb(255 255 255 / 42%); color: var(--fg-lift-ink); transform: translateY(1px) scale(.975); box-shadow: 0 2px 0 rgb(var(--fg-lift-rgb) / 34%); }
.fg-pad--open.is-down, .fg-pad--open.is-down:hover { background: var(--fg-open); border-color: rgb(255 255 255 / 42%); color: var(--fg-open-ink); box-shadow: 0 2px 0 rgb(var(--fg-open-rgb) / 34%); }
.fg-pad:disabled { opacity: .38; cursor: default; transform: none; box-shadow: none; }
.fg-pad__glyph { font: 700 16px/1 var(--fg-mono); }
.fg-pad__name { font-family: var(--fg-font); font-size: 14px; font-weight: 750; }
.fg-pad kbd { min-width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; padding: 0 4px; border: 1px solid var(--fg-kbd-border); border-radius: 5px; background: var(--fg-kbd-bg); color: inherit; font: 600 10px/1 var(--fg-mono); opacity: .82; box-shadow: 0 1px 0 rgb(0 0 0 / 20%); }
.fg-pad.is-down kbd { border-color: rgb(0 0 0 / 22%); background: rgb(255 255 255 / 30%); box-shadow: none; opacity: 1; }
.fg-finish__summary b { white-space: nowrap; }

/* ══ 水平太鼓式传送带（2026-12-21 方块去重叠重写）══════════════════
   方块横坐标严格等于「距离命中还有多少毫秒」：越远越靠右，命中时落在左侧鼓面。
   长条向右延伸自己的未来时长，尾部预留安全距；后续方块永远排在长条右侧。 */
.fg-rail.fg-rail--lane {
  container-type: inline-size;
  height: 172px;
  border-radius: 10px;
  background-color: var(--fg-lane-field);
  background-image:
    linear-gradient(to bottom, transparent 0 21%, rgb(255 255 255 / 3.2%) 21% 79%, transparent 79%),
    linear-gradient(to bottom, transparent calc(50% - 1px), rgb(255 255 255 / 7%) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px));
  background-size: 100% 100%, 100% 100%;
}
.fg-rail.fg-rail--lane.is-paused { filter: saturate(.72); }

.fg-beatline {
  position: absolute;
  top: 13px;
  bottom: 24px;
  z-index: 1;
  width: 1px;
  border-radius: 1px;
  background: rgb(255 255 255 / 24%);
  left: 0;
  pointer-events: none;
  transform: translate3d(calc(var(--fg-x, 0) * 1cqw), 0, 0) translateX(-50%);
  will-change: transform, opacity;
}
.fg-beatline.is-measure { width: 1.5px; background: rgb(255 255 255 / 42%); }

.fg-hitzone {
  position: absolute;
  left: var(--fg-target-x, 13%);
  top: 50%;
  z-index: 1;
  width: 56px;
  height: 56px;
  border: 2px solid var(--fg-lane-muted);
  border-radius: 50%;
  background: radial-gradient(circle, rgb(255 255 255 / 5%) 0 52%, transparent 53%);
  box-shadow: inset 0 0 0 5px rgb(0 0 0 / 14%);
  transform: translate(-50%, -50%);
  pointer-events: none;
  box-sizing: border-box;
  transition: border-color 100ms ease, transform 100ms ease;
}
.fg-hitzone::before {
  content: "";
  position: absolute;
  inset: 8px;
  border: 1px dashed var(--fg-lane-muted);
  border-radius: 50%;
  opacity: .55;
}
.fg-hitzone::after {
  content: "";
  position: absolute;
  inset: 18px;
  border-radius: 50%;
  background: var(--fg-lane-muted);
  opacity: .3;
  transition: background-color 100ms ease, opacity 100ms ease, transform 100ms ease;
}
.fg-rail.fg-rail--lane.is-hit-lift .fg-hitzone { border-color: var(--fg-lift); box-shadow: inset 0 0 0 5px rgb(var(--fg-lift-rgb) / 12%), 0 0 0 5px rgb(var(--fg-lift-rgb) / 13%), 0 0 20px rgb(var(--fg-lift-rgb) / 24%); transform: translate(-50%, -50%) scale(1.05); }
.fg-rail.fg-rail--lane.is-hit-lift .fg-hitzone::after { background: var(--fg-lift); opacity: .9; transform: scale(1.08); }
.fg-rail.fg-rail--lane.is-hit-open .fg-hitzone { border-color: var(--fg-open); box-shadow: inset 0 0 0 5px rgb(var(--fg-open-rgb) / 11%), 0 0 0 5px rgb(var(--fg-open-rgb) / 12%), 0 0 20px rgb(var(--fg-open-rgb) / 22%); transform: translate(-50%, -50%) scale(1.05); }
.fg-rail.fg-rail--lane.is-hit-open .fg-hitzone::after { background: var(--fg-open); opacity: .86; }
.fg-rail.fg-rail--lane.is-hit-peak .fg-hitzone { border-color: var(--fg-peak); box-shadow: inset 0 0 0 5px rgb(var(--fg-peak-rgb) / 14%), 0 0 0 5px rgb(var(--fg-peak-rgb) / 15%), 0 0 22px rgb(var(--fg-peak-rgb) / 30%); transform: translate(-50%, -50%) scale(1.07); }
.fg-rail.fg-rail--lane.is-hit-peak .fg-hitzone::after { background: var(--fg-peak); opacity: .95; transform: scale(1.1); }
.fg-rail.fg-rail--lane.is-paused .fg-hitzone { box-shadow: none; transform: translate(-50%, -50%); }

.fg-rail.fg-rail--lane .fg-hitline {
  left: var(--fg-target-x, 13%);
  right: auto;
  top: 10px;
  bottom: 12px;
  z-index: 3;
  width: 1px;
  height: auto;
  border-radius: 1px;
  background: linear-gradient(to bottom, transparent, var(--fg-lane-line) 18% 82%, transparent);
  opacity: .72;
  transform: translateX(-50%);
}
.fg-rail.fg-rail--lane .fg-hitline.is-hot { background: linear-gradient(to bottom, transparent, var(--fg-lane-line-hot) 18% 82%, transparent); opacity: .95; }
.fg-rail.fg-rail--lane .fg-hitline em {
  left: 50%;
  right: auto;
  top: auto;
  bottom: 1px;
  padding: 2px 5px;
  background: var(--fg-lane-field);
  color: var(--fg-lane-muted);
  font-size: 9px;
  line-height: 1.1;
  white-space: nowrap;
  transform: translateX(-50%);
}

.fg-rail.fg-rail--lane .fg-note {
  top: 50%;
  left: 0;
  z-index: 2;
  transform: translate3d(calc(var(--fg-x, 0) * 1cqw), -50%, 0) translateX(-50%);
  will-change: transform, opacity;
}
.fg-rail.fg-rail--lane .fg-note.is-passed:not(.is-active) { opacity: 0 !important; }
.fg-rail.fg-rail--lane .fg-note__head {
  position: relative;
  z-index: 2;
  width: 30px;
  height: 30px;
  min-width: 0;
  padding: 0;
  gap: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1.5px solid transparent;
  font-size: 0;
  line-height: 1;
  box-sizing: border-box;
  transition: transform 90ms ease, opacity 90ms ease;
}
.fg-rail.fg-rail--lane .fg-note__glyph { display: block; font: 800 15px/1 var(--fg-mono); letter-spacing: 0; }

/* 短提：暖珊瑚实心小鼓面 */
.fg-rail.fg-rail--lane .fg-note.is-quick-lift .fg-note__head {
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1.5px solid rgb(255 255 255 / 48%);
  border-radius: 50%;
  background: radial-gradient(circle at 36% 28%, #ffd7c8 0 8%, var(--fg-lift) 46%, #da785d 100%);
  color: var(--fg-lift-ink);
  box-shadow: 0 2px 0 rgb(0 0 0 / 26%), inset 0 -3px 0 rgb(0 0 0 / 13%), 0 0 0 2px rgb(var(--fg-lift-rgb) / 12%);
}
/* 短张：冷青空心鼓环 */
.fg-rail.fg-rail--lane .fg-note.is-quick-open .fg-note__head {
  width: 25px;
  height: 25px;
  padding: 0;
  border: 2px solid var(--fg-open);
  border-radius: 50%;
  background: radial-gradient(circle, rgb(var(--fg-open-rgb) / 20%) 0 34%, rgb(10 27 25 / 94%) 72%);
  color: var(--fg-open);
  box-shadow: inset 0 0 0 2px rgb(var(--fg-open-rgb) / 15%), 0 0 0 1px rgb(255 255 255 / 15%), 0 0 10px rgb(var(--fg-open-rgb) / 18%);
}
.fg-rail.fg-rail--lane .fg-note.is-quick-open .fg-note__glyph { font-size: 12px; }
/* 连拍：更小一号的暖色 Don，250ms 流里不拥挤 */
.fg-rail.fg-rail--lane .fg-note.is-flutter .fg-note__head {
  width: 21px;
  height: 21px;
  padding: 0;
  gap: 0;
  border: 1px solid rgb(255 255 255 / 42%);
  border-radius: 50%;
  background: radial-gradient(circle at 36% 28%, #ffd0bd 0 8%, rgb(var(--fg-lift-rgb) / 96%) 50%, #de7d62 100%);
  color: var(--fg-lift-ink);
  box-shadow: 0 1.5px 0 rgb(0 0 0 / 24%), inset 0 -2px 0 rgb(0 0 0 / 12%);
}
.fg-rail.fg-rail--lane .fg-note.is-flutter .fg-note__glyph { font-size: 11px; }
/* 长提 / 强提：珊瑚实心圆头 */
.fg-rail.fg-rail--lane .fg-note.is-hold-lift .fg-note__head {
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1.5px solid rgb(255 255 255 / 52%);
  border-radius: 50%;
  background: radial-gradient(circle at 36% 28%, #ffe0d3 0 8%, var(--fg-lift) 46%, #d97358 100%);
  color: var(--fg-lift-ink);
  box-shadow: 0 2px 0 rgb(0 0 0 / 26%), inset 0 -3px 0 rgb(0 0 0 / 12%);
}
.fg-rail.fg-rail--lane .fg-note.is-hold-lift .fg-note__glyph { font-size: 15px; }
/* 长张：冷青空心长条头 */
.fg-rail.fg-rail--lane .fg-note.is-hold-open .fg-note__head {
  width: 31px;
  height: 31px;
  padding: 0;
  border: 2px solid var(--fg-open);
  border-radius: 50%;
  background: radial-gradient(circle, rgb(var(--fg-open-rgb) / 22%) 0 36%, rgb(10 27 25 / 96%) 74%);
  color: var(--fg-open);
  box-shadow: inset 0 0 0 2px rgb(var(--fg-open-rgb) / 16%), 0 0 0 1px rgb(255 255 255 / 16%), 0 0 12px rgb(var(--fg-open-rgb) / 20%);
}
.fg-rail.fg-rail--lane .fg-note.is-hold-open .fg-note__glyph { font-size: 15px; }
/* 阶梯：方形小音块，头与分段长条呼应 */
.fg-rail.fg-rail--lane .fg-note.is-stairs-up .fg-note__head {
  width: 31px;
  height: 31px;
  padding: 0;
  border: 1.5px solid rgb(255 255 255 / 48%);
  border-radius: 9px;
  background: linear-gradient(135deg, rgb(var(--fg-lift-rgb) / 72%) 0 38%, var(--fg-lift) 62% 100%);
  color: var(--fg-lift-ink);
  box-shadow: 0 2px 0 rgb(0 0 0 / 24%), inset 0 0 0 1px rgb(255 255 255 / 15%);
}
.fg-rail.fg-rail--lane .fg-note.is-stairs-up .fg-note__glyph { font-size: 15px; }
.fg-rail.fg-rail--lane .fg-note.is-stairs-down .fg-note__head {
  width: 31px;
  height: 31px;
  padding: 0;
  border: 2px solid var(--fg-open);
  border-radius: 9px;
  background: linear-gradient(135deg, rgb(var(--fg-open-rgb) / 30%) 0 40%, rgb(10 27 25 / 96%) 68% 100%);
  color: var(--fg-open);
  box-shadow: inset 0 0 0 1px rgb(var(--fg-open-rgb) / 22%), 0 0 0 1px rgb(255 255 255 / 14%);
}
.fg-rail.fg-rail--lane .fg-note.is-stairs-down .fg-note__glyph { font-size: 15px; }
/* 强提：金色大音符 + 外圈 */
.fg-rail.fg-rail--lane .fg-note.is-peak-lift .fg-note__head {
  width: 38px;
  height: 38px;
  padding: 0;
  border: 2px solid rgb(255 255 255 / 70%);
  border-radius: 50%;
  background: radial-gradient(circle at 36% 27%, #fff1bd 0 9%, var(--fg-peak) 48%, #d9a63f 100%);
  color: var(--fg-peak-ink);
  box-shadow: 0 3px 0 rgb(0 0 0 / 26%), inset 0 -3px 0 rgb(0 0 0 / 11%), 0 0 0 3px rgb(var(--fg-peak-rgb) / 26%), 0 0 15px rgb(var(--fg-peak-rgb) / 24%);
}
.fg-rail.fg-rail--lane .fg-note.is-peak-lift .fg-note__head::after {
  content: "";
  position: absolute;
  inset: -7px;
  border: 1.5px solid rgb(var(--fg-peak-rgb) / 66%);
  border-radius: 50%;
  pointer-events: none;
}
.fg-rail.fg-rail--lane .fg-note.is-peak-lift .fg-note__glyph { font-size: 18px; }

.fg-rail.fg-rail--lane .fg-note.is-imminent:not(.is-active) .fg-note__head { filter: brightness(1.08); }
.fg-rail.fg-rail--lane .fg-note.is-active.is-tap .fg-note__head { animation: fg-token-hit 180ms var(--fg-ease-out) both; }
.fg-rail.fg-rail--lane .fg-note.is-head-hidden .fg-note__head,
.fg-rail.fg-rail--lane .fg-note.is-hold.is-active .fg-note__head { opacity: 0; transform: scale(.58); box-shadow: none; }
.fg-rail.fg-rail--lane .fg-note.is-passed .fg-note__head { filter: grayscale(.4); }
.fg-rail.fg-rail--lane .fg-note.is-passed.is-hold .fg-note__head { opacity: .55; filter: none; }

/* 长条：从头部中心向未来（右）延伸；宽度由剩余毫秒直接换算，随时间在判定鼓面处流尽。 */
.fg-rail.fg-rail--lane .fg-note__beam {
  position: absolute;
  left: 0;
  top: 50%;
  bottom: auto;
  z-index: 1;
  width: calc(var(--fg-w, 0) * 1cqw);
  pointer-events: none;
  height: 13px;
  transform: translate3d(calc(var(--fg-x, 0) * 1cqw), -50%, 0);
  overflow: hidden;
  border: 0;
  border-radius: 4px 8px 8px 4px;
  background: linear-gradient(90deg, rgb(var(--fg-lift-rgb) / 42%) 0%, rgb(var(--fg-lift-rgb) / 86%) 88%, var(--fg-lift) 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 34%), inset 0 -2px 0 rgb(0 0 0 / 15%);
  box-sizing: border-box;
}
.fg-rail.fg-rail--lane .fg-note__beam::after {
  content: "";
  position: absolute;
  left: auto;
  right: 0;
  top: 0;
  bottom: 0;
  width: 5px;
  height: auto;
  border-radius: 0 8px 8px 0;
  background: rgb(255 255 255 / 46%);
  opacity: 1;
}
.fg-rail.fg-rail--lane .fg-note__beam.is-hold-open {
  height: 13px;
  border: 1px dashed rgb(var(--fg-open-rgb) / 82%);
  border-radius: 4px 8px 8px 4px;
  background: linear-gradient(90deg, rgb(var(--fg-open-rgb) / 25%) 0%, rgb(var(--fg-open-rgb) / 58%) 82%, rgb(var(--fg-open-rgb) / 86%) 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 22%);
}
.fg-rail.fg-rail--lane .fg-note__beam.is-hold-open::after { background: rgb(var(--fg-open-rgb) / 88%); }
.fg-rail.fg-rail--lane .fg-note__beam.is-peak-lift {
  height: 17px;
  border: 1px solid rgb(var(--fg-peak-rgb) / 58%);
  border-radius: 5px 9px 9px 5px;
  background: linear-gradient(90deg, rgb(var(--fg-peak-rgb) / 46%) 0%, rgb(var(--fg-peak-rgb) / 86%) 84%, var(--fg-peak) 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 40%), 0 0 12px rgb(var(--fg-peak-rgb) / 20%);
}
.fg-rail.fg-rail--lane .fg-note__beam.is-peak-lift::after { background: rgb(255 244 198 / 70%); }
.fg-rail.fg-rail--lane .fg-note__beam.is-stairs-up {
  height: 28px;
  border: 0;
  border-radius: 0;
  background: linear-gradient(90deg, rgb(var(--fg-lift-rgb) / 48%) 0%, rgb(var(--fg-lift-rgb) / 78%) 48%, var(--fg-lift) 100%);
  box-shadow: none;
  clip-path: polygon(0 100%, 0 74%, 33% 74%, 33% 50%, 66% 50%, 66% 24%, 100% 24%, 100% 100%);
}
.fg-rail.fg-rail--lane .fg-note__beam.is-stairs-down {
  height: 28px;
  border: 0;
  border-radius: 0;
  background: linear-gradient(90deg, rgb(var(--fg-open-rgb) / 78%) 0%, rgb(var(--fg-open-rgb) / 52%) 52%, rgb(var(--fg-open-rgb) / 32%) 100%);
  box-shadow: none;
  clip-path: polygon(0 24%, 34% 24%, 34% 50%, 67% 50%, 67% 74%, 100% 74%, 100% 100%, 0 100%);
}
.fg-rail.fg-rail--lane .fg-note__beam.is-stairs-up::after,
.fg-rail.fg-rail--lane .fg-note__beam.is-stairs-down::after { width: 4px; border-radius: 0; background: rgb(255 255 255 / 36%); }
.fg-rail.fg-rail--lane .fg-note__beam.is-active:not(.is-passed) { filter: brightness(1.12); }
.fg-rail.fg-rail--lane .fg-note__beam.is-passed { opacity: 0; }
.fg-card[data-fg-mode='paused'] .fg-note__beam { filter: saturate(.7); }
.fg-rail.fg-rail--lane.is-paused .fg-beatline { opacity: .35 !important; }

@keyframes fg-token-hit {
  0% { transform: scale(.86); filter: brightness(1.22); }
  45% { transform: scale(1.2); filter: brightness(1.15); }
  100% { transform: scale(1); filter: brightness(1); }
}
@media (prefers-reduced-motion: reduce) {
  .fg-rail.fg-rail--lane .fg-note,
  .fg-rail.fg-rail--lane .fg-note__head,
  .fg-rail.fg-rail--lane .fg-note__beam,
  .fg-beatline,
  .fg-hitzone { animation: none !important; transition: none !important; }
}
/* ══ 自适应性能档位 ══════════════════════════════════════════════
   轨道音符和节拍线已用 transform / cqw 驱动，不再每帧触发布局。
   balanced：移除最贵的 SVG 滤镜/粒子与连续脉冲；lowPower：再关掉装饰动画和过渡，
   保留位置更新与动作颜色，游戏判定与操作完全不变。 */
.fg-root.is-balanced .focus-figure__disc,
.fg-root.is-balanced .fg-note__head,
.fg-root.is-balanced .fg-note__beam,
.fg-root.is-balanced .focus-figure__feedback,
.fg-root.is-balanced .fg-hitzone {
  filter: none !important;
}
.fg-root.is-balanced .focus-figure__pulse,
.fg-root.is-balanced .focus-figure__feedback {
  display: none !important;
}
.fg-root.is-balanced .fg-note.is-active.is-tap .fg-note__head {
  animation: none !important;
}
.fg-root.is-balanced *,
.fg-root.is-balanced *::before,
.fg-root.is-balanced *::after,
.fg-root.is-low-power *,
.fg-root.is-low-power *::before,
.fg-root.is-low-power *::after {
  animation: none !important;
  transition: none !important;
}
/* 位置 / 骨架过渡只做 transform，成本低且能避免 20–30fps 重绘下的跳格，因此在两个性能档都保留。 */
.fg-root.is-balanced .focus-figure__torso-part,
.fg-root.is-balanced .focus-figure__pelvis-part,
.fg-root.is-balanced .focus-figure__shin-part,
.fg-root.is-balanced .focus-figure__core-position,
.fg-root.is-low-power .focus-figure__torso-part,
.fg-root.is-low-power .focus-figure__pelvis-part,
.fg-root.is-low-power .focus-figure__shin-part,
.fg-root.is-low-power .focus-figure__core-position {
  transition: transform 110ms linear !important;
}
.fg-root.is-low-power .focus-figure__disc,
.fg-root.is-low-power .focus-figure__feedback,
.fg-root.is-low-power .fg-note__head,
.fg-root.is-low-power .fg-note__beam,
.fg-root.is-low-power .fg-hitzone,
.fg-root.is-low-power .fg-rail {
  filter: none !important;
}
.fg-root.is-low-power .focus-figure__pulse,
.fg-root.is-low-power .focus-figure__feedback {
  display: none !important;
}


/* ══ 原创语义图标：提 = 菊花（光线向内聚）/ 扩张 = 太阳（光线向外散）════════ */
.focus-mark { display: block; overflow: visible; flex: 0 0 auto; }
.focus-mark__rays { color: var(--focus-mark-accent, currentColor); transform-box: fill-box; transform-origin: center; }
.focus-mark__rays--in { animation: focus-rays-in 1.15s cubic-bezier(.22,1,.36,1) infinite; }
.focus-mark__rays--out { animation: focus-rays-out 1.15s cubic-bezier(.22,1,.36,1) infinite; }
.focus-mark__petals ellipse, .focus-mark__center { fill: currentColor; }
.focus-mark__sun-core { fill: currentColor; }
.focus-mark__sun-rays line { stroke: currentColor; }

.fg-rail.fg-rail--lane .fg-note__glyph { display: block; width: 17px; height: 17px; font-size: 0; overflow: visible; }
.fg-rail.fg-rail--lane .fg-note.is-flutter .fg-note__glyph { width: 13px; height: 13px; }
.fg-rail.fg-rail--lane .fg-note.is-quick-open .fg-note__glyph { width: 15px; height: 15px; }
.fg-rail.fg-rail--lane .fg-note.is-stairs-up .fg-note__glyph,
.fg-rail.fg-rail--lane .fg-note.is-stairs-down .fg-note__glyph { width: 16px; height: 16px; }
.fg-rail.fg-rail--lane .fg-note.is-peak-lift .fg-note__glyph { width: 21px; height: 21px; }
.fg-note.is-lift .focus-mark { --focus-mark-accent: var(--fg-lift); }
.fg-note.is-open .focus-mark { --focus-mark-accent: var(--fg-open); }
.fg-note.is-peak-lift .focus-mark { --focus-mark-accent: var(--fg-peak); }

/* 同步按键命中：判定鼓心闪光（错拍 / 漏拍不触发；自动结算不触发） */
.fg-targetflash {
  position: absolute;
  left: var(--fg-target-x, 13%);
  top: 50%;
  z-index: 4;
  width: 74px;
  height: 74px;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, -50%);
  --flash-rgb: var(--fg-lift-rgb);
  animation: fg-target-flash 220ms var(--fg-ease-out) both;
}
.fg-targetflash.is-open { --flash-rgb: var(--fg-open-rgb); }
.fg-targetflash.is-peak-lift { --flash-rgb: var(--fg-peak-rgb); }
.fg-targetflash::before {
  content: "";
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  background: repeating-conic-gradient(from 0deg, rgb(255 255 255 / 88%) 0 3deg, transparent 3deg 22.5deg);
  -webkit-mask: radial-gradient(circle, transparent 0 24%, #000 30% 62%, transparent 72%);
  mask: radial-gradient(circle, transparent 0 24%, #000 30% 62%, transparent 72%);
  animation: fg-target-flash-rays 220ms ease-out both;
}
.fg-targetflash::after {
  content: "";
  position: absolute;
  inset: 13px;
  border-radius: 50%;
  background: radial-gradient(circle, rgb(255 255 255 / 98%) 0 18%, rgb(var(--flash-rgb) / 92%) 38%, rgb(var(--flash-rgb) / 38%) 56%, transparent 72%);
  mix-blend-mode: screen;
  animation: fg-target-flash-core 220ms ease-out both;
}

@keyframes focus-rays-in {
  0% { opacity: 0; transform: scale(1.5) rotate(0deg); }
  32% { opacity: .95; }
  100% { opacity: 0; transform: scale(.54) rotate(22deg); }
}
@keyframes focus-rays-out {
  0% { opacity: 0; transform: scale(.5) rotate(0deg); }
  34% { opacity: .95; }
  100% { opacity: 0; transform: scale(1.62) rotate(22deg); }
}
@keyframes fg-target-flash {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(.55) rotate(-10deg); }
  18% { opacity: 1; }
  55% { opacity: .9; }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.45) rotate(4deg); }
}
@keyframes fg-target-flash-rays {
  0% { opacity: .2; transform: scale(.55) rotate(-12deg); }
  36% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.35) rotate(10deg); }
}
@keyframes fg-target-flash-core {
  0% { opacity: 0; transform: scale(.4); }
  20% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.75); }
}
@media (prefers-reduced-motion: reduce) {
  .focus-mark__rays { animation: none !important; opacity: .58; transform: none; }
  .fg-targetflash { animation: fg-target-flash-soft 220ms linear both; }
  .fg-targetflash::before, .fg-targetflash::after { animation: none !important; display: none; }
  @keyframes fg-target-flash-soft { 0% { opacity: 0; } 25% { opacity: .85; } 100% { opacity: 0; } }
}


/* ══ 难度切换（Grok / Claude Code / ChatGPT 品牌徽标）与音乐选择 ═══════ */
.fg-intro { position: relative; }
.fg-difficulty {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 11px 0 9px;
  border: 1px solid rgb(255 255 255 / 26%);
  border-radius: 999px;
  background: rgb(255 255 255 / 6%);
  color: var(--fg-lane-text);
  font-family: var(--fg-font);
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease, transform 90ms ease;
}
.fg-difficulty .focus-difficulty-mark { width: 21px; height: 21px; --focus-mark-accent: currentColor; color: inherit; }
.focus-difficulty-mark path { fill: currentColor; }
.fg-difficulty__label { font-size: 12px; font-weight: 750; letter-spacing: .02em; }
/* 1 Grok：中性黑白；2 Claude Code：品牌橙（lift 色）；3 ChatGPT：青绿（open 色）。 */
.fg-difficulty.is-level-1 { color: var(--fg-lane-text); border-color: rgb(255 255 255 / 38%); background: rgb(255 255 255 / 8%); }
.fg-difficulty.is-level-2 { color: var(--fg-lift); border-color: rgb(var(--fg-lift-rgb) / 48%); background: rgb(var(--fg-lift-rgb) / 11%); }
.fg-difficulty.is-level-3 { color: var(--fg-open); border-color: rgb(var(--fg-open-rgb) / 46%); background: rgb(var(--fg-open-rgb) / 10%); }
.fg-difficulty:hover { background: rgb(255 255 255 / 13%); }
.fg-difficulty.is-level-1:hover { background: rgb(255 255 255 / 13%); }
.fg-difficulty.is-level-2:hover { background: rgb(var(--fg-lift-rgb) / 19%); }
.fg-difficulty.is-level-3:hover { background: rgb(var(--fg-open-rgb) / 17%); }
.fg-difficulty:active { transform: scale(.97); }
.fg-difficulty:focus-visible { outline: 2px solid var(--fg-lift); outline-offset: 2px; }
.fg-difficulty--intro { position: absolute; top: -2px; right: 0; z-index: 2; }

.fg-runhead { min-height: 44px; }
.fg-runhead__lead { min-width: 0; display: inline-flex; align-items: center; gap: 2px; }
.fg-reset--inline { width: 44px; height: 44px; margin: -6px 0 -6px -8px; }
.fg-runhead > .fg-difficulty { flex: 0 0 auto; }

.fg-railhead__tools { min-width: 0; display: inline-flex; align-items: center; justify-content: flex-end; gap: 7px; }
.fg-musicbtn {
  min-width: 0;
  min-height: 28px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 999px;
  background: rgb(255 255 255 / 5%);
  color: var(--fg-lane-text);
  font-family: var(--fg-font);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 100ms ease, border-color 100ms ease, color 100ms ease;
}
.fg-musicbtn .fg-icon { width: 13px; height: 13px; flex: 0 0 auto; }
.fg-musicbtn span { overflow: hidden; text-overflow: ellipsis; max-width: 72px; }
.fg-musicbtn:hover { background: rgb(255 255 255 / 11%); border-color: rgb(255 255 255 / 26%); }
.fg-musicbtn:focus-visible { outline: 2px solid var(--fg-lift); outline-offset: 2px; }
.fg-musicbtn.is-off { color: var(--fg-lane-muted); border-style: dashed; opacity: .82; }
.fg-intro__meta { flex-wrap: wrap; justify-content: center; row-gap: 6px; }
.fg-intro__meta .fg-musicbtn { min-height: 30px; }
.fg-finish__detail { text-wrap: balance; }
@media (prefers-reduced-motion: reduce) {
  .fg-difficulty, .fg-musicbtn { transition: none; }
}
`
