import { useEffect, useRef, useState } from 'react'
import { listenForPitch, micErrorMessage, playChime, pluckInto, type PitchListener } from '../audio/pitch'
import { sharedAudioContext } from '../audio/unlock'
import { DIFFICULTY_LABELS, DifficultySlider, loadDifficulty, saveDifficulty, type Difficulty } from '../components/DifficultySlider'
import { Fretboard, type FretMark } from '../components/Fretboard'
import { useFretboardView } from '../components/fretboardView'
import { pitchClassName, STANDARD_TUNING } from '../music/notes'
import type { FretNote } from '../music/types'
import { markActive } from '../progress/activity'
import { StableNote } from '../quiz/quiz'
import { Flame, Stars } from '../quiz/quizParts'
import {
  addTally,
  DIRECTION_DETAIL,
  directionsFor,
  intervalInfo,
  INTERVALS,
  isUnlocked,
  LEVELS,
  loadStars,
  loadStats,
  neckShape,
  nextQuestion,
  notesOf,
  ROUND,
  saveStars,
  saveStats,
  starsFor,
  type Direction,
  type Question,
  type Tally,
} from './intervals'

type Mode = 'name' | 'play'
type Phase = 'pick' | 'ask' | 'answered' | 'summary'

interface Round {
  /** Level index, or null for your own mix. */
  level: number | null
  semis: number[]
  mode: Mode
  directions: Direction[]
  results: { semis: number; ok: boolean }[]
  streak: number
  best: number
}

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'name', label: 'Name it', hint: 'Hear two notes and tap the interval. No guitar needed.' },
  { id: 'play', label: 'Play it back', hint: 'The app plays a note and names an interval. Find the other note on your guitar, checked by the mic.' },
]

const MIX_KEY = 'intervals-mix'
const MODE_KEY = 'intervals-mode'
const DIFF_KEY = 'intervals-difficulty'
const tuning = STANDARD_TUNING
/** Seconds between the two notes of a melodic interval. */
const GAP = 0.75

function loadMix(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(MIX_KEY) ?? '[]')
    return Array.isArray(v) && v.length >= 2 ? v.filter((n) => typeof n === 'number') : [3, 4, 7]
  } catch {
    return [3, 4, 7]
  }
}
function loadMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'play' ? 'play' : 'name'
  } catch {
    return 'name'
  }
}
function remember(key: string, v: string): void {
  try {
    localStorage.setItem(key, v)
  } catch {
    // only kept for this visit
  }
}

/** The notes playing now, so a new interval can cut off the tail of the last one. */
let voice: GainNode | null = null

/**
 * Plays notes on their own bus, after fading out whatever is still ringing: the tail of the
 * last interval must never blend into the next one, or the ear compares the wrong notes.
 */
function playNotes(notes: { midi: number; at: number }[]): void {
  const ctx = sharedAudioContext()
  const now = ctx.currentTime
  if (voice) {
    const old = voice
    old.gain.setValueAtTime(old.gain.value, now)
    old.gain.linearRampToValueAtTime(0, now + 0.04)
    window.setTimeout(() => old.disconnect(), 200)
  }
  const bus = ctx.createGain()
  bus.connect(ctx.destination)
  voice = bus
  const t = now + 0.06
  for (const n of notes) pluckInto(ctx, bus, n.midi, t + n.at, 1.6, 0.45)
}

/** Plays two notes, one after the other or together. Returns how long it takes, in seconds. */
function playPair(a: number, b: number, together: boolean): number {
  playNotes([
    { midi: a, at: 0 },
    { midi: b, at: together ? 0 : GAP },
  ])
  return together ? 1.3 : GAP + 1.3
}

const dirWord = (d: Direction) => (d === 'up' ? 'up' : d === 'down' ? 'down' : 'together')
const spotNote = (s: { string: number; fret: number; midi: number }, k: string): FretNote => ({
  key: k,
  string: s.string,
  fret: s.fret,
  tabFret: s.fret,
  midi: s.midi,
  lh: null,
  rh: null,
  lhInferred: false,
  rhInferred: false,
})

/**
 * Interval ear training: name intervals by ear, in levels that start with the easy ones,
 * or play them back on the guitar. Ideas borrowed from popular ear trainers, see intervals.ts.
 */
export function IntervalsPage() {
  const view = useFretboardView()
  const [mode, setModeState] = useState<Mode>(loadMode)
  const [difficulty, setDifficulty] = useState<Difficulty>(() => loadDifficulty(DIFF_KEY, 0))
  const [stars, setStars] = useState<Record<string, number>>(loadStars)
  const [stats, setStats] = useState<Record<number, Tally>>(loadStats)
  const [mix, setMixState] = useState<number[]>(loadMix)
  const [phase, setPhase] = useState<Phase>('pick')
  const [round, setRound] = useState<Round | null>(null)
  const [q, setQ] = useState<Question | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [heard, setHeard] = useState<number | null>(null)
  const [micError, setMicError] = useState<string | null>(null)
  const recent = useRef<number[]>([])
  const listener = useRef<PitchListener | null>(null)
  const muteUntil = useRef(0)
  const stable = useRef(new StableNote(8))
  const advanceTimer = useRef<number | undefined>(undefined)

  const setMode = (m: Mode) => {
    setModeState(m)
    remember(MODE_KEY, m)
  }
  const pickDifficulty = (d: Difficulty) => {
    setDifficulty(d)
    saveDifficulty(DIFF_KEY, d)
  }
  const toggleMix = (s: number) => {
    const next = mix.includes(s) ? mix.filter((x) => x !== s) : [...mix, s].sort((a, b) => a - b)
    if (next.length < 2) return
    setMixState(next)
    remember(MIX_KEY, JSON.stringify(next))
  }

  const stopMic = () => {
    listener.current?.stop()
    listener.current = null
  }
  useEffect(
    () => () => {
      stopMic()
      window.clearTimeout(advanceTimer.current)
    },
    [],
  )

  const hear = (question: Question) => {
    const [a, b] = notesOf(question)
    const secs = playPair(a, b, question.direction === 'together')
    muteUntil.current = performance.now() + secs * 1000
  }

  /** In Play it back, the app plays the first note only; you play the second. */
  const hearStart = (question: Question) => {
    const [a] = notesOf(question)
    playNotes([{ midi: a, at: 0 }])
    muteUntil.current = performance.now() + 1300
  }

  const ask = (r: Round, delay = 0) => {
    const dirs = r.mode === 'play' ? r.directions.filter((d) => d !== 'together') : r.directions
    const question = nextQuestion(r.semis, dirs, stats, recent.current)
    recent.current = [...recent.current.slice(-4), question.semis]
    setQ(question)
    setPicked(null)
    setHeard(null)
    stable.current.reset()
    setPhase('ask')
    window.setTimeout(() => (r.mode === 'play' ? hearStart(question) : hear(question)), delay)
  }

  const begin = async (level: number | null) => {
    const semis = level === null ? mix : LEVELS[level].semis
    const r: Round = { level, semis, mode, directions: directionsFor(difficulty), results: [], streak: 0, best: 0 }
    setMicError(null)
    if (mode === 'play') {
      try {
        listener.current = await listenForPitch((reading) => {
          if (performance.now() < muteUntil.current) return
          const n = stable.current.push(reading ? reading.midi : null)
          if (n !== null) setHeard(n)
        })
      } catch (e) {
        setMicError(micErrorMessage(e))
        return
      }
    }
    setRound(r)
    recent.current = []
    ask(r, 250)
  }

  const answer = (ok: boolean, choice: number | null) => {
    if (!round || !q || phase !== 'ask') return
    setPicked(choice)
    playChime(ok ? 'right' : 'miss')
    markActive('ears')
    const nextStats = addTally(stats, q.semis, ok)
    setStats(nextStats)
    saveStats(nextStats)
    const streak = ok ? round.streak + 1 : 0
    const r = { ...round, results: [...round.results, { semis: q.semis, ok }], streak, best: Math.max(round.best, streak) }
    setRound(r)
    setPhase('answered')
    if (round.mode === 'name') {
      // after the chime, the interval once more, as it was
      window.setTimeout(() => hear(q), 450)
    } else {
      const [a, b] = notesOf(q)
      window.setTimeout(() => playPair(a, b, false), 450)
    }
    if (ok) {
      window.clearTimeout(advanceTimer.current)
      advanceTimer.current = window.setTimeout(() => next(r), 3000)
    }
  }

  const next = (r: Round | null = round) => {
    window.clearTimeout(advanceTimer.current)
    if (!r) return
    if (r.results.length >= ROUND) {
      stopMic()
      if (r.level !== null) {
        const id = LEVELS[r.level].id
        const got = starsFor(r.results.filter((x) => x.ok).length)
        if (got > (stars[id] ?? 0)) {
          const s = { ...stars, [id]: got }
          setStars(s)
          saveStars(s)
        }
      }
      setPhase('summary')
      return
    }
    ask(r)
  }

  const quit = () => {
    window.clearTimeout(advanceTimer.current)
    stopMic()
    setPhase('pick')
    setRound(null)
  }

  // Play it back: a heard note with the right name counts, in any octave
  useEffect(() => {
    if (phase !== 'ask' || !round || round.mode !== 'play' || !q || heard === null) return
    const [, target] = notesOf(q)
    if ((((heard - target) % 12) + 12) % 12 === 0) answer(true, q.semis)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heard])

  // Keyboard: space replays, Enter goes on, Escape stops
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'pick' || phase === 'summary' || !q) return
      if (e.key === 'Escape') quit()
      else if (e.key === ' ' && phase === 'ask') {
        e.preventDefault()
        if (round?.mode === 'play') hearStart(q)
        else hear(q)
      } else if (e.key === 'Enter' && phase === 'answered') next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const tried = INTERVALS.filter((i) => (stats[i.semis]?.n ?? 0) > 0)
  const nextUp = LEVELS.findIndex((l, i) => isUnlocked(i, stars) && !(stars[l.id] ?? 0))

  if (phase === 'pick' || !round || !q) {
    return (
      <div className="theory intervals">
        <div className="theory-head">
          <h1>Intervals</h1>
          <p className="hint">Hear two notes and name the distance between them. It is how you learn to play by ear, work out melodies and hear chord changes.</p>
        </div>

        <div className="segmented intervals-modes" role="tablist" aria-label="How to answer">
          {MODES.map((m) => (
            <button key={m.id} role="tab" aria-selected={mode === m.id} className={mode === m.id ? 'active' : ''} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <p className="hint">{MODES.find((m) => m.id === mode)?.hint}</p>
        {micError && (
          <div className="error" role="alert">
            {micError}
          </div>
        )}

        <DifficultySlider value={difficulty} onChange={pickDifficulty} detail={mode === 'play' && difficulty === 2 ? 'Up or down. Together is for Name it only.' : DIRECTION_DETAIL[difficulty]} />

        <p className="hint">
          Rounds of {ROUND}. Get 8 right for a star and the next level. Intervals you miss come back more often.
        </p>
        <div className="level-grid">
          {LEVELS.map((l, i) => {
            const open = isUnlocked(i, stars)
            return (
              <button key={l.id} className={`level-card${open ? '' : ' locked'}${i === nextUp ? ' next' : ''}`} disabled={!open} onClick={() => void begin(i)}>
                <span className="level-num">{i + 1}</span>
                <span className="level-title">{l.title}</span>
                <span className="level-blurb">{open ? l.blurb : 'Earn a star on the level before to open this.'}</span>
                <span className="interval-chips small">
                  {l.semis.map((s) => (
                    <span key={s}>{intervalInfo(s).short}</span>
                  ))}
                </span>
                <span className="level-foot">
                  <Stars n={stars[l.id] ?? 0} />
                  {i === nextUp && <span className="level-tag">Start here</span>}
                </span>
              </button>
            )
          })}
        </div>

        <section className="intervals-mix">
          <h2 className="quiz-group">Your own mix</h2>
          <p className="hint">Pick the intervals you want to work on, at least two. Try the pairs you mix up, like the 4th and the 5th.</p>
          <div className="interval-chips" role="group" aria-label="Intervals in your mix">
            {INTERVALS.map((i) => (
              <button key={i.semis} aria-pressed={mix.includes(i.semis)} className={mix.includes(i.semis) ? 'on' : ''} onClick={() => toggleMix(i.semis)} title={i.name}>
                {i.short}
              </button>
            ))}
          </div>
          <button className="primary" onClick={() => void begin(null)}>
            Practise {mix.length} intervals
          </button>
        </section>

        {tried.length > 0 && (
          <section>
            <h2 className="quiz-group">Your ears</h2>
            <p className="hint">How often you named each interval right, over all your rounds.</p>
            <ul className="interval-stats">
              {tried.map((i) => {
                const t = stats[i.semis]
                const pct = Math.round((t.ok / t.n) * 100)
                return (
                  <li key={i.semis}>
                    <span className="interval-stat-name">{i.name}</span>
                    <span className="interval-bar" aria-hidden="true">
                      <i style={{ width: `${pct}%` }} className={pct >= 80 ? 'good' : pct < 50 ? 'weak' : ''} />
                    </span>
                    <span className="interval-stat-pct">
                      {pct}% <small>of {t.n}</small>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <section>
          <h2 className="quiz-group">Songs to remember them by</h2>
          <p className="hint">Hang each interval on a tune you know: hum its first two notes and compare. Tap to hear it.</p>
          <ul className="interval-songs">
            {INTERVALS.map((i) => (
              <li key={i.semis}>
                <div className="interval-song-head">
                  <strong>{i.name}</strong>
                  <span className="interval-feel">{i.feel}</span>
                </div>
                <div className="interval-song-row">
                  <button className="ghost" onClick={() => playPair(52, 52 + i.semis, false)} aria-label={`Hear a ${i.name} going up`}>
                    ▲ Up
                  </button>
                  <span>{i.up}</span>
                </div>
                {i.down && (
                  <div className="interval-song-row">
                    <button className="ghost" onClick={() => playPair(52 + i.semis, 52, false)} aria-label={`Hear a ${i.name} going down`}>
                      ▼ Down
                    </button>
                    <span>{i.down}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    )
  }

  const title = round.level === null ? 'Your own mix' : `Level ${round.level + 1} · ${LEVELS[round.level].title}`

  if (phase === 'summary') {
    const right = round.results.filter((r) => r.ok).length
    const got = starsFor(right)
    const missed = [...new Set(round.results.filter((r) => !r.ok).map((r) => r.semis))]
    const canNext = round.level !== null && round.level + 1 < LEVELS.length && got >= 1
    return (
      <div className={`quiz-summary${got >= 1 ? ' passed' : ''}`}>
        <p className="eyebrow">
          {title} · {DIFFICULTY_LABELS[difficulty]}
        </p>
        {round.level !== null && <Stars n={got} />}
        <div className="quiz-score">
          {right}/{ROUND}
        </div>
        <p className="complete-line">
          {got === 3 ? 'Perfect ears!' : got >= 1 ? 'Star earned.' : `Get 8 right for a star. You had ${right}.`}
        </p>
        <div className="complete-stats">
          <div>
            <strong>{Math.round((right / ROUND) * 100)}%</strong>
            <span>right</span>
          </div>
          <div>
            <strong>{round.best}</strong>
            <span>best run</span>
          </div>
        </div>
        {missed.length > 0 && (
          <div className="game-review">
            <p className="eyebrow">To work on</p>
            <div className="interval-review">
              {missed.map((s) => {
                const i = intervalInfo(s)
                return (
                  <button key={s} className="ghost" onClick={() => playPair(52, 52 + s, false)}>
                    <strong>{i.name}</strong> <span>like {i.up}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <div className="complete-actions">
          {canNext && (
            <button className="primary" onClick={() => void begin((round.level ?? 0) + 1)}>
              Next level
            </button>
          )}
          <button className={canNext ? 'ghost' : 'primary'} onClick={() => void begin(round.level)}>
            Again
          </button>
          <button className="ghost" onClick={quit}>
            All levels
          </button>
        </div>
      </div>
    )
  }

  const info = intervalInfo(q.semis)
  const [first, second] = notesOf(q)
  const shape = neckShape(Math.min(first, second), Math.max(first, second), tuning)
  const firstSpot = shape ? (first < second ? shape[0] : shape[1]) : null
  const secondSpot = shape ? (first < second ? shape[1] : shape[0]) : null
  const answered = phase === 'answered'
  const lastOk = answered && round.results[round.results.length - 1]?.ok
  const dots: FretNote[] = []
  const marks: FretMark[] = []
  if (round.mode === 'play' && firstSpot) {
    dots.push(spotNote(firstSpot, 'from'))
    if (!answered) marks.push({ key: 'ring', string: firstSpot.string, fret: firstSpot.fret, result: 'waiting' })
  }
  if (answered && firstSpot && secondSpot) {
    if (round.mode === 'name') dots.push(spotNote(firstSpot, 'from'))
    dots.push(spotNote(secondSpot, 'to'))
    marks.push({ key: 'to', string: secondSpot.string, fret: secondSpot.fret, result: lastOk ? 'hit' : 'miss' })
  }
  const maxFret = Math.max(5, Math.min(12, Math.max(firstSpot?.fret ?? 0, secondSpot?.fret ?? 0) + 1))
  const replay = () => (round.mode === 'play' ? hearStart(q) : hear(q))

  return (
    <div className="game-play intervals-play">
      <div className="game-bar">
        <span className="quiz-round-title">
          {title}
          <span className="game-level"> · {DIFFICULTY_LABELS[difficulty]}</span>
        </span>
        <span className="game-score">
          {Math.min(round.results.length + (answered ? 0 : 1), ROUND)}/{ROUND}
        </span>
        {round.streak >= 3 && (
          <span className="quiz-pill hot">
            <Flame /> {round.streak}
          </span>
        )}
        <button className="ghost game-quit" onClick={quit}>
          Stop
        </button>
      </div>
      <div className="quiz-timer">
        <div className="quiz-timer-fill static" style={{ width: `${(round.results.length / ROUND) * 100}%` }} />
      </div>

      <div className="game-prompt">
        {round.mode === 'name' ? (
          <div className="quiz-prompt">{answered ? info.name : `Which interval? ${q.direction === 'together' ? 'Both notes at once.' : `Going ${dirWord(q.direction)}.`}`}</div>
        ) : (
          <div className="quiz-prompt">
            {info.name} {q.direction === 'down' ? 'down' : 'up'} from {pitchClassName(first)}
          </div>
        )}
        <div className="game-sub">
          {answered
            ? lastOk
              ? `Right. ${q.direction === 'down' && info.down ? `Like ${info.down}.` : `Like ${info.up}.`}`
              : round.mode === 'name'
                ? `You picked ${picked === null ? 'nothing' : intervalInfo(picked).name}. ${q.direction === 'down' && info.down ? `Think ${info.down}.` : `Think ${info.up}.`}`
                : `The note was ${pitchClassName(second)}. ${info.feel}.`
            : round.mode === 'play'
              ? heard !== null
                ? `Heard ${pitchClassName(heard)}. Any octave counts.`
                : `Play ${pitchClassName(first)} first if you like, then find the ${info.short}.`
              : 'Space plays it again.'}
        </div>
      </div>

      <div className="intervals-actions">
        <button className="ghost" onClick={replay}>
          ▶ Hear again
        </button>
        {answered && !lastOk && round.mode === 'name' && picked !== null && (
          <>
            <button className="ghost" onClick={() => playPair(first, first + (q.direction === 'down' ? -picked : picked), q.direction === 'together')}>
              ▶ Yours ({intervalInfo(picked).short})
            </button>
            <button className="ghost" onClick={() => hear(q)}>
              ▶ Right one ({info.short})
            </button>
          </>
        )}
        {!answered && round.mode === 'play' && (
          <button className="ghost" onClick={() => answer(false, null)}>
            Show me
          </button>
        )}
        {answered && (
          <button className="primary" onClick={() => next()}>
            {round.results.length >= ROUND ? 'See results' : 'Next'}
          </button>
        )}
      </div>

      {round.mode === 'name' && (
        <div className="interval-pad" role="group" aria-label="Intervals">
          {round.semis.map((s) => {
            const i = intervalInfo(s)
            const cls = answered && s === q.semis ? 'name-key right' : answered && s === picked ? 'name-key wrong' : 'name-key'
            return (
              <button key={s} className={cls} disabled={answered} onClick={() => answer(s === q.semis, s)}>
                <strong>{i.short}</strong>
                <span>{i.name}</span>
              </button>
            )
          })}
        </div>
      )}

      {(answered || round.mode === 'play') && (
        <div className="intervals-neck">
          {answered && <p className="hint">On the neck: one way to play it.</p>}
          <Fretboard
            notes={dots}
            ghosts={[]}
            tuning={tuning}
            capo={0}
            maxFret={maxFret}
            showPickZone={false}
            marks={marks}
            options={{ ...view, labelMode: 'note', showGhosts: false }}
          />
        </div>
      )}
    </div>
  )
}
