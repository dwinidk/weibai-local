import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MiniCalendar, TodoTimebar, WeekStrip } from './todo-timebar'
import type { TodoDayCounts } from './todo-time'

const counts = new Map<string, TodoDayCounts>([
  ['2026-12-15', { total: 3, pending: 2, done: 1, cancelled: 0 }],
  ['2026-12-16', { total: 1, pending: 0, done: 0, cancelled: 1 }],
  ['2026-12-19', { total: 1, pending: 1, done: 0, cancelled: 0 }]
])

describe('todo time controls', () => {
  it('renders a Monday-first week strip with activity and selected/today states', () => {
    const html = renderToStaticMarkup(React.createElement(WeekStrip, {
      selectedDay: '2026-12-19',
      activeDay: '2026-12-19',
      todayDay: '2026-12-19',
      countsByDay: counts,
      onSelectDay: () => undefined
    }))
    expect(html).toContain('class="wb-week-strip"')
    expect(html).toContain('aria-label="本周日期"')
    expect((html.match(/data-date="/g) ?? [])).toHaveLength(7)
    expect(html).toContain('data-date="2026-12-14"')
    expect(html).toContain('data-date="2026-12-20"')
    expect(html).toContain('class="wb-week-day is-selected is-today has-pending"')
    expect(html).toContain('class="wb-week-day has-pending"')
    expect(html).toContain('class="wb-week-day has-history"')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-current="date"')
    expect(html).toContain('12月15日 周二，2 项待处理，1 项已完成或已取消')
  })

  it('renders a 6x7 mini calendar with month navigation and activity dots', () => {
    const html = renderToStaticMarkup(React.createElement(MiniCalendar, {
      selectedDay: '2026-12-15',
      todayDay: '2026-12-19',
      cursor: { year: 2026, monthIndex: 11 },
      countsByDay: counts,
      onSelectDay: () => undefined,
      onShiftMonth: () => undefined
    }))
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-label="选择日期"')
    expect(html).toContain('2026年12月')
    expect(html).toContain('aria-label="上个月"')
    expect(html).toContain('aria-label="下个月"')
    expect((html.match(/class="wb-mini-calendar__day/g) ?? [])).toHaveLength(31)
    expect((html.match(/class="wb-mini-calendar__blank/g) ?? [])).toHaveLength(11)
    expect(html).toContain('wb-mini-calendar__day is-selected')
    expect(html).toContain('wb-mini-calendar__day is-today')
    expect(html).toContain('wb-mini-calendar__dot is-history')
    expect(html).toContain('12月15日 周二，2 项待处理，1 项已完成或已取消')
  })

  it('puts the todo time switcher above the list with scope, date navigation and week strip', () => {
    const html = renderToStaticMarkup(React.createElement(TodoTimebar, {
      scope: 'all',
      selectedDay: '2026-12-19',
      todayDay: '2026-12-19',
      countsByDay: counts,
      onSelectScope: () => undefined,
      onSelectDay: () => undefined,
      onShiftDay: () => undefined,
      onToday: () => undefined
    }))
    expect(html).toContain('class="wb-todo-timebar"')
    expect(html).toContain('aria-label="待办时间范围"')
    expect(html).toContain('aria-label="前一天"')
    expect(html).toContain('aria-label="后一天"')
    expect(html).toContain('aria-label="查看今天的待办"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('12月19日')
    expect(html).toContain('周六 · 2026')
    expect(html).toContain('class="wb-switch-tab is-active" aria-pressed="true"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).not.toContain('wb-mini-calendar')
    expect(html).toContain('class="wb-week-strip"')
  })

  it('marks the active day and shows the relative label when filtering by day', () => {
    const html = renderToStaticMarkup(React.createElement(TodoTimebar, {
      scope: 'day',
      selectedDay: '2026-12-19',
      todayDay: '2026-12-19',
      countsByDay: counts,
      onSelectScope: () => undefined,
      onSelectDay: () => undefined,
      onShiftDay: () => undefined,
      onToday: () => undefined
    }))
    expect(html).toContain('class="wb-switch-tab is-active" aria-pressed="true"')
    expect(html).toContain('wb-date-title__relative')
    expect(html).toContain('今天')
    expect(html).toContain('wb-date-nav__btn--today is-current')
    expect(html).toContain('class="wb-week-day is-selected is-today has-pending"')
  })
})
