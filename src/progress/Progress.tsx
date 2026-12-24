import { useLiveQuery } from 'dexie-react-hooks'
import { activeDays, activityByDay } from './activity'
import { ActivityMap } from './ActivityMap'
import { Training } from './Training'
import { Achievements } from './Achievements'
import { DailyGoal } from './DailyGoal'
import { YearRecap } from './YearRecap'
import { db } from '../library/db'
import { findSong, type OpenSong } from '../library/songs'
import { minutesByDay, needsRevisit, streak, summarize } from './practiceLog'

interface Props {
  onOpen: (song: OpenSong) => void
}

function formatMinutes(seconds: number): string {
  const m = Math.round(seconds / 60)
  if (m === 0 && seconds > 0) return 'under 1 min'
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}

function ago(days: number): string {
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}


/** Practice log: time per day, streak, and per-song progress with revisit reminders. */
export function Progress({ onOpen }: Props) {
  const rows = useLiveQuery(() => db.practice.toArray(), [])
  const takeTimes = useLiveQuery(async () => (await db.takes.orderBy('createdAt').keys()) as number[], [])
  if (!rows) return null
  const songs = summarize(rows)
  const due = needsRevisit(songs)
  const days = minutesByDay(rows, 14)
  const maxMin = Math.max(10, ...days.map((d) => d.minutes))
  const week = days.slice(-7).reduce((s, d) => s + d.minutes, 0)
  const streakDays = streak([...rows, ...activeDays()])
  const training = activityByDay()
  const songMinutes: Record<string, number> = {}
  for (const r of rows) songMinutes[r.date] = (songMinutes[r.date] ?? 0) + r.seconds / 60
  for (const d in songMinutes) songMinutes[d] = Math.round(songMinutes[d])
  const open = async (songId: string) => {
    const song = await findSong(songId)
    if (song) onOpen(song)
  }

  return (
    <div className="progress">
      <h1>Progress</h1>
      <YearRecap rows={rows} training={training} takeTimes={takeTimes ?? []} onOpen={(id) => void open(id)} />
      <section className="streak-card">
        <div className="streak-head">
          <div className="streak-num">
            <strong>{streakDays}</strong>
            <span>{streakDays === 1 ? 'day in a row' : 'days in a row'}</span>
          </div>
          <div className="streak-week">
            <strong>{week} min</strong>
            <span>of songs this week</span>
          </div>
        </div>
        <ActivityMap minutes={songMinutes} training={training} />
        <p className="hint">Songs and training both count. Play something today to keep the run going.</p>
      </section>
      <DailyGoal rows={rows} />
      <Training />
      <Achievements rows={rows} training={training} takes={takeTimes?.length ?? 0} />
      {rows.length === 0 ? (
        <p className="empty">No song time yet. Minutes count automatically while a song is playing.</p>
      ) : (
        <>
          <h2>
            Songs: minutes per day, last 2 weeks <small className="h2-aside">{songs.length} {songs.length === 1 ? 'song' : 'songs'} practiced</small>
          </h2>
          <div className="day-chart" role="img" aria-label={`Minutes per day: ${days.map((d) => `${d.date} ${d.minutes}`).join(', ')}`}>
            {days.map((d) => (
              <div key={d.date} className="day-col" title={`${d.date}: ${d.minutes} min`}>
                <span className="day-val">{d.minutes > 0 ? d.minutes : ''}</span>
                <div className="day-bar" style={{ height: `${(d.minutes / maxMin) * 100}%` }} />
                <span className="day-label">{Number(d.date.slice(8))}</span>
              </div>
            ))}
          </div>

          {due.length > 0 && (
            <>
              <h2>Time to revisit</h2>
              <p className="hint">Songs you know but haven't played for a week. A quick run-through keeps them in your fingers.</p>
              <ul className="song-list">
                {due.map((s) => (
                  <li key={s.songId}>
                    <button className="song-card" onClick={() => open(s.songId)}>
                      <strong>{s.title}</strong>
                      <span className="hint">Last played {ago(s.daysSince)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2>Every song</h2>
          <table className="progress-table">
            <thead>
              <tr>
                <th>Song</th>
                <th>Last played</th>
                <th>Total</th>
                <th>Top speed</th>
                <th>Best score</th>
              </tr>
            </thead>
            <tbody>
              {songs.map((s) => (
                <tr key={s.songId}>
                  <td>
                    <button className="link" onClick={() => open(s.songId)}>
                      {s.title}
                    </button>
                  </td>
                  <td>{ago(s.daysSince)}</td>
                  <td>{formatMinutes(s.totalSeconds)}</td>
                  <td>{Math.round(s.topSpeed * 100)}%</td>
                  <td>{s.bestAccuracy !== undefined ? `${Math.round(s.bestAccuracy * 100)}%` : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}
