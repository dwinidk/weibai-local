# 参与贡献

欢迎提交 Issue 和 Pull Request。参与前请先阅读 [安全策略](SECURITY.md)；安全问题不要通过公开 Issue 报告。

## 开发环境

需要 Node.js 20+；桌面端打包脚本当前面向 Windows。

```powershell
npm install
npm run dev        # 启动 Electron 开发窗口
npm test           # 运行 Vitest
npm run typecheck  # TypeScript 检查
npm run plugin:build
```

## 提交前检查

- 运行 `npm run typecheck` 与 `npx vitest run --pool=threads`。
- 改动 DSH 插件时运行 `npm run plugin:build`，确认 `dsh-plugin/dist` 可以正常构建。
- UI 改动请遵守项目现有的三套皮肤 tokens 与响应式容器查询，不要写死颜色，也不要使用原生日期选择器。
- 不要提交 `node_modules/`、`out/`、`dist/`、`release/`、`shots/`、`.tmp/` 或任何本地数据。
- 不要提交真实密钥、Cookie、密码、崩溃转储、个人绝对路径或用户笔记内容；示例配置请使用占位符。
- PR 请尽量聚焦单一问题，说明改动目的、行为变化与验证方式；涉及界面时请附截图。

## 提交信息

建议使用 Conventional Commits 风格，例如：

```text
feat(weibai-local): add todo time switcher
fix(dsh-plugin): keep calendar focus on escape
docs: update open-source guide
```
