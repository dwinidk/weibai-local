import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const app = readFileSync(join(here, 'App.tsx'), 'utf8')
const menu = readFileSync(join(here, 'AppMenu.tsx'), 'utf8')
const css = readFileSync(join(here, 'styles.css'), 'utf8')

describe('更新状态常驻提示', () => {
  it('展开面板顶栏显示可操作的更新按钮，并复用统一展示模型', () => {
    expect(app).toContain("import { presentUpdateState } from '../../shared/update'")
    expect(app).toContain('const updatePresentation = presentUpdateState(updateState)')
    expect(app).toContain('update-pill update-pill--')
    expect(app).toContain('updatePresentation.attention && !focusGameOpen')
    expect(css).toContain('.update-pill {')
    expect(css).toContain('.update-pill--ready {')
    expect(css).toContain('.update-pill--error {')
    expect(css).toContain('.update-pill__spinner {')
  })

  it('收起磁贴在需要处理时显示小圆点，但锻炼潜行态不暴露', () => {
    expect(app).toContain('updatePresentation.attention && !tileStealth')
    expect(app).toContain('strip__update-dot strip__update-dot--')
    expect(css).toContain('.strip__update-dot {')
    expect(css).toContain('.strip__update-dot--ready {')
    expect(css).toContain('.strip__update-dot--error {')
  })

  it('应用菜单区分就绪、下载失败与普通检查', () => {
    expect(menu).toContain('const updatePresentation = presentUpdateState(updateState)')
    expect(menu).toContain('{updatePresentation.menuLabel}')
    expect(menu).toContain("updateStatus === 'error' ? ' is-error'")
    expect(css).toContain('.app-menu__item.is-error .app-menu__dot {')
  })
})
