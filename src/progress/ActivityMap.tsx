import { localDate } from './practiceLog'
import type { Activity } from './activity'

const WEEKS = 18
const DAY = 864e5

interface Props {
  /** Song minutes per date (YYYY-MM-DD) */
  minutes: Record<string, number>
  /** Training kinds per date */
  training: Record<string, Activity[]>
  today?: string
}

/** 0 = nothing, 1 = training only or a few minutes, up to 4 = a long session. */
export function dayLevel(min: number, kinds: number): number {
  if (min >= 30) return 4
  if (min >= 15 || (min > 0 && kinds > 0) || kinds >= 3) return 3
  if (min >= 5 || kinds >= 2) return 2
  if (min > 0 || kinds > 0) return 1
  return 0
}

/** A calendar of the last few months: one square per day, brighter the more you played. */
export function ActivityMap({ minutes, training, today = localDate() }: Props) {
  const end = Date.parse(today)
  // weeks start on Monday; the last column holds this week
  const weekday = (new Date(end).getUTCDay() + 6) % 7
  const start = end - (weekday + (WEEKS - 1) * 7) * DAY
  const cols: { date: string; level: number; future: boolean; label: string }[][] = []
  const months: { col: number; name: string }[] = []
  let active = 0
  for (let w = 0; w < WEEKS; w++) {
    const col = []
    for (let d = 0; d < 7; d++) {
      const t = start + (w * 7 + d) * DAY
      const date = new Date(t).toISOString().slice(0, 10)
      const min = minutes[date] ?? 0
      const kinds = training[date]?.length ?? 0
      const level = dayLevel(min, kinds)
      if (level > 0 && t <= end) active++
      if (d === 0 && Number(date.slice(8)) <= 7) {
        months.push({ col: w, name: new Date(t).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }) })
      }
      const parts = [min > 0 && `${min} min of songs`, kinds > 0 && `${kinds} kind${kinds > 1 ? 's' : ''} of training`].filter(Boolean)
      col.push({ date, level, future: t > end, label: `${date}: ${parts.length ? parts.join(', ') : 'no practice'}` })
    }
    cols.push(col)
  }

  return (
    <div className="activity-map">
      <div>
        <div className="am-months" aria-hidden="true">
          {months.map((m) => (
            <span key={m.col} style={{ gridColumn: m.col + 1 }}>
              {m.name}
            </span>
          ))}
        </div>
        <div className="am-grid" role="img" aria-label={`Practice on ${active} of the last ${WEEKS} weeks' days`}>
          {cols.map((col, w) => (
            <div key={w} className="am-col">
              {col.map((c) => (
                <span key={c.date} className={`am-day l${c.level}${c.future ? ' future' : ''}${c.date === today ? ' today' : ''}`} title={c.future ? undefined : c.label} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="am-legend" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`am-day l${l}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
