import { GAMES, GAME_ICONS, loadBest } from '../quiz/games'
import { LEVELS } from '../quiz/quiz'
import { LESSONS } from '../rhythm/rhythm'
import { Icon, type IconName } from '../components/icons'

function StatTile({ icon, tint, value, of, label }: { icon: IconName; tint: string; value: number; of: number; label: string }) {
  const pct = Math.min(100, Math.round((value / of) * 100))
  return (
    <div className={`stat-tile tone-${tint}`}>
      <span className="stat-icon" aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>
      <strong>
        {value}
        <small> / {of}</small>
      </strong>
      <span className="stat-label">{label}</span>
      <span className="stat-meter" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={of} aria-label={label}>
        <span style={{ width: `${pct}%` }} />
      </span>
    </div>
  )
}

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

/** Everything practised outside songs: Note finder, games and metronome lessons, plus the streak. */
export function Training() {
  const stars = load<Record<string, number>>('quiz-path', {})
  const starCount = Object.values(stars).reduce((a, b) => a + b, 0)
  const neck = load<Record<string, { n: number; ok: number }>>('quiz-neck', {})
  const known = Object.values(neck).filter((t) => t.n >= 2 && t.ok / t.n >= 0.75).length
  const best = loadBest(1)
  const easy = loadBest(0)
  const hard = loadBest(2)
  const rhythm = load<{ done?: Record<string, boolean> }>('rhythm-trainer', {})
  const lessonsDone = LESSONS.filter((l) => rhythm.done?.[l.id]).length
  const quizDays = load<string[]>('quiz-days', []).length

  return (
    <>
      <div className="stat-tiles">
        <StatTile icon="fretboard" tint="violet" value={starCount} of={LEVELS.length * 3} label="Note finder stars" />
        <StatTile icon="search-dot" tint="teal" value={known} of={78} label="Neck spots you know, up to fret 12" />
        <StatTile icon="metronome" tint="amber" value={lessonsDone} of={LESSONS.length} label="Metronome lessons done" />
      </div>
      <h2>Game best scores</h2>
      <p className="hint">On Medium, with your Easy and Hard bests beside them.</p>
      <ul className="best-list">
        {GAMES.map((g) => (
          <li key={g.id}>
            <span className="best-name">
              <span className="best-icon" aria-hidden="true">
                <Icon name={GAME_ICONS[g.id]} size={16} />
              </span>
              {g.title}
            </span>
            <strong>
              {best[g.id] ?? '–'}
              {(easy[g.id] || hard[g.id]) && (
                <small>
                  {[easy[g.id] && `easy ${easy[g.id]}`, hard[g.id] && `hard ${hard[g.id]}`].filter(Boolean).join(' · ')}
                </small>
              )}
            </strong>
          </li>
        ))}
        <li>
          <span>Days of Note finder practice</span>
          <strong>{quizDays}</strong>
        </li>
      </ul>
    </>
  )
}
