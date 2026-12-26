// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OUTLINE_COMPACT_MIN_SECTIONS,
  buildOutlineTree,
  collectCollapsibleIds,
  computeOutlineScrollTop,
  filterOutlineTree,
  findActiveOutlineId,
  flashOutlineTarget,
  flattenOutlineTree,
  nextOutlineRevealScrollTop,
  readLiveOutline,
  resolveOutlineHeading,
  resolveOutlineMode,
  splitOutlineHighlight,
  toOutlineItemView,
  type OutlineItemView,
  type OutlineScroller
} from './note-outline'

function mountSurface(html: string): { surface: HTMLDivElement; content: HTMLDivElement } {
  const surface = document.createElement('div')
  surface.className = 'note-editor__surface'
  const content = document.createElement('div')
  content.className = 'note-editor__content'
  content.innerHTML = html
  surface.append(content)
  document.body.append(surface)
  return { surface, content }
}

function rect(top: number): { getBoundingClientRect(): { top: number } } {
  return { getBoundingClientRect: () => ({ top }) }
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('阅读大纲的活 DOM 模型', () => {
  it('按重复标题与相对层级归一化，并返回当前真实标题节点', () => {
    const { surface } = mountSurface(
      '<h1>核心修复</h1><h2>关键证据</h2><h3>细目</h3><h2>   </h2>'
    )
    const live = readLiveOutline(surface, '核心修复')
    expect(live.map(({ id, level, text }) => ({ id, level, text }))).toEqual([
      { id: 'outline-0', level: 1, text: '关键证据' },
      { id: 'outline-1', level: 2, text: '细目' }
    ])
    expect(live[0]?.el.tagName).toBe('H2')
    expect(live[1]?.el.tagName).toBe('H3')
    expect(live.every((item) => item.el.isConnected)).toBe(true)
    expect(readLiveOutline(null, '任意标题')).toEqual([])
  })

  it('标题不重复时保留首个 H1，并按实际最小级别映射层级', () => {
    const { surface } = mountSurface('<h1>另一份 H1</h1><h2>小节</h2><h3>细目</h3>')
    const views = toOutlineItemView(readLiveOutline(surface, '笔记标题'))
    expect(views).toEqual([
      { id: 'outline-0', level: 1, text: '另一份 H1' },
      { id: 'outline-1', level: 2, text: '小节' },
      { id: 'outline-2', level: 3, text: '细目' }
    ])
  })

  it('ProseMirror 替换整批标题节点后，旧大纲视图仍能解析到新节点而不是静默失效', () => {
    const { surface, content } = mountSurface(
      '<h1>笔记标题</h1><h2>核心结论</h2><h2>下一步建议</h2>'
    )
    const views = toOutlineItemView(readLiveOutline(surface, '笔记标题'))
    const oldElement = readLiveOutline(surface, '笔记标题')[1]?.el
    expect(oldElement?.isConnected).toBe(true)

    // 模拟 ProseMirror / Milkdown 重建标题 DOM：内容相同，但全是新节点。
    content.innerHTML = '<h1>笔记标题</h1><h2>核心结论</h2><h2>下一步建议</h2>'
    expect(oldElement?.isConnected).toBe(false)

    const resolved = resolveOutlineHeading(surface, '笔记标题', views[1]!)
    expect(resolved).not.toBeNull()
    expect(resolved?.id).toBe('outline-1')
    expect(resolved?.text).toBe('下一步建议')
    expect(resolved?.el).not.toBe(oldElement)
    expect(resolved?.el.isConnected).toBe(true)
  })

  it('标题变化让重复 H1 被剔除、后续下标与层级改变时，仍按文本找到原章节', () => {
    const { surface } = mountSurface('<h1>新标题</h1><h2>核心结论</h2>')
    const staleView = toOutlineItemView(readLiveOutline(surface, '旧标题'))[1]!
    expect(staleView).toEqual({ id: 'outline-1', level: 2, text: '核心结论' })

    // 尚未重新采集大纲前，笔记标题改成与 H1 相同，H1 从大纲消失，核心结论变为 outline-0 / level 1。
    const resolved = resolveOutlineHeading(surface, '新标题', staleView)
    expect(resolved?.id).toBe('outline-0')
    expect(resolved?.level).toBe(1)
    expect(resolved?.el.textContent).toBe('核心结论')
  })
})

describe('大纲定位与滚动高亮', () => {
  const surface = (overrides: Partial<OutlineScroller> = {}): OutlineScroller => ({
    scrollTop: 0,
    scrollHeight: 1775,
    clientHeight: 644,
    getBoundingClientRect: () => ({ top: 225 }),
    ...overrides
  })

  it('把标题换算为滚动区顶部 24px 留白内的 scrollTop，并夹在可滚动范围内', () => {
    expect(computeOutlineScrollTop(surface({ scrollTop: 300 }), rect(957))).toBe(1008)
    expect(computeOutlineScrollTop(surface(), rect(200))).toBe(0)
    expect(computeOutlineScrollTop(surface(), rect(1700))).toBe(1131)
    expect(computeOutlineScrollTop(surface({ scrollHeight: 500, clientHeight: 644 }), rect(900))).toBe(0)
  })

  it('滚动高亮按传入的活节点位置更新；顶部取首项、底部取末项', () => {
    const items = [
      { id: 'outline-0', el: rect(100) },
      { id: 'outline-1', el: rect(280) },
      { id: 'outline-2', el: rect(500) }
    ]
    expect(findActiveOutlineId(surface({ scrollTop: 0 }), items)).toBe('outline-0')
    expect(findActiveOutlineId(surface({ scrollTop: 500 }), items)).toBe('outline-1')
    expect(findActiveOutlineId(surface({ scrollTop: 1131 }), items)).toBe('outline-2')
    expect(findActiveOutlineId(surface(), [])).toBe('')
  })
})

describe('定位反馈不改写 ProseMirror 节点', () => {
  it('用 Web Animations API 闪烁背景，不添加 class 或 style 属性；减少动效时跳过', () => {
    const el = document.createElement('h2')
    el.className = 'heading'
    const animate = vi.fn(() => ({ playState: 'running' }) as unknown as Animation)
    Object.defineProperty(el, 'animate', { value: animate, configurable: true })
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => (name === '--notes-outline-active-bg' ? '#66857a14' : '')
    } as unknown as CSSStyleDeclaration)

    const result = flashOutlineTarget(el)
    expect(result).not.toBeNull()
    expect(animate).toHaveBeenCalledTimes(1)
    expect(animate).toHaveBeenCalledWith(
      [{ backgroundColor: '#66857a14' }, { backgroundColor: 'transparent' }],
      { duration: 620, easing: 'ease' }
    )
    expect(el.className).toBe('heading')
    expect(el.getAttribute('style')).toBeNull()

    expect(flashOutlineTarget(el, { reducedMotion: true })).toBeNull()
    expect(animate).toHaveBeenCalledTimes(1)
  })
})

function views(...items: Array<[OutlineItemView['level'], string]>): OutlineItemView[] {
  return items.map(([level, text], index) => ({ id: `outline-${index}`, level, text }))
}

describe('大纲按节数自适应模式', () => {
  it('15 节及以下保持舒展阅读版，第 16 节起切到长文紧凑模式', () => {
    expect(OUTLINE_COMPACT_MIN_SECTIONS).toBe(16)
    expect(resolveOutlineMode(0)).toBe('comfortable')
    expect(resolveOutlineMode(5)).toBe('comfortable')
    expect(resolveOutlineMode(15)).toBe('comfortable')
    expect(resolveOutlineMode(16)).toBe('compact')
    expect(resolveOutlineMode(50)).toBe('compact')
  })
})

describe('长文紧凑树模型', () => {
  const flat = views(
    [1, '总标题'],
    [2, '核心结论'],
    [3, '关键证据'],
    [2, '下一步建议'],
    [1, '附录'],
    [2, '参考']
  )

  it('按层级还原父子树并计算层级深度', () => {
    const tree = buildOutlineTree(flat)
    expect(tree.map((node) => node.item.text)).toEqual(['总标题', '附录'])
    expect(tree[0]?.children.map((node) => node.item.text)).toEqual(['核心结论', '下一步建议'])
    expect(tree[0]?.children[0]?.children[0]?.item.text).toBe('关键证据')
    expect(tree[0]?.depth).toBe(0)
    expect(tree[0]?.children[0]?.depth).toBe(1)
    expect(tree[0]?.children[0]?.children[0]?.depth).toBe(2)
  })

  it('折叠只隐藏后代，展开后恢复；搜索时强制展开命中路径', () => {
    const tree = buildOutlineTree(flat)
    const rows = flattenOutlineTree(tree, { collapsed: new Set(['outline-0']) })
    expect(rows.map((row) => row.item.text)).toEqual(['总标题', '附录', '参考'])
    expect(rows[0]?.collapsed).toBe(true)
    expect(rows[0]?.hasChildren).toBe(true)

    const forced = flattenOutlineTree(tree, {
      collapsed: new Set(['outline-0', 'outline-1']),
      forceExpanded: true
    })
    expect(forced.map((row) => row.item.text)).toEqual(flat.map((item) => item.text))
    expect(forced.some((row) => row.collapsed)).toBe(false)
    expect(collectCollapsibleIds(tree)).toEqual(['outline-0', 'outline-1', 'outline-4'])
  })

  it('筛选标题时保留命中项与必要的祖先路径，不带无关兄弟；大小写不敏感', () => {
    const tree = buildOutlineTree(
      views(
        [1, 'Guide'],
        [2, 'Install'],
        [2, 'Operations'],
        [3, 'CLI tools'],
        [2, 'Tips']
      )
    )
    const hit = filterOutlineTree(tree, 'cli')
    expect(hit.matchedCount).toBe(1)
    expect(hit.nodes.map((node) => node.item.text)).toEqual(['Guide'])
    expect(hit.nodes[0]?.children.map((node) => node.item.text)).toEqual(['Operations'])
    expect(hit.nodes[0]?.children[0]?.children.map((node) => node.item.text)).toEqual(['CLI tools'])

    const parentHit = filterOutlineTree(tree, 'GUIDE')
    expect(parentHit.matchedCount).toBe(1)
    expect(parentHit.nodes[0]?.item.text).toBe('Guide')
    expect(parentHit.nodes[0]?.children).toEqual([])

    expect(filterOutlineTree(tree, '不存在')).toEqual({ nodes: [], matchedCount: 0 })
    expect(filterOutlineTree(tree, '   ').matchedCount).toBe(5)
  })

  it('高亮片段保留原文大小写并标记全部命中', () => {
    expect(splitOutlineHighlight('API 与 api 文档', 'api')).toEqual([
      { text: 'API', match: true },
      { text: ' 与 ', match: false },
      { text: 'api', match: true },
      { text: ' 文档', match: false }
    ])
    expect(splitOutlineHighlight('没有命中', 'xyz')).toEqual([{ text: '没有命中', match: false }])
    expect(splitOutlineHighlight('标题', '  ')).toEqual([{ text: '标题', match: false }])
  })

  it('跟随当前章节只调整大纲滚动容器到最近可见位置', () => {
    const scroller = {
      scrollTop: 100,
      clientHeight: 200,
      getBoundingClientRect: () => ({ top: 50 })
    }
    // 视口范围 50..250，内边距 8 => 有效 58..242
    expect(
      nextOutlineRevealScrollTop(scroller, { getBoundingClientRect: () => ({ top: 10, bottom: 40 }) })
    ).toBe(52)
    expect(
      nextOutlineRevealScrollTop(scroller, { getBoundingClientRect: () => ({ top: 300, bottom: 330 }) })
    ).toBe(188)
    expect(
      nextOutlineRevealScrollTop(scroller, { getBoundingClientRect: () => ({ top: 100, bottom: 130 }) })
    ).toBe(100)
    expect(
      nextOutlineRevealScrollTop(scroller, { getBoundingClientRect: () => ({ top: -100, bottom: -70 }) })
    ).toBe(0)
  })
})
