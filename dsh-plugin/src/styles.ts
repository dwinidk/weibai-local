export const WEIBAI_CSS = `
/* 未白本地版 DSH workspace. Notes tokens mirror weibai-local/src/renderer/src/styles.css (notes-ui-spec 1.1.0). */
.wb-app {
  --wb-serif: "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif;
  --wb-sans: "Noto Sans SC", "Microsoft YaHei UI", "PingFang SC", "Segoe UI", system-ui, sans-serif;
  --wb-mono: "DM Mono", "Cascadia Mono", "SFMono-Regular", Consolas, monospace;
  --wb-surface: #f4f1e7;
  --wb-elevated: #ece9de;
  --wb-editor: #f8f5ec;
  --wb-ink: #26342e;
  --wb-text-secondary: #6c7772;
  --wb-text-tertiary: #929a95;
  --wb-border: rgb(55 72 64 / 25%);
  --wb-separator: rgb(55 72 64 / 16%);
  --wb-green: #66857a;
  --wb-folder: #607f72;
  --wb-focus: #587970;
  --wb-danger: #a06158;
  --wb-danger-soft: #fbefeb;
  --wb-amber: #be8735;
  --wb-amber-soft: #f3eddf;
  --wb-green-soft: #dde3dc;
  --wb-acid: #e4f34a;
  --wb-current-bg: rgb(93 119 110 / 7%);
  --wb-current-inset: inset 0 0 0 1px rgb(93 119 110 / 12%);
  --wb-current-shadow: none;
  --wb-nav-bg: rgb(93 119 110 / 8%);
  --wb-nav-text: #30433c;
  --wb-nav-inset: none;
  --wb-accent: var(--wb-green);
  --wb-accent-width: 2px;
  --wb-accent-height: 24px;
  --wb-nav-accent-width: 2px;
  --wb-nav-accent-height: 100%;
  --wb-header-bg: var(--wb-surface);
  --wb-header-text: var(--wb-ink);
  --wb-header-muted: var(--wb-text-tertiary);
  --wb-header-sep: rgb(62 78 70 / 22%);
  --wb-header-logo: var(--wb-green);
  --wb-header-focus: var(--wb-focus);
  --wb-search-radius: 5px;
  --wb-card-radius: 6px;
  --wb-nav-radius: 5px;
  --wb-thumb-radius: 5px;
  --wb-image-radius: 6px;
  --wb-outline-bg: #f1eee5;
  --wb-outline-border: rgb(55 72 64 / 18%);
  --wb-outline-text: #26342e;
  --wb-outline-muted: #6c7772;
  --wb-outline-faint: #929a95;
  --wb-outline-hover: rgb(55 72 64 / 5%);
  --wb-outline-active-bg: rgb(102 133 122 / 8%);
  --wb-outline-active: #587970;
  --wb-outline-marker: #66857a;
  --wb-primary: #354a43;
  --wb-primary-hover: #2d4039;
  --wb-on-primary: #ffffff;
  --wb-primary-bg: var(--wb-primary);
  --wb-primary-bg-hover: var(--wb-primary-hover);
  --wb-primary-color: var(--wb-on-primary);
  --wb-primary-radius: var(--wb-nav-radius);
  --wb-primary-shadow: 0 6px 15px rgb(49 71 64 / 18%);
  --wb-primary-press: 1px;
  --wb-progress-height: 2px;
  --wb-progress-radius: 0;
  --wb-progress-track: var(--wb-separator);
  --wb-progress-fill: var(--wb-green);
  --wb-detail-hover: rgb(93 119 110 / 3.5%);
  --wb-popover-bg: #f1eee6;
  --wb-popover-shadow: 0 12px 30px rgb(20 28 24 / 18%);
  --wb-popover-backdrop: none;
  --wb-topbar-h: 58px;
  --wb-topbar-hover-bg: var(--wb-elevated);
  --wb-topbar-hover-color: var(--wb-ink);
  --wb-focus-active-bg: rgb(102 133 122 / 10%);
  --wb-focus-active-color: #587970;
  --wb-focus-active-inset: none;
  --wb-switch-bg: transparent;
  --wb-switch-border: transparent;
  --wb-switch-radius: 0;
  --wb-switch-pad: 0;
  --wb-switch-height: 100%;
  --wb-switch-gap: 20px;
  --wb-switch-tab-height: 100%;
  --wb-switch-tab-radius: 0;
  --wb-switch-tab-padding: 0 4px;
  --wb-switch-tab-color: var(--wb-header-muted);
  --wb-switch-hover-bg: transparent;
  --wb-switch-hover-color: var(--wb-header-text);
  --wb-switch-hover-radius: 0;
  --wb-switch-active-bg: transparent;
  --wb-switch-active-color: var(--wb-header-text);
  --wb-switch-active-shadow: none;
  --wb-switch-indicator: var(--wb-header-text);
  --wb-switch-indicator-display: block;
  --wb-swatch-paper: #d8cfb8;
  --wb-swatch-mist: #8bb3bf;
  --wb-swatch-fluorite: #e4f34a;
  --wb-app-bg: #f4f1e7;
  --wb-app-image: linear-gradient(rgb(64 76 70 / 2.2%) 1px, transparent 1px), linear-gradient(90deg, rgb(64 76 70 / 1.8%) 1px, transparent 1px);
  --wb-app-size: 4px 4px;
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  container-type: inline-size;
  container-name: wb;
  background-color: var(--wb-app-bg, var(--wb-surface));
  background-image: var(--wb-app-image, none);
  background-size: var(--wb-app-size, auto);
  color: var(--wb-ink);
  font-family: var(--wb-sans);
  font-size: 13px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.wb-app[data-wb-theme='light'] { color-scheme: light; }
.wb-app[data-wb-theme='dark'] { color-scheme: dark; }
.wb-app *, .wb-app *::before, .wb-app *::after { box-sizing: border-box; }
.wb-app button, .wb-app input, .wb-app textarea, .wb-app select { font-family: inherit; }
.wb-app button { -webkit-tap-highlight-color: transparent; }
.wb-app button:focus-visible { outline: 2px solid var(--wb-focus); outline-offset: 2px; }
.wb-app input:focus-visible, .wb-app select:focus-visible { outline: none; }
.wb-app .wb-topbar button:focus-visible { outline-color: var(--wb-header-focus); }

/* ── paper / dark ─────────────────────────────────────── */
.wb-app[data-wb-skin='paper'][data-wb-theme='dark'] {
  --wb-surface: #1f2522;
  --wb-elevated: #282f2b;
  --wb-editor: #202824;
  --wb-ink: #e6e8e1;
  --wb-text-secondary: #a7b0aa;
  --wb-text-tertiary: #747f79;
  --wb-border: rgb(198 209 202 / 20%);
  --wb-separator: rgb(198 209 202 / 13%);
  --wb-green: #9cb7ac;
  --wb-folder: #94b3a5;
  --wb-focus: #9cb7ac;
  --wb-danger: #d19387;
  --wb-danger-soft: #3a2927;
  --wb-amber: #c99a4d;
  --wb-amber-soft: #3b3325;
  --wb-green-soft: #34423c;
  --wb-current-bg: rgb(156 183 172 / 7%);
  --wb-current-inset: inset 0 0 0 1px rgb(156 183 172 / 12%);
  --wb-current-shadow: none;
  --wb-nav-bg: rgb(156 183 172 / 10%);
  --wb-nav-text: #e1e7e3;
  --wb-nav-inset: none;
  --wb-nav-accent-width: 2px;
  --wb-nav-accent-height: 100%;
  --wb-header-bg: var(--wb-surface);
  --wb-header-text: var(--wb-ink);
  --wb-header-muted: var(--wb-text-tertiary);
  --wb-header-sep: rgb(180 194 186 / 18%);
  --wb-header-logo: var(--wb-green);
  --wb-header-focus: var(--wb-focus);
  --wb-outline-bg: #1c221f;
  --wb-outline-border: rgb(198 209 202 / 16%);
  --wb-outline-text: #e6e8e1;
  --wb-outline-muted: #a7b0aa;
  --wb-outline-faint: #747f79;
  --wb-outline-hover: rgb(198 209 202 / 6%);
  --wb-outline-active-bg: rgb(156 183 172 / 8%);
  --wb-outline-active: #9cb7ac;
  --wb-outline-marker: #9cb7ac;
  --wb-primary: #8ca399;
  --wb-primary-hover: #9ab0a6;
  --wb-on-primary: #18211d;
  --wb-primary-shadow: 0 6px 15px rgb(0 0 0 / 28%);
  --wb-detail-hover: rgb(156 183 172 / 5%);
  --wb-popover-bg: #242c28;
  --wb-popover-shadow: 0 16px 36px rgb(0 0 0 / 38%);
  --wb-focus-active-bg: rgb(156 183 172 / 10%);
  --wb-focus-active-color: #9cb7ac;
  --wb-focus-active-inset: none;
  --wb-switch-indicator: var(--wb-header-text);
  --wb-app-bg: #1f2522;
  --wb-app-image: linear-gradient(rgb(220 232 227 / 2.2%) 1px, transparent 1px), linear-gradient(90deg, rgb(220 232 227 / 1.8%) 1px, transparent 1px);
  --wb-app-size: 4px 4px;
}

/* ── mist / light ─────────────────────────────────────── */
.wb-app[data-wb-skin='mist'][data-wb-theme='light'] {
  --wb-surface: rgb(235 244 247 / 72%);
  --wb-elevated: rgb(255 255 255 / 38%);
  --wb-editor: rgb(246 251 252 / 82%);
  --wb-ink: #263640;
  --wb-text-secondary: #667b84;
  --wb-text-tertiary: #8da0a7;
  --wb-border: rgb(255 255 255 / 52%);
  --wb-separator: rgb(73 103 115 / 16%);
  --wb-green: #547c80;
  --wb-folder: #4f7b7d;
  --wb-focus: #477d86;
  --wb-danger: #a66768;
  --wb-danger-soft: #f5e7e8;
  --wb-amber: #b88950;
  --wb-amber-soft: #f3eadc;
  --wb-green-soft: rgb(92 129 131 / 13%);
  --wb-current-bg: linear-gradient(135deg, rgb(255 255 255 / 34%), rgb(205 224 231 / 20%));
  --wb-current-inset: inset 0 0 0 1px rgb(255 255 255 / 42%);
  --wb-current-shadow: 0 5px 16px rgb(55 88 102 / 5.5%);
  --wb-nav-bg: rgb(255 255 255 / 28%);
  --wb-nav-text: #263640;
  --wb-nav-inset: inset 0 0 0 1px rgb(255 255 255 / 38%);
  --wb-accent-width: 3px;
  --wb-accent-height: 24px;
  --wb-nav-accent-width: 3px;
  --wb-nav-accent-height: 14px;
  --wb-header-bg: rgb(255 255 255 / 26%);
  --wb-header-text: var(--wb-ink);
  --wb-header-muted: var(--wb-text-tertiary);
  --wb-header-sep: rgb(73 103 115 / 16%);
  --wb-header-logo: var(--wb-green);
  --wb-header-focus: var(--wb-focus);
  --wb-search-radius: 10px;
  --wb-card-radius: 10px;
  --wb-nav-radius: 9px;
  --wb-thumb-radius: 8px;
  --wb-image-radius: 12px;
  --wb-outline-bg: rgb(226 239 243 / 38%);
  --wb-outline-border: rgb(73 103 115 / 14%);
  --wb-outline-text: #263640;
  --wb-outline-muted: #667b84;
  --wb-outline-faint: #8da0a7;
  --wb-outline-hover: rgb(255 255 255 / 22%);
  --wb-outline-active-bg: rgb(255 255 255 / 30%);
  --wb-outline-active: #477d86;
  --wb-outline-marker: #547c80;
  --wb-primary-bg: linear-gradient(135deg, #527779, #546f82);
  --wb-primary-bg-hover: linear-gradient(135deg, #48696d, #4a6578);
  --wb-primary-color: #ffffff;
  --wb-primary-radius: 10px;
  --wb-primary-shadow: 0 8px 20px rgb(55 84 98 / 20%), inset 0 1px rgb(255 255 255 / 20%);
  --wb-progress-radius: 4px;
  --wb-progress-track: rgb(76 109 123 / 14%);
  --wb-progress-fill: linear-gradient(90deg, #6f9898, #66869b);
  --wb-detail-hover: rgb(255 255 255 / 22%);
  --wb-popover-bg: rgb(246 251 252 / 96%);
  --wb-popover-backdrop: blur(18px);
  --wb-focus-active-bg: linear-gradient(145deg, rgb(255 255 255 / 48%), rgb(199 221 228 / 28%));
  --wb-focus-active-color: #477d86;
  --wb-focus-active-inset: inset 0 0 0 1px rgb(255 255 255 / 52%);
  --wb-switch-indicator: linear-gradient(90deg, #5c8183, #667f96);
  --wb-app-bg: #f2efe7;
  --wb-app-image: linear-gradient(155deg, rgb(246 251 252 / 92%), rgb(218 233 239 / 90%));
  --wb-app-size: auto;
}

/* ── mist / dark ──────────────────────────────────────── */
.wb-app[data-wb-skin='mist'][data-wb-theme='dark'] {
  --wb-surface: rgb(20 32 38 / 82%);
  --wb-elevated: rgb(255 255 255 / 7%);
  --wb-editor: rgb(25 39 50 / 84%);
  --wb-ink: #dce8eb;
  --wb-text-secondary: #9fb0b6;
  --wb-text-tertiary: #71868e;
  --wb-border: rgb(255 255 255 / 12%);
  --wb-separator: rgb(255 255 255 / 10%);
  --wb-green: #9bc0bd;
  --wb-folder: #9bc0bd;
  --wb-focus: #a8d1d0;
  --wb-danger: #d49a98;
  --wb-danger-soft: #3b2b2d;
  --wb-amber: #c7a165;
  --wb-amber-soft: #3a3329;
  --wb-green-soft: #263c40;
  --wb-current-bg: linear-gradient(135deg, rgb(105 139 146 / 12%), rgb(75 81 111 / 8%));
  --wb-current-inset: inset 0 0 0 1px rgb(183 214 220 / 10%);
  --wb-current-shadow: 0 6px 18px rgb(0 0 0 / 11%);
  --wb-nav-bg: rgb(151 192 195 / 9%);
  --wb-nav-text: #dce8eb;
  --wb-nav-inset: inset 0 0 0 1px rgb(183 214 220 / 10%);
  --wb-header-bg: rgb(255 255 255 / 6%);
  --wb-header-text: var(--wb-ink);
  --wb-header-muted: var(--wb-text-tertiary);
  --wb-header-sep: rgb(255 255 255 / 10%);
  --wb-header-logo: var(--wb-green);
  --wb-header-focus: var(--wb-focus);
  --wb-outline-bg: rgb(16 29 35 / 34%);
  --wb-outline-border: rgb(255 255 255 / 9%);
  --wb-outline-text: #dce8eb;
  --wb-outline-muted: #9fb0b6;
  --wb-outline-faint: #71868e;
  --wb-outline-hover: rgb(255 255 255 / 5%);
  --wb-outline-active-bg: rgb(255 255 255 / 7%);
  --wb-outline-active: #a8d1d0;
  --wb-outline-marker: #a8d1d0;
  --wb-primary-bg: linear-gradient(135deg, #85adab, #758da4);
  --wb-primary-bg-hover: linear-gradient(135deg, #97bfbd, #86a0b8);
  --wb-primary-color: #132127;
  --wb-primary-radius: 10px;
  --wb-primary-shadow: 0 8px 20px rgb(0 0 0 / 26%), inset 0 1px rgb(255 255 255 / 16%);
  --wb-progress-radius: 4px;
  --wb-progress-track: rgb(170 205 214 / 12%);
  --wb-progress-fill: linear-gradient(90deg, #9ec5c5, #8ba8bb);
  --wb-detail-hover: rgb(255 255 255 / 4%);
  --wb-popover-bg: rgb(25 39 50 / 97%);
  --wb-popover-shadow: 0 18px 38px rgb(0 0 0 / 36%);
  --wb-popover-backdrop: blur(18px);
  --wb-focus-active-bg: rgb(255 255 255 / 9%);
  --wb-focus-active-color: #a8d1d0;
  --wb-focus-active-inset: inset 0 0 0 1px rgb(255 255 255 / 12%);
  --wb-switch-indicator: linear-gradient(90deg, #8fb7b5, #7c91aa);
  --wb-app-bg: #171a18;
  --wb-app-image: linear-gradient(155deg, rgb(35 53 61 / 98%), rgb(25 39 50 / 97%));
  --wb-app-size: auto;
}

/* ── fluorite / light ─────────────────────────────────── */
.wb-app[data-wb-skin='fluorite'][data-wb-theme='light'] {
  --wb-surface: #e8e9df;
  --wb-elevated: #f1f2e9;
  --wb-editor: #e8e9df;
  --wb-ink: #252a25;
  --wb-text-secondary: #687067;
  --wb-text-tertiary: #92988e;
  --wb-border: #c8cbbf;
  --wb-separator: rgb(48 52 46 / 18%);
  --wb-green: #607b69;
  --wb-folder: #5f7968;
  --wb-focus: #30332f;
  --wb-danger: #ae6558;
  --wb-danger-soft: #f3e5e1;
  --wb-amber: #a78036;
  --wb-amber-soft: #ede7d7;
  --wb-green-soft: #dfe2d6;
  --wb-acid: #e4f34a;
  --wb-current-bg: #f1f2e9;
  --wb-current-inset: inset 0 0 0 1px rgb(41 45 39 / 16%);
  --wb-current-shadow: 0 5px 13px rgb(30 34 29 / 7%);
  --wb-nav-bg: #30332f;
  --wb-nav-text: #f3f4eb;
  --wb-nav-inset: none;
  --wb-accent: var(--wb-acid);
  --wb-header-bg: #30332f;
  --wb-header-text: #f2f3ea;
  --wb-header-muted: #c4c8bf;
  --wb-header-sep: rgb(242 243 234 / 28%);
  --wb-header-logo: #e4f34a;
  --wb-header-focus: #f2f3ea;
  --wb-outline-bg: #dfe1d7;
  --wb-outline-border: rgb(41 45 39 / 14%);
  --wb-outline-text: #252a25;
  --wb-outline-muted: #687067;
  --wb-outline-faint: #92988e;
  --wb-outline-hover: rgb(255 255 255 / 35%);
  --wb-outline-active-bg: #f1f2e9;
  --wb-outline-active: #252a25;
  --wb-outline-marker: #e4f34a;
  --wb-primary-bg: var(--wb-acid);
  --wb-primary-bg-hover: #eefb5e;
  --wb-primary-color: #242721;
  --wb-primary-shadow: 0 5px 0 #30332f, 0 9px 18px rgb(30 34 29 / 16%);
  --wb-progress-track: #ced1c5;
  --wb-progress-fill: linear-gradient(90deg, #545c52, #87927d);
  --wb-detail-hover: rgb(255 255 255 / 35%);
  --wb-popover-bg: #f1f2e9;
  --wb-popover-shadow: 0 14px 32px rgb(30 34 29 / 18%);
  --wb-topbar-hover-bg: rgb(255 255 255 / 10%);
  --wb-topbar-hover-color: #f2f3ea;
  --wb-focus-active-bg: var(--wb-acid);
  --wb-focus-active-color: #252922;
  --wb-focus-active-inset: none;
  --wb-switch-bg: #d9dbd0;
  --wb-switch-border: rgb(43 47 41 / 13%);
  --wb-switch-radius: 999px;
  --wb-switch-pad: 3px;
  --wb-switch-height: 34px;
  --wb-switch-gap: 3px;
  --wb-switch-tab-height: 28px;
  --wb-switch-tab-radius: 999px;
  --wb-switch-tab-padding: 0 12px;
  --wb-switch-tab-color: #747970;
  --wb-switch-hover-bg: rgb(255 255 255 / 42%);
  --wb-switch-hover-color: var(--wb-ink);
  --wb-switch-hover-radius: 999px;
  --wb-switch-active-bg: #30332f;
  --wb-switch-active-color: #f5f6ed;
  --wb-switch-active-shadow: 0 3px 8px rgb(29 32 29 / 18%);
  --wb-switch-indicator-display: none;
  --wb-app-bg: #e8e9df;
  --wb-app-image: linear-gradient(120deg, rgb(255 255 255 / 16%), transparent 34%);
  --wb-app-size: auto;
}

/* ── fluorite / dark ──────────────────────────────────── */
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] {
  --wb-surface: #252824;
  --wb-elevated: #30342f;
  --wb-editor: #252824;
  --wb-ink: #eef0e8;
  --wb-text-secondary: #aeb4aa;
  --wb-text-tertiary: #777f75;
  --wb-border: #41483f;
  --wb-separator: rgb(222 229 215 / 13%);
  --wb-green: #9aae91;
  --wb-folder: #a5ba9d;
  --wb-focus: #f2f3ea;
  --wb-danger: #d58e80;
  --wb-danger-soft: #3b2c29;
  --wb-amber: #d7b459;
  --wb-amber-soft: #3b3527;
  --wb-green-soft: #3a3f38;
  --wb-acid: #dceb45;
  --wb-current-bg: #30342f;
  --wb-current-inset: inset 0 0 0 1px rgb(223 230 216 / 15%);
  --wb-current-shadow: 0 7px 17px rgb(0 0 0 / 18%);
  --wb-nav-bg: #3a3f38;
  --wb-nav-text: #f0f2e8;
  --wb-nav-inset: none;
  --wb-accent: var(--wb-acid);
  --wb-header-bg: #151815;
  --wb-header-text: #eef0e8;
  --wb-header-muted: #aeb4aa;
  --wb-header-sep: rgb(238 240 232 / 24%);
  --wb-header-logo: #dceb45;
  --wb-header-focus: #f2f3ea;
  --wb-outline-bg: #20231f;
  --wb-outline-border: rgb(223 230 216 / 12%);
  --wb-outline-text: #eef0e8;
  --wb-outline-muted: #aeb4aa;
  --wb-outline-faint: #777f75;
  --wb-outline-hover: rgb(255 255 255 / 6%);
  --wb-outline-active-bg: #30342f;
  --wb-outline-active: #eef0e8;
  --wb-outline-marker: #dceb45;
  --wb-primary-bg: var(--wb-acid);
  --wb-primary-bg-hover: #eefb5e;
  --wb-primary-color: #20231e;
  --wb-primary-shadow: 0 5px 0 #151815, 0 9px 18px rgb(0 0 0 / 28%);
  --wb-progress-track: #383c36;
  --wb-progress-fill: linear-gradient(90deg, #6e7864, #a3ae92);
  --wb-detail-hover: rgb(255 255 255 / 5%);
  --wb-popover-bg: #30342f;
  --wb-popover-shadow: 0 18px 38px rgb(0 0 0 / 36%);
  --wb-topbar-hover-bg: rgb(255 255 255 / 8%);
  --wb-topbar-hover-color: #eef0e8;
  --wb-focus-active-bg: #dceb45;
  --wb-focus-active-color: #20231e;
  --wb-focus-active-inset: none;
  --wb-switch-bg: #383c36;
  --wb-switch-border: rgb(223 230 216 / 10%);
  --wb-switch-radius: 999px;
  --wb-switch-pad: 3px;
  --wb-switch-height: 34px;
  --wb-switch-gap: 3px;
  --wb-switch-tab-height: 28px;
  --wb-switch-tab-radius: 999px;
  --wb-switch-tab-padding: 0 12px;
  --wb-switch-tab-color: #a1a69c;
  --wb-switch-hover-bg: #41453e;
  --wb-switch-hover-color: var(--wb-ink);
  --wb-switch-hover-radius: 999px;
  --wb-switch-active-bg: var(--wb-acid);
  --wb-switch-active-color: #20231e;
  --wb-switch-active-shadow: none;
  --wb-switch-indicator-display: none;
  --wb-app-bg: #252824;
  --wb-app-image: linear-gradient(120deg, rgb(255 255 255 / 3.5%), transparent 35%);
  --wb-app-size: auto;
}

/* Shared radius / accent geometry for skins whose light and dark blocks both apply. */
.wb-app[data-wb-skin='mist'] {
  --wb-search-radius: 10px;
  --wb-card-radius: 10px;
  --wb-nav-radius: 9px;
  --wb-thumb-radius: 8px;
  --wb-image-radius: 12px;
  --wb-accent-width: 3px;
  --wb-accent-height: 24px;
  --wb-nav-accent-width: 3px;
  --wb-nav-accent-height: 14px;
  --wb-primary-radius: 10px;
  --wb-progress-height: 2px;
  --wb-progress-radius: 4px;
  --wb-accent: var(--wb-green);
}
.wb-app[data-wb-skin='fluorite'] {
  --wb-search-radius: 17px;
  --wb-card-radius: 14px;
  --wb-nav-radius: 14px;
  --wb-thumb-radius: 12px;
  --wb-image-radius: 16px;
  --wb-accent-width: 4px;
  --wb-accent-height: 24px;
  --wb-nav-accent-width: 0px;
  --wb-nav-accent-height: 100%;
  --wb-primary-radius: 999px;
  --wb-progress-height: 3px;
  --wb-progress-radius: 999px;
  --wb-topbar-h: 64px;
  --wb-primary-press: 3px;
}

/* ── Top bar: local notes-manager nm-topbar grammar ───── */
.wb-topbar {
  position: relative;
  z-index: 10;
  flex: none;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  height: var(--wb-topbar-h);
  padding: 0 20px;
  border-bottom: 1px solid var(--wb-header-sep);
  background: var(--wb-header-bg);
  color: var(--wb-header-text);
  user-select: none;
}
.wb-brand {
  justify-self: start;
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.wb-brand-mark {
  width: 25px;
  height: 25px;
  flex: none;
  color: var(--wb-header-logo);
  filter: none;
}
.wb-brand-mark path { stroke-width: 1.85; }
.wb-brand-mark .wb-brand-frame { stroke-width: 1.7; }
.wb-brand-mark .wb-brand-center { fill: currentColor; stroke: none; }
.wb-brand-name {
  color: var(--wb-header-text);
  font-family: var(--wb-serif);
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.08em;
  white-space: nowrap;
}
.wb-brand-sep {
  color: var(--wb-header-sep);
  font-family: var(--wb-mono);
  font-size: 9px;
  line-height: 1;
}
.wb-brand-section {
  color: var(--wb-header-muted);
  font-family: var(--wb-sans);
  font-size: 9px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.12em;
  white-space: nowrap;
}
.wb-switch {
  justify-self: center;
  display: flex;
  align-items: stretch;
  gap: var(--wb-switch-gap);
  height: var(--wb-switch-height);
  padding: var(--wb-switch-pad);
  border: 1px solid var(--wb-switch-border);
  border-radius: var(--wb-switch-radius);
  background: var(--wb-switch-bg);
}
.wb-switch-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: var(--wb-switch-tab-height);
  padding: var(--wb-switch-tab-padding);
  border: 0;
  border-radius: var(--wb-switch-tab-radius);
  background: transparent;
  color: var(--wb-switch-tab-color);
  font-family: var(--wb-sans);
  font-size: 11px;
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.02em;
  white-space: nowrap;
  cursor: pointer;
  transition: color 180ms ease, background-color 180ms ease, box-shadow 180ms ease;
}
.wb-switch-tab:hover {
  border-radius: var(--wb-switch-hover-radius);
  background: var(--wb-switch-hover-bg);
  color: var(--wb-switch-hover-color);
}
.wb-switch-tab.is-active {
  background: var(--wb-switch-active-bg);
  color: var(--wb-switch-active-color);
  font-weight: 600;
  box-shadow: var(--wb-switch-active-shadow);
}
.wb-switch-tab.is-active::after {
  content: '';
  position: absolute;
  right: 4px;
  bottom: 0;
  left: 4px;
  display: var(--wb-switch-indicator-display);
  height: 2px;
  background: var(--wb-switch-indicator);
}
.wb-switch-icon {
  width: 14px;
  height: 14px;
  flex: none;
  opacity: 0.78;
}
.wb-switch-tab.is-active .wb-switch-icon { opacity: 1; }
.wb-switch-count {
  margin-left: 1px;
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.02em;
  opacity: 0.68;
}
.wb-switch-tab.is-active .wb-switch-count { opacity: 0.86; }
.wb-topbar-right {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}
.wb-topbar-status {
  margin-right: 10px;
  padding-right: 10px;
  border-right: 1px solid var(--wb-header-sep);
  overflow: hidden;
  max-width: 220px;
  color: var(--wb-header-muted);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 500;
  line-height: 1.2;
  letter-spacing: 0.06em;
  text-overflow: ellipsis;
  white-space: nowrap;
  user-select: none;
}
.wb-topbar-status.is-dirty { color: var(--wb-amber); }
.wb-icon-btn {
  width: 30px;
  height: 30px;
  flex: none;
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-header-muted);
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease, box-shadow 150ms ease, opacity 140ms ease, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}
.wb-icon-btn:hover,
.wb-icon-btn.is-active {
  background: var(--wb-topbar-hover-bg);
  color: var(--wb-topbar-hover-color);
}
.wb-icon-btn:disabled { opacity: 0.45; cursor: default; }
.wb-icon { width: 16px; height: 16px; display: block; }
.wb-focus-btn {
  position: relative;
  width: 32px;
  height: 32px;
}
.wb-focus-btn:active { opacity: 0.75; transform: scale(0.94); transition-duration: 80ms; }
.wb-focus-icon { width: 17px; height: 17px; display: block; }
.wb-focus-btn.is-active {
  background: var(--wb-focus-active-bg);
  color: var(--wb-focus-active-color);
  box-shadow: var(--wb-focus-active-inset);
}
.wb-focus-btn.is-active::after {
  content: '';
  position: absolute;
  right: 7px;
  bottom: 7px;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
}
.wb-refresh-btn.is-spinning .wb-icon { animation: wb-spin 800ms linear infinite; }
@keyframes wb-spin { to { transform: rotate(360deg); } }

/* ── Skin palette popover ─────────────────────────────── */
.wb-skin-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 20px;
  z-index: 40;
  width: 232px;
  padding: 10px;
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-card-radius);
  background: var(--wb-popover-bg);
  color: var(--wb-ink);
  box-shadow: var(--wb-popover-shadow);
  -webkit-backdrop-filter: var(--wb-popover-backdrop);
  backdrop-filter: var(--wb-popover-backdrop);
}
.wb-skin-menu[hidden] { display: none; }
.wb-menu-label {
  padding: 4px 8px 7px;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 500;
  line-height: 1.3;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.wb-skin-btn {
  width: 100%;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-text-secondary);
  font-family: var(--wb-sans);
  font-size: 11px;
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
.wb-skin-btn:hover { background: var(--wb-elevated); color: var(--wb-ink); }
.wb-skin-btn.is-active {
  background: var(--wb-nav-bg);
  color: var(--wb-nav-text);
  box-shadow: var(--wb-nav-inset);
  font-weight: 600;
}
.wb-skin-dot {
  width: 10px;
  height: 10px;
  flex: none;
  border: 1px solid var(--wb-border);
  border-radius: 50%;
}
.wb-skin-dot--paper { background: var(--wb-swatch-paper); }
.wb-skin-dot--mist { background: var(--wb-swatch-mist); }
.wb-skin-dot--fluorite { background: var(--wb-swatch-fluorite); }
.wb-skin-name { flex: none; }
.wb-skin-en {
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8.5px;
  font-weight: 400;
  letter-spacing: 0.04em;
}
.wb-skin-btn.is-active .wb-skin-en { color: inherit; opacity: 0.7; }
.wb-skin-check {
  width: 14px;
  height: 14px;
  margin-left: auto;
  color: var(--wb-green);
}
.wb-skin-btn.is-active .wb-skin-check { color: currentColor; }
.wb-menu-rule {
  height: 1px;
  margin: 8px 4px;
  background: var(--wb-separator);
}
.wb-menu-path {
  padding: 0 8px 4px;
  overflow: hidden;
  color: var(--wb-text-secondary);
  font-family: var(--wb-mono);
  font-size: 9px;
  line-height: 1.55;
  letter-spacing: 0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Workspace canvas ─────────────────────────────────── */
.wb-main {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: transparent;
}
.wb-notes-layout {
  --wb-folder-w: 180px;
  --wb-index-w: 260px;
  --wb-outline-w: 248px;
  --wb-note-measure: 800px;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: var(--wb-folder-w) var(--wb-index-w) minmax(0, 1fr) 0px;
  background: transparent;
  transition: grid-template-columns 280ms cubic-bezier(0.22, 1, 0.36, 1);
}
.wb-notes-layout.is-focus {
  --wb-note-measure: 820px;
  grid-template-columns: 0px 0px minmax(0, 1fr) var(--wb-outline-w);
}
.wb-folders {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-right: 1px solid var(--wb-separator);
  background: transparent;
  transition: opacity 180ms ease 100ms, border-color 180ms ease 100ms, visibility 0s;
}
.wb-notes-layout.is-focus .wb-folders,
.wb-notes-layout.is-focus .wb-index {
  visibility: hidden;
  opacity: 0;
  border-right-color: transparent;
  pointer-events: none;
  transition: opacity 100ms ease, border-color 100ms ease, visibility 0s 280ms;
}
.wb-folders-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 12px 6px 16px;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.12em;
}
.wb-folder-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 8px 12px;
  scrollbar-width: thin;
  scrollbar-color: var(--wb-border) transparent;
}
.wb-folder {
  position: relative;
  width: 100%;
  min-height: 34px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-text-secondary);
  font-size: 11px;
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
.wb-folder:hover { background: var(--wb-elevated); color: var(--wb-ink); }
.wb-folder.is-active {
  background: var(--wb-nav-bg);
  box-shadow: var(--wb-nav-inset);
  color: var(--wb-nav-text);
  font-weight: 600;
}
.wb-folder.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: var(--wb-nav-accent-width);
  height: var(--wb-nav-accent-height);
  border-radius: 2px;
  background: var(--wb-accent);
  transform: translateY(-50%);
}
.wb-folder-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-folder-count {
  flex: none;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.02em;
}
.wb-folder.is-active .wb-folder-count { color: var(--wb-text-secondary); }
.wb-app[data-wb-skin='fluorite'] .wb-folder.is-active .wb-folder-count { color: var(--wb-acid); }
.wb-folders-foot {
  flex: none;
  padding: 8px;
  border-top: 1px dashed var(--wb-separator);
}
.wb-vault {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 9px;
  border-radius: var(--wb-nav-radius);
  color: var(--wb-text-tertiary);
  text-align: left;
}
.wb-vault span {
  font-family: var(--wb-mono);
  font-size: 8px;
  letter-spacing: 0.1em;
}
.wb-vault strong {
  width: 100%;
  overflow: hidden;
  color: var(--wb-text-secondary);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 400;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Notes index: local nm-list / nm-note discipline ──── */
.wb-index {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-right: 1px solid var(--wb-separator);
  background: transparent;
  transition: opacity 180ms ease 100ms, border-color 180ms ease 100ms, visibility 0s;
}
.wb-index-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 48px;
  padding: 0 12px 0 16px;
  border-bottom: 1px dashed var(--wb-separator);
}
.wb-list-title {
  overflow: hidden;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-new-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-green);
  font-size: 10px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease;
}
.wb-new-btn:hover { background: var(--wb-elevated); }
.wb-new-btn:disabled { opacity: 0.42; cursor: default; }
.wb-new-icon { width: 13px; height: 13px; display: block; }
.wb-folder-select-wrap {
  display: none;
  align-items: center;
  gap: 8px;
  margin: 10px 12px 0;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8px;
  letter-spacing: 0.08em;
}
.wb-folder-select-wrap select {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-nav-radius);
  background: var(--wb-elevated);
  color: var(--wb-text-secondary);
  font-family: var(--wb-sans);
  font-size: 10px;
}
.wb-folder-select-wrap select:focus-visible {
  outline: 2px solid var(--wb-focus);
  outline-offset: 1px;
  border-color: var(--wb-focus);
}
.wb-search {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 10px 12px 6px;
  padding: 0 9px;
  height: 34px;
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-search-radius);
  background: var(--wb-elevated);
  color: var(--wb-text-tertiary);
  transition: border-color 160ms ease, box-shadow 160ms ease;
}
.wb-search:focus-within {
  border-color: var(--wb-focus);
  box-shadow: 0 0 0 1px var(--wb-focus);
}
.wb-search-icon { width: 14px; height: 14px; flex: none; display: block; }
.wb-search-input {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--wb-ink);
  font-family: var(--wb-sans);
  font-size: 10px;
  user-select: text;
}
.wb-search-input::placeholder { color: var(--wb-text-tertiary); }
.wb-note-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 2px 8px 18px;
  scrollbar-width: thin;
  scrollbar-color: var(--wb-border) transparent;
}
.wb-index-empty {
  margin: 28px 12px;
  color: var(--wb-text-tertiary);
  font-size: 11px;
  line-height: 1.7;
  text-align: center;
}
.wb-notes-ul { margin: 0; padding: 0; list-style: none; }
.wb-notes-ul > li + li { border-top: 1px dashed var(--wb-separator); }
.wb-app[data-wb-skin='fluorite'] .wb-notes-ul > li + li { border-top: 0; }
.wb-note-card {
  position: relative;
  width: 100%;
  min-height: 74px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 11px 10px;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease, box-shadow 160ms ease, color 120ms ease;
}
.wb-note-card:hover { background: var(--wb-elevated); }
.wb-note-card.is-active {
  background: var(--wb-current-bg);
  box-shadow: var(--wb-current-inset), var(--wb-current-shadow);
}
.wb-note-card.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: var(--wb-accent-width);
  height: var(--wb-accent-height);
  border-radius: 2px;
  background: var(--wb-accent);
  transform: translateY(-50%);
}
.wb-note-card-title {
  overflow: hidden;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-note-card-excerpt {
  overflow: hidden;
  display: -webkit-box;
  color: var(--wb-text-secondary);
  font-size: 10px;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}
.wb-note-card-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8.5px;
  line-height: 1.4;
  letter-spacing: 0.02em;
}
.wb-note-card-meta time { white-space: nowrap; }
.wb-note-folder {
  overflow: hidden;
  max-width: 50%;
  color: var(--wb-folder);
  font-family: var(--wb-sans);
  font-style: normal;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Editor workspace: local nm-main / nm-doc-head / note-editor ── */
.wb-editor-pane {
  --wb-gutter: clamp(30px, 5vw, 72px);
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--wb-editor);
}
.wb-doc-head {
  flex: none;
  padding: 24px var(--wb-gutter) 10px;
}
.wb-doc-head-inner {
  width: 100%;
  max-width: var(--wb-note-measure);
  margin: 0 auto;
}
.wb-title-input {
  width: 100%;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.03em;
  user-select: text;
}
.wb-title-input:hover { background: transparent; }
.wb-title-input::placeholder { color: var(--wb-text-tertiary); }
.wb-doc-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-top: 10px;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8px;
  font-weight: 400;
  line-height: 1.5;
  letter-spacing: 0.02em;
}
.wb-save-state.is-dirty { color: var(--wb-amber); }
.wb-meta-dot { opacity: 0.7; }
.wb-meta-folder {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wb-back-link {
  display: none;
  align-items: center;
  gap: 2px;
  padding: 2px 4px 2px 0;
  border: 0;
  background: transparent;
  color: var(--wb-green);
  font-family: var(--wb-sans);
  font-size: 10px;
  font-weight: 500;
  cursor: pointer;
}
.wb-back-icon { width: 13px; height: 13px; display: block; }
.wb-save-btn {
  margin-left: auto;
  padding: 3px 0;
  border: 0;
  background: transparent;
  color: var(--wb-text-secondary);
  font-family: var(--wb-sans);
  font-size: 10px;
  font-weight: 500;
  cursor: pointer;
  transition: color 120ms ease, opacity 120ms ease;
}
.wb-save-btn:hover:not(:disabled) { color: var(--wb-green); }
.wb-save-btn.is-dirty { color: var(--wb-green); font-weight: 600; }
.wb-save-btn:disabled { opacity: 0.35; cursor: default; }
.wb-editor-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px var(--wb-gutter) 80px;
  scrollbar-width: thin;
  scrollbar-color: var(--wb-border) transparent;
}
.wb-editor-host { width: 100%; min-height: 100%; }
.wb-editor-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px;
  text-align: center;
}
.wb-editor-empty-title {
  margin: 0;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 18px;
  font-weight: 600;
}
.wb-editor-empty-hint {
  max-width: 330px;
  margin: 0;
  color: var(--wb-text-tertiary);
  font-size: 11px;
  line-height: 1.7;
}
.wb-empty-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 13px;
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-text-secondary);
  font-size: 11px;
  cursor: pointer;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}
.wb-empty-action:hover:not(:disabled) {
  border-color: var(--wb-green);
  background: var(--wb-elevated);
  color: var(--wb-ink);
}
.wb-empty-action:disabled { opacity: 0.45; cursor: default; }
.wb-empty-action-icon { width: 14px; height: 14px; display: block; }
.wb-doc-foot {
  flex: none;
  display: flex;
  align-items: center;
  height: 34px;
  padding: 0 var(--wb-gutter);
  border-top: 1px dashed var(--wb-separator);
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8px;
  letter-spacing: 0.02em;
}
.wb-doc-foot-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  max-width: var(--wb-note-measure);
  margin: 0 auto;
}
.wb-doc-foot-inner span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Focus writing outline: local nm-outline measurements ── */
.wb-outline { min-width: 0; overflow: hidden; }
.wb-outline-inner {
  box-sizing: border-box;
  width: var(--wb-outline-w);
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 24px 20px 20px;
  border-left: 1px solid var(--wb-outline-border);
  background: var(--wb-outline-bg);
  opacity: 0;
  transform: translateX(6px);
  pointer-events: none;
  transition: opacity 90ms ease, transform 90ms ease;
}
.wb-notes-layout.is-focus .wb-outline-inner {
  opacity: 1;
  transform: none;
  pointer-events: auto;
  transition: opacity 140ms ease 60ms, transform 140ms cubic-bezier(0.22, 1, 0.36, 1) 60ms;
}
.wb-outline-head {
  flex: none;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--wb-outline-faint);
  font-family: var(--wb-mono);
  font-size: 10px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 0.12em;
}
.wb-outline-count { font-size: 9px; letter-spacing: 0.02em; }
.wb-outline-empty { padding-top: 6px; }
.wb-outline-empty-title {
  margin: 0 0 6px;
  color: var(--wb-outline-text);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
}
.wb-outline-empty-hint {
  margin: 0;
  color: var(--wb-outline-faint);
  font-size: 9px;
  line-height: 16px;
}
.wb-outline-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--wb-outline-border) transparent;
}
.wb-outline-item {
  position: relative;
  display: block;
  width: 100%;
  height: 30px;
  min-height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--wb-outline-muted);
  font-family: var(--wb-sans);
  font-size: 11px;
  font-weight: 500;
  line-height: 30px;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: color 140ms ease, background-color 140ms ease;
}
.wb-outline-item.is-h1 { color: var(--wb-outline-text); font-weight: 600; }
.wb-outline-item.is-h2 { padding-left: 22px; font-size: 10px; }
.wb-outline-item.is-h3 { padding-left: 36px; color: var(--wb-outline-faint); font-size: 9px; }
.wb-outline-item:hover { background: var(--wb-outline-hover); color: var(--wb-outline-text); }
.wb-outline-item.is-active { background: var(--wb-outline-active-bg); color: var(--wb-outline-active); }
.wb-outline-item.is-active::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 50%;
  width: 2px;
  height: 14px;
  border-radius: 1px;
  background: var(--wb-outline-marker);
  transform: translateY(-50%);
}
.wb-app[data-wb-skin='fluorite'] .wb-outline-item { border-radius: 10px; }
.wb-app[data-wb-skin='fluorite'] .wb-outline-item.is-active { border-radius: 12px; }
.wb-app[data-wb-skin='fluorite'] .wb-outline-item.is-active::before { width: 4px; height: 14px; }
.wb-editor-host .is-outline-target {
  border-radius: 4px;
  animation: wb-outline-flash 620ms ease;
}
@keyframes wb-outline-flash {
  from { background: var(--wb-outline-active-bg); }
  to { background: transparent; }
}

/* ── Todos: local day-list rows, circular checks, quiet summary ── */
.wb-todos-view {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--wb-border) transparent;
}
.wb-todos-inner {
  width: 100%;
  max-width: 1360px;
  margin: 0 auto;
  padding: 32px clamp(24px, 4vw, 56px) 72px;
}
.wb-todos-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--wb-separator);
}
.wb-kicker {
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 500;
  line-height: 1.5;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.wb-todos-title {
  margin: 6px 0 0;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 30px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: 0.01em;
}
.wb-todos-head-sub {
  margin-top: 6px;
  color: var(--wb-text-secondary);
  font-size: 11px;
  line-height: 1.6;
}
.wb-todos-date { flex: none; padding-bottom: 4px; }

/* ── Todo time switch: local Weibai date header + WeekStrip + MiniCalendar ── */
.wb-todo-timebar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 20px;
  margin-top: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--wb-separator);
}
.wb-time-tabs {
  flex: none;
  order: 1;
  display: flex;
  align-items: center;
  gap: var(--wb-switch-gap);
  height: 34px;
  padding: var(--wb-switch-pad);
  border: 1px solid var(--wb-switch-border);
  border-radius: var(--wb-switch-tab-radius);
  background: var(--wb-switch-bg);
}
.wb-time-tabs .wb-switch-tab {
  height: auto;
  align-self: stretch;
}
.wb-app[data-wb-skin='fluorite'] .wb-time-tabs { height: 36px; }
.wb-week-strip {
  order: 2;
  flex: 1 1 280px;
  max-width: 460px;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
  margin: 0 auto;
}
.wb-week-day {
  position: relative;
  height: 46px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 2px 0;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-text-secondary);
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease, box-shadow 160ms ease;
}
.wb-week-day:hover {
  background: var(--wb-elevated);
  color: var(--wb-ink);
}
.wb-week-day.is-selected {
  background: var(--wb-green-soft);
  color: var(--wb-ink);
  box-shadow: var(--wb-current-inset);
}
.wb-week-day__weekday {
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.04em;
  color: var(--wb-text-tertiary);
}
.wb-week-day.is-selected .wb-week-day__weekday { color: var(--wb-text-secondary); }
.wb-week-day__date {
  color: var(--wb-ink);
  font-family: var(--wb-mono);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
}
.wb-week-day.is-today:not(.is-selected) .wb-week-day__date {
  color: var(--wb-green);
  font-weight: 600;
}
.wb-week-day.is-selected .wb-week-day__date { font-weight: 600; }
.wb-week-day__dot {
  position: absolute;
  left: 50%;
  bottom: 5px;
  width: 3px;
  height: 3px;
  margin-left: -1.5px;
  border-radius: 50%;
  background: var(--wb-green);
  opacity: 0;
  transition: opacity 160ms ease;
}
.wb-week-day.has-pending .wb-week-day__dot,
.wb-week-day.is-today .wb-week-day__dot { opacity: 1; }
.wb-week-day.has-history:not(.has-pending):not(.is-today) .wb-week-day__dot {
  background: var(--wb-text-tertiary);
  opacity: 0.7;
}
.wb-date-nav {
  position: relative;
  order: 3;
  flex: none;
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
.wb-date-nav__btn {
  min-width: 30px;
  height: 30px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-text-secondary);
  font-family: var(--wb-mono);
  font-size: 10px;
  line-height: 1;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}
.wb-date-nav__btn:hover {
  background: var(--wb-elevated);
  color: var(--wb-ink);
}
.wb-date-nav__btn .wb-icon { width: 15px; height: 15px; display: block; }
.wb-date-nav__btn--today {
  height: 28px;
  padding: 0 9px;
  border: 1px solid var(--wb-border);
  color: var(--wb-ink);
  font-size: 10.5px;
}
.wb-date-nav__btn--today:hover {
  background: var(--wb-elevated);
  border-color: var(--wb-green);
}
.wb-date-nav__btn--today.is-current {
  border-color: transparent;
  background: var(--wb-nav-bg);
  color: var(--wb-nav-text);
  box-shadow: var(--wb-nav-inset);
}
.wb-date-title {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 3px 8px;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-ink);
  text-align: left;
  cursor: pointer;
  transition: background-color 160ms ease;
}
.wb-date-title:hover,
.wb-date-title.is-open { background: var(--wb-elevated); }
.wb-date-title__main {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.01em;
  white-space: nowrap;
}
.wb-date-title__relative {
  margin-left: 2px;
  color: var(--wb-green);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-style: normal;
  font-weight: 500;
  letter-spacing: 0.04em;
}
.wb-date-chevron {
  width: 13px;
  height: 13px;
  margin-left: 1px;
  color: var(--wb-text-tertiary);
  transition: transform 160ms ease;
}
.wb-date-title.is-open .wb-date-chevron { transform: rotate(180deg); }
.wb-date-title__sub {
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8.5px;
  line-height: 1.2;
  letter-spacing: 0.08em;
}
.wb-date-popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 30;
  width: 292px;
  max-width: calc(100cqw - 32px);
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-card-radius);
  background: var(--wb-popover-bg);
  color: var(--wb-ink);
  box-shadow: var(--wb-popover-shadow);
  -webkit-backdrop-filter: var(--wb-popover-backdrop);
  backdrop-filter: var(--wb-popover-backdrop);
  animation: wb-popover-in 160ms ease both;
}
@keyframes wb-popover-in {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}
.wb-mini-calendar { padding: 12px 12px 10px; }
.wb-mini-calendar__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px 8px;
}
.wb-mini-calendar__title {
  color: var(--wb-text-secondary);
  font-family: var(--wb-mono);
  font-size: 10px;
  line-height: 1;
  letter-spacing: 0.08em;
}
.wb-mini-calendar__nav {
  width: 26px;
  height: 26px;
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-text-secondary);
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.wb-mini-calendar__nav:hover {
  background: var(--wb-elevated);
  color: var(--wb-ink);
}
.wb-mini-calendar__nav .wb-icon { width: 14px; height: 14px; display: block; }
.wb-mini-calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
}
.wb-mini-calendar__weekday {
  padding: 3px 0 4px;
  text-align: center;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8px;
  line-height: 1;
  letter-spacing: 0.06em;
}
.wb-mini-calendar__blank { height: 32px; }
.wb-mini-calendar__day {
  position: relative;
  height: 32px;
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--wb-nav-radius);
  background: transparent;
  color: var(--wb-ink);
  font-family: var(--wb-mono);
  font-size: 10.5px;
  line-height: 1;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
.wb-mini-calendar__day:hover { background: var(--wb-elevated); }
.wb-mini-calendar__day.is-selected {
  background: var(--wb-green-soft);
  color: var(--wb-ink);
  font-weight: 600;
  box-shadow: var(--wb-current-inset);
}
.wb-mini-calendar__day.is-today:not(.is-selected) {
  color: var(--wb-green);
  font-weight: 600;
}
.wb-mini-calendar__day.is-today:not(.is-selected)::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 4px;
  width: 3px;
  height: 3px;
  margin-left: -1.5px;
  border-radius: 50%;
  background: var(--wb-green);
}
.wb-mini-calendar__num { position: relative; z-index: 1; }
.wb-mini-calendar__dot {
  position: absolute;
  left: 50%;
  bottom: 4px;
  width: 3px;
  height: 3px;
  margin-left: -1.5px;
  border-radius: 50%;
  background: var(--wb-green);
}
.wb-mini-calendar__dot.is-history {
  background: var(--wb-text-tertiary);
  opacity: 0.75;
}
.wb-todos-body {
  display: flex;
  align-items: flex-start;
  gap: 32px;
  padding-top: 18px;
}
.wb-todos-main { flex: 1; min-width: 0; }
.wb-todo-form {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0 10px;
  border-bottom: 1px dashed var(--wb-separator);
  transition: border-color 160ms ease;
}
.wb-todo-form:focus-within { border-bottom-color: var(--wb-focus); }
.wb-todo-input {
  flex: 1;
  min-width: 0;
  padding: 0 4px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--wb-ink);
  font-family: var(--wb-sans);
  font-size: 13.5px;
  line-height: 1.45;
  letter-spacing: 0.01em;
}
.wb-todo-input::placeholder { color: var(--wb-text-tertiary); }
.wb-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--wb-primary-radius);
  background: var(--wb-primary-bg);
  color: var(--wb-primary-color);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: var(--wb-primary-shadow);
  transition: background-color 200ms ease, color 200ms ease, opacity 200ms ease, transform 120ms ease;
}
.wb-btn-primary:hover:not(:disabled) { background: var(--wb-primary-bg-hover); }
.wb-btn-primary:active:not(:disabled) { transform: translateY(var(--wb-primary-press)); }
.wb-btn-primary:disabled { opacity: 0.42; cursor: default; box-shadow: none; }
.wb-todos-section { margin-top: 18px; }
.wb-todos-section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 0 6px;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.wb-todos-section-head::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--wb-separator);
}
.wb-todo-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--wb-separator);
  background: transparent;
  transition: background-color 180ms ease, opacity 200ms ease;
}
.wb-todo-card:hover { background: var(--wb-detail-hover); }
.wb-todo-check {
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1.5px solid var(--wb-border);
  border-radius: 50%;
  background: transparent;
  color: var(--wb-green);
  cursor: pointer;
  transition: background-color 200ms ease, border-color 200ms ease, opacity 200ms ease;
}
.wb-todo-check:hover:not(:disabled) { border-color: var(--wb-green); background: var(--wb-green-soft); }
.wb-todo-check.is-checked { border-color: var(--wb-green); background: var(--wb-green-soft); }
.wb-todo-check:disabled { opacity: 0.55; cursor: default; }
.wb-check-glyph { width: 11px; height: 11px; display: block; opacity: 0; transition: opacity 160ms ease; }
.wb-todo-check.is-checked .wb-check-glyph { opacity: 1; }
.wb-todo-content { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.wb-todo-title {
  color: var(--wb-ink);
  font-size: 13.5px;
  font-weight: 400;
  line-height: 1.45;
  letter-spacing: 0.01em;
  word-break: break-word;
}
.wb-todo-card.is-done .wb-todo-title { color: var(--wb-text-tertiary); text-decoration: line-through; }
.wb-todo-card.is-cancelled { opacity: 0.72; }
.wb-todo-desc {
  color: var(--wb-text-secondary);
  font-size: 11px;
  line-height: 1.55;
  word-break: break-word;
}
.wb-todo-time {
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 9.5px;
  line-height: 1.5;
  letter-spacing: 0.02em;
}
.wb-todo-delete {
  width: 24px;
  height: 24px;
  flex: none;
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--wb-text-tertiary);
  opacity: 0.55;
  cursor: pointer;
  transition: color 120ms ease, opacity 120ms ease, background-color 120ms ease;
}
.wb-todo-delete:hover { opacity: 1; color: var(--wb-danger); background: var(--wb-danger-soft); }
.wb-todo-delete:focus-visible { opacity: 1; }
.wb-todo-delete .wb-icon { width: 13px; height: 13px; }
.wb-todo-side {
  position: sticky;
  top: 0;
  width: 260px;
  flex: 0 0 260px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.wb-summary-card {
  padding: 16px 16px 14px;
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-card-radius);
  background: var(--wb-elevated);
  box-shadow: var(--wb-current-shadow);
}
.wb-summary-title {
  margin-bottom: 12px;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 14px;
  font-weight: 700;
}
.wb-summary-scope {
  margin: -7px 0 12px;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 8.5px;
  line-height: 1.3;
  letter-spacing: 0.08em;
}
.wb-progress-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 6px;
  color: var(--wb-text-tertiary);
  font-family: var(--wb-mono);
  font-size: 9px;
  letter-spacing: 0.02em;
}
.wb-progress-percent { color: var(--wb-ink); font-family: var(--wb-mono); font-size: 12px; font-weight: 500; }
.wb-progress-track {
  height: var(--wb-progress-height);
  margin-bottom: 14px;
  overflow: hidden;
  border-radius: var(--wb-progress-radius);
  background: var(--wb-progress-track);
}
.wb-progress-fill {
  height: 100%;
  border-radius: var(--wb-progress-radius);
  background: var(--wb-progress-fill);
  transition: width 300ms ease, background-color 200ms ease;
}
.wb-stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0;
  color: var(--wb-text-secondary);
  font-size: 11px;
}
.wb-stat-row + .wb-stat-row { border-top: 1px solid var(--wb-separator); }
.wb-stat-row strong { color: var(--wb-ink); font-family: var(--wb-mono); font-size: 10px; font-weight: 500; }

/* ── Feedback, utilities, scrollbars ──────────────────── */
.wb-empty {
  padding: 36px 12px;
  color: var(--wb-text-tertiary);
  font-size: 11px;
  line-height: 1.7;
  text-align: center;
}
.wb-todo-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 240px;
  padding: 36px 20px;
  text-align: center;
}
.wb-todo-empty-title {
  margin: 0;
  color: var(--wb-ink);
  font-family: var(--wb-serif);
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}
.wb-todo-empty-hint {
  max-width: 320px;
  margin: 0;
  color: var(--wb-text-tertiary);
  font-size: 11px;
  line-height: 1.7;
}
.wb-error-banner {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 10px 16px 0;
  padding: 8px 11px;
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-nav-radius);
  background: var(--wb-amber-soft);
  color: var(--wb-text-secondary);
  font-size: 10.5px;
  line-height: 1.5;
  white-space: pre-wrap;
}
.wb-banner-close {
  width: 22px;
  height: 22px;
  flex: none;
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--wb-text-tertiary);
  cursor: pointer;
}
.wb-banner-close:hover { color: var(--wb-ink); background: var(--wb-elevated); }
.wb-banner-close .wb-icon { width: 13px; height: 13px; }
.wb-toast {
  position: absolute;
  left: 50%;
  bottom: 22px;
  z-index: 50;
  max-width: 460px;
  padding: 9px 14px;
  border: 1px solid var(--wb-border);
  border-radius: var(--wb-card-radius);
  background: var(--wb-popover-bg);
  color: var(--wb-ink);
  box-shadow: var(--wb-popover-shadow);
  font-size: 11px;
  line-height: 1.5;
  transform: translateX(-50%);
  pointer-events: none;
}
.wb-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.wb-note-list, .wb-folder-list, .wb-editor-scroll, .wb-todos-view, .wb-outline-list {
  scrollbar-width: thin;
  scrollbar-color: var(--wb-border) transparent;
}
.wb-note-list::-webkit-scrollbar, .wb-folder-list::-webkit-scrollbar, .wb-editor-scroll::-webkit-scrollbar,
.wb-todos-view::-webkit-scrollbar, .wb-outline-list::-webkit-scrollbar { width: 4px; height: 4px; }
.wb-note-list::-webkit-scrollbar-track, .wb-folder-list::-webkit-scrollbar-track, .wb-editor-scroll::-webkit-scrollbar-track,
.wb-todos-view::-webkit-scrollbar-track, .wb-outline-list::-webkit-scrollbar-track { background: transparent; }
.wb-note-list::-webkit-scrollbar-thumb, .wb-folder-list::-webkit-scrollbar-thumb, .wb-editor-scroll::-webkit-scrollbar-thumb,
.wb-todos-view::-webkit-scrollbar-thumb, .wb-outline-list::-webkit-scrollbar-thumb { background: var(--wb-border); border-radius: 2px; }

@media (prefers-reduced-motion: reduce) {
  .wb-app *, .wb-app *::before, .wb-app *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

/* ── Container-driven responsiveness (works in main pane and right sidebar) ── */
@container wb (min-width: 1280px) {
  .wb-notes-layout { --wb-folder-w: 210px; --wb-index-w: 286px; }
}
@container wb (max-width: 1120px) {
  .wb-topbar-status { display: none; }
}
@container wb (max-width: 1099px) {
  .wb-notes-layout { --wb-folder-w: 176px; --wb-index-w: 248px; }
}
@container wb (max-width: 1040px) {
  .wb-todo-side { display: none; }
  .wb-todos-inner { max-width: 920px; }
}
@container wb (max-width: 880px) {
  .wb-todo-timebar { gap: 10px 12px; }
  .wb-date-nav { order: 2; }
  .wb-week-strip { order: 3; flex-basis: 100%; max-width: none; margin: 0; }
}
@container wb (max-width: 899px) {
  .wb-notes-layout { --wb-folder-w: 0px; --wb-index-w: 240px; }
  .wb-folders { visibility: hidden; opacity: 0; border-right-color: transparent; pointer-events: none; }
  .wb-folder-select-wrap { display: flex; }
  .wb-notes-layout.is-focus { --wb-outline-w: 220px; }
}
@container wb (max-width: 860px) {
  .wb-notes-layout.is-focus { --wb-outline-w: 0px; }
  .wb-notes-layout.is-focus .wb-outline { visibility: hidden; opacity: 0; pointer-events: none; }
  .wb-notes-layout.is-focus .wb-outline-inner { padding: 0; border-left: 0; }
}
@container wb (max-width: 760px) {
  .wb-topbar { gap: 8px; padding: 0 12px; }
  .wb-brand-sep, .wb-brand-section { display: none; }
}
@container wb (max-width: 640px) {
  .wb-todos-inner { max-width: none; padding: 24px 20px 56px; }
  .wb-todos-head { flex-direction: column; align-items: flex-start; gap: 8px; }
  .wb-todos-date { padding-bottom: 0; }
  .wb-todos-title { font-size: 24px; }
  .wb-todos-body { padding-top: 16px; }
  .wb-todo-form { flex-wrap: wrap; }
  .wb-todo-timebar { margin-top: 12px; gap: 8px; }
  .wb-date-title { padding: 2px 6px; }
  .wb-date-title__main { font-size: 16px; }
  .wb-date-nav__btn { min-width: 28px; height: 28px; }
  .wb-date-nav__btn--today { height: 26px; padding: 0 8px; }
  .wb-week-day { height: 44px; }
}
@container wb (max-width: 619px) {
  .wb-notes-layout { grid-template-columns: minmax(0, 1fr) !important; --wb-outline-w: 0px; }
  .wb-folders, .wb-outline { display: none; }
  .wb-index, .wb-editor-pane { grid-column: 1; grid-row: 1; }
  .wb-notes-layout.has-note .wb-index { display: none; }
  .wb-notes-layout:not(.has-note):not(.is-focus) .wb-editor-pane { display: none; }
  .wb-notes-layout.is-focus .wb-index { display: none; }
  .wb-back-link { display: inline-flex; }
  .wb-index, .wb-editor-pane { border-right: 0; }
  .wb-editor-pane { --wb-gutter: 20px; }
  .wb-doc-head { padding-top: 18px; }
  .wb-title-input { font-size: 24px; }
  .wb-doc-foot { display: none; }
}
@container wb (max-width: 560px) {
  .wb-brand-name { display: none; }
}
@container wb (max-width: 420px) {
  .wb-refresh-btn { display: none; }
}
`
