export const FOCUS_GAME_CSS = `/* 未白工位练习 · 卡片版（本地应用贴边侧栏）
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
.fg-art { display: block; overflow: visible; }
.fg-art--intro { width: 176px; height: 108px; }
.fg-art--run { width: 136px; height: 83px; }
.fg-figure--finish .fg-art { width: 148px; height: 90px; }
.fg-art__stroke { stroke: var(--fg-figure-line); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.fg-art__furniture { stroke: var(--fg-figure-aux); stroke-width: 1.45; stroke-linecap: round; stroke-linejoin: round; }
.fg-art__soft { stroke: var(--fg-figure-aux); stroke-width: 1.2; stroke-linecap: round; opacity: .62; }
.fg-art__keys { opacity: 0; transition: opacity 180ms ease; }
.fg-art__keys rect { fill: var(--fg-accent); }
.fg-card[data-fg-boss='near'] .fg-art__keys { opacity: .9; }
.fg-card[data-fg-boss='near'] .fg-art__keys rect:nth-child(2) { animation: fg-typing 360ms steps(2, end) infinite; }
.fg-card[data-fg-boss='near'] .fg-art__keys rect:nth-child(3) { animation: fg-typing 440ms steps(2, end) 90ms infinite; }
.fg-core-halo { fill: rgb(var(--fg-accent-rgb) / 12%); stroke: rgb(var(--fg-accent-rgb) / 30%); stroke-width: 1; transform-box: fill-box; transform-origin: center; transition: opacity 260ms var(--fg-ease-out), transform 340ms var(--fg-ease-out); }
.fg-core-pulse { fill: none; stroke: rgb(var(--fg-accent-rgb) / 52%); stroke-width: 1; transform-box: fill-box; transform-origin: center; opacity: 0; }
.fg-core-disc { fill: var(--fg-accent); opacity: .96; filter: drop-shadow(0 0 7px rgb(var(--fg-accent-rgb) / 48%)); transition: opacity 240ms var(--fg-ease-out), filter 300ms var(--fg-ease-out); }
.fg-core-ring { fill: none; stroke: rgb(var(--fg-accent-rgb) / 75%); stroke-width: 1.2; transition: opacity 240ms ease; }
.fg-core-arrow { fill: none; stroke: var(--fg-accent-ink); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; transform-box: fill-box; transform-origin: center; transition: opacity 220ms var(--fg-ease-out), transform 300ms var(--fg-ease-out), stroke 220ms ease; }
.fg-core-arrow--down { stroke: var(--fg-accent); }
.fg-art.is-idle .fg-core-halo { opacity: .96; }
.fg-art.is-idle .fg-core-disc { opacity: 1; }
.fg-art.is-running .fg-core-halo { opacity: .42; transform: scale(.94); }
.fg-art.is-running .fg-core-disc { opacity: .32; filter: none; }
.fg-art.is-running .fg-core-ring { opacity: .5; }
.fg-art.is-running .fg-core-pulse { animation: none; opacity: 0; }
.fg-art.is-running.is-up .fg-core-halo { opacity: .98; transform: scale(1.07) translateY(-.6px); }
.fg-art.is-running.is-up .fg-core-disc { opacity: 1; filter: drop-shadow(0 0 8px rgb(var(--fg-accent-rgb) / 55%)); }
.fg-art.is-running.is-up .fg-core-ring { opacity: .9; }
.fg-art.is-running.is-up .fg-core-arrow--up { opacity: .9; transform: translateY(-.4px); }
.fg-art.is-running.is-up .fg-core-pulse { animation: fg-core-pulse 2.4s var(--fg-ease-out) infinite; }
.fg-art.is-running.is-up.is-holding .fg-core-halo { opacity: 1; transform: scale(1.15) translateY(-1.2px); }
.fg-art.is-running.is-up.is-holding .fg-core-pulse { animation-duration: 2.8s; }
.fg-art.is-running.is-down .fg-core-halo { opacity: .5; }
.fg-art.is-running.is-down .fg-core-arrow--down { opacity: .9; transform: translateY(.4px); }
.fg-art.is-paused .fg-core-halo { opacity: .35; transform: scale(.95); }
.fg-art.is-paused .fg-core-disc { opacity: .34; filter: none; }
.fg-art.is-paused .fg-core-ring { opacity: .42; }
.fg-art.is-paused .fg-core-pulse { animation: none; opacity: 0; }
.fg-art.is-paused .fg-core-arrow { opacity: .35; }
.fg-art.is-finished .fg-core-halo { opacity: .68; transform: scale(1.02); }
.fg-art.is-finished .fg-core-disc { opacity: .78; filter: drop-shadow(0 0 6px rgb(var(--fg-accent-rgb) / 35%)); }
.fg-art.is-finished .fg-core-arrow { opacity: 0; }
.fg-art.is-finished .fg-core-pulse { animation: none; opacity: 0; }
.fg-card[data-fg-boss='near'] .fg-art.is-running.is-up.is-holding .fg-core-halo { transform: scale(1.05) translateY(-.4px); opacity: .75; }
.fg-card[data-fg-boss='near'] .fg-art.is-running.is-up.is-holding .fg-core-pulse { animation-duration: 3.4s; opacity: .35; }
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
.fg-finish__detail { margin: 7px 0 0; color: var(--fg-muted); font-size: 12px; line-height: 1.5; }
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

@keyframes fg-core-pulse { 0% { opacity: .58; transform: scale(.72); } 70%, 100% { opacity: 0; transform: scale(1.65); } }
@keyframes fg-typing { from { transform: translateY(0); } to { transform: translateY(.8px); } }
@keyframes fg-fade-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }
@keyframes fg-feedback-in { from { opacity: .35; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .fg-root *, .fg-root *::before, .fg-root *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
  .fg-card[data-fg-boss='near'] .fg-art__keys rect { transform: none; }
}
`
