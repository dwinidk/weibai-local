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
.wb-search:focus { border-color: var(--wb-green); box-shadow: 0 0 0 2px rgba(93, 119, 110, 0.12); }
.wb-note-list { flex: 1; min-height: 0; overflow: auto; padding: 4px 12px 20px; }
.wb-note-card { position: relative; display: block; width: 100%; text-align: left; border: 1px solid transparent; border-radius: 8px; background: transparent; padding: 12px 12px 11px 15px; margin-bottom: 4px; cursor: pointer; color: var(--wb-ink); font-family: var(--wb-sans); }
.wb-note-card:hover { background: var(--wb-card-hover); }
.wb-note-card.is-active { background: var(--wb-card-bg); border-color: var(--wb-line); box-shadow: var(--wb-shadow-sm); }
.wb-note-card.is-active::before { content: ''; position: absolute; left: 0; top: 12px; bottom: 12px; width: 2px; border-radius: 2px; background: var(--wb-green); }
.wb-note-card-title { font-family: var(--wb-serif); font-size: 15px; font-weight: 700; line-height: 1.4; color: var(--wb-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wb-note-card-meta { display: flex; align-items: center; gap: 6px; margin-top: 5px; font-family: var(--wb-mono); font-size: 9px; letter-spacing: 0.04em; color: var(--wb-text-tertiary); }
.wb-note-folder { color: var(--wb-green-dark); }
.wb-app[data-wb-theme='dark'] .wb-note-folder { color: var(--wb-green); }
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
.wb-todo-check:checked::after { content: ''; position: absolute; left: 5px; top: 1.5px; width: 5px; height: 9px; border: solid #ffffff; border-width: 0 1.8px 1.8px 0; transform: rotate(45deg); }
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
.wb-skin-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; border: 1px solid rgba(127, 127, 127, 0.35); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-progress-fill,
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-note-card.is-active::before,
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-todo-check:checked { background: var(--wb-primary); border-color: var(--wb-primary); }
.wb-app[data-wb-skin='fluorite'][data-wb-theme='dark'] .wb-todo-check:checked::after { border-color: var(--wb-on-primary); }
@media (max-width: 1050px) { .wb-skin-row { display: none; } }
`
