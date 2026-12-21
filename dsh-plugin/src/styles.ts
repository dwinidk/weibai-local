import { FOCUS_FIGURE_CSS } from '../../src/shared/focus-figure-styles'

export const WEIBAI_CSS = FOCUS_FIGURE_CSS + `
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

/* 锻炼入口保持低对比度，但选中态与待办/笔记共用同一套主题高亮与指示线。 */
.wb-switch-tab--stealth {
  width: 24px;
  min-width: 24px;
  padding: 0;
  opacity: 0.46;
  transition: opacity 180ms ease, color 180ms ease, background-color 180ms ease, box-shadow 180ms ease;
}
.wb-switch-tab--stealth:hover { opacity: 0.92; }
.wb-switch-tab--stealth.is-active { opacity: 1; }
.wb-switch-stealth-icon { width: 13px; height: 13px; flex: none; }
/* ── Focus workbench / DSH 锻炼页 ───────────────────────
   配色：荧石为 UI 设计稿；纸张、雾蓝按各自皮肤令牌推导。
   玩法仍是既有 97 拍谱面：左侧为安静介绍，右侧为浅色节奏仪，底部为段位轨。 */
.wb-focus-view {
  --wb-tg-stage-bg: #151a17;
  --wb-tg-stage-art: none;
  --wb-tg-dot: rgb(236 241 229 / 6%);
  --wb-tg-left-bg: #202822;
  --wb-tg-left-text: #ecf1e5;
  --wb-tg-left-muted: #c5d1bf;
  --wb-tg-left-dim: #8d9c92;
  --wb-tg-left-line: rgb(236 241 229 / 14%);
  --wb-tg-left-tile: #1b231d;
  --wb-tg-left-tile-border: #495747;
  --wb-tg-accent: #d9f576;
  --wb-tg-accent-rgb: 217 245 118;
  --wb-tg-accent-ink: #1e2b1d;
  --wb-tg-accent-hover: #e8ff97;
  --wb-tg-accent-shadow: #899c46;
  --wb-tg-right-bg: #e9eddf;
  --wb-tg-right-ink: #233127;
  --wb-tg-right-muted: #536650;
  --wb-tg-right-faint: #7e8d78;
  --wb-tg-right-line: #c7d1bd;
  --wb-tg-right-line-strong: #aebca6;
  --wb-tg-paper: #e1e8d7;
  --wb-tg-paper-border: #bdc7b4;
  --wb-tg-paper-grid: rgb(72 95 76 / 16%);
  --wb-tg-progress-fill: #59783f;
  --wb-tg-rank-bg: #202822;
  --wb-tg-rank-text: #ecf1e5;
  --wb-tg-rank-muted: #c1cdbc;
  --wb-tg-rank-faint: #839480;
  --wb-tg-rank-track: #4c5e50;
  --wb-tg-rank-passed: #8fa58f;
  --wb-tg-rank-fill-color: #748a7b;
  --wb-tg-lane-bg: #1d2b23;
  --wb-tg-lane-field: #16231b;
  --wb-tg-lane-grid: #304433;
  --wb-tg-lane-line: #c3d0b6;
  --wb-tg-lane-text: #ecf1e5;
  --wb-tg-lane-muted: #b7c6b8;
  --wb-tg-lane-rest: #335643;
  --wb-tg-card-border: rgb(255 255 255 / 9%);
  --wb-tg-card-shadow: 0 28px 72px rgb(6 10 8 / 28%);
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  overflow: auto;
  padding: clamp(12px, 2.2cqw, 28px) clamp(12px, 2.8cqw, 36px);
  background-color: var(--wb-tg-stage-bg);
  background-image: radial-gradient(var(--wb-tg-dot) 1px, transparent 1.2px), var(--wb-tg-stage-art);
  background-size: 22px 22px, auto;
}
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-focus-view {
  --wb-tg-stage-bg: #0f1310;
  --wb-tg-dot: rgb(236 241 229 / 5%);
  --wb-tg-left-bg: #1c2420;
  --wb-tg-left-tile: #17201b;
  --wb-tg-left-tile-border: #3f5145;
  --wb-tg-right-bg: #e6ebdd;
  --wb-tg-right-line: #c0cbb6;
  --wb-tg-right-line-strong: #a5b49e;
  --wb-tg-paper: #dde5d2;
  --wb-tg-paper-border: #b5c1ac;
  --wb-tg-paper-grid: rgb(62 86 67 / 17%);
  --wb-tg-rank-bg: #1c2420;
  --wb-tg-lane-bg: #1a2820;
  --wb-tg-lane-field: #132018;
  --wb-tg-lane-grid: #2b3e30;
  --wb-tg-lane-line: #bccbad;
  --wb-tg-lane-muted: #b1c1b2;
  --wb-tg-lane-rest: #2d4d3b;
  --wb-tg-card-border: rgb(255 255 255 / 10%);
  --wb-tg-card-shadow: 0 28px 72px rgb(0 0 0 / 46%);
}
.wb-app[data-wb-skin='paper'][data-wb-theme='light'] .wb-focus-view {
  --wb-tg-stage-bg: #e7dfce;
  --wb-tg-dot: rgb(73 64 48 / 7%);
  --wb-tg-left-bg: #27362f;
  --wb-tg-left-text: #f3f0e4;
  --wb-tg-left-muted: #c4cdbf;
  --wb-tg-left-dim: #8fa195;
  --wb-tg-left-line: rgb(243 240 228 / 15%);
  --wb-tg-left-tile: #1f2c26;
  --wb-tg-left-tile-border: #465a50;
  --wb-tg-accent: #c9d69b;
  --wb-tg-accent-rgb: 201 214 155;
  --wb-tg-accent-ink: #1e2b22;
  --wb-tg-accent-hover: #d8e3af;
  --wb-tg-accent-shadow: #7b8d57;
  --wb-tg-right-bg: #f4f0e4;
  --wb-tg-right-ink: #26352d;
  --wb-tg-right-muted: #5e6e62;
  --wb-tg-right-faint: #879488;
  --wb-tg-right-line: #d7d0bf;
  --wb-tg-right-line-strong: #bdb6a4;
  --wb-tg-paper: #ebe5d7;
  --wb-tg-paper-border: #c8c1ad;
  --wb-tg-paper-grid: rgb(84 78 62 / 15%);
  --wb-tg-progress-fill: #6e8062;
  --wb-tg-rank-bg: #27362f;
  --wb-tg-rank-text: #f3f0e4;
  --wb-tg-rank-muted: #c4cdbf;
  --wb-tg-rank-faint: #8fa195;
  --wb-tg-rank-track: #566353;
  --wb-tg-rank-passed: #a8b79e;
  --wb-tg-rank-fill-color: #8c9d86;
  --wb-tg-lane-bg: #1b2922;
  --wb-tg-lane-field: #14211a;
  --wb-tg-lane-grid: #2f4135;
  --wb-tg-lane-line: #c2d0b4;
  --wb-tg-lane-text: #eef3e9;
  --wb-tg-lane-muted: #b8c8ba;
  --wb-tg-lane-rest: #2f4a39;
  --wb-tg-card-border: rgb(243 240 228 / 12%);
  --wb-tg-card-shadow: 0 24px 64px rgb(58 49 34 / 22%);
}
.wb-app[data-wb-skin='paper'][data-wb-theme='dark'] .wb-focus-view {
  --wb-tg-stage-bg: #161b17;
  --wb-tg-dot: rgb(230 232 225 / 5%);
  --wb-tg-left-bg: #1a231e;
  --wb-tg-left-text: #eceee6;
  --wb-tg-left-muted: #b6c1b8;
  --wb-tg-left-dim: #7c8c82;
  --wb-tg-left-line: rgb(236 238 230 / 12%);
  --wb-tg-left-tile: #141c17;
  --wb-tg-left-tile-border: #3c4b42;
  --wb-tg-accent: #cfdda0;
  --wb-tg-accent-rgb: 207 221 160;
  --wb-tg-accent-ink: #1c271e;
  --wb-tg-accent-hover: #dce8b2;
  --wb-tg-accent-shadow: #6e7d4f;
  --wb-tg-right-bg: #e9e4d6;
  --wb-tg-right-ink: #25332c;
  --wb-tg-right-muted: #5c6b60;
  --wb-tg-right-faint: #869287;
  --wb-tg-right-line: #d0c9b8;
  --wb-tg-right-line-strong: #b6af9d;
  --wb-tg-paper: #dfd9ca;
  --wb-tg-paper-border: #bdb6a4;
  --wb-tg-paper-grid: rgb(76 70 55 / 16%);
  --wb-tg-progress-fill: #8fa27f;
  --wb-tg-rank-bg: #1a231e;
  --wb-tg-rank-text: #eceee6;
  --wb-tg-rank-muted: #b6c1b8;
  --wb-tg-rank-faint: #7c8c82;
  --wb-tg-rank-track: #445349;
  --wb-tg-rank-passed: #9eae96;
  --wb-tg-rank-fill-color: #7f917c;
  --wb-tg-lane-bg: #17261f;
  --wb-tg-lane-field: #101c16;
  --wb-tg-lane-grid: #293d30;
  --wb-tg-lane-line: #b7c8aa;
  --wb-tg-lane-text: #edf3e9;
  --wb-tg-lane-muted: #b0c1b3;
  --wb-tg-lane-rest: #2a4535;
  --wb-tg-card-border: rgb(236 238 230 / 10%);
  --wb-tg-card-shadow: 0 28px 70px rgb(0 0 0 / 38%);
}
.wb-app[data-wb-skin='mist'][data-wb-theme='light'] .wb-focus-view {
  --wb-tg-stage-bg: #e3eef1;
  --wb-tg-stage-art: linear-gradient(155deg, rgb(248 252 253 / 96%), rgb(213 229 235 / 94%));
  --wb-tg-dot: rgb(59 94 106 / 7%);
  --wb-tg-left-bg: #1e3038;
  --wb-tg-left-text: #eef5f5;
  --wb-tg-left-muted: #b9cdd1;
  --wb-tg-left-dim: #88a2a9;
  --wb-tg-left-line: rgb(238 245 245 / 14%);
  --wb-tg-left-tile: #182930;
  --wb-tg-left-tile-border: #3f5962;
  --wb-tg-accent: #a8d9dc;
  --wb-tg-accent-rgb: 168 217 220;
  --wb-tg-accent-ink: #152b31;
  --wb-tg-accent-hover: #bce7e8;
  --wb-tg-accent-shadow: #5f8f95;
  --wb-tg-right-bg: #edf5f7;
  --wb-tg-right-ink: #203740;
  --wb-tg-right-muted: #58717b;
  --wb-tg-right-faint: #839ca4;
  --wb-tg-right-line: #c4d8dd;
  --wb-tg-right-line-strong: #a6c0c8;
  --wb-tg-paper: #e2eef1;
  --wb-tg-paper-border: #aec7ce;
  --wb-tg-paper-grid: rgb(71 108 120 / 15%);
  --wb-tg-progress-fill: #5d858b;
  --wb-tg-rank-bg: #1e3038;
  --wb-tg-rank-text: #eef5f5;
  --wb-tg-rank-muted: #b9cdd1;
  --wb-tg-rank-faint: #88a2a9;
  --wb-tg-rank-track: #405b64;
  --wb-tg-rank-passed: #92b0b6;
  --wb-tg-rank-fill-color: #7899a1;
  --wb-tg-lane-bg: #172a33;
  --wb-tg-lane-field: #10212a;
  --wb-tg-lane-grid: #2b4550;
  --wb-tg-lane-line: #b8d0d5;
  --wb-tg-lane-text: #e9f3f5;
  --wb-tg-lane-muted: #b2c9cf;
  --wb-tg-lane-rest: #274854;
  --wb-tg-card-border: rgb(238 245 245 / 14%);
  --wb-tg-card-shadow: 0 24px 64px rgb(35 61 74 / 22%);
}
.wb-app[data-wb-skin='mist'][data-wb-theme='dark'] .wb-focus-view {
  --wb-tg-stage-bg: #0f1b22;
  --wb-tg-stage-art: linear-gradient(160deg, rgb(21 39 48 / 98%), rgb(12 23 29 / 98%));
  --wb-tg-dot: rgb(210 235 240 / 5%);
  --wb-tg-left-bg: #13252d;
  --wb-tg-left-text: #e6f1f3;
  --wb-tg-left-muted: #aec6cc;
  --wb-tg-left-dim: #7a959e;
  --wb-tg-left-line: rgb(230 241 243 / 13%);
  --wb-tg-left-tile: #0f1e25;
  --wb-tg-left-tile-border: #344e58;
  --wb-tg-accent: #9ed3d6;
  --wb-tg-accent-rgb: 158 211 214;
  --wb-tg-accent-ink: #12262c;
  --wb-tg-accent-hover: #b3e2e4;
  --wb-tg-accent-shadow: #4d7a82;
  --wb-tg-right-bg: #e5eff1;
  --wb-tg-right-ink: #1f353e;
  --wb-tg-right-muted: #566f79;
  --wb-tg-right-faint: #8199a2;
  --wb-tg-right-line: #bdd2d8;
  --wb-tg-right-line-strong: #9eb9c1;
  --wb-tg-paper: #dbe9ed;
  --wb-tg-paper-border: #a7c0c8;
  --wb-tg-paper-grid: rgb(63 99 111 / 16%);
  --wb-tg-progress-fill: #7daeb3;
  --wb-tg-rank-bg: #13252d;
  --wb-tg-rank-text: #e6f1f3;
  --wb-tg-rank-muted: #aec6cc;
  --wb-tg-rank-faint: #7a959e;
  --wb-tg-rank-track: #36515b;
  --wb-tg-rank-passed: #88a7ae;
  --wb-tg-rank-fill-color: #6d8d95;
  --wb-tg-lane-bg: #10212a;
  --wb-tg-lane-field: #0b1a22;
  --wb-tg-lane-grid: #223e49;
  --wb-tg-lane-line: #aec9cf;
  --wb-tg-lane-text: #e4eff1;
  --wb-tg-lane-muted: #a7c1c8;
  --wb-tg-lane-rest: #224552;
  --wb-tg-card-border: rgb(230 241 243 / 11%);
  --wb-tg-card-shadow: 0 28px 70px rgb(0 0 0 / 42%);
}

.wb-tg-root { width: 100%; max-width: 1060px; margin: 0 auto; }
.wb-tg-card {
  --fgt-accent: var(--wb-tg-accent);
  --fgt-accent-rgb: var(--wb-tg-accent-rgb);
  --fgt-on-accent: #0e1c16;
  position: relative;
  width: 100%;
  min-height: 700px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--wb-tg-card-border);
  border-radius: 24px;
  background: var(--wb-tg-left-bg);
  box-shadow: var(--wb-tg-card-shadow);
  color: var(--wb-tg-left-text);
  container-type: inline-size;
  container-name: wbtg;
}
.wb-tg-card *, .wb-tg-card *::before, .wb-tg-card *::after { box-sizing: border-box; }
.wb-tg-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); }
@container wbtg (min-width: 920px) {
  .wb-tg-body { grid-template-columns: 37% 63%; }
}

/* Left editorial panel */
.wb-tg-intro {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  padding: clamp(26px, 4.2cqw, 46px) clamp(22px, 3.5cqw, 38px) clamp(22px, 3cqw, 34px);
  background: var(--wb-tg-left-bg);
  color: var(--wb-tg-left-text);
}
.wb-tg-eyebrow {
  margin: 0;
  min-height: 32px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 14px;
  border: 1px solid rgb(var(--fgt-accent-rgb) / 32%);
  border-radius: 999px;
  background: rgb(var(--fgt-accent-rgb) / 6%);
  color: var(--fgt-accent);
  font: 500 11px/1 var(--wb-mono);
  letter-spacing: .11em;
  text-transform: uppercase;
  white-space: nowrap;
}
.wb-tg-eyebrow i { width: 6px; height: 6px; border-radius: 50%; background: var(--fgt-accent); box-shadow: 0 0 8px rgb(var(--fgt-accent-rgb) / 70%); }
.wb-tg-eyebrow em { font-style: normal; opacity: .5; padding: 0 1px; }
.wb-tg-eyebrow span:last-child { font-family: var(--wb-sans); font-size: 12px; letter-spacing: .08em; }
.wb-tg-title {
  margin: 22px 0 0;
  font-family: var(--wb-sans);
  font-weight: 900;
  font-size: clamp(42px, 6.4cqw, 68px);
  line-height: 1.04;
  letter-spacing: -.075em;
  color: var(--wb-tg-left-text);
  white-space: nowrap;
}
.wb-tg-title em { font-style: normal; color: var(--fgt-accent); }
.wb-tg-kicker { margin: 11px 0 0; font: 500 12px/1.6 var(--wb-mono); letter-spacing: .28em; color: var(--wb-tg-left-muted); }
.wb-tg-lede { margin: 26px 0 0; font-size: 15px; line-height: 1.9; letter-spacing: .01em; color: var(--wb-tg-left-text); opacity: .93; }
.wb-tg-facts {
  margin: 28px 0 0;
  width: 100%;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  overflow: hidden;
  border: 1px solid var(--wb-tg-left-tile-border);
  border-radius: 14px;
  background: var(--wb-tg-left-tile);
}
.wb-tg-fact { min-width: 0; padding: 14px 18px 15px; }
.wb-tg-fact + .wb-tg-fact { border-left: 1px solid var(--wb-tg-left-tile-border); }
.wb-tg-fact dt { display: flex; align-items: center; gap: 6px; margin: 0 0 8px; color: var(--wb-tg-left-muted); font-size: 12px; line-height: 1; }
.wb-tg-fact dt svg { width: 15px; height: 15px; flex: none; color: var(--fgt-accent); }
.wb-tg-fact dd { margin: 0; display: flex; align-items: baseline; gap: 7px; }
.wb-tg-fact dd strong { font: 600 24px/1 var(--wb-mono); letter-spacing: -.03em; color: var(--wb-tg-left-text); font-variant-numeric: tabular-nums; }
.wb-tg-fact dd span { font: 500 10px/1 var(--wb-mono); letter-spacing: .1em; color: var(--wb-tg-left-muted); }
.wb-tg-cta {
  margin-top: 24px;
  width: 100%;
  min-height: 54px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border: 1px solid rgb(255 255 255 / 24%);
  border-radius: 12px;
  background: var(--wb-tg-accent);
  color: var(--wb-tg-accent-ink);
  font: 800 17px/1 var(--wb-sans);
  letter-spacing: .02em;
  cursor: pointer;
  box-shadow: 0 3px 0 var(--wb-tg-accent-shadow);
  transition: transform 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}
.wb-tg-cta:hover { background: var(--wb-tg-accent-hover); }
.wb-tg-cta:active { transform: translateY(1px); box-shadow: 0 2px 0 var(--wb-tg-accent-shadow); }
.wb-tg-cta__lead { display: inline-flex; align-items: center; gap: 12px; }
.wb-tg-cta svg { width: 17px; height: 17px; flex: none; }
.wb-tg-live {
  margin-top: 24px;
  width: 100%;
  min-height: 54px;
  padding: 10px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid rgb(var(--fgt-accent-rgb) / 38%);
  border-radius: 12px;
  background: rgb(var(--fgt-accent-rgb) / 8%);
  color: var(--wb-tg-left-text);
}
.wb-tg-live__dot { width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--fgt-accent); box-shadow: 0 0 0 4px rgb(var(--fgt-accent-rgb) / 14%); animation: wb-tg-live-pulse 1.8s ease-in-out infinite; }
.wb-tg-live__copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.wb-tg-live__copy strong { font-size: 15px; font-weight: 750; line-height: 1.3; }
.wb-tg-live__copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--wb-tg-left-muted); font: 500 11px/1.4 var(--wb-mono); letter-spacing: .02em; }
.wb-tg-live__bars { margin-left: auto; display: inline-flex; align-items: flex-end; gap: 3px; height: 18px; flex: none; }
.wb-tg-live__bars i { width: 3px; height: 8px; border-radius: 2px; background: var(--fgt-accent); transform-origin: bottom; animation: wb-tg-bars 1.1s ease-in-out infinite; }
.wb-tg-live__bars i:nth-child(2) { height: 14px; animation-delay: 140ms; }
.wb-tg-live__bars i:nth-child(3) { height: 10px; animation-delay: 280ms; }
.wb-tg-quiet { margin: 18px 0 0; display: flex; align-items: center; gap: 8px; color: var(--wb-tg-left-muted); font-size: 12px; line-height: 1.5; }
.wb-tg-quiet svg { width: 16px; height: 16px; flex: none; }
.wb-tg-best { margin: 8px 0 0; color: var(--wb-tg-left-dim); font: 500 11px/1.65 var(--wb-mono); letter-spacing: .01em; }
.wb-tg-best b { color: var(--wb-tg-left-text); font-weight: 650; }

/* Right instrument panel */
.wb-tg-panel {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: clamp(18px, 2.6cqw, 26px) clamp(20px, 3cqw, 32px) clamp(16px, 2.2cqw, 24px);
  background: var(--wb-tg-right-bg);
  color: var(--wb-tg-right-ink);
}
.wb-tg-panel__head { min-height: 44px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 12px; }
.wb-tg-panel__title { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; font-family: var(--wb-mono); font-size: 12px; letter-spacing: .08em; color: var(--wb-tg-right-muted); }
.wb-tg-panel__title svg { width: 18px; height: 16px; flex: none; color: var(--wb-tg-right-ink); }
.wb-tg-panel__title span { font-family: var(--wb-sans); font-size: 14px; font-weight: 600; letter-spacing: .09em; color: var(--wb-tg-right-ink); }
.wb-tg-panel__title em { font-style: normal; font-size: 12px; letter-spacing: .12em; }
.wb-tg-panel__tools { margin-left: auto; display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
.wb-tg-status { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 14px; border: 1px solid var(--wb-tg-right-line-strong); border-radius: 999px; background: rgb(255 255 255 / 20%); color: var(--wb-tg-right-ink); font-size: 12px; font-weight: 600; line-height: 1; white-space: nowrap; }
.wb-tg-status i { display: none; width: 6px; height: 6px; border-radius: 50%; background: var(--wb-tg-right-line-strong); }
.wb-tg-status.is-running i { display: block; background: var(--fgt-accent); box-shadow: 0 0 0 3px rgb(var(--fgt-accent-rgb) / 18%); }
.wb-tg-status.is-finished i { display: block; background: var(--wb-tg-progress-fill); }
.wb-tg-alert { display: inline-flex; align-items: center; min-height: 32px; padding: 0 12px; border: 1px solid rgb(var(--fgt-accent-rgb) / 60%); border-radius: 999px; background: rgb(var(--fgt-accent-rgb) / 20%); color: var(--wb-tg-right-ink); font-size: 12px; font-weight: 650; line-height: 1.25; white-space: nowrap; animation: wb-tg-alert-in 220ms ease-out both; }
.wb-tg-close { width: 44px; height: 44px; flex: none; display: inline-flex; align-items: center; justify-content: center; padding: 0; border: 1px solid transparent; border-radius: 50%; background: transparent; color: var(--wb-tg-right-muted); cursor: pointer; transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease; }
.wb-tg-close:hover { background: var(--wb-tg-paper); color: var(--wb-tg-right-ink); border-color: var(--wb-tg-right-line); }
.wb-tg-close__icon { width: 16px; height: 16px; }

/* Figure + rhythm lane */
.wb-tg-stage { flex: 1; min-height: 0; margin-top: 14px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
@container wbtg (min-width: 600px) {
  .wb-tg-stage { grid-template-columns: .85fr 1.15fr; align-items: stretch; }
}
.wb-tg-figure {
  position: relative;
  min-width: 0;
  min-height: 210px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 28px 8px 8px;
  border: 1px solid var(--wb-tg-paper-border);
  border-radius: 12px;
  background-color: var(--wb-tg-paper);
  background-image: linear-gradient(var(--wb-tg-paper-grid) 1px, transparent 1px), linear-gradient(90deg, var(--wb-tg-paper-grid) 1px, transparent 1px);
  background-size: 22px 22px;
}
.wb-tg-figure__tag { position: absolute; top: 12px; left: 14px; font: 500 11px/1 var(--wb-mono); letter-spacing: .12em; color: var(--wb-tg-right-muted); }
/* 共享小人：DSH 皮肤令牌 → FocusFigure 的 --ff-* 接口；皮肤切换继续只改原令牌。 */
.wb-tg-figure {
  --ff-lift: var(--wb-tg-lift);
  --ff-lift-rgb: var(--wb-tg-lift-rgb);
  --ff-lift-ink: var(--wb-tg-lift-ink);
  --ff-open: var(--wb-tg-open);
  --ff-open-rgb: var(--wb-tg-open-rgb);
  --ff-open-ink: var(--wb-tg-open-ink);
  --ff-peak: var(--wb-tg-peak);
  --ff-peak-rgb: var(--wb-tg-peak-rgb);
  --ff-peak-ink: var(--wb-tg-peak-ink);
  --ff-accent: var(--fgt-accent);
  --ff-accent-rgb: var(--fgt-accent-rgb);
  --ff-accent-ink: var(--wb-tg-accent-ink);
  --ff-stroke: var(--wb-tg-right-ink);
  --ff-aux: var(--wb-tg-right-ink);
  --ff-ease: var(--wb-ease-out, cubic-bezier(.22, 1, .36, 1));
  --ff-furniture-opacity: .3;
  --ff-soft-opacity: .55;
}
.wb-tg-figure .focus-figure { width: 108%; max-width: 360px; height: auto; display: block; overflow: visible; }

.wb-tg-lane { min-width: 0; min-height: 210px; display: flex; flex-direction: column; padding: 10px 12px 12px; border-radius: 12px; background: var(--wb-tg-lane-bg); color: var(--wb-tg-lane-text); box-shadow: inset 0 1px rgb(255 255 255 / 5%); }
.wb-tg-lane__head { min-height: 24px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 2px; }
.wb-tg-lane__title { font-size: 13px; font-weight: 600; line-height: 1.2; letter-spacing: .02em; color: var(--wb-tg-lane-text); }
.wb-tg-lane__bpm { display: inline-flex; align-items: center; gap: 5px; font: 600 11px/1 var(--wb-mono); letter-spacing: .06em; color: var(--wb-tg-lane-muted); white-space: nowrap; }
.wb-tg-lane__bpm i { width: 5px; height: 5px; border-radius: 50%; background: var(--fgt-accent); box-shadow: 0 0 7px rgb(var(--fgt-accent-rgb) / 75%); }
.wb-tg-lane__field {
  position: relative;
  flex: 1;
  min-height: 144px;
  margin-top: 8px;
  overflow: hidden;
  border-radius: 8px;
  background-color: var(--wb-tg-lane-field);
  background-image: linear-gradient(to bottom, var(--wb-tg-lane-grid) 1px, transparent 1px), linear-gradient(to right, var(--wb-tg-lane-grid) 1px, transparent 1px);
  background-size: 100% 25%, 33.333% 100%;
}
.wb-tg-pill {
  position: absolute;
  left: 12%;
  right: 12%;
  min-height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 5px 14px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 750;
  line-height: 1.15;
  letter-spacing: .03em;
  white-space: nowrap;
  transform: translateY(-50%);
  will-change: top;
  transition: background-color 200ms ease, border-color 200ms ease, color 200ms ease, box-shadow 200ms ease, opacity 200ms ease;
  z-index: 1;
}
.wb-tg-pill__label { display: block; overflow: hidden; text-overflow: ellipsis; }
.wb-tg-pill.is-upcoming { background: rgb(var(--fgt-accent-rgb) / 15%); border-color: rgb(var(--fgt-accent-rgb) / 36%); color: var(--wb-tg-lane-text); }
.wb-tg-pill.is-ready, .wb-tg-pill.is-holding, .wb-tg-pill.is-preview { background: var(--fgt-accent); border-color: rgb(255 255 255 / 34%); color: var(--fgt-on-accent); box-shadow: 0 0 22px rgb(var(--fgt-accent-rgb) / 32%); }
.wb-tg-pill.is-perfect, .wb-tg-pill.is-good { background: var(--fgt-accent); border-color: rgb(255 255 255 / 40%); color: var(--fgt-on-accent); box-shadow: 0 0 16px rgb(var(--fgt-accent-rgb) / 28%); animation: wb-tg-pill-hit 360ms ease-out both; }
.wb-tg-pill.is-miss { background: rgb(255 255 255 / 4%); border-color: rgb(255 255 255 / 9%); color: rgb(255 255 255 / 28%); }
.wb-tg-pill.is-preview { left: 16%; right: 16%; }
.wb-tg-pill__trail { position: absolute; left: 14px; right: 14px; bottom: 100%; height: var(--fgt-tail, 0px); border: 1px solid rgb(var(--fgt-accent-rgb) / 20%); border-bottom: 0; border-radius: 10px 10px 2px 2px; background: linear-gradient(to top, rgb(var(--fgt-accent-rgb) / 26%), rgb(var(--fgt-accent-rgb) / 8%) 62%, transparent); pointer-events: none; }
.wb-tg-hitline { position: absolute; left: 10px; right: 10px; top: 76%; height: 1.5px; z-index: 5; border-radius: 2px; background: var(--wb-tg-lane-line); box-shadow: 0 0 6px rgb(255 255 255 / 10%); pointer-events: none; }
.wb-tg-hitline em { position: absolute; right: 0; top: 6px; font-style: normal; font-size: 10px; font-weight: 600; line-height: 1; letter-spacing: .04em; color: var(--wb-tg-lane-muted); }
.wb-tg-lane__static { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 12px; text-align: center; color: var(--wb-tg-lane-muted); }
.wb-tg-lane__static span { font-size: 11px; letter-spacing: .08em; }
.wb-tg-lane__static strong { font-family: var(--wb-sans); font-size: 22px; font-weight: 750; line-height: 1.2; color: var(--wb-tg-lane-text); }
.wb-tg-lane__static small { font: 500 11px/1.4 var(--wb-mono); letter-spacing: .03em; color: var(--wb-tg-lane-muted); }

/* Readout, meter and inline follow control */
.wb-tg-readout { margin-top: 20px; display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
.wb-tg-label { display: block; font-size: 12px; line-height: 1.4; letter-spacing: .04em; color: var(--wb-tg-right-muted); }
.wb-tg-time { display: block; margin-top: 4px; font: 600 35px/1 var(--wb-mono); letter-spacing: -.06em; color: var(--wb-tg-right-ink); font-variant-numeric: tabular-nums; }
@container wbtg (min-width: 640px) { .wb-tg-time { font-size: 42px; } }
.wb-tg-action { min-width: 0; display: flex; flex-direction: column; align-items: flex-end; text-align: right; }
.wb-tg-current { font-size: 18px; font-weight: 750; line-height: 1.25; letter-spacing: .01em; color: var(--wb-tg-right-ink); }
.wb-tg-current.is-resting { color: var(--wb-tg-right-muted); }
.wb-tg-subtitle { display: block; max-width: 390px; margin-top: 5px; color: var(--wb-tg-right-muted); font-size: 12px; line-height: 1.55; }
.wb-tg-metrics { min-height: 22px; margin-top: 12px; display: flex; align-items: center; flex-wrap: wrap; gap: 6px 9px; color: var(--wb-tg-right-muted); font-size: 12px; line-height: 1.5; }
.wb-tg-metrics b { color: var(--wb-tg-right-ink); font-weight: 700; font-variant-numeric: tabular-nums; }
.wb-tg-metrics > i { width: 3px; height: 3px; flex: none; border-radius: 50%; background: var(--wb-tg-right-line-strong); }
.wb-tg-metrics__level { font-weight: 600; color: var(--wb-tg-right-ink); }
.wb-tg-judge { margin-left: auto; min-height: 24px; display: inline-flex; align-items: center; padding: 0 9px; border: 1px solid rgb(var(--fgt-accent-rgb) / 44%); border-radius: 999px; background: rgb(var(--fgt-accent-rgb) / 19%); color: var(--wb-tg-right-ink); font-size: 12px; font-weight: 700; line-height: 1.2; white-space: nowrap; animation: wb-tg-judge 660ms ease-out both; }
.wb-tg-judge.is-good { border-color: var(--wb-tg-right-line); background: var(--wb-tg-paper); }
.wb-tg-judge.is-miss { border-color: var(--wb-tg-right-line); background: transparent; color: var(--wb-tg-right-muted); }
.wb-tg-progress { position: relative; height: 6px; margin-top: 10px; overflow: hidden; border-radius: 999px; background: var(--wb-tg-right-line); }
.wb-tg-progress i { display: block; height: 100%; border-radius: inherit; background: var(--wb-tg-progress-fill); transition: width 160ms linear; }
.wb-tg-panel__foot { margin-top: 12px; padding-top: 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; border-top: 1px solid var(--wb-tg-right-line); }
.wb-tg-help { flex: 1 1 220px; min-width: 0; margin: 0; color: var(--wb-tg-right-muted); font-size: 12px; line-height: 1.55; }
.wb-tg-follow { flex: 0 0 auto; min-height: 44px; display: inline-flex; align-items: center; gap: 8px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: var(--wb-tg-right-muted); font-family: var(--wb-sans); font-size: 14px; font-weight: 500; line-height: 1; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; transition: background-color 140ms ease, color 140ms ease; }
.wb-tg-follow:hover { background: var(--wb-tg-paper); color: var(--wb-tg-right-ink); }
.wb-tg-follow.is-active:not(.is-pressed) { color: var(--wb-tg-right-ink); }
.wb-tg-follow.is-pressed, .wb-tg-follow:active { background: rgb(var(--fgt-accent-rgb) / 34%); color: var(--wb-tg-right-ink); }
.wb-tg-follow.is-static { cursor: default; pointer-events: none; }
.wb-tg-follow svg { width: 16px; height: 16px; flex: none; }
.wb-tg-follow kbd { min-width: 38px; height: 24px; display: inline-flex; align-items: center; justify-content: center; padding: 0 7px; border: 1px solid var(--wb-tg-right-line); border-radius: 6px; background: var(--wb-tg-paper); color: var(--wb-tg-right-muted); font: 500 12px/1 var(--wb-mono); box-shadow: 0 1px 0 var(--wb-tg-right-line-strong); }

/* Rank track */
.wb-tg-rank { flex: none; padding: 18px clamp(20px, 3.2cqw, 34px) 22px; background: var(--wb-tg-rank-bg); color: var(--wb-tg-rank-text); border-top: 1px solid rgb(255 255 255 / 6%); }
.wb-tg-rank__head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; }
.wb-tg-rank__title { min-width: 0; display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 10px; }
.wb-tg-rank__title h3 { margin: 0; font-family: var(--wb-sans); font-size: 15px; font-weight: 750; line-height: 1.4; letter-spacing: .03em; color: var(--wb-tg-rank-text); }
.wb-tg-rank__en { font: 500 11px/1.3 var(--wb-mono); letter-spacing: .12em; color: var(--wb-tg-rank-muted); }
.wb-tg-rank__title strong { font: 500 12px/1.3 var(--wb-mono); letter-spacing: .06em; color: var(--wb-tg-rank-muted); }
.wb-tg-rank__title strong b { color: var(--fgt-accent); font-weight: 700; }
.wb-tg-rank__next { color: var(--wb-tg-rank-muted); font-size: 12px; line-height: 1.4; font-variant-numeric: tabular-nums; white-space: nowrap; }
.wb-tg-rank__body { position: relative; margin-top: 16px; }
.wb-tg-rank__rail { position: absolute; top: 7px; left: 8px; right: 8px; height: 2px; z-index: 0; border-radius: 2px; background: var(--wb-tg-rank-track); }
.wb-tg-rank__fill { display: block; height: 100%; width: var(--fgt-rank-fill, 0%); border-radius: inherit; background: var(--wb-tg-rank-fill-color); transition: width 120ms linear; }
.wb-tg-rank__finish { position: absolute; right: -5px; top: -2px; width: 6px; height: 6px; border-radius: 50%; background: var(--fgt-accent); opacity: .55; }
.wb-tg-card[data-wb-focus-mode='finished'] .wb-tg-rank__finish { opacity: 1; box-shadow: 0 0 8px rgb(var(--fgt-accent-rgb) / 55%); }
.wb-tg-rank__list { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0; margin: 0; padding: 0; list-style: none; }
.wb-tg-rank__item { min-width: 0; padding-right: 8px; }
.wb-tg-rank__node { position: relative; display: block; width: 16px; height: 16px; margin-bottom: 10px; border-radius: 50%; }
.wb-tg-rank__node::before { content: ''; position: absolute; left: 3px; top: 3px; width: 10px; height: 10px; border: 1.5px solid var(--wb-tg-rank-faint); border-radius: 50%; background: var(--wb-tg-rank-bg); }
.wb-tg-rank__item.is-reached .wb-tg-rank__node::before { border-color: var(--wb-tg-rank-passed); background: var(--wb-tg-rank-passed); }
.wb-tg-rank__item.is-current .wb-tg-rank__node::before { left: 0; top: 0; width: 16px; height: 16px; border: 2px solid var(--fgt-accent); background: var(--wb-tg-rank-bg); box-shadow: 0 0 0 3px rgb(var(--fgt-accent-rgb) / 13%); }
.wb-tg-rank__item.is-current .wb-tg-rank__node::after { content: ''; position: absolute; left: 5px; top: 5px; width: 6px; height: 6px; border-radius: 50%; background: var(--fgt-accent); box-shadow: 0 0 8px rgb(var(--fgt-accent-rgb) / 65%); }
.wb-tg-rank__name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 500; line-height: 1.35; color: var(--wb-tg-rank-muted); }
.wb-tg-rank__item.is-reached .wb-tg-rank__name { color: var(--wb-tg-rank-text); }
.wb-tg-rank__item.is-current .wb-tg-rank__name { color: var(--fgt-accent); font-weight: 750; }
.wb-tg-rank__time { display: block; margin-top: 2px; font: 500 12px/1.4 var(--wb-mono); letter-spacing: .02em; color: var(--wb-tg-rank-muted); font-variant-numeric: tabular-nums; }
.wb-tg-rank__item.is-unreached .wb-tg-rank__name, .wb-tg-rank__item.is-unreached .wb-tg-rank__time { color: var(--wb-tg-rank-faint); }
@container wbtg (max-width: 559px) {
  .wb-tg-rank__list { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .wb-tg-rank__item { min-height: 44px; display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; align-items: center; column-gap: 10px; padding-right: 0; }
  .wb-tg-rank__node { margin-bottom: 0; }
  .wb-tg-rank__name { white-space: normal; }
  .wb-tg-rank__time { margin-top: 0; justify-self: end; }
  .wb-tg-rank__rail { left: 7px; right: auto; top: 22px; bottom: 22px; width: 2px; height: auto; }
  .wb-tg-rank__fill { width: 100%; height: var(--fgt-rank-fill, 0%); transition: height 120ms linear; }
  .wb-tg-rank__finish { left: -2px; right: auto; top: auto; bottom: -6px; }
}

/* Finish panel */
.wb-tg-finish { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: flex-start; padding-top: clamp(18px, 3.4cqw, 34px); }
.wb-tg-finish__ep { margin: 0; font: 500 11px/1.4 var(--wb-mono); letter-spacing: .12em; color: var(--wb-tg-right-muted); }
.wb-tg-finish__check { width: 46px; height: 46px; margin-top: 18px; display: grid; place-items: center; border: 1px solid rgb(var(--fgt-accent-rgb) / 55%); border-radius: 50%; background: rgb(var(--fgt-accent-rgb) / 22%); color: var(--wb-tg-right-ink); }
.wb-tg-finish__check svg { width: 23px; height: 23px; stroke-width: 1.8; }
.wb-tg-finish__title { margin: 18px 0 0; display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 12px; font-family: var(--wb-sans); color: var(--wb-tg-right-ink); line-height: 1.1; letter-spacing: -.02em; }
.wb-tg-finish__title strong { font: 600 clamp(40px, 5.6cqw, 58px)/1 var(--wb-mono); letter-spacing: -.06em; }
.wb-tg-finish__title span { font-size: clamp(24px, 3.2cqw, 34px); font-weight: 800; }
.wb-tg-finish__rank { margin: 12px 0 0; color: var(--wb-tg-right-muted); font-size: 14px; line-height: 1.6; }
.wb-tg-finish__summary { margin: 22px 0 0; color: var(--wb-tg-right-ink); font-size: 15px; font-weight: 600; line-height: 1.6; }
.wb-tg-finish__summary b { font-family: var(--wb-mono); font-size: 18px; font-weight: 700; }
.wb-tg-finish__stats { width: 100%; margin-top: 18px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.wb-tg-finish__stats > div { min-width: 0; padding: 14px 14px 13px; border: 1px solid var(--wb-tg-right-line); border-radius: 12px; background: var(--wb-tg-paper); }
.wb-tg-finish__stats span { display: block; color: var(--wb-tg-right-muted); font-size: 12px; line-height: 1.4; }
.wb-tg-finish__stats strong { display: block; margin-top: 7px; font: 600 25px/1 var(--wb-mono); letter-spacing: -.04em; color: var(--wb-tg-right-ink); font-variant-numeric: tabular-nums; }
.wb-tg-finish__stats em { font-style: normal; font-size: 12px; font-weight: 500; letter-spacing: 0; color: var(--wb-tg-right-muted); }
.wb-tg-finish__detail { margin: 12px 0 0; color: var(--wb-tg-right-muted); font-size: 12px; line-height: 1.5; }
.wb-tg-finish__best { margin: 8px 0 0; color: var(--wb-tg-right-muted); font: 500 11px/1.65 var(--wb-mono); }
.wb-tg-finish__best b { color: var(--wb-tg-right-ink); font-weight: 650; }
.wb-tg-finish__actions { margin-top: 22px; display: flex; align-items: center; gap: 10px; }
.wb-tg-quiet-btn { min-height: 44px; padding: 0 20px; border: 1px solid var(--wb-tg-right-line-strong); border-radius: 10px; background: transparent; color: var(--wb-tg-right-ink); font-family: var(--wb-sans); font-size: 14px; font-weight: 600; cursor: pointer; transition: background-color 140ms ease, border-color 140ms ease; }
.wb-tg-quiet-btn:hover { background: var(--wb-tg-paper); border-color: var(--wb-tg-right-ink); }

@container wbtg (max-width: 520px) {
  .wb-tg-panel { padding-left: 16px; padding-right: 16px; }
  .wb-tg-readout { gap: 12px; }
  .wb-tg-time { font-size: 33px; }
  .wb-tg-finish__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container wbtg (max-width: 400px) {
  .wb-tg-readout { flex-direction: column; align-items: flex-start; gap: 12px; }
  .wb-tg-action { align-items: flex-start; text-align: left; }
  .wb-tg-subtitle { max-width: none; }
  .wb-tg-alert { white-space: normal; }
}

/* Focus rings and motion */
.wb-tg-intro button:focus-visible { outline: 2px solid var(--fgt-accent); outline-offset: 3px; }
.wb-tg-panel button:focus-visible { outline: 2px solid var(--wb-tg-right-ink); outline-offset: 2px; }
@keyframes wb-tg-live-pulse { 0%, 100% { opacity: .55; transform: scale(.86); } 50% { opacity: 1; transform: scale(1); } }
@keyframes wb-tg-bars { 0%, 100% { transform: scaleY(.45); opacity: .55; } 50% { transform: scaleY(1); opacity: 1; } }
@keyframes wb-tg-pill-hit { 0% { transform: translateY(-50%) scale(.92); filter: brightness(1.18); } 45% { transform: translateY(-50%) scale(1.04); } 100% { transform: translateY(-50%) scale(1); filter: brightness(1); } }
@keyframes wb-tg-judge { 0% { opacity: 0; transform: translateY(4px); } 16%, 76% { opacity: 1; transform: translateY(0); } 100% { opacity: 0; transform: translateY(-2px); } }
@keyframes wb-tg-alert-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) {
  .wb-tg-card *, .wb-tg-card *::before, .wb-tg-card *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
  .wb-tg-judge, .wb-tg-alert { opacity: 1; transform: none; }
}

/* ── Running focus: compact side column + full-width action rail ── */
.wb-tg-intro { overflow: hidden; }
.wb-tg-intro--live { padding: clamp(26px, 3.6cqw, 40px) clamp(22px, 3.5cqw, 38px) clamp(22px, 3cqw, 32px); }
.wb-tg-worktitle { margin: 0; font-family: var(--wb-sans); font-size: clamp(21px, 2.5cqw, 25px); font-weight: 650; line-height: 1.3; letter-spacing: .015em; color: var(--wb-tg-left-text); white-space: nowrap; }
.wb-tg-worktitle span { font-family: var(--wb-mono); font-weight: 600; letter-spacing: .01em; color: var(--wb-tg-accent); }
.wb-tg-intro--live .wb-tg-figure { flex: 1; min-height: 210px; margin: 16px 0 14px; }
.wb-tg-figure--live { position: relative; display: flex; align-items: center; justify-content: center; overflow: visible; padding: 0; border: 0; border-radius: 0; background: none; background-image: none; }
.wb-tg-figure--live .wb-tg-figure__tag { top: 0; left: 0; color: var(--wb-tg-left-dim); }
.wb-tg-figure--live .focus-figure { width: 118%; max-width: 400px; height: auto; max-height: 100%; overflow: visible; }
.wb-tg-figure--live {
  --ff-stroke: var(--wb-tg-left-text);
  --ff-aux: var(--wb-tg-left-text);
  --ff-furniture-opacity: .24;
  --ff-soft-opacity: .48;
  --ff-skeleton-opacity: .9;
}
.wb-tg-intro--live .wb-tg-cta { margin-top: 0; margin-bottom: 0; }
.wb-tg-intro--live .wb-tg-quiet { margin-top: 16px; }
.wb-tg-cta--center { justify-content: center; gap: 10px; }
.wb-tg-cta--center .wb-tg-cta__lead { gap: 10px; }

.wb-tg-collapse { min-height: 44px; display: inline-flex; align-items: center; gap: 6px; padding: 0 14px; border: 1px solid var(--wb-tg-right-line-strong); border-radius: 999px; background: transparent; color: var(--wb-tg-right-muted); font-family: var(--wb-sans); font-size: 13px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease; }
.wb-tg-collapse:hover { background: var(--wb-tg-paper); color: var(--wb-tg-right-ink); }
.wb-tg-collapse svg { width: 16px; height: 16px; flex: none; }
.wb-tg-status.is-paused i { display: block; background: var(--wb-tg-right-line-strong); }

.wb-tg-livebar { flex: none; margin-top: 16px; display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.wb-tg-livebar__time { min-width: 0; }
.wb-tg-livebar__action { min-width: 0; display: flex; flex-direction: column; align-items: flex-end; text-align: right; }
.wb-tg-livebar .wb-tg-label { font-size: 13px; letter-spacing: .03em; }
.wb-tg-livebar .wb-tg-time { margin-top: 3px; }
.wb-tg-actionnow { display: inline-flex; align-items: center; gap: 9px; margin-top: 5px; font-family: var(--wb-sans); font-size: clamp(21px, 2.1cqw, 25px); font-weight: 650; line-height: 1.2; letter-spacing: .01em; color: var(--wb-tg-right-ink); white-space: nowrap; }
.wb-tg-actionnow i { width: 9px; height: 9px; flex: none; border-radius: 50%; background: var(--wb-tg-right-line-strong); }
.wb-tg-actionnow.is-tight i { background: var(--wb-tg-accent); }
.wb-tg-actionnow.is-paused { color: var(--wb-tg-right-muted); }
.wb-tg-actionnow.is-paused i { background: var(--wb-tg-right-line-strong); }

.wb-tg-runstage { flex: 1 1 auto; min-height: 360px; margin-top: 16px; display: flex; }
.wb-tg-runstage .wb-tg-lane { flex: 1; min-height: 360px; padding: 12px 14px 14px; }
.wb-tg-runstage .wb-tg-lane__field { min-height: 280px; }
.wb-tg-actionbar { position: absolute; left: 16%; right: 16%; z-index: 2; min-height: 28px; display: flex; align-items: center; justify-content: center; padding: 3px 14px; border: 1px solid transparent; border-radius: 8px; font-family: var(--wb-sans); font-size: 15px; font-weight: 600; line-height: 1.15; letter-spacing: .03em; white-space: nowrap; transform: translateY(-50%); pointer-events: none; box-shadow: none; transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease; will-change: top, opacity; }
.wb-tg-actionbar.is-imminent { background: var(--wb-tg-accent); border-color: rgb(255 255 255 / 30%); color: var(--wb-tg-accent-ink); }
.wb-tg-actionbar.is-later { background: rgb(173 190 158 / 10%); border-color: rgb(173 190 158 / 28%); color: var(--wb-tg-lane-muted); }
.wb-tg-actionbar.is-preview { opacity: .95; }
.wb-tg-lane.is-paused .wb-tg-actionbar { opacity: .5 !important; }
.wb-tg-hitline { left: 10px; right: 10px; top: 76%; height: 2px; z-index: 5; border-radius: 2px; background: var(--wb-tg-lane-line); opacity: 1; box-shadow: none; }
.wb-tg-hitline em { top: 6px; right: 2px; padding: 1px 4px; border-radius: 4px; background: var(--wb-tg-lane-field); color: var(--wb-tg-lane-muted); font-size: 11px; font-weight: 600; line-height: 1.2; letter-spacing: .03em; }
.wb-tg-lane__bpm i { background: var(--wb-tg-lane-muted); box-shadow: none; }

.wb-tg-panel__foot--run { flex: none; margin-top: 12px; padding-top: 10px; min-height: 44px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 14px; border-top: 1px solid var(--wb-tg-right-line); }
.wb-tg-feedback-slot { flex: 1 1 160px; min-height: 28px; display: flex; align-items: center; }
.wb-tg-judge { margin: 0; min-height: 28px; padding: 0 12px; border: 1px solid var(--wb-tg-right-line-strong); border-radius: 999px; background: var(--wb-tg-paper); color: var(--wb-tg-right-ink); font-family: var(--wb-sans); font-size: 14px; font-weight: 600; line-height: 1.2; white-space: nowrap; box-shadow: none; animation: wb-tg-feedback-in 160ms ease-out both; }
.wb-tg-judge.is-perfect { border-color: var(--wb-tg-accent); background: rgb(var(--fgt-accent-rgb) / 18%); }
.wb-tg-judge.is-good { border-color: var(--wb-tg-right-line-strong); background: var(--wb-tg-paper); }
.wb-tg-judge.is-miss { border-color: var(--wb-tg-right-line); background: transparent; color: var(--wb-tg-right-muted); }
@keyframes wb-tg-feedback-in { from { opacity: .35; } to { opacity: 1; } }
.wb-tg-follow { min-height: 44px; padding: 0 10px; gap: 7px; border-radius: 10px; font-size: 15px; font-weight: 500; color: var(--wb-tg-right-muted); }
.wb-tg-follow__text { font-size: 15px; line-height: 1; }
.wb-tg-follow.is-pressed { background: rgb(var(--fgt-accent-rgb) / 24%); color: var(--wb-tg-right-ink); }
.wb-tg-follow.is-disabled, .wb-tg-follow:disabled { opacity: .45; cursor: default; pointer-events: none; }
.wb-tg-rank__name { font-size: 15px; }
.wb-tg-rank__next { font-size: 13px; }
.wb-tg-rank__title h3 { font-weight: 700; }

@container wbtg (max-width: 520px) {
  .wb-tg-livebar { gap: 12px; }
  .wb-tg-actionnow { font-size: 20px; }
  .wb-tg-collapse { padding: 0 11px; }
}
@container wbtg (max-width: 400px) {
  .wb-tg-livebar { flex-direction: column; align-items: flex-start; gap: 10px; }
  .wb-tg-livebar__action { align-items: flex-start; text-align: left; }
}

/* Keep the running rail at a fixed vertical position while status or boss copy changes. */
.wb-tg-panel__head { flex: none; flex-wrap: nowrap; }
.wb-tg-panel__title { flex: 0 1 auto; min-width: 0; }
.wb-tg-panel__tools { flex: none; flex-wrap: nowrap; }
.wb-tg-status { font-size: 13px; }
.wb-tg-bossnote { flex: none; align-self: flex-start; margin: 10px 0 0; min-height: 30px; display: inline-flex; align-items: center; padding: 0 12px; border: 1px solid rgb(var(--fgt-accent-rgb) / 55%); border-radius: 999px; background: rgb(var(--fgt-accent-rgb) / 14%); color: var(--wb-tg-left-text); font-size: 13px; font-weight: 600; line-height: 1.2; white-space: nowrap; }
@container wbtg (max-width: 520px) {
  .wb-tg-panel__title em { display: none; }
  .wb-tg-collapse { padding: 0 10px; }
}

/* Flexible body grows past min-height without collapsing its content. */
.wb-tg-body { flex: 1 0 auto; }
.wb-tg-stage { flex: 1 1 auto; min-height: 210px; }


/* ── 太鼓式两键动作：提（暖 Don）/ 张（冷 Katsu）/ 强提（金） ───── */
.wb-focus-view {
  --wb-tg-lift: #ff9c7e;
  --wb-tg-lift-rgb: 255 156 126;
  --wb-tg-lift-ink: #2b1711;
  --wb-tg-open: #7adad6;
  --wb-tg-open-rgb: 122 218 214;
  --wb-tg-open-ink: #0f2625;
  --wb-tg-peak: #ffd166;
  --wb-tg-peak-rgb: 255 209 102;
  --wb-tg-peak-ink: #2a200b;
}
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-focus-view {
  --wb-tg-lift: #ffa388;
  --wb-tg-lift-rgb: 255 163 136;
  --wb-tg-open: #86dcd8;
  --wb-tg-open-rgb: 134 220 216;
  --wb-tg-peak: #ffd670;
  --wb-tg-peak-rgb: 255 214 112;
}
.wb-app[data-wb-skin='paper'][data-wb-theme='light'] .wb-focus-view {
  --wb-tg-lift: #e89a78;
  --wb-tg-lift-rgb: 232 154 120;
  --wb-tg-lift-ink: #2a1811;
  --wb-tg-open: #83c9c7;
  --wb-tg-open-rgb: 131 201 199;
  --wb-tg-open-ink: #102726;
  --wb-tg-peak: #e0bd6a;
  --wb-tg-peak-rgb: 224 189 106;
  --wb-tg-peak-ink: #281f0c;
}
.wb-app[data-wb-skin='paper'][data-wb-theme='dark'] .wb-focus-view {
  --wb-tg-lift: #efa17f;
  --wb-tg-lift-rgb: 239 161 127;
  --wb-tg-open: #8fd1cd;
  --wb-tg-open-rgb: 143 209 205;
  --wb-tg-peak: #e8c777;
  --wb-tg-peak-rgb: 232 199 119;
}
.wb-app[data-wb-skin='mist'][data-wb-theme='light'] .wb-focus-view {
  --wb-tg-lift: #ff9e82;
  --wb-tg-lift-rgb: 255 158 130;
  --wb-tg-open: #8bdfe2;
  --wb-tg-open-rgb: 139 223 226;
  --wb-tg-peak: #ffd27d;
  --wb-tg-peak-rgb: 255 210 125;
}
.wb-app[data-wb-skin='mist'][data-wb-theme='dark'] .wb-focus-view {
  --wb-tg-lift: #ffa78b;
  --wb-tg-lift-rgb: 255 167 139;
  --wb-tg-open: #8fe3e6;
  --wb-tg-open-rgb: 143 227 230;
  --wb-tg-peak: #ffd684;
  --wb-tg-peak-rgb: 255 214 132;
}

/* 当前动作读数 */
.wb-tg-actionnow.is-lift { color: var(--wb-tg-lift); }
.wb-tg-actionnow.is-lift i { background: var(--wb-tg-lift); }
.wb-tg-actionnow.is-open { color: var(--wb-tg-open); }
.wb-tg-actionnow.is-open i { background: var(--wb-tg-open); }
.wb-tg-actionnow.is-peak-lift { color: var(--wb-tg-peak); }
.wb-tg-actionnow.is-peak-lift i { background: var(--wb-tg-peak); }
.wb-tg-actionnow.is-rest { color: var(--wb-tg-right-muted); }

/* 音游动作音符 */
.wb-tg-note { position: absolute; left: 50%; z-index: 2; display: flex; align-items: center; justify-content: center; transform: translate(-50%, -50%); pointer-events: none; will-change: top, opacity; }
.wb-tg-note__head { position: relative; z-index: 2; min-width: 72px; height: 28px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 0 12px; border: 1px solid transparent; border-radius: 999px; color: var(--wb-tg-lift-ink); font-family: var(--wb-sans); font-size: 14px; font-weight: 700; line-height: 1; letter-spacing: .02em; white-space: nowrap; box-sizing: border-box; }
.wb-tg-note__glyph { font: 700 13px/1 var(--wb-mono); }
.wb-tg-note.is-quick-lift .wb-tg-note__head { background: var(--wb-tg-lift); border-color: rgb(255 255 255 / 30%); box-shadow: 0 1px 0 rgb(0 0 0 / 22%); }
.wb-tg-note.is-flutter .wb-tg-note__head { min-width: 62px; height: 22px; padding: 0 9px; gap: 3px; background: rgb(var(--wb-tg-lift-rgb) / 88%); border-color: rgb(255 255 255 / 22%); font-size: 12px; }
.wb-tg-note.is-flutter .wb-tg-note__glyph { font-size: 12px; }
.wb-tg-note.is-quick-open .wb-tg-note__head { min-width: 68px; height: 25px; background: rgb(18 37 34 / 72%); border: 1.5px solid var(--wb-tg-open); color: var(--wb-tg-open); }
.wb-tg-note.is-hold .wb-tg-note__head { min-width: 78px; height: 29px; background: var(--wb-tg-lift); border-color: rgb(255 255 255 / 32%); }
.wb-tg-note.is-hold.is-open .wb-tg-note__head { background: var(--wb-tg-lane-bg); border: 1.5px solid var(--wb-tg-open); color: var(--wb-tg-open); }
.wb-tg-note.is-stairs-up .wb-tg-note__head { min-width: 92px; background: linear-gradient(90deg, rgb(var(--wb-tg-lift-rgb) / 70%) 0 33%, rgb(var(--wb-tg-lift-rgb) / 90%) 33% 66%, var(--wb-tg-lift) 66% 100%); border-color: rgb(255 255 255 / 34%); }
.wb-tg-note.is-stairs-down .wb-tg-note__head { min-width: 92px; background: linear-gradient(90deg, rgb(var(--wb-tg-open-rgb) / 14%) 0 33%, rgb(var(--wb-tg-open-rgb) / 28%) 33% 66%, rgb(var(--wb-tg-open-rgb) / 50%) 66% 100%); border: 1.5px solid var(--wb-tg-open); color: var(--wb-tg-open); }
.wb-tg-note.is-peak-lift .wb-tg-note__head { min-width: 88px; height: 32px; padding: 0 14px; background: var(--wb-tg-peak); color: var(--wb-tg-peak-ink); border: 2px solid rgb(255 255 255 / 58%); box-shadow: 0 0 0 2px rgb(var(--wb-tg-peak-rgb) / 28%); font-size: 15px; }
.wb-tg-note.is-peak-lift .wb-tg-note__glyph { color: var(--wb-tg-peak-ink); font-size: 14px; }
.wb-tg-note.is-imminent .wb-tg-note__head { border-color: rgb(255 255 255 / 68%); filter: brightness(1.06); }
.wb-tg-note.is-active .wb-tg-note__head { box-shadow: 0 0 0 2px rgb(255 255 255 / 18%), 0 2px 7px rgb(0 0 0 / 24%); }
.wb-tg-note.is-passed .wb-tg-note__head { filter: grayscale(.35); }
.wb-tg-note.is-preview { opacity: .96; }
.wb-tg-lane.is-paused .wb-tg-note { opacity: .5 !important; }
.wb-tg-note__beam { position: absolute; left: 50%; bottom: 100%; width: 9px; height: var(--wb-beam-h, 90px); transform: translateX(-50%); overflow: hidden; border: 1px solid rgb(var(--wb-tg-lift-rgb) / 54%); border-bottom: 0; border-radius: 6px 6px 0 0; background: linear-gradient(to top, rgb(var(--wb-tg-lift-rgb) / 78%), rgb(var(--wb-tg-lift-rgb) / 22%)); box-sizing: border-box; }
.wb-tg-note.is-open .wb-tg-note__beam { border: 1px dashed rgb(var(--wb-tg-open-rgb) / 68%); border-bottom: 0; background: linear-gradient(to top, rgb(var(--wb-tg-open-rgb) / 38%), rgb(var(--wb-tg-open-rgb) / 8%)); }
.wb-tg-note.is-stairs-up .wb-tg-note__beam { background-image: repeating-linear-gradient(to top, transparent 0 24px, rgb(255 255 255 / 46%) 24px 26px), linear-gradient(to top, rgb(var(--wb-tg-lift-rgb) / 78%), rgb(var(--wb-tg-lift-rgb) / 22%)); }
.wb-tg-note.is-stairs-down .wb-tg-note__beam { background-image: repeating-linear-gradient(to top, transparent 0 24px, rgb(var(--wb-tg-open-rgb) / 52%) 24px 26px), linear-gradient(to top, rgb(var(--wb-tg-open-rgb) / 36%), rgb(var(--wb-tg-open-rgb) / 8%)); }
.wb-tg-note.is-peak-lift .wb-tg-note__beam { width: 11px; border-color: rgb(var(--wb-tg-peak-rgb) / 68%); background: linear-gradient(to top, rgb(var(--wb-tg-peak-rgb) / 82%), rgb(var(--wb-tg-peak-rgb) / 22%)); }
.wb-tg-note__beam::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: var(--wb-hold-progress, 0%); background: linear-gradient(to top, rgb(255 255 255 / 48%), rgb(255 255 255 / 16%)); opacity: 0; }
.wb-tg-note.is-active .wb-tg-note__beam::after { opacity: 1; }
.wb-tg-note.is-active .wb-tg-note__beam { border-color: rgb(255 255 255 / 64%); }

/* 两键鼓面 */
.wb-tg-pads { flex: 0 0 auto; display: flex; align-items: stretch; gap: 8px; }
.wb-tg-pad { min-width: 88px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 12px; border: 1px solid rgb(var(--wb-tg-lift-rgb) / 44%); border-radius: 10px; background: rgb(var(--wb-tg-lift-rgb) / 11%); color: var(--wb-tg-lift); font-family: var(--wb-sans); font-weight: 700; line-height: 1; white-space: nowrap; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; transition: background-color 90ms ease, color 90ms ease, border-color 90ms ease, transform 90ms ease; }
.wb-tg-pad--lift { border-color: rgb(var(--wb-tg-lift-rgb) / 44%); background: rgb(var(--wb-tg-lift-rgb) / 11%); color: var(--wb-tg-lift); }
.wb-tg-pad--open { border-color: rgb(var(--wb-tg-open-rgb) / 44%); background: rgb(var(--wb-tg-open-rgb) / 10%); color: var(--wb-tg-open); }
.wb-tg-pad b { font: 700 16px/1 var(--wb-mono); }
.wb-tg-pad__name { font-size: 15px; font-weight: 750; }
.wb-tg-pad kbd { min-width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; padding: 0 5px; border: 1px solid var(--wb-tg-right-line); border-radius: 6px; background: rgb(255 255 255 / 8%); color: inherit; font: 600 11px/1 var(--wb-mono); opacity: .86; }
.wb-tg-pad.is-next { border-color: rgb(var(--wb-tg-lift-rgb) / 72%); box-shadow: inset 0 0 0 1px rgb(var(--wb-tg-lift-rgb) / 22%); }
.wb-tg-pad--open.is-next { border-color: rgb(var(--wb-tg-open-rgb) / 72%); box-shadow: inset 0 0 0 1px rgb(var(--wb-tg-open-rgb) / 22%); }
.wb-tg-pad:hover:not(:disabled):not(.is-static) { background: rgb(var(--wb-tg-lift-rgb) / 18%); }
.wb-tg-pad--open:hover:not(:disabled):not(.is-static) { background: rgb(var(--wb-tg-open-rgb) / 17%); }
.wb-tg-pad.is-down, .wb-tg-pad.is-down:hover { background: var(--wb-tg-lift); border-color: rgb(255 255 255 / 42%); color: var(--wb-tg-lift-ink); transform: translateY(1px) scale(.975); box-shadow: 0 2px 0 rgb(var(--wb-tg-lift-rgb) / 34%); }
.wb-tg-pad--open.is-down, .wb-tg-pad--open.is-down:hover { background: var(--wb-tg-open); border-color: rgb(255 255 255 / 42%); color: var(--wb-tg-open-ink); box-shadow: 0 2px 0 rgb(var(--wb-tg-open-rgb) / 34%); }
.wb-tg-pad.is-down kbd { border-color: rgb(0 0 0 / 22%); background: rgb(255 255 255 / 30%); box-shadow: none; opacity: 1; }
.wb-tg-pad.is-static, .wb-tg-pad:disabled { cursor: default; pointer-events: none; }
.wb-tg-pads.is-paused, .wb-tg-pads.is-static { opacity: .42; }

.wb-tg-finish__stats { grid-template-columns: repeat(5, minmax(0, 1fr)); }
@container wbtg (max-width: 760px) {
  .wb-tg-finish__stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container wbtg (max-width: 480px) {
  .wb-tg-finish__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wb-tg-pads { width: 100%; }
  .wb-tg-pad { flex: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .wb-tg-note__head { filter: none !important; }
}

.wb-tg-note.is-open .wb-tg-note__beam { border: 1px dashed rgb(var(--wb-tg-open-rgb) / 82%); border-bottom: 0; background: linear-gradient(to top, rgb(var(--wb-tg-open-rgb) / 56%), rgb(var(--wb-tg-open-rgb) / 14%)); }


/* ══ 水平太鼓式传送带（与本地卡片同一时间→横坐标模型）════════════════ */
.wb-tg-lane__field.is-lane {
  flex: 0 0 194px;
  height: 194px;
  min-height: 194px;
  border-radius: 10px;
  background-color: var(--wb-tg-lane-field);
  background-image:
    linear-gradient(to bottom, transparent 0 21%, rgb(255 255 255 / 3.2%) 21% 79%, transparent 79%),
    linear-gradient(to bottom, transparent calc(50% - 1px), rgb(255 255 255 / 7%) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px));
  background-size: 100% 100%, 100% 100%;
}
.wb-tg-lane.is-preview .wb-tg-lane__field.is-lane { flex-basis: 142px; height: 142px; min-height: 142px; }
.wb-tg-lane__field.is-lane.is-paused { filter: saturate(.72); }

.wb-tg-beatline {
  position: absolute;
  top: 13px;
  bottom: 26px;
  z-index: 1;
  width: 1px;
  border-radius: 1px;
  background: rgb(255 255 255 / 24%);
  transform: translateX(-50%);
  pointer-events: none;
  will-change: left, opacity;
}
.wb-tg-beatline.is-measure { width: 1.5px; background: rgb(255 255 255 / 42%); }

.wb-tg-hitzone {
  position: absolute;
  left: var(--wb-tg-target-x, 13%);
  top: 50%;
  z-index: 1;
  width: 64px;
  height: 64px;
  border: 2px solid var(--wb-tg-lane-muted);
  border-radius: 50%;
  background: radial-gradient(circle, rgb(255 255 255 / 5%) 0 52%, transparent 53%);
  box-shadow: inset 0 0 0 6px rgb(0 0 0 / 14%);
  transform: translate(-50%, -50%);
  pointer-events: none;
  box-sizing: border-box;
  transition: border-color 100ms ease, box-shadow 100ms ease, transform 100ms ease;
}
.wb-tg-hitzone::before { content: ""; position: absolute; inset: 9px; border: 1px dashed var(--wb-tg-lane-muted); border-radius: 50%; opacity: .55; }
.wb-tg-hitzone::after { content: ""; position: absolute; inset: 20px; border-radius: 50%; background: var(--wb-tg-lane-muted); opacity: .3; transition: background-color 100ms ease, opacity 100ms ease, transform 100ms ease; }
.wb-tg-lane__field.is-lane.is-hit-lift .wb-tg-hitzone { border-color: var(--wb-tg-lift); box-shadow: inset 0 0 0 6px rgb(var(--wb-tg-lift-rgb) / 12%), 0 0 0 6px rgb(var(--wb-tg-lift-rgb) / 13%), 0 0 24px rgb(var(--wb-tg-lift-rgb) / 24%); transform: translate(-50%, -50%) scale(1.05); }
.wb-tg-lane__field.is-lane.is-hit-lift .wb-tg-hitzone::after { background: var(--wb-tg-lift); opacity: .9; transform: scale(1.08); }
.wb-tg-lane__field.is-lane.is-hit-open .wb-tg-hitzone { border-color: var(--wb-tg-open); box-shadow: inset 0 0 0 6px rgb(var(--wb-tg-open-rgb) / 11%), 0 0 0 6px rgb(var(--wb-tg-open-rgb) / 12%), 0 0 24px rgb(var(--wb-tg-open-rgb) / 22%); transform: translate(-50%, -50%) scale(1.05); }
.wb-tg-lane__field.is-lane.is-hit-open .wb-tg-hitzone::after { background: var(--wb-tg-open); opacity: .86; }
.wb-tg-lane__field.is-lane.is-hit-peak .wb-tg-hitzone { border-color: var(--wb-tg-peak); box-shadow: inset 0 0 0 6px rgb(var(--wb-tg-peak-rgb) / 14%), 0 0 0 6px rgb(var(--wb-tg-peak-rgb) / 15%), 0 0 26px rgb(var(--wb-tg-peak-rgb) / 30%); transform: translate(-50%, -50%) scale(1.07); }
.wb-tg-lane__field.is-lane.is-hit-peak .wb-tg-hitzone::after { background: var(--wb-tg-peak); opacity: .95; transform: scale(1.1); }
.wb-tg-lane__field.is-lane.is-paused .wb-tg-hitzone { box-shadow: none; transform: translate(-50%, -50%); }

.wb-tg-lane__field.is-lane .wb-tg-hitline {
  left: var(--wb-tg-target-x, 13%);
  right: auto;
  top: 12px;
  bottom: 13px;
  z-index: 3;
  width: 1px;
  height: auto;
  border-radius: 1px;
  background: linear-gradient(to bottom, transparent, var(--wb-tg-lane-line) 18% 82%, transparent);
  box-shadow: none;
  opacity: .72;
  transform: translateX(-50%);
}
.wb-tg-lane__field.is-lane .wb-tg-hitline em {
  left: 50%;
  right: auto;
  top: auto;
  bottom: 1px;
  padding: 2px 5px;
  border-radius: 4px;
  background: var(--wb-tg-lane-field);
  color: var(--wb-tg-lane-muted);
  font-size: 9px;
  line-height: 1.1;
  white-space: nowrap;
  transform: translateX(-50%);
}

.wb-tg-lane__field.is-lane .wb-tg-note {
  top: 50%;
  left: auto;
  z-index: 2;
  transform: translate(-50%, -50%);
  will-change: left, opacity;
}
.wb-tg-lane__field.is-lane .wb-tg-note__head {
  position: relative;
  z-index: 2;
  width: 32px;
  height: 32px;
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
  transition: transform 90ms ease, opacity 90ms ease, filter 90ms ease, box-shadow 90ms ease;
}
.wb-tg-lane__field.is-lane .wb-tg-note__glyph { display: block; font: 800 15px/1 var(--wb-mono); letter-spacing: 0; }

.wb-tg-lane__field.is-lane .wb-tg-note.is-quick-lift .wb-tg-note__head {
  width: 32px; height: 32px; padding: 0; border: 1.5px solid rgb(255 255 255 / 48%); border-radius: 50%;
  background: radial-gradient(circle at 36% 28%, #ffd7c8 0 8%, var(--wb-tg-lift) 46%, #da785d 100%); color: var(--wb-tg-lift-ink);
  box-shadow: 0 2px 0 rgb(0 0 0 / 26%), inset 0 -3px 0 rgb(0 0 0 / 13%), 0 0 0 2px rgb(var(--wb-tg-lift-rgb) / 12%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-quick-open .wb-tg-note__head {
  width: 26px; height: 26px; padding: 0; border: 2px solid var(--wb-tg-open); border-radius: 50%;
  background: radial-gradient(circle, rgb(var(--wb-tg-open-rgb) / 20%) 0 34%, rgb(10 27 25 / 94%) 72%); color: var(--wb-tg-open);
  box-shadow: inset 0 0 0 2px rgb(var(--wb-tg-open-rgb) / 15%), 0 0 0 1px rgb(255 255 255 / 15%), 0 0 10px rgb(var(--wb-tg-open-rgb) / 18%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-quick-open .wb-tg-note__glyph { font-size: 12px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-flutter .wb-tg-note__head {
  width: 22px; height: 22px; padding: 0; gap: 0; border: 1px solid rgb(255 255 255 / 42%); border-radius: 50%;
  background: radial-gradient(circle at 36% 28%, #ffd0bd 0 8%, rgb(var(--wb-tg-lift-rgb) / 96%) 50%, #de7d62 100%); color: var(--wb-tg-lift-ink);
  box-shadow: 0 1.5px 0 rgb(0 0 0 / 24%), inset 0 -2px 0 rgb(0 0 0 / 12%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-flutter .wb-tg-note__glyph { font-size: 11px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-hold-lift .wb-tg-note__head {
  width: 34px; height: 34px; padding: 0; border: 1.5px solid rgb(255 255 255 / 52%); border-radius: 50%;
  background: radial-gradient(circle at 36% 28%, #ffe0d3 0 8%, var(--wb-tg-lift) 46%, #d97358 100%); color: var(--wb-tg-lift-ink);
  box-shadow: 0 2px 0 rgb(0 0 0 / 26%), inset 0 -3px 0 rgb(0 0 0 / 12%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-hold-lift .wb-tg-note__glyph { font-size: 15px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-hold-open .wb-tg-note__head {
  width: 33px; height: 33px; padding: 0; border: 2px solid var(--wb-tg-open); border-radius: 50%;
  background: radial-gradient(circle, rgb(var(--wb-tg-open-rgb) / 22%) 0 36%, rgb(10 27 25 / 96%) 74%); color: var(--wb-tg-open);
  box-shadow: inset 0 0 0 2px rgb(var(--wb-tg-open-rgb) / 16%), 0 0 0 1px rgb(255 255 255 / 16%), 0 0 12px rgb(var(--wb-tg-open-rgb) / 20%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-hold-open .wb-tg-note__glyph { font-size: 15px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-stairs-up .wb-tg-note__head {
  width: 33px; height: 33px; padding: 0; border: 1.5px solid rgb(255 255 255 / 48%); border-radius: 10px;
  background: linear-gradient(135deg, rgb(var(--wb-tg-lift-rgb) / 72%) 0 38%, var(--wb-tg-lift) 62% 100%); color: var(--wb-tg-lift-ink);
  box-shadow: 0 2px 0 rgb(0 0 0 / 24%), inset 0 0 0 1px rgb(255 255 255 / 15%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-stairs-up .wb-tg-note__glyph { font-size: 15px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-stairs-down .wb-tg-note__head {
  width: 33px; height: 33px; padding: 0; border: 2px solid var(--wb-tg-open); border-radius: 10px;
  background: linear-gradient(135deg, rgb(var(--wb-tg-open-rgb) / 30%) 0 40%, rgb(10 27 25 / 96%) 68% 100%); color: var(--wb-tg-open);
  box-shadow: inset 0 0 0 1px rgb(var(--wb-tg-open-rgb) / 22%), 0 0 0 1px rgb(255 255 255 / 14%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-stairs-down .wb-tg-note__glyph { font-size: 15px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-peak-lift .wb-tg-note__head {
  width: 40px; height: 40px; padding: 0; border: 2px solid rgb(255 255 255 / 70%); border-radius: 50%;
  background: radial-gradient(circle at 36% 27%, #fff1bd 0 9%, var(--wb-tg-peak) 48%, #d9a63f 100%); color: var(--wb-tg-peak-ink);
  box-shadow: 0 3px 0 rgb(0 0 0 / 26%), inset 0 -3px 0 rgb(0 0 0 / 11%), 0 0 0 3px rgb(var(--wb-tg-peak-rgb) / 26%), 0 0 16px rgb(var(--wb-tg-peak-rgb) / 24%);
}
.wb-tg-lane__field.is-lane .wb-tg-note.is-peak-lift .wb-tg-note__head::after { content: ""; position: absolute; inset: -7px; border: 1.5px solid rgb(var(--wb-tg-peak-rgb) / 66%); border-radius: 50%; pointer-events: none; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-peak-lift .wb-tg-note__glyph { font-size: 19px; color: var(--wb-tg-peak-ink); }

.wb-tg-lane__field.is-lane .wb-tg-note.is-imminent:not(.is-active) .wb-tg-note__head { filter: brightness(1.08); }
.wb-tg-lane__field.is-lane .wb-tg-note.is-active.is-tap .wb-tg-note__head { animation: wb-tg-token-hit 180ms var(--wb-ease-out, cubic-bezier(.22,1,.36,1)) both; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-head-hidden .wb-tg-note__head,
.wb-tg-lane__field.is-lane .wb-tg-note.is-hold.is-active .wb-tg-note__head { opacity: 0; transform: scale(.58); box-shadow: none; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-passed:not(.is-active) { opacity: 0 !important; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-passed .wb-tg-note__head { filter: grayscale(.4); }
.wb-tg-lane__field.is-lane .wb-tg-note.is-passed.is-hold .wb-tg-note__head { opacity: .55; filter: none; }

.wb-tg-lane__field.is-lane .wb-tg-note__beam {
  position: absolute;
  left: 0;
  top: 50%;
  bottom: auto;
  z-index: 1;
  width: 0;
  pointer-events: none;
  height: 14px;
  transform: translateY(-50%);
  overflow: hidden;
  border: 0;
  border-radius: 4px 8px 8px 4px;
  background: linear-gradient(90deg, rgb(var(--wb-tg-lift-rgb) / 42%) 0%, rgb(var(--wb-tg-lift-rgb) / 86%) 88%, var(--wb-tg-lift) 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 34%), inset 0 -2px 0 rgb(0 0 0 / 15%);
  box-sizing: border-box;
}
.wb-tg-lane__field.is-lane .wb-tg-note__beam::after {
  content: ""; position: absolute; left: auto; right: 0; top: 0; bottom: 0; width: 6px; height: auto; border-radius: 0 8px 8px 0; background: rgb(255 255 255 / 46%); opacity: 1;
}
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-hold-open {
  height: 14px; border: 1px dashed rgb(var(--wb-tg-open-rgb) / 82%); border-radius: 4px 8px 8px 4px;
  background: linear-gradient(90deg, rgb(var(--wb-tg-open-rgb) / 25%) 0%, rgb(var(--wb-tg-open-rgb) / 58%) 82%, rgb(var(--wb-tg-open-rgb) / 86%) 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 22%);
}
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-hold-open::after { background: rgb(var(--wb-tg-open-rgb) / 88%); }
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-peak-lift { height: 18px; border: 1px solid rgb(var(--wb-tg-peak-rgb) / 58%); border-radius: 5px 9px 9px 5px;
  background: linear-gradient(90deg, rgb(var(--wb-tg-peak-rgb) / 46%) 0%, rgb(var(--wb-tg-peak-rgb) / 86%) 84%, var(--wb-tg-peak) 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 40%), 0 0 14px rgb(var(--wb-tg-peak-rgb) / 20%);
}
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-peak-lift::after { background: rgb(255 244 198 / 70%); }
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-stairs-up {
  height: 30px; border: 0; border-radius: 0; box-shadow: none;
  background: linear-gradient(90deg, rgb(var(--wb-tg-lift-rgb) / 48%) 0%, rgb(var(--wb-tg-lift-rgb) / 78%) 48%, var(--wb-tg-lift) 100%);
  clip-path: polygon(0 100%, 0 74%, 33% 74%, 33% 50%, 66% 50%, 66% 24%, 100% 24%, 100% 100%);
}
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-stairs-down {
  height: 30px; border: 0; border-radius: 0; box-shadow: none;
  background: linear-gradient(90deg, rgb(var(--wb-tg-open-rgb) / 78%) 0%, rgb(var(--wb-tg-open-rgb) / 52%) 52%, rgb(var(--wb-tg-open-rgb) / 32%) 100%);
  clip-path: polygon(0 24%, 34% 24%, 34% 50%, 67% 50%, 67% 74%, 100% 74%, 100% 100%, 0 100%);
}
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-stairs-up::after,
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-stairs-down::after { width: 5px; border-radius: 0; background: rgb(255 255 255 / 36%); }
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-active:not(.is-passed) { filter: brightness(1.12); }
.wb-tg-lane__field.is-lane .wb-tg-note__beam.is-passed { opacity: 0; }
.wb-tg-lane__field.is-lane.is-paused .wb-tg-beatline { opacity: .35 !important; }

.wb-tg-lane__legend { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; margin-top: 9px; color: var(--wb-tg-lane-muted); font-family: var(--wb-sans); font-size: 11px; line-height: 1.2; }
.wb-tg-lane__legend span { display: inline-flex; align-items: center; gap: 4px; color: var(--wb-tg-lane-text); font-weight: 600; white-space: nowrap; }
.wb-tg-lane__legend span b { width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; background: rgb(var(--wb-tg-lift-rgb) / 92%); color: var(--wb-tg-lift-ink); font: 800 10px/1 var(--wb-mono); }
.wb-tg-lane__legend span.is-open b { background: transparent; border: 1.5px solid var(--wb-tg-open); color: var(--wb-tg-open); box-sizing: border-box; }
.wb-tg-lane__legend span.is-peak { color: var(--wb-tg-peak); }
.wb-tg-lane__legend span.is-peak b { background: var(--wb-tg-peak); color: var(--wb-tg-peak-ink); }
.wb-tg-lane__legend small { margin-left: auto; color: var(--wb-tg-lane-muted); font: 500 10px/1.2 var(--wb-mono); white-space: nowrap; }

@keyframes wb-tg-token-hit {
  0% { transform: scale(.86); filter: brightness(1.22); }
  45% { transform: scale(1.2); filter: brightness(1.15); }
  100% { transform: scale(1); filter: brightness(1); }
}
@media (prefers-reduced-motion: reduce) {
  .wb-tg-lane__field.is-lane .wb-tg-note,
  .wb-tg-lane__field.is-lane .wb-tg-note__head,
  .wb-tg-lane__field.is-lane .wb-tg-note__beam,
  .wb-tg-beatline,
  .wb-tg-hitzone { animation: none !important; transition: none !important; }
}


/* ══ 原创语义图标：提 = 菊花（光线向内聚）/ 扩张 = 太阳（光线向外散）════════ */
.focus-mark { display: block; overflow: visible; flex: 0 0 auto; }
.focus-mark__rays { color: var(--focus-mark-accent, currentColor); transform-box: fill-box; transform-origin: center; }
.focus-mark__rays--in { animation: focus-rays-in 1.15s cubic-bezier(.22,1,.36,1) infinite; }
.focus-mark__rays--out { animation: focus-rays-out 1.15s cubic-bezier(.22,1,.36,1) infinite; }
.focus-mark__petals ellipse, .focus-mark__center { fill: currentColor; }
.focus-mark__sun-core { fill: currentColor; }
.focus-mark__sun-rays line { stroke: currentColor; }

.wb-tg-lane__field.is-lane .wb-tg-note__glyph { display: block; width: 18px; height: 18px; font-size: 0; overflow: visible; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-flutter .wb-tg-note__glyph { width: 14px; height: 14px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-quick-open .wb-tg-note__glyph { width: 16px; height: 16px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-stairs-up .wb-tg-note__glyph,
.wb-tg-lane__field.is-lane .wb-tg-note.is-stairs-down .wb-tg-note__glyph { width: 17px; height: 17px; }
.wb-tg-lane__field.is-lane .wb-tg-note.is-peak-lift .wb-tg-note__glyph { width: 22px; height: 22px; }
.wb-tg-note.is-lift .focus-mark { --focus-mark-accent: var(--wb-tg-lift); }
.wb-tg-note.is-open .focus-mark { --focus-mark-accent: var(--wb-tg-open); }
.wb-tg-note.is-peak-lift .focus-mark { --focus-mark-accent: var(--wb-tg-peak); }

/* 同步按键命中：靶心闪光（仅 feedback.synced；漏拍 / 空按 / 自动结算不触发） */
.wb-tg-targetflash {
  position: absolute;
  left: var(--wb-tg-target-x, 13%);
  top: 50%;
  z-index: 4;
  width: 84px;
  height: 84px;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, -50%);
  --wb-flash-rgb: var(--wb-tg-lift-rgb);
  animation: wb-tg-target-flash 220ms var(--wb-ease-out, cubic-bezier(.22,1,.36,1)) both;
}
.wb-tg-targetflash.is-open { --wb-flash-rgb: var(--wb-tg-open-rgb); }
.wb-tg-targetflash.is-peak-lift { --wb-flash-rgb: var(--wb-tg-peak-rgb); }
.wb-tg-targetflash::before {
  content: "";
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  background: repeating-conic-gradient(from 0deg, rgb(255 255 255 / 88%) 0 3deg, transparent 3deg 22.5deg);
  -webkit-mask: radial-gradient(circle, transparent 0 24%, #000 30% 62%, transparent 72%);
  mask: radial-gradient(circle, transparent 0 24%, #000 30% 62%, transparent 72%);
  animation: wb-tg-target-flash-rays 220ms ease-out both;
}
.wb-tg-targetflash::after {
  content: "";
  position: absolute;
  inset: 14px;
  border-radius: 50%;
  background: radial-gradient(circle, rgb(255 255 255 / 98%) 0 18%, rgb(var(--wb-flash-rgb) / 92%) 38%, rgb(var(--wb-flash-rgb) / 38%) 56%, transparent 72%);
  mix-blend-mode: screen;
  animation: wb-tg-target-flash-core 220ms ease-out both;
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
@keyframes wb-tg-target-flash {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(.55) rotate(-10deg); }
  18% { opacity: 1; }
  55% { opacity: .9; }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.45) rotate(4deg); }
}
@keyframes wb-tg-target-flash-rays {
  0% { opacity: .2; transform: scale(.55) rotate(-12deg); }
  36% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.35) rotate(10deg); }
}
@keyframes wb-tg-target-flash-core {
  0% { opacity: 0; transform: scale(.4); }
  20% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.75); }
}
@media (prefers-reduced-motion: reduce) {
  .focus-mark__rays { animation: none !important; opacity: .58; transform: none; }
  .wb-tg-targetflash { animation: wb-tg-target-flash-soft 220ms linear both; }
  .wb-tg-targetflash::before, .wb-tg-targetflash::after { animation: none !important; display: none; }
  @keyframes wb-tg-target-flash-soft { 0% { opacity: 0; } 25% { opacity: .85; } 100% { opacity: 0; } }
}


/* ══ 难度切换（Grok / Claude Code / ChatGPT 品牌徽标）与音乐选择 ═══════ */
.focus-difficulty-mark { width: 21px; height: 21px; flex: 0 0 auto; --focus-mark-accent: currentColor; color: inherit; }
.focus-difficulty-mark path { fill: currentColor; }
.wb-tg-difficulty {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 12px 0 10px;
  border: 1px solid rgb(255 255 255 / 26%);
  border-radius: 999px;
  background: rgb(255 255 255 / 6%);
  color: var(--wb-tg-lane-text);
  font-family: var(--wb-sans);
  font-size: 12px;
  font-weight: 750;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 120ms ease, border-color 120ms ease, transform 90ms ease;
}
/* 1 Grok：中性黑白；2 Claude Code：品牌橙（lift 色）；3 ChatGPT：青绿（open 色）。 */
.wb-tg-difficulty.is-level-1 { color: var(--wb-tg-lane-text); border-color: rgb(255 255 255 / 38%); background: rgb(255 255 255 / 8%); }
.wb-tg-difficulty.is-level-2 { color: var(--wb-tg-lift); border-color: rgb(var(--wb-tg-lift-rgb) / 48%); background: rgb(var(--wb-tg-lift-rgb) / 11%); }
.wb-tg-difficulty.is-level-3 { color: var(--wb-tg-open); border-color: rgb(var(--wb-tg-open-rgb) / 46%); background: rgb(var(--wb-tg-open-rgb) / 10%); }
.wb-tg-difficulty:hover { background: rgb(255 255 255 / 13%); }
.wb-tg-difficulty.is-level-1:hover { background: rgb(255 255 255 / 13%); }
.wb-tg-difficulty.is-level-2:hover { background: rgb(var(--wb-tg-lift-rgb) / 19%); }
.wb-tg-difficulty.is-level-3:hover { background: rgb(var(--wb-tg-open-rgb) / 17%); }
.wb-tg-difficulty:active { transform: scale(.97); }
.wb-tg-difficulty:focus-visible { outline: 2px solid var(--wb-tg-lift); outline-offset: 2px; }

.wb-tg-lane__tools { min-width: 0; margin-left: auto; display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; }
.wb-tg-musicbtn {
  min-width: 0;
  min-height: 30px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 10px;
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 999px;
  background: rgb(255 255 255 / 5%);
  color: var(--wb-tg-lane-text);
  font-family: var(--wb-sans);
  font-size: 11px;
  font-weight: 650;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: background-color 100ms ease, border-color 100ms ease, color 100ms ease;
}
.wb-tg-musicbtn b { font: 700 14px/1 var(--wb-mono); color: var(--wb-tg-lane-text); }
.wb-tg-musicbtn span { overflow: hidden; text-overflow: ellipsis; max-width: 92px; }
.wb-tg-musicbtn:hover { background: rgb(255 255 255 / 11%); border-color: rgb(255 255 255 / 26%); }
.wb-tg-musicbtn:focus-visible { outline: 2px solid var(--wb-tg-lift); outline-offset: 2px; }
.wb-tg-musicbtn.is-off { color: var(--wb-tg-lane-muted); border-style: dashed; opacity: .82; }
.wb-tg-musicbtn.is-off b { color: var(--wb-tg-lane-muted); }
@container wbtg (max-width: 560px) {
  .wb-tg-difficulty { padding: 0 9px; }
  .wb-tg-musicbtn span { max-width: 62px; }
}
@media (prefers-reduced-motion: reduce) {
  .wb-tg-difficulty, .wb-tg-musicbtn { transition: none; }
}
`
