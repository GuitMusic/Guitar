import type { PracticeDay } from '../library/db'
import { GOAL_CHOICES, goalDays, minutesToday, setDailyGoal, useDailyGoal } from './goals'

/** A ring that fills as today's minutes reach the goal. */
export function GoalRing({ value, of, size = 64, stroke = 7, children }: { value: number; of: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(1, of > 0 ? value / of : 0)
  return (
    <span className={`goal-ring${pct >= 1 ? ' met' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="goal-ring-bg" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className="goal-ring-fill"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children && <span className="goal-ring-inner">{children}</span>}
    </span>
  )
}

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** Today's minutes against a daily goal you pick, and the last seven days at a glance. */
export function DailyGoal({ rows }: { rows: PracticeDay[] }) {
  const goal = useDailyGoal()
  const today = minutesToday(rows)
  const week = goalDays(rows, goal, 7)
  const met = week.filter(Boolean).length
  const left = Math.max(0, goal - today)
  return (
    <section className="goal-card" aria-label="Daily goal">
      <GoalRing value={today} of={goal} size={86} stroke={9}>
        <strong>{today}</strong>
        <small>/ {goal}</small>
      </GoalRing>
      <div className="goal-text">
        <h2>{left === 0 ? 'Goal met today' : `${left} min to today’s goal`}</h2>
        <p className="hint">Minutes of songs played today. Met on {met} of the last 7 days.</p>
        <div className="goal-week" aria-hidden="true">
          {week.map((ok, i) => {
            const d = new Date(Date.now() - (6 - i) * 864e5)
            return (
              <span key={i} className={`goal-day${ok ? ' ok' : ''}${i === 6 ? ' today' : ''}`}>
                <i />
                {DAY_LETTERS[d.getDay()]}
              </span>
            )
          })}
        </div>
      </div>
      <label className="field goal-pick">
        Daily goal
        <select value={goal} onChange={(e) => setDailyGoal(Number(e.target.value))}>
          {GOAL_CHOICES.map((m) => (
            <option key={m} value={m}>
              {m} min a day
            </option>
          ))}
        </select>
      </label>
    </section>
  )
}
