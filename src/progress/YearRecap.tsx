import type { PracticeDay } from '../library/db'
import type { Activity } from './activity'
import { yearRecap } from './goals'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Which year to look back on: the current one in December, last year until mid January, else none. */
export function recapYear(now = new Date()): number | null {
  if (now.getMonth() === 11) return now.getFullYear()
  if (now.getMonth() === 0 && now.getDate() <= 15) return now.getFullYear() - 1
  return null
}

function hours(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = minutes / 60
  return `${h < 10 ? h.toFixed(1).replace('.0', '') : Math.round(h)} h`
}

/** Your year on guitar (idea from the Gibson app's Wrapped): time, days, top songs and more. */
export function YearRecap({ rows, training, takeTimes, onOpen }: {
  rows: PracticeDay[]
  training: Record<string, Activity[]>
  takeTimes: number[]
  onOpen: (songId: string) => void
}) {
  const year = recapYear()
  if (year === null) return null
  const r = yearRecap(rows, training, takeTimes, year)
  if (r.days === 0) return null
  const soFar = new Date().getFullYear() === year
  return (
    <section className="recap" aria-label={`Your ${year} on guitar`}>
      <span className="recap-glow" aria-hidden="true" />
      <p className="eyebrow">{soFar ? 'Your year so far' : 'Looking back'}</p>
      <h2 className="recap-title">Your {year} on guitar</h2>
      <div className="recap-stats">
        <div>
          <strong>{hours(r.minutes)}</strong>
          <span>playing songs</span>
        </div>
        <div>
          <strong>{r.days}</strong>
          <span>{r.days === 1 ? 'day' : 'days'} you practised</span>
        </div>
        <div>
          <strong>{r.longest}</strong>
          <span>days, longest run</span>
        </div>
        <div>
          <strong>{r.songs}</strong>
          <span>{r.songs === 1 ? 'song' : 'songs'} played</span>
        </div>
      </div>
      {r.top.length > 0 && (
        <>
          <h3 className="recap-sub">Most played</h3>
          <ol className="recap-top">
            {r.top.map((s, i) => (
              <li key={s.songId}>
                <span className="recap-rank">{i + 1}</span>
                <button className="link" onClick={() => onOpen(s.songId)}>
                  {s.title}
                </button>
                <span className="recap-min">{hours(s.minutes)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="recap-foot">
        {[
          r.busiestMonth && `Busiest month: ${MONTHS[r.busiestMonth.month]} (${hours(r.busiestMonth.minutes)})`,
          r.trainingDays > 0 && `${r.trainingDays} ${r.trainingDays === 1 ? 'day' : 'days'} of neck, rhythm or theory training`,
          r.takes > 0 && `${r.takes} ${r.takes === 1 ? 'recording' : 'recordings'} of yourself`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </section>
  )
}
