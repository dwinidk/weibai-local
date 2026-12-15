interface DayEmptyProps {
  today: boolean
}

export default function DayEmpty({ today }: DayEmptyProps) {
  return (
    <div className="day-list day-list--empty">
      <div className="day-list__head">
        <span>{today ? '今日安排' : '当日安排'}</span>
        <span>0 项待办</span>
      </div>
      <div className="empty-state">
        <span className="empty-state__ring" aria-hidden="true" />
        <p className="empty-state__title">{today ? '今天还没有待办' : '这一天还没有待办'}</p>
        <p className="empty-state__desc">
          {today ? '留一点余地，或添加一件小事' : '留一点余地，慢慢安排'}
        </p>
      </div>
    </div>
  )
}