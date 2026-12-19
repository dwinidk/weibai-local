export const WEIBAI_CSS = `
.wb-app {
  --wb-serif: "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif;
  --wb-sans: "Noto Sans SC", "Microsoft YaHei UI", "PingFang SC", "Segoe UI", system-ui, sans-serif;
  --wb-mono: "DM Mono", "Cascadia Mono", "SFMono-Regular", Consolas, monospace;
  position: relative; display: flex; width: 100%; height: 100%; min-height: 0; overflow: hidden;
  background: var(--wb-paper); color: var(--wb-ink); font-family: var(--wb-sans);
  font-size: 13px; line-height: 1.55; -webkit-font-smoothing: antialiased;
}
.wb-app[data-wb-theme='light'] {
  color-scheme: light;
  --wb-paper: #f8f5ec; --wb-paper-elevated: #f1eee6; --wb-paper-deep: #eeeadf; --wb-panel: #f2eee3;
  --wb-ink: #26312e; --wb-text-strong: #59645f; --wb-text-secondary: #77807a; --wb-text-tertiary: #9a9f9a;
  --wb-line: #d9d4c6; --wb-line-strong: #cbc6ba;
  --wb-green: #5d776e; --wb-green-dark: #354a43; --wb-green-soft: #dde3dc;
  --wb-primary: #354a43; --wb-primary-hover: #2d4039; --wb-on-primary: #ffffff;
  --wb-danger: #b65447; --wb-danger-soft: #fbefeb; --wb-amber: #be8735; --wb-amber-soft: #f3eddf;
  --wb-success: #6f9184; --wb-success-soft: rgba(111, 145, 132, 0.12);
  --wb-card-bg: #fbf9f3; --wb-card-hover: #f3efe4; --wb-selected: #e9ece4; --wb-input-bg: #fbf9f3;
  --wb-shadow: 0 10px 30px rgba(45, 59, 54, 0.07); --wb-shadow-sm: 0 1px 3px rgba(45, 59, 54, 0.06);
}
.wb-app[data-wb-theme='dark'] {
  color-scheme: dark;
  --wb-paper: #202824; --wb-paper-elevated: #27302c; --wb-paper-deep: #2b3430; --wb-panel: #1c2320;
  --wb-ink: #d9ded9; --wb-text-strong: #c5cec9; --wb-text-secondary: #8f9994; --wb-text-tertiary: #69746f;
  --wb-line: #3a4540; --wb-line-strong: #46514c;
  --wb-green: #8aa398; --wb-green-dark: #8ca399; --wb-green-soft: #34423c;
  --wb-primary: #8ca399; --wb-primary-hover: #9ab0a6; --wb-on-primary: #18211d;
  --wb-danger: #db8175; --wb-danger-soft: #3a2927; --wb-amber: #c99a4d; --wb-amber-soft: #3b3325;
  --wb-success: #8aa398; --wb-success-soft: rgba(138, 163, 152, 0.14);
  --wb-card-bg: #232c28; --wb-card-hover: #28322e; --wb-selected: #2d3934; --wb-input-bg: #1a211e;
  --wb-shadow: 0 18px 38px rgba(0, 0, 0, 0.24); --wb-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.24);
}
.wb-app *, .wb-app *::before, .wb-app *::after { box-sizing: border-box; }
.wb-app button, .wb-app input, .wb-app textarea { font-family: inherit; }
.wb-app button:focus-visible, .wb-app input:focus-visible { outline: 2px solid var(--wb-green); outline-offset: 1px; }

.wb-rail { width: 236px; flex: 0 0 236px; min-height: 0; display: flex; flex-direction: column; padding: 22px 14px 16px; background: var(--wb-panel); border-right: 1px solid var(--wb-line); }
.wb-brand { display: flex; align-items: center; gap: 11px; padding: 2px 6px 22px; }
.wb-brand-mark { width: 36px; height: 36px; flex: none; color: var(--wb-green); }
.wb-brand-copy { min-width: 0; }
.wb-brand-name { font-family: var(--wb-serif); font-size: 19px; font-weight: 700; letter-spacing: 0.12em; line-height: 1.1; color: var(--wb-ink); }
.wb-brand-sub { margin-top: 4px; font-family: var(--wb-mono); font-size: 9px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--wb-text-tertiary); }
.wb-nav { display: flex; flex-direction: column; gap: 3px; }
.wb-nav-item { display: flex; align-items: center; gap: 9px; width: 100%; height: 36px; padding: 0 11px; border: 0; border-radius: 6px; background: transparent; color: var(--wb-text-secondary); font-size: 13px; font-weight: 500; text-align: left; cursor: pointer; }
.wb-nav-item:hover { background: var(--wb-paper-deep); color: var(--wb-ink); }
.wb-nav-item.is-active { background: var(--wb-green-soft); color: var(--wb-green-dark); font-weight: 600; }
.wb-app[data-wb-theme='dark'] .wb-nav-item.is-active { color: var(--wb-ink); }
.wb-nav-icon { width: 15px; height: 15px; flex: none; opacity: 0.78; }
.wb-nav-count { margin-left: auto; font-family: var(--wb-mono); font-size: 10px; opacity: 0.72; }
.wb-rail-section { flex: 1; min-height: 0; overflow: auto; margin-top: 26px; padding-bottom: 12px; }
.wb-rail-label { padding: 0 10px 8px; font-family: var(--wb-mono); font-size: 9px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--wb-text-tertiary); }
.wb-folder-item { display: flex; align-items: center; gap: 8px; width: 100%; height: 30px; padding: 0 10px; border: 0; border-radius: 6px; background: transparent; color: var(--wb-text-secondary); font-size: 12px; text-align: left; cursor: pointer; }
.wb-folder-item:hover { background: var(--wb-paper-deep); color: var(--wb-ink); }
.wb-folder-item.is-active { background: var(--wb-paper-deep); color: var(--wb-green-dark); font-weight: 600; }
.wb-app[data-wb-theme='dark'] .wb-folder-item.is-active { color: var(--wb-ink); }
.wb-folder-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wb-folder-count { font-family: var(--wb-mono); font-size: 10px; color: var(--wb-text-tertiary); }
.wb-rail-footer { flex: none; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--wb-line); }
.wb-rail-path { padding: 0 10px 10px; font-family: var(--wb-mono); font-size: 10px; color: var(--wb-text-tertiary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wb-rail-actions { display: flex; gap: 6px; padding: 0 6px; }
.wb-chip-btn { height: 28px; padding: 0 10px; border: 1px solid var(--wb-line); border-radius: 5px; background: transparent; color: var(--wb-text-secondary); font-size: 11px; cursor: pointer; }
.wb-chip-btn:hover { background: var(--wb-paper-deep); color: var(--wb-ink); border-color: var(--wb-line-strong); }
.wb-main { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--wb-paper); }
.wb-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 14px; border: 1px solid var(--wb-line); border-radius: 6px; background: var(--wb-card-bg); color: var(--wb-ink); font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.wb-btn:hover { background: var(--wb-card-hover); border-color: var(--wb-line-strong); }
.wb-btn:disabled { opacity: 0.45; cursor: default; }
.wb-btn-primary { background: var(--wb-primary); border-color: var(--wb-primary); color: var(--wb-on-primary); }
.wb-btn-primary:hover { background: var(--wb-primary-hover); border-color: var(--wb-primary-hover); }
.wb-btn-ghost { padding: 0 8px; border-color: transparent; background: transparent; color: var(--wb-text-secondary); font-weight: 500; }
.wb-btn-ghost:hover { background: var(--wb-paper-deep); color: var(--wb-ink); border-color: transparent; }
.wb-kicker { font-family: var(--wb-mono); font-size: 9px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--wb-text-tertiary); }
.wb-serif-title { font-family: var(--wb-serif); font-weight: 700; color: var(--wb-ink); }
.wb-spacer { flex: 1; }

.wb-notes-layout { flex: 1; min-width: 0; min-height: 0; display: flex; }
.wb-index { width: clamp(280px, 23vw, 360px); flex: 0 0 clamp(280px, 23vw, 360px); min-height: 0; display: flex; flex-direction: column; background: var(--wb-paper-elevated); border-right: 1px solid var(--wb-line); }
.wb-index-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 24px 20px 14px; flex: none; }
.wb-index-head h1 { margin: 4px 0 0; font-size: 22px; letter-spacing: 0.02em; line-height: 1.25; }
.wb-index-sub { margin-top: 5px; font-size: 12px; color: var(--wb-text-secondary); }
.wb-search-wrap { padding: 0 20px 12px; flex: none; }
.wb-search { width: 100%; height: 34px; border: 1px solid var(--wb-line); border-radius: 6px; background: var(--wb-input-bg); color: var(--wb-ink); padding: 0 10px; font-size: 12px; outline: none; }
.wb-search::placeholder { color: var(--wb-text-tertiary); }
.wb-search:focus { border-color: var(--wb-focus); }
.wb-note-list { flex: 1; min-height: 0; overflow: auto; padding: 4px 12px 20px; }
.wb-note-card { position: relative; display: block; width: 100%; text-align: left; border: 1px solid transparent; border-radius: 8px; background: transparent; padding: 12px 12px 11px 15px; margin-bottom: 4px; cursor: pointer; color: var(--wb-ink); font-family: var(--wb-sans); }
.wb-note-card:hover { background: var(--wb-card-hover); }
.wb-note-card.is-active { background: var(--wb-card-bg); border-color: var(--wb-line); box-shadow: var(--wb-shadow-sm); }
.wb-note-card.is-active::before { content: ''; position: absolute; left: 0; top: 12px; bottom: 12px; width: 2px; border-radius: 2px; background: var(--wb-green); }
.wb-note-card-title { font-family: var(--wb-serif); font-size: 15px; font-weight: 700; line-height: 1.4; color: var(--wb-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wb-note-card-meta { display: flex; align-items: center; gap: 6px; margin-top: 5px; font-family: var(--wb-mono); font-size: 9px; letter-spacing: 0.04em; color: var(--wb-text-tertiary); }
.wb-note-folder { color: var(--wb-green-dark); }
.wb-app[data-wb-theme='dark'] .wb-note-folder { color: var(--wb-folder, var(--wb-green)); }
.wb-note-card-excerpt { margin-top: 6px; font-size: 12px; color: var(--wb-text-secondary); line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.wb-editor-pane { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--wb-paper); }
.wb-editor-bar { display: flex; align-items: center; gap: 10px; min-height: 50px; padding: 0 26px; border-bottom: 1px solid var(--wb-line); flex: none; }
.wb-save-state { font-family: var(--wb-mono); font-size: 10px; letter-spacing: 0.03em; color: var(--wb-text-tertiary); }
.wb-save-state.is-dirty { color: var(--wb-amber); }
.wb-editor-scroll { flex: 1; min-height: 0; overflow: auto; padding: 32px 44px 90px; }
.wb-editor-sheet { max-width: 860px; margin: 0 auto; }
.wb-title-input { width: 100%; border: 0; background: transparent; outline: none; color: var(--wb-ink); font-family: var(--wb-serif); font-size: 30px; font-weight: 700; line-height: 1.35; padding: 0; }
.wb-title-input::placeholder { color: var(--wb-text-tertiary); }
.wb-editor-meta { display: flex; align-items: center; gap: 8px; margin: 12px 0 22px; font-family: var(--wb-mono); font-size: 10px; letter-spacing: 0.05em; color: var(--wb-text-tertiary); }
.wb-editor-empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9px; text-align: center; color: var(--wb-text-secondary); padding: 40px; }
.wb-editor-empty .wb-empty-mark { width: 56px; height: 56px; color: var(--wb-green); opacity: 0.8; margin-bottom: 6px; }
.wb-editor-empty .wb-serif-title { font-size: 22px; }
.wb-editor-empty p { margin: 0; font-size: 12px; color: var(--wb-text-tertiary); }
.wb-empty { padding: 40px 12px; text-align: center; color: var(--wb-text-tertiary); font-size: 12px; }

.wb-todos-view { flex: 1; min-width: 0; min-height: 0; overflow: auto; }
.wb-todos-inner { width: 100%; max-width: 1180px; margin: 0 auto; padding: 32px 48px 72px; }
.wb-todos-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; padding-bottom: 20px; border-bottom: 1px solid var(--wb-line); }
.wb-todos-head h1 { margin: 4px 0 0; font-size: 30px; line-height: 1.25; }
.wb-todos-head-sub { margin-top: 7px; color: var(--wb-text-secondary); font-size: 13px; }
.wb-todos-body { display: flex; gap: 30px; align-items: flex-start; padding-top: 24px; }
.wb-todos-main { flex: 1; min-width: 0; max-width: 820px; }
.wb-todo-form { display: flex; gap: 8px; padding: 10px; background: var(--wb-card-bg); border: 1px solid var(--wb-line); border-radius: 10px; box-shadow: var(--wb-shadow-sm); }
.wb-todo-input { flex: 1; min-width: 0; border: 0; background: transparent; outline: none; color: var(--wb-ink); font-size: 14px; padding: 0 8px; }
.wb-todo-input::placeholder { color: var(--wb-text-tertiary); }
.wb-todos-section { margin-top: 24px; }
.wb-todos-section-head { display: flex; align-items: center; gap: 8px; padding: 0 4px 8px; font-family: var(--wb-mono); font-size: 9px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--wb-text-tertiary); }
.wb-todos-section-head::after { content: ''; height: 1px; flex: 1; background: var(--wb-line); }
.wb-todo-card { display: flex; align-items: flex-start; gap: 11px; padding: 12px 14px; margin-top: 7px; background: var(--wb-card-bg); border: 1px solid var(--wb-line); border-radius: 8px; box-shadow: var(--wb-shadow-sm); }
.wb-todo-check { appearance: none; -webkit-appearance: none; width: 18px; height: 18px; margin: 2px 0 0; border: 1.5px solid var(--wb-line-strong); border-radius: 5px; background: transparent; cursor: pointer; flex: none; position: relative; }
.wb-todo-check:hover { border-color: var(--wb-green); }
.wb-todo-check:checked { background: var(--wb-green); border-color: var(--wb-green); }
.wb-todo-check:checked::after { content: '✓'; }
.wb-todo-content { flex: 1; min-width: 0; }
.wb-todo-title { font-size: 14px; font-weight: 500; color: var(--wb-ink); line-height: 1.5; word-break: break-word; }
.wb-todo-card.is-done .wb-todo-title { text-decoration: line-through; color: var(--wb-text-tertiary); }
.wb-todo-card.is-cancelled { opacity: 0.72; }
.wb-todo-desc { margin-top: 3px; font-size: 12px; color: var(--wb-text-secondary); line-height: 1.55; word-break: break-word; }
.wb-todo-time { margin-top: 5px; font-family: var(--wb-mono); font-size: 10px; color: var(--wb-text-tertiary); }
.wb-todo-delete { border: 0; background: transparent; color: var(--wb-text-tertiary); font-size: 16px; line-height: 1; cursor: pointer; padding: 2px 5px; border-radius: 4px; opacity: 0.65; }
.wb-todo-delete:hover { opacity: 1; color: var(--wb-danger); background: var(--wb-danger-soft); }
.wb-todo-side { width: 252px; flex: 0 0 252px; display: flex; flex-direction: column; gap: 14px; }
.wb-summary-card { padding: 16px 16px 15px; border: 1px solid var(--wb-line); border-radius: 10px; background: var(--wb-paper-elevated); }
.wb-summary-title { font-family: var(--wb-serif); font-size: 14px; font-weight: 700; margin-bottom: 12px; }
.wb-progress-head { display: flex; justify-content: space-between; align-items: baseline; font-family: var(--wb-mono); font-size: 10px; color: var(--wb-text-tertiary); margin-bottom: 6px; }
.wb-progress-percent { font-size: 18px; color: var(--wb-ink); font-family: var(--wb-serif); font-weight: 700; }
.wb-progress-track { height: 5px; border-radius: 999px; background: var(--wb-line); overflow: hidden; margin-bottom: 14px; }
.wb-progress-fill { height: 100%; border-radius: 999px; background: var(--wb-green); transition: width 0.25s ease; }
.wb-stat-row { display: flex; align-items: center; justify-content: space-between; padding: 6px 0; border-top: 1px solid var(--wb-line); font-size: 12px; color: var(--wb-text-secondary); }
.wb-stat-row strong { font-family: var(--wb-mono); font-size: 11px; color: var(--wb-ink); font-weight: 500; }
.wb-error-banner { margin: 12px 24px 0; padding: 9px 12px; border: 1px solid var(--wb-danger); border-radius: 7px; background: var(--wb-danger-soft); color: var(--wb-danger); font-size: 12px; white-space: pre-wrap; flex: none; }
.wb-toast { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); padding: 7px 14px; border-radius: 999px; background: var(--wb-primary); color: var(--wb-on-primary); font-size: 12px; box-shadow: var(--wb-shadow); z-index: 5; pointer-events: none; }
.wb-note-list::-webkit-scrollbar, .wb-editor-scroll::-webkit-scrollbar, .wb-todos-view::-webkit-scrollbar, .wb-rail-section::-webkit-scrollbar { width: 8px; height: 8px; }
.wb-note-list::-webkit-scrollbar-thumb, .wb-editor-scroll::-webkit-scrollbar-thumb, .wb-todos-view::-webkit-scrollbar-thumb, .wb-rail-section::-webkit-scrollbar-thumb { background: var(--wb-line-strong); border-radius: 8px; border: 2px solid transparent; background-clip: content-box; }
@media (max-width: 1050px) {
  .wb-rail { width: 68px; flex-basis: 68px; padding: 16px 10px 12px; align-items: center; }
  .wb-brand-copy, .wb-nav-count, .wb-rail-section, .wb-rail-label, .wb-rail-path { display: none; }
  .wb-brand { padding: 0 0 18px; }
  .wb-nav-item { width: 42px; padding: 0; justify-content: center; }
  .wb-rail-actions { flex-direction: column; padding: 0; }
  .wb-todo-side { display: none; }
  .wb-todos-inner { padding: 24px 24px 56px; }
  .wb-index { width: 268px; flex-basis: 268px; }
  .wb-editor-scroll { padding: 24px 24px 64px; }
}

.wb-app[data-wb-skin='mist'][data-wb-theme='light'] {
  --wb-paper: #edf5f8; --wb-paper-elevated: #f4f9fb; --wb-paper-deep: #dfeaf0; --wb-panel: #e6f0f4;
  --wb-ink: #263640; --wb-text-strong: #3c4f59; --wb-text-secondary: #6e8089; --wb-text-tertiary: #8b9aa1;
  --wb-line: #cfdde3; --wb-line-strong: #b3c8d1;
  --wb-green: #5c8183; --wb-green-dark: #46696b; --wb-green-soft: #dfeaec;
  --wb-primary: #527779; --wb-primary-hover: #48696d; --wb-on-primary: #ffffff;
  --wb-danger: #a66768; --wb-danger-soft: #f5e7e8; --wb-amber: #b88950; --wb-amber-soft: #f3eadc;
  --wb-success: #5c8183; --wb-success-soft: rgba(92, 129, 131, 0.12);
  --wb-card-bg: #f7fbfd; --wb-card-hover: #e8f1f5; --wb-selected: #e2eef2; --wb-input-bg: #f8fcfd;
  --wb-shadow: 0 12px 32px rgba(44, 74, 88, 0.09); --wb-shadow-sm: 0 1px 3px rgba(44, 74, 88, 0.07);
}
.wb-app[data-wb-skin='mist'][data-wb-theme='dark'] {
  --wb-paper: #16252c; --wb-paper-elevated: #26373f; --wb-paper-deep: #2d414b; --wb-panel: #132027;
  --wb-ink: #dce8eb; --wb-text-strong: #c4d3d8; --wb-text-secondary: #91a4ac; --wb-text-tertiary: #71858d;
  --wb-line: #33464f; --wb-line-strong: #405761;
  --wb-green: #8fb7b5; --wb-green-dark: #a9cbc9; --wb-green-soft: #263c40;
  --wb-primary: #85adab; --wb-primary-hover: #97bfbd; --wb-on-primary: #152429;
  --wb-danger: #d49a98; --wb-danger-soft: #3b2b2d; --wb-amber: #c7a165; --wb-amber-soft: #3a3329;
  --wb-success: #8fb7b5; --wb-success-soft: rgba(143, 183, 181, 0.14);
  --wb-card-bg: #1d2d35; --wb-card-hover: #243740; --wb-selected: #293e47; --wb-input-bg: #142229;
  --wb-shadow: 0 18px 38px rgba(0, 0, 0, 0.3); --wb-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.28);
}
.wb-app[data-wb-skin='fluorite'][data-wb-theme='light'] {
  --wb-paper: #e8e9df; --wb-paper-elevated: #f1f2e9; --wb-paper-deep: #d7d9ce; --wb-panel: #e1e3d8;
  --wb-ink: #222520; --wb-text-strong: #454a42; --wb-text-secondary: #747970; --wb-text-tertiary: #93988e;
  --wb-line: #c8cbbf; --wb-line-strong: #aeb2a6;
  --wb-green: #697164; --wb-green-dark: #30332f; --wb-green-soft: #dfe2d6;
  --wb-primary: #30332f; --wb-primary-hover: #262923; --wb-on-primary: #f3f4eb;
  --wb-danger: #ae6558; --wb-danger-soft: #f3e5e1; --wb-amber: #a78036; --wb-amber-soft: #ede7d7;
  --wb-success: #697164; --wb-success-soft: rgba(105, 113, 100, 0.13);
  --wb-card-bg: #f1f2e9; --wb-card-hover: #e5e7dc; --wb-selected: #dde0d4; --wb-input-bg: #f1f2e9;
  --wb-shadow: 0 12px 30px rgba(35, 40, 32, 0.1); --wb-shadow-sm: 0 1px 3px rgba(35, 40, 32, 0.09);
}
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] {
  --wb-paper: #252824; --wb-paper-elevated: #30342f; --wb-paper-deep: #383c36; --wb-panel: #1e211d;
  --wb-ink: #edf0e7; --wb-text-strong: #c9cec4; --wb-text-secondary: #a1a69c; --wb-text-tertiary: #7d837a;
  --wb-line: #3f453e; --wb-line-strong: #535b50;
  --wb-green: #afb7a5; --wb-green-dark: #d3dac9; --wb-green-soft: #3a3f38;
  --wb-primary: #dceb45; --wb-primary-hover: #e7f55c; --wb-on-primary: #20231e;
  --wb-danger: #d58e80; --wb-danger-soft: #3b2c29; --wb-amber: #d7b459; --wb-amber-soft: #3b3527;
  --wb-success: #afb7a5; --wb-success-soft: rgba(175, 183, 165, 0.14);
  --wb-card-bg: #2b2f2a; --wb-card-hover: #333831; --wb-selected: #3b4137; --wb-input-bg: #1d201c;
  --wb-shadow: 0 18px 38px rgba(0, 0, 0, 0.34); --wb-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.3);
}
.wb-skin-row { display: flex; gap: 4px; padding: 0 6px 9px; }
.wb-skin-btn { flex: 1; min-width: 0; height: 28px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 0 4px; border: 1px solid var(--wb-line); border-radius: 5px; background: transparent; color: var(--wb-text-secondary); font-size: 10px; cursor: pointer; white-space: nowrap; }
.wb-skin-btn:hover { color: var(--wb-ink); background: var(--wb-paper-deep); }
.wb-skin-btn.is-active { color: var(--wb-ink); border-color: var(--wb-green); background: var(--wb-card-bg); font-weight: 600; }
.wb-skin-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; border: 1px solid var(--wb-border); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-progress-fill,
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-note-card.is-active::before,
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-todo-check:checked { background: var(--wb-primary); border-color: var(--wb-primary); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-todo-check:checked::after { border-color: var(--wb-on-primary); }
@media (max-width: 1050px) { .wb-skin-row { display: none; } }

/* Local Weibai notes design tokens — aligned with weibai-local/src/renderer/src/styles.css */
.wb-app { --wb-swatch-paper: #d8cfb8; --wb-swatch-mist: #8bb3bf; --wb-swatch-fluorite: #e4f34a; --wb-gutter: clamp(30px, 5vw, 72px); }
.wb-app[data-wb-skin='paper'][data-wb-theme='light'] {
  --wb-surface: #f4f1e7; --wb-editor: #f8f5ec; --wb-elevated: #ece9de;
  --wb-border: rgb(55 72 64 / 25%); --wb-separator: rgb(55 72 64 / 16%);
  --wb-ink: #26342e; --wb-text-strong: #59645f; --wb-text-secondary: #6c7772; --wb-text-tertiary: #929a95;
  --wb-green: #66857a; --wb-folder: #607f72; --wb-green-dark: #354a43; --wb-green-soft: #dde3dc; --wb-focus: #587970;
  --wb-danger: #a06158; --wb-amber: #be8735;
  --wb-header-bg: var(--wb-surface); --wb-header-text: var(--wb-ink); --wb-header-muted: var(--wb-text-tertiary); --wb-header-sep: rgb(62 78 70 / 22%); --wb-header-logo: var(--wb-green);
  --wb-current-bg: rgb(93 119 110 / 7%); --wb-current-inset: inset 0 0 0 1px rgb(93 119 110 / 12%); --wb-current-shadow: none;
  --wb-nav-bg: rgb(93 119 110 / 8%); --wb-nav-text: #30433c; --wb-nav-inset: none;
  --wb-accent: var(--wb-green); --wb-accent-width: 2px; --wb-accent-height: 24px; --wb-nav-accent-width: 2px; --wb-nav-accent-height: 100%;
  --wb-search-radius: 5px; --wb-card-radius: 6px; --wb-nav-radius: 5px; --wb-image-radius: 6px;
  --wb-progress-height: 2px; --wb-progress-radius: 0; --wb-progress-track: var(--wb-line); --wb-progress-fill: var(--wb-green);
  --wb-primary-bg: var(--wb-primary); --wb-primary-bg-hover: var(--wb-primary-hover); --wb-primary-color: var(--wb-on-primary); --wb-primary-radius: 5px; --wb-primary-shadow: 0 6px 15px rgb(49 71 64 / 18%);
  --wb-paper: var(--wb-surface); --wb-paper-elevated: var(--wb-elevated); --wb-paper-deep: var(--wb-nav-bg); --wb-panel: var(--wb-surface);
  --wb-line: var(--wb-separator); --wb-line-strong: var(--wb-border); --wb-card-bg: var(--wb-elevated); --wb-card-hover: var(--wb-elevated); --wb-selected: var(--wb-elevated); --wb-input-bg: var(--wb-elevated);
}
.wb-app[data-wb-skin='paper'][data-wb-theme='dark'] {
  --wb-surface: #1f2522; --wb-editor: #202824; --wb-elevated: #282f2b;
  --wb-border: rgb(198 209 202 / 20%); --wb-separator: rgb(198 209 202 / 13%);
  --wb-ink: #e6e8e1; --wb-text-strong: #c5cec9; --wb-text-secondary: #a7b0aa; --wb-text-tertiary: #747f79;
  --wb-green: #9cb7ac; --wb-green-dark: #9cb7ac; --wb-green-soft: #34423c; --wb-folder: #94b3a5; --wb-focus: #9cb7ac;
  --wb-danger: #d19387; --wb-amber: #c99a4d;
  --wb-header-bg: var(--wb-surface); --wb-header-text: var(--wb-ink); --wb-header-muted: var(--wb-text-tertiary); --wb-header-sep: rgb(180 194 186 / 18%); --wb-header-logo: var(--wb-green);
  --wb-current-bg: rgb(156 183 172 / 7%); --wb-current-inset: inset 0 0 0 1px rgb(156 183 172 / 12%); --wb-current-shadow: none;
  --wb-nav-bg: rgb(156 183 172 / 10%); --wb-nav-text: #e1e7e3; --wb-nav-inset: none;
  --wb-accent: var(--wb-green); --wb-accent-width: 2px; --wb-accent-height: 24px; --wb-nav-accent-width: 2px; --wb-nav-accent-height: 100%;
  --wb-search-radius: 5px; --wb-card-radius: 6px; --wb-nav-radius: 5px; --wb-image-radius: 6px;
  --wb-progress-height: 2px; --wb-progress-radius: 0; --wb-progress-track: var(--wb-line); --wb-progress-fill: var(--wb-green);
  --wb-primary-bg: var(--wb-primary); --wb-primary-bg-hover: var(--wb-primary-hover); --wb-primary-color: var(--wb-on-primary); --wb-primary-radius: 5px; --wb-primary-shadow: 0 6px 15px rgb(0 0 0 / 28%);
  --wb-paper: var(--wb-surface); --wb-paper-elevated: var(--wb-elevated); --wb-paper-deep: var(--wb-nav-bg); --wb-panel: var(--wb-surface);
  --wb-line: var(--wb-separator); --wb-line-strong: var(--wb-border); --wb-card-bg: var(--wb-elevated); --wb-card-hover: var(--wb-elevated); --wb-selected: var(--wb-elevated); --wb-input-bg: var(--wb-elevated);
}
.wb-app[data-wb-skin='mist'][data-wb-theme='light'] {
  --wb-surface: rgb(235 244 247 / 72%); --wb-editor: rgb(246 251 252 / 82%); --wb-elevated: rgb(255 255 255 / 38%);
  --wb-border: rgb(255 255 255 / 52%); --wb-separator: rgb(73 103 115 / 16%);
  --wb-ink: #263640; --wb-text-strong: #3c4f59; --wb-text-secondary: #667b84; --wb-text-tertiary: #8da0a7;
  --wb-green: #547c80; --wb-folder: #4f7b7d; --wb-green-dark: #46696b; --wb-green-soft: rgb(92 129 131 / 13%); --wb-focus: #477d86;
  --wb-danger: #a66768; --wb-amber: #b88950;
  --wb-header-bg: rgb(255 255 255 / 26%); --wb-header-text: var(--wb-ink); --wb-header-muted: var(--wb-text-tertiary); --wb-header-sep: rgb(73 103 115 / 16%); --wb-header-logo: var(--wb-green);
  --wb-current-bg: linear-gradient(135deg, rgb(255 255 255 / 34%), rgb(205 224 231 / 20%)); --wb-current-inset: inset 0 0 0 1px rgb(255 255 255 / 42%); --wb-current-shadow: 0 5px 16px rgb(55 88 102 / 5.5%);
  --wb-nav-bg: rgb(255 255 255 / 28%); --wb-nav-text: #263640; --wb-nav-inset: inset 0 0 0 1px rgb(255 255 255 / 38%);
  --wb-accent: var(--wb-green); --wb-accent-width: 3px; --wb-accent-height: 24px; --wb-nav-accent-width: 3px; --wb-nav-accent-height: 14px;
  --wb-search-radius: 10px; --wb-card-radius: 10px; --wb-nav-radius: 9px; --wb-image-radius: 12px;
  --wb-progress-height: 2px; --wb-progress-radius: 4px; --wb-progress-track: rgb(76 109 123 / 14%); --wb-progress-fill: linear-gradient(90deg, #6f9898, #66869b);
  --wb-primary-bg: linear-gradient(135deg, #527779, #546f82); --wb-primary-bg-hover: linear-gradient(135deg, #48696d, #4a6578); --wb-primary-color: #ffffff; --wb-primary-radius: 10px; --wb-primary-shadow: 0 8px 20px rgb(55 84 98 / 20%), inset 0 1px rgb(255 255 255 / 20%);
  --wb-paper: var(--wb-surface); --wb-paper-elevated: var(--wb-elevated); --wb-paper-deep: var(--wb-nav-bg); --wb-panel: var(--wb-header-bg);
  --wb-line: var(--wb-separator); --wb-line-strong: var(--wb-border); --wb-card-bg: var(--wb-elevated); --wb-card-hover: var(--wb-elevated); --wb-selected: var(--wb-elevated); --wb-input-bg: var(--wb-elevated);
}
.wb-app[data-wb-skin='mist'][data-wb-theme='dark'] {
  --wb-surface: rgb(20 32 38 / 82%); --wb-editor: rgb(25 39 50 / 84%); --wb-elevated: rgb(255 255 255 / 7%);
  --wb-border: rgb(255 255 255 / 12%); --wb-separator: rgb(255 255 255 / 10%);
  --wb-ink: #dce8eb; --wb-text-strong: #c4d3d8; --wb-text-secondary: #9fb0b6; --wb-text-tertiary: #71868e;
  --wb-green: #9bc0bd; --wb-green-dark: #a9cbc9; --wb-folder: #9bc0bd; --wb-green-soft: #34423c; --wb-focus: #a8d1d0;
  --wb-danger: #d49a98; --wb-amber: #c7a165;
  --wb-header-bg: rgb(255 255 255 / 6%); --wb-header-text: var(--wb-ink); --wb-header-muted: var(--wb-text-tertiary); --wb-header-sep: rgb(255 255 255 / 10%); --wb-header-logo: var(--wb-green);
  --wb-current-bg: linear-gradient(135deg, rgb(105 139 146 / 12%), rgb(75 81 111 / 8%)); --wb-current-inset: inset 0 0 0 1px rgb(183 214 220 / 10%); --wb-current-shadow: 0 6px 18px rgb(0 0 0 / 11%);
  --wb-nav-bg: rgb(151 192 195 / 9%); --wb-nav-text: #dce8eb; --wb-nav-inset: inset 0 0 0 1px rgb(183 214 220 / 10%);
  --wb-accent: var(--wb-green); --wb-accent-width: 3px; --wb-accent-height: 24px; --wb-nav-accent-width: 3px; --wb-nav-accent-height: 14px;
  --wb-search-radius: 10px; --wb-card-radius: 10px; --wb-nav-radius: 9px; --wb-image-radius: 12px;
  --wb-progress-height: 2px; --wb-progress-radius: 4px; --wb-progress-track: rgb(170 205 214 / 12%); --wb-progress-fill: linear-gradient(90deg, #9ec5c5, #8ba8bb);
  --wb-primary-bg: linear-gradient(135deg, #85adab, #758da4); --wb-primary-bg-hover: linear-gradient(135deg, #97bfbd, #86a0b8); --wb-primary-color: #132127; --wb-primary-radius: 10px; --wb-primary-shadow: 0 8px 20px rgb(0 0 0 / 26%), inset 0 1px rgb(255 255 255 / 16%);
  --wb-paper: var(--wb-surface); --wb-paper-elevated: var(--wb-elevated); --wb-paper-deep: var(--wb-nav-bg); --wb-panel: var(--wb-header-bg);
  --wb-line: var(--wb-separator); --wb-line-strong: var(--wb-border); --wb-card-bg: var(--wb-elevated); --wb-card-hover: var(--wb-elevated); --wb-selected: var(--wb-elevated); --wb-input-bg: var(--wb-elevated);
}

.wb-app[data-wb-skin='fluorite'][data-wb-theme='light'] {
  --wb-surface: #e8e9df; --wb-editor: #e8e9df; --wb-elevated: #f1f2e9;
  --wb-border: #c8cbbf; --wb-separator: rgb(48 52 46 / 18%);
  --wb-ink: #252a25; --wb-text-strong: #454a42; --wb-text-secondary: #687067; --wb-text-tertiary: #92988e;
  --wb-green: #607b69; --wb-folder: #5f7968; --wb-green-dark: #30332f; --wb-green-soft: #dfe2d6; --wb-focus: #30332f;
  --wb-danger: #ae6558; --wb-amber: #a78036; --wb-acid: #e4f34a;
  --wb-header-bg: #30332f; --wb-header-text: #f2f3ea; --wb-header-muted: #c4c8bf; --wb-header-sep: rgb(242 243 234 / 28%); --wb-header-logo: #e4f34a;
  --wb-current-bg: #f1f2e9; --wb-current-inset: inset 0 0 0 1px rgb(41 45 39 / 16%); --wb-current-shadow: 0 5px 13px rgb(30 34 29 / 7%);
  --wb-nav-bg: #30332f; --wb-nav-text: #f3f4eb; --wb-nav-inset: none;
  --wb-accent: var(--wb-acid); --wb-accent-width: 4px; --wb-accent-height: 24px; --wb-nav-accent-width: 0px; --wb-nav-accent-height: 0px;
  --wb-search-radius: 17px; --wb-card-radius: 14px; --wb-nav-radius: 14px; --wb-image-radius: 16px;
  --wb-progress-height: 3px; --wb-progress-radius: 999px; --wb-progress-track: #ced1c5; --wb-progress-fill: linear-gradient(90deg, #545c52, #87927d);
  --wb-primary-bg: var(--wb-acid); --wb-primary-bg-hover: #eefb5e; --wb-primary-color: #242721; --wb-primary-radius: 999px; --wb-primary-shadow: 0 5px 0 #30332f, 0 9px 18px rgb(30 34 29 / 16%);
  --wb-paper: var(--wb-surface); --wb-paper-elevated: var(--wb-elevated); --wb-paper-deep: var(--wb-nav-bg); --wb-panel: var(--wb-surface);
  --wb-line: var(--wb-separator); --wb-line-strong: var(--wb-border); --wb-card-bg: var(--wb-elevated); --wb-card-hover: var(--wb-elevated); --wb-selected: var(--wb-elevated); --wb-input-bg: var(--wb-elevated);
}
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] {
  --wb-surface: #252824; --wb-editor: #252824; --wb-elevated: #30342f;
  --wb-border: #41483f; --wb-separator: rgb(222 229 215 / 13%);
  --wb-ink: #eef0e8; --wb-text-strong: #c9cec4; --wb-text-secondary: #aeb4aa; --wb-text-tertiary: #777f75;
  --wb-green: #9aae91; --wb-folder: #a5ba9d; --wb-green-dark: #d3dac9; --wb-green-soft: #3a3f38; --wb-focus: #dceb45;
  --wb-danger: #d58e80; --wb-amber: #d7b459; --wb-acid: #dceb45;
  --wb-header-bg: #151815; --wb-header-text: #eef0e8; --wb-header-muted: #aeb4aa; --wb-header-sep: rgb(238 240 232 / 24%); --wb-header-logo: #dceb45;
  --wb-current-bg: #30342f; --wb-current-inset: inset 0 0 0 1px rgb(223 230 216 / 15%); --wb-current-shadow: 0 7px 17px rgb(0 0 0 / 18%);
  --wb-nav-bg: #3a3f38; --wb-nav-text: #f0f2e8; --wb-nav-inset: none;
  --wb-accent: var(--wb-acid); --wb-accent-width: 4px; --wb-accent-height: 24px; --wb-nav-accent-width: 0px; --wb-nav-accent-height: 0px;
  --wb-search-radius: 17px; --wb-card-radius: 14px; --wb-nav-radius: 14px; --wb-image-radius: 16px;
  --wb-progress-height: 3px; --wb-progress-radius: 999px; --wb-progress-track: #383c36; --wb-progress-fill: linear-gradient(90deg, #6e7864, #a3ae92);
  --wb-primary-bg: var(--wb-acid); --wb-primary-bg-hover: #eefb5e; --wb-primary-color: #20231e; --wb-primary-radius: 999px; --wb-primary-shadow: 0 5px 0 #151815, 0 9px 18px rgb(0 0 0 / 28%);
  --wb-paper: var(--wb-surface); --wb-paper-elevated: var(--wb-elevated); --wb-paper-deep: var(--wb-nav-bg); --wb-panel: var(--wb-surface);
  --wb-line: var(--wb-separator); --wb-line-strong: var(--wb-border); --wb-card-bg: var(--wb-elevated); --wb-card-hover: var(--wb-elevated); --wb-selected: var(--wb-elevated); --wb-input-bg: var(--wb-elevated);
}

/* Skin surface treatments, matching local notes-manager / dock panel skins */
.wb-app { background: var(--wb-surface); }
.wb-app[data-wb-skin='paper'] { background-image: var(--wb-app-image, none); background-size: var(--wb-app-size, auto); }
.wb-app[data-wb-skin='paper'] { background-image: var(--wb-app-image, none); background-size: var(--wb-app-size, auto); }
.wb-app[data-wb-skin='mist'] { background-color: var(--wb-app-bg); background-image: var(--wb-app-image); background-size: var(--wb-app-size); }
.wb-app[data-wb-skin='mist'][data-wb-theme='dark'] { background-color: var(--wb-app-bg); background-image: var(--wb-app-image); background-size: var(--wb-app-size); }
.wb-app[data-wb-skin='fluorite'] { background-color: var(--wb-app-bg); background-image: var(--wb-app-image); background-size: var(--wb-app-size); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] { background-color: var(--wb-app-bg); background-image: var(--wb-app-image); background-size: var(--wb-app-size); }
.wb-app[data-wb-skin='fluorite'] .wb-rail { box-shadow: var(--wb-rail-inset, none); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-rail { box-shadow: var(--wb-rail-inset, none); }
.wb-main { background: var(--wb-surface); }
.wb-editor-pane { background: var(--wb-editor); }
.wb-app button:focus-visible, .wb-app input:focus-visible, .wb-app .wb-todo-check:focus-visible { outline: 2px solid var(--wb-focus); outline-offset: 2px; }

/* Component measurements and states from local notes-manager */
.wb-rail { width: 180px; flex: 0 0 180px; padding: 0 8px 14px; background: var(--wb-surface); border-right: 1px solid var(--wb-separator); }
@media (min-width: 1280px) { .wb-rail { width: 210px; flex-basis: 210px; } }
.wb-brand { margin: 0 -8px 12px; padding: 16px 16px 14px; min-height: 58px; gap: 9px; background: var(--wb-header-bg); color: var(--wb-header-text); border-bottom: 1px solid var(--wb-header-sep); }
.wb-app[data-wb-skin='fluorite'] .wb-brand { min-height: 64px; padding-left: 20px; padding-right: 20px; }
.wb-brand-mark { width: 25px; height: 25px; color: var(--wb-header-logo); filter: none; animation: none; }
.wb-brand-mark path { stroke-width: 1.85; }
.wb-brand-mark .wb-brand-frame { stroke-width: 1.7; }
.wb-brand-mark .wb-brand-center { fill: currentColor; stroke: none; }
.wb-brand-name { color: var(--wb-header-text); font-family: var(--wb-serif); font-size: 13px; font-weight: 700; line-height: 1; letter-spacing: 0.08em; }
.wb-brand-sub { margin-top: 3px; color: var(--wb-header-muted); font-family: var(--wb-sans); font-size: 9px; font-weight: 500; line-height: 1.2; letter-spacing: 0.12em; }
.wb-nav { gap: 2px; padding-top: 2px; }
.wb-nav-item { position: relative; height: 34px; padding: 0 10px; gap: 7px; border-radius: var(--wb-nav-radius); color: var(--wb-text-secondary); font-size: 11px; font-weight: 400; transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease; }
.wb-nav-item:hover { background: var(--wb-elevated); color: var(--wb-ink); }
.wb-nav-item.is-active { background: var(--wb-nav-bg); color: var(--wb-nav-text); box-shadow: var(--wb-nav-inset); font-weight: 600; }
.wb-app[data-wb-theme='dark'] .wb-nav-item.is-active { color: var(--wb-nav-text); }
.wb-nav-item.is-active::before { content: ''; position: absolute; left: 0; top: 50%; width: var(--wb-nav-accent-width); height: var(--wb-nav-accent-height); border-radius: 2px; background: var(--wb-accent); transform: translateY(-50%); }
.wb-nav-icon { width: 15px; height: 15px; }
.wb-nav-count { font-size: 9px; font-weight: 500; letter-spacing: 0.02em; }
.wb-rail-section { margin-top: 20px; }
.wb-rail-label { padding: 0 10px 6px; font-family: var(--wb-mono); font-size: 9px; font-weight: 500; letter-spacing: 0.12em; color: var(--wb-text-tertiary); }
.wb-folder-item { position: relative; min-height: 34px; padding: 0 10px; gap: 7px; border-radius: var(--wb-nav-radius); color: var(--wb-text-secondary); font-size: 11px; transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease; }
.wb-folder-item:hover { background: var(--wb-elevated); color: var(--wb-ink); }
.wb-folder-item.is-active { background: var(--wb-nav-bg); color: var(--wb-nav-text); box-shadow: var(--wb-nav-inset); font-weight: 600; }
.wb-app[data-wb-theme='dark'] .wb-folder-item.is-active { color: var(--wb-nav-text); }
.wb-folder-item.is-active::before { content: ''; position: absolute; left: 0; top: 50%; width: var(--wb-nav-accent-width); height: var(--wb-nav-accent-height); border-radius: 2px; background: var(--wb-accent); transform: translateY(-50%); }
.wb-folder-count { color: var(--wb-text-tertiary); font-family: var(--wb-mono); font-size: 9px; font-weight: 500; letter-spacing: 0.02em; }
.wb-folder-item.is-active .wb-folder-count { color: var(--wb-text-secondary); }
.wb-app[data-wb-skin='fluorite'] .wb-folder-item.is-active .wb-folder-count { color: var(--wb-acid); }
.wb-rail-footer { padding-top: 12px; border-top: 1px solid var(--wb-separator); }
.wb-rail-path { padding: 0 8px 10px; font-family: var(--wb-mono); font-size: 8.5px; letter-spacing: 0.02em; }
.wb-skin-row { padding: 0 0 9px; gap: 4px; }
.wb-skin-btn { height: 28px; padding: 0 5px; border: 1px solid var(--wb-border); border-radius: var(--wb-nav-radius); background: transparent; color: var(--wb-text-secondary); font-size: 10px; transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease; }
.wb-skin-btn:hover { background: var(--wb-elevated); color: var(--wb-ink); }
.wb-skin-btn.is-active { background: var(--wb-elevated); color: var(--wb-ink); border-color: var(--wb-focus); }
.wb-skin-dot { border-color: var(--wb-border); }
.wb-skin-dot--paper { background: var(--wb-swatch-paper); }
.wb-skin-dot--mist { background: var(--wb-swatch-mist); }
.wb-skin-dot--fluorite { background: var(--wb-swatch-fluorite); }
.wb-rail-actions { padding: 0; gap: 5px; }
.wb-chip-btn { height: 28px; padding: 0 9px; border: 1px solid var(--wb-border); border-radius: var(--wb-nav-radius); font-size: 10px; transition: background-color 120ms ease, color 120ms ease; }
.wb-chip-btn:hover { background: var(--wb-elevated); color: var(--wb-ink); border-color: var(--wb-border); }
.wb-btn { height: 32px; padding: 0 12px; border: 1px solid var(--wb-border); border-radius: var(--wb-nav-radius); background: var(--wb-elevated); color: var(--wb-ink); font-size: 11px; font-weight: 500; transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease, transform 120ms ease; }
.wb-btn:hover { background: var(--wb-current-bg); border-color: var(--wb-focus); color: var(--wb-ink); }
.wb-btn-primary { height: 34px; padding: 0 14px; border: 0; border-radius: var(--wb-primary-radius); background: var(--wb-primary-bg); color: var(--wb-primary-color); font-size: 11px; font-weight: 600; letter-spacing: 0.03em; box-shadow: var(--wb-primary-shadow); transition: background-color 200ms ease, color 200ms ease, opacity 200ms ease, transform 120ms ease; }
.wb-btn-primary:hover { background: var(--wb-primary-bg-hover); border: 0; color: var(--wb-primary-color); }
.wb-btn-primary:active { transform: translateY(1px); }
.wb-app[data-wb-skin='fluorite'] .wb-btn-primary:active { transform: translateY(3px); }
.wb-btn-ghost { padding: 0 6px; border-color: transparent; background: transparent; color: var(--wb-text-secondary); font-size: 10px; font-weight: 500; }
.wb-btn-ghost:hover { background: var(--wb-elevated); border-color: transparent; color: var(--wb-ink); }
.wb-kicker { font-family: var(--wb-mono); font-size: 9px; font-weight: 500; letter-spacing: 0.08em; color: var(--wb-text-tertiary); }
.wb-index { width: 260px; flex: 0 0 260px; background: var(--wb-surface); border-right: 1px solid var(--wb-separator); }
@media (min-width: 1280px) { .wb-index { width: 286px; flex-basis: 286px; } }
.wb-index-head { height: 48px; padding: 0 12px 0 16px; align-items: center; border-bottom: 1px dashed var(--wb-separator); }
.wb-list-title { overflow: hidden; color: var(--wb-ink); font-family: var(--wb-serif); font-size: 14px; font-weight: 700; letter-spacing: 0.01em; text-overflow: ellipsis; white-space: nowrap; }
.wb-new-btn { display: inline-flex; align-items: center; gap: 4px; padding: 5px 8px; border: 0; border-radius: var(--wb-nav-radius); background: transparent; color: var(--wb-green); font-size: 10px; font-weight: 500; cursor: pointer; transition: background-color 140ms ease; }
.wb-new-btn:hover { background: var(--wb-elevated); }
.wb-new-btn:disabled { opacity: 0.42; cursor: default; }
.wb-search-wrap { padding: 0; }
.wb-search { display: block; width: calc(100% - 24px); height: 34px; margin: 10px 12px 6px; padding: 0 9px; border: 1px solid var(--wb-border); border-radius: var(--wb-search-radius); background: var(--wb-elevated); color: var(--wb-ink); font-size: 10px; outline: 0; transition: border-color 160ms ease; }
.wb-search:focus { border-color: var(--wb-focus); box-shadow: none; }
.wb-search::placeholder { color: var(--wb-text-tertiary); }
.wb-note-list { padding: 2px 8px 18px; }
.wb-note-card { display: flex; flex-direction: column; gap: 4px; min-height: 74px; padding: 11px 10px 11px 15px; margin-bottom: 0; border: 0; border-radius: var(--wb-nav-radius); background: transparent; text-align: left; transition: background-color 120ms ease, box-shadow 160ms ease, color 120ms ease; }
.wb-note-card + .wb-note-card { border-top: 1px dashed var(--wb-separator); }
.wb-app[data-wb-skin='fluorite'] .wb-note-card + .wb-note-card { border-top: 0; }
.wb-note-card:hover { background: var(--wb-elevated); }
.wb-note-card.is-active { background: var(--wb-current-bg); border-color: transparent; box-shadow: var(--wb-current-inset), var(--wb-current-shadow); }
.wb-note-card.is-active::before { content: ''; position: absolute; left: 0; top: 50%; bottom: auto; width: var(--wb-accent-width); height: var(--wb-accent-height); border-radius: 2px; background: var(--wb-accent); transform: translateY(-50%); }
.wb-app[data-wb-skin='fluorite'] .wb-note-card.is-active::before { background: var(--wb-accent); }
.wb-note-card-title { font-family: var(--wb-serif); font-size: 13px; font-weight: 600; line-height: 1.35; }
.wb-note-card-meta { gap: 7px; margin-top: 0; font-family: var(--wb-mono); font-size: 8.5px; letter-spacing: 0.02em; color: var(--wb-text-tertiary); }
.wb-note-folder { color: var(--wb-folder, var(--wb-green)); font-family: var(--wb-sans); }
.wb-app[data-wb-theme='dark'] .wb-note-folder { color: var(--wb-green); }
.wb-note-card-excerpt { margin-top: 0; font-size: 10px; line-height: 1.5; -webkit-line-clamp: 1; color: var(--wb-text-secondary); }

/* Editor workspace: local nm-doc-head / note-editor measurements */
.wb-editor-bar { min-height: 48px; padding: 0 12px 0 16px; gap: 8px; border-bottom: 1px dashed var(--wb-separator); background: var(--wb-editor); }
.wb-save-state { font-family: var(--wb-mono); font-size: 8px; letter-spacing: 0.02em; color: var(--wb-text-tertiary); }
.wb-editor-scroll { padding: 24px var(--wb-gutter) 80px; scrollbar-width: thin; scrollbar-color: var(--wb-border) transparent; }
.wb-editor-sheet { max-width: 800px; margin: 0 auto; }
.wb-title-input { padding: 0; color: var(--wb-ink); font-family: var(--wb-serif); font-size: 28px; font-weight: 700; line-height: 1.3; letter-spacing: -0.03em; }
.wb-title-input::placeholder { color: var(--wb-text-tertiary); }
.wb-editor-meta { flex-wrap: wrap; gap: 7px; margin: 10px 0 6px; color: var(--wb-text-tertiary); font-family: var(--wb-mono); font-size: 8px; font-weight: 400; letter-spacing: 0.02em; }
.wb-editor-empty { color: var(--wb-text-secondary); }
.wb-editor-empty .wb-empty-mark { width: 40px; height: 40px; color: var(--wb-green); opacity: 0.8; margin-bottom: 4px; }
.wb-editor-empty .wb-serif-title { font-family: var(--wb-serif); font-size: 20px; font-weight: 700; color: var(--wb-ink); }
.wb-editor-empty p { margin: 0; color: var(--wb-text-tertiary); font-family: var(--wb-mono); font-size: 10px; letter-spacing: 0.02em; }
.wb-error-banner { border: 1px solid var(--wb-status-waiting, var(--wb-amber)); border-radius: var(--wb-nav-radius); background: var(--wb-amber-soft); color: var(--wb-text-strong); font-size: 10.5px; line-height: 1.5; }
.wb-toast { border-radius: var(--wb-nav-radius); background: var(--wb-primary-bg); color: var(--wb-primary-color); font-family: var(--wb-mono); font-size: 10px; box-shadow: var(--wb-primary-shadow); }

/* Todo view: local day-list rows, circular checks and progress discipline */
.wb-todos-inner { max-width: 1080px; padding: 24px 32px 72px; }
.wb-todos-head { align-items: flex-end; padding-bottom: 14px; border-bottom: 1px solid var(--wb-separator); }
.wb-todos-head h1 { margin: 4px 0 0; font-family: var(--wb-serif); font-size: 24px; font-weight: 700; line-height: 1.3; letter-spacing: 0.01em; }
.wb-todos-head-sub { margin-top: 5px; color: var(--wb-text-secondary); font-size: 11px; }
.wb-todos-body { gap: 24px; padding-top: 16px; }
.wb-todo-form { gap: 8px; padding: 6px 0 10px; border: 0; border-bottom: 1px dashed var(--wb-separator); border-radius: 0; background: transparent; box-shadow: none; }
.wb-todo-form .wb-btn-primary { height: 34px; }
.wb-todo-input { min-width: 0; padding: 0 4px; color: var(--wb-ink); font-size: 13.5px; line-height: 1.45; letter-spacing: 0.01em; }
.wb-todo-input::placeholder { color: var(--wb-text-tertiary); }
.wb-todos-section { margin-top: 18px; }
.wb-todos-section-head { height: 38px; padding: 0 0 6px; align-items: center; gap: 8px; color: var(--wb-text-tertiary); font-family: var(--wb-mono); font-size: 9px; font-weight: 500; letter-spacing: 0.12em; }
.wb-todo-card { align-items: flex-start; gap: 10px; margin-top: 0; padding: 10px 0; border: 0; border-bottom: 1px dashed var(--wb-separator); border-radius: 0; background: transparent; box-shadow: none; transition: background-color 180ms ease, border-color 180ms ease, opacity 200ms ease; }
.wb-todo-card:hover { background: var(--wb-detail-expanded-bg, transparent); }
.wb-todo-check { flex: 0 0 18px; width: 18px; height: 18px; margin-top: 2px; display: inline-flex; align-items: center; justify-content: center; border: 1.5px solid var(--wb-border); border-radius: 50%; background: transparent; color: var(--wb-green); font-family: var(--wb-mono); font-size: 10px; line-height: 1; transition: background-color 200ms ease, border-color 200ms ease, opacity 200ms ease; }
.wb-todo-check:hover { border-color: var(--wb-green); background: var(--wb-green-soft); }
.wb-todo-check--square { border-radius: 5px; }
.wb-todo-check:checked { background: var(--wb-green-soft); border-color: var(--wb-green); }
.wb-todo-check:checked::after { content: '✓'; position: static; width: auto; height: auto; border: 0; transform: none; font-family: var(--wb-mono); font-size: 10px; line-height: 1; color: var(--wb-green); }
.wb-todo-content { display: flex; flex-direction: column; gap: 2px; }
.wb-todo-title { color: var(--wb-ink); font-size: 13.5px; font-weight: 400; line-height: 1.45; letter-spacing: 0.01em; }
.wb-todo-desc { margin-top: 0; color: var(--wb-text-secondary); font-size: 11px; line-height: 1.55; }
.wb-todo-time { margin-top: 0; color: var(--wb-text-tertiary); font-family: var(--wb-mono); font-size: 9.5px; letter-spacing: 0.02em; }
.wb-todo-delete { padding: 2px 4px; border: 0; border-radius: 4px; background: transparent; color: var(--wb-text-tertiary); font-size: 14px; opacity: 0.75; transition: color 120ms ease, opacity 120ms ease; }
.wb-todo-delete:hover { background: transparent; color: var(--wb-danger); opacity: 1; }
.wb-todo-side { width: 236px; flex: 0 0 236px; gap: 12px; }
.wb-summary-card { padding: 14px; border: 1px solid var(--wb-border); border-radius: var(--wb-card-radius); background: var(--wb-elevated); box-shadow: none; }
.wb-summary-title { margin-bottom: 10px; font-family: var(--wb-serif); font-size: 13px; font-weight: 700; color: var(--wb-ink); }
.wb-progress-head { margin-bottom: 5px; color: var(--wb-text-tertiary); font-family: var(--wb-mono); font-size: 9px; letter-spacing: 0.02em; }
.wb-progress-percent { color: var(--wb-ink); font-family: var(--wb-mono); font-size: 12px; font-weight: 500; }
.wb-progress-track { height: var(--wb-progress-height); margin-bottom: 12px; border-radius: var(--wb-progress-radius); background: var(--wb-progress-track); overflow: hidden; }
.wb-progress-fill { height: 100%; border-radius: var(--wb-progress-radius); background: var(--wb-progress-fill); transition: width 300ms ease, background-color 200ms ease; }
.wb-stat-row { padding: 6px 0; border-top: 1px solid var(--wb-separator); color: var(--wb-text-secondary); font-size: 11px; }
.wb-stat-row strong { color: var(--wb-ink); font-family: var(--wb-mono); font-size: 10px; font-weight: 500; }
.wb-empty { color: var(--wb-text-tertiary); font-size: 11px; line-height: 1.7; }

/* Scrollbars and accessibility; local notes uses thin scrollbars on token colors */
.wb-note-list, .wb-rail-section { scrollbar-width: thin; scrollbar-color: var(--wb-border) transparent; }
.wb-todos-view { scrollbar-width: thin; scrollbar-color: var(--wb-border) transparent; }
.wb-note-list::-webkit-scrollbar, .wb-editor-scroll::-webkit-scrollbar, .wb-todos-view::-webkit-scrollbar, .wb-rail-section::-webkit-scrollbar { width: 4px; height: 4px; }
.wb-note-list::-webkit-scrollbar-track, .wb-editor-scroll::-webkit-scrollbar-track, .wb-todos-view::-webkit-scrollbar-track, .wb-rail-section::-webkit-scrollbar-track { background: transparent; }
.wb-note-list::-webkit-scrollbar-thumb, .wb-editor-scroll::-webkit-scrollbar-thumb, .wb-todos-view::-webkit-scrollbar-thumb, .wb-rail-section::-webkit-scrollbar-thumb { background: var(--wb-border); border: 0; border-radius: 2px; }
@media (prefers-reduced-motion: reduce) {
  .wb-app *, .wb-app *::before, .wb-app *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
@media (max-width: 1279px) { .wb-rail { width: 180px; flex-basis: 180px; } .wb-index { width: 260px; flex-basis: 260px; } }
@media (max-width: 1050px) {
  .wb-rail { width: 68px; flex-basis: 68px; padding: 0 10px 12px; align-items: center; }
  .wb-brand { margin: 0 -10px 12px; padding: 14px 0; justify-content: center; width: calc(100% + 20px); }
  .wb-brand-copy, .wb-nav-count, .wb-rail-section, .wb-rail-label, .wb-rail-path, .wb-skin-row { display: none; }
  .wb-nav-item { width: 42px; padding: 0; justify-content: center; }
  .wb-nav-item.is-active::before { display: none; }
  .wb-rail-actions { flex-direction: column; padding: 0; }
  .wb-todo-side { display: none; }
  .wb-todos-inner { padding: 20px 24px 56px; }
  .wb-editor-scroll { padding: 20px 24px 64px; }
  .wb-index { width: 240px; flex-basis: 240px; }
}

/* Final specificity guards for fluorite night accent states */
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-progress-fill { border-radius: var(--wb-progress-radius); background: var(--wb-progress-fill); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-todo-check:checked { border-color: var(--wb-green); background: var(--wb-green-soft); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-todo-check:checked::after { border: 0; color: var(--wb-green); }

/* Tokenized skin surface recipes (no literal colors in component rules) */
.wb-app[data-wb-skin='paper'][data-wb-theme='light'] { --wb-app-bg: #f4f1e7; --wb-app-image: linear-gradient(rgb(64 76 70 / 2.2%) 1px, transparent 1px), linear-gradient(90deg, rgb(64 76 70 / 1.8%) 1px, transparent 1px); --wb-app-size: 4px 4px; --wb-rail-inset: none; }
.wb-app[data-wb-skin='paper'][data-wb-theme='dark'] { --wb-app-bg: #1f2522; --wb-app-image: linear-gradient(rgb(220 232 227 / 2.2%) 1px, transparent 1px), linear-gradient(90deg, rgb(220 232 227 / 1.8%) 1px, transparent 1px); --wb-app-size: 4px 4px; --wb-rail-inset: none; }
.wb-app[data-wb-skin='mist'][data-wb-theme='light'] { --wb-app-bg: #f2efe7; --wb-app-image: linear-gradient(155deg, rgb(246 251 252 / 92%), rgb(218 233 239 / 90%)); --wb-app-size: auto; --wb-rail-inset: none; }
.wb-app[data-wb-skin='mist'][data-wb-theme='dark'] { --wb-app-bg: #171a18; --wb-app-image: linear-gradient(155deg, rgb(35 53 61 / 98%), rgb(25 39 50 / 97%)); --wb-app-size: auto; --wb-rail-inset: none; }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='light'] { --wb-app-bg: #e8e9df; --wb-app-image: linear-gradient(120deg, rgb(255 255 255 / 16%), transparent 34%); --wb-app-size: auto; --wb-rail-inset: inset 0 0 0 1px rgb(255 255 255 / 45%); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] { --wb-app-bg: #252824; --wb-app-image: linear-gradient(120deg, rgb(255 255 255 / 3.5%), transparent 35%); --wb-app-size: auto; --wb-rail-inset: inset 0 0 0 1px rgb(255 255 255 / 4%); }
.wb-app { background-color: var(--wb-app-bg, var(--wb-surface)); background-image: var(--wb-app-image, none); background-size: var(--wb-app-size, auto); }
.wb-app[data-wb-skin='fluorite'] .wb-rail { box-shadow: var(--wb-rail-inset, none); }
`
