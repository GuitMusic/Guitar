import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/icons'
import type { PracticeDay } from '../library/db'
import type { Activity } from './activity'
import { achievements, gatherStats, loadSeen, saveSeen, type AchievementGroup } from './achievements'

const TINTS: Record<AchievementGroup, string> = { Songs: 'lime', Habit: 'amber', Neck: 'violet', Rhythm: 'teal', Studio: 'rose' }


/** Badges earned and still to earn; ones earned since the last visit get a "New" mark. */
export function Achievements({ rows, training, takes }: { rows: PracticeDay[]; training: Record<string, Activity[]>; takes: number }) {
  const list = useMemo(() => achievements(gatherStats(rows, training, takes)), [rows, training, takes])
  const [seen] = useState(loadSeen)
  const earned = useMemo(() => list.filter((a) => a.value >= a.of), [list])
  useEffect(() => {
    const ids = earned.map((a) => a.id)
    if (ids.some((id) => !seen.includes(id))) saveSeen([...new Set([...seen, ...ids])])
  }, [earned, seen])
  const [showAll, setShowAll] = useState(false)
  // Earned first, then the ones closest to done
  const sorted = [...list].sort((a, b) => Number(b.value >= b.of) - Number(a.value >= a.of) || b.value / b.of - a.value / a.of)
  const shown = showAll ? sorted : sorted.slice(0, 8)
  return (
    <section className="achievements" aria-label="Achievements">
      <h2>
        Achievements <small className="h2-aside">{earned.length} of {list.length} earned</small>
      </h2>
      <ul className="badge-grid">
        {shown.map((a) => {
          const done = a.value >= a.of
          const fresh = done && !seen.includes(a.id)
          return (
            <li key={a.id} className={`badge tone-${TINTS[a.group]}${done ? ' done' : ''}${fresh ? ' fresh' : ''}`}>
              <span className="badge-medal" aria-hidden="true">
                <Icon name={a.icon} size={22} />
              </span>
              <span className="badge-text">
                <strong>
                  {a.title}
                  {fresh && <span className="badge-new">New</span>}
                </strong>
                <span className="badge-how">{a.how}</span>
                {!done && (
                  <span className="badge-meter" role="progressbar" aria-label={a.title} aria-valuenow={a.value} aria-valuemin={0} aria-valuemax={a.of}>
                    <span style={{ width: `${(a.value / a.of) * 100}%` }} />
                  </span>
                )}
              </span>
              <span className="badge-state">{done ? 'Earned' : `${a.value}/${a.of}`}</span>
            </li>
          )
        })}
      </ul>
      {list.length > 8 && (
        <button className="chip badge-more" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : `Show all ${list.length}`}
        </button>
      )}
    </section>
  )
}
