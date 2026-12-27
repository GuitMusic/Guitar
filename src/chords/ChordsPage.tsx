import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { audioNow, playToneAt } from '../audio/pitch'
import { useFretboardView } from '../components/fretboardView'
import { Icon } from '../components/PlayerBar'
import { markActive } from '../progress/activity'
import { strum } from '../theory/neck'
import { ChordDiagram } from '../tunings/ChordDiagram'
import { keyName } from '../theory/theory'
import {
  ALL_CHORDS,
  chordById,
  chordTones,
  FORMULA,
  fretSteps,
  keysOf,
  loadLearned,
  PROGRESSIONS,
  saveLearned,
  setTheoryPrefs,
  shapeMidis,
  STAGES,
  type ChordProgression,
  type LearnChord,
} from './chords'

type Tab = 'learn' | 'progressions'

/** Set by the Theory page to open one chord's card when Chords opens. */
export const OPEN_CHORD_KEY = 'chords-open'

const pendingChord = () => {
  try {
    return localStorage.getItem(OPEN_CHORD_KEY)
  } catch {
    return null
  }
}
function takeOpenChord(): LearnChord | null {
  const id = pendingChord()
  if (!id) return null
  try {
    localStorage.removeItem(OPEN_CHORD_KEY)
  } catch {
    // opens again next time, which is harmless
  }
  return chordById(id) ?? null
}

const TEMPOS = [
  [60, 'Slow'],
  [80, 'Medium'],
  [100, 'Fast'],
] as const

/** Chord diagrams in the order to learn them, how to fret each, the theory behind it, and progressions to play. */
export function ChordsPage({ onGo }: { onGo: (page: 'theory' | 'jam') => void }) {
  const { leftHanded } = useFretboardView()
  const [tab, setTabState] = useState<Tab>(() => (pendingChord() ? 'learn' : localStorage.getItem('chords-tab') === 'progressions' ? 'progressions' : 'learn'))
  const setTab = (t: Tab) => {
    setTabState(t)
    try {
      localStorage.setItem('chords-tab', t)
    } catch {
      // not remembered
    }
  }
  const [learned, setLearnedState] = useState<string[]>(loadLearned)
  const toggleLearned = (id: string) => {
    const next = learned.includes(id) ? learned.filter((l) => l !== id) : [...learned, id]
    setLearnedState(next)
    saveLearned(next)
    markActive('theory')
  }
  // The Theory page can ask for one chord's card to open
  const [open, setOpen] = useState<LearnChord | null>(takeOpenChord)

  const next = ALL_CHORDS.find((c) => !learned.includes(c.id))
  const nextStage = next ? STAGES.findIndex((s) => s.chords.includes(next)) : -1
  const goTheory = (p: Parameters<typeof setTheoryPrefs>[0]) => {
    setTheoryPrefs(p)
    setOpen(null)
    onGo('theory')
  }

  return (
    <div className="chords-page">
      <div className="theory-head">
        <h1>Chords</h1>
        <p className="hint">Every chord drawn as you see your own neck, in the order to learn them, with how to fret it and the theory behind it. Then put them together in the progressions songs are made of.</p>
      </div>
      <div className="segmented quiz-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'learn'} className={tab === 'learn' ? 'active' : ''} onClick={() => setTab('learn')}>
          Learn chords
        </button>
        <button role="tab" aria-selected={tab === 'progressions'} className={tab === 'progressions' ? 'active' : ''} onClick={() => setTab('progressions')}>
          Progressions
        </button>
      </div>

      {tab === 'learn' && (
        <>
          {next ? (
            <section className="tn-card ch-next">
              <div className="ch-next-text">
                <span className="ch-eyebrow">
                  Next to learn · stage {nextStage + 1} of {STAGES.length}
                </span>
                <h2>{next.name}</h2>
                <p>{next.why}</p>
                <div className="row">
                  <button className="primary" onClick={() => setOpen(next)}>
                    How to play it
                  </button>
                  <button onClick={() => strum(shapeMidis(next))}>
                    <Icon name="play" size={16} /> Hear it
                  </button>
                </div>
              </div>
              <button className="ch-next-diagram" onClick={() => setOpen(next)} aria-label={`Open ${next.name}`}>
                <ChordDiagram chord={next} leftHanded={leftHanded} className="big" />
              </button>
            </section>
          ) : (
            <section className="tn-card ch-next">
              <div className="ch-next-text">
                <span className="ch-eyebrow">All {ALL_CHORDS.length} learned</span>
                <h2>You know every chord here</h2>
                <p>Keep them fresh with the progressions, or move the barre shapes to new frets.</p>
                <button className="primary" onClick={() => setTab('progressions')}>
                  Play progressions
                </button>
              </div>
            </section>
          )}
          <p className="hint ch-legend">
            Numbers are fingers: 1 index, 2 middle, 3 ring, 4 little, T thumb. ○ open string, × don’t play it. Drawn {leftHanded ? 'for the left hand: low string on the right' : 'for the right hand: low string on the left'}, the way your guitar looks when you face it.
          </p>
          {STAGES.map((s, si) => {
            const done = s.chords.filter((c) => learned.includes(c.id)).length
            return (
              <section key={s.id} className="tn-card ch-stage">
                <div className="ch-stage-head">
                  <span className="ch-stage-num">{si + 1}</span>
                  <div>
                    <h2>{s.title}</h2>
                    <p className="hint">{s.about}</p>
                  </div>
                  <span className={done === s.chords.length ? 'ch-stage-count done' : 'ch-stage-count'}>
                    {done}/{s.chords.length}
                  </span>
                </div>
                <ol className="tn-chords ch-grid">
                  {s.chords.map((c, ci) => (
                    <li key={c.id}>
                      <button className={`tn-chord${learned.includes(c.id) ? ' learned' : ''}${c === next ? ' is-next' : ''}`} onClick={() => { setOpen(c); strum(shapeMidis(c)) }}>
                        <span className="ch-order">{ci + 1}</span>
                        {learned.includes(c.id) && <span className="ch-check" aria-label="learned">✓</span>}
                        <strong>{c.name}</strong>
                        <ChordDiagram chord={c} leftHanded={leftHanded} />
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )
          })}
        </>
      )}

      {tab === 'progressions' && (
        <>
          {(['Popular', 'Blues'] as const).map((g) => (
            <section key={g} className="ch-prog-group">
              <h2 className="ch-group-title">{g === 'Popular' ? 'Popular progressions' : 'Blues progressions'}</h2>
              {g === 'Blues' && (
                <p className="hint">
                  The blues uses three 7th chords, I7, IV7 and V7, and a shuffle feel: long-short, long-short. Every chord is a dominant 7th, so nothing ever fully settles. That restless sound is the blues.
                </p>
              )}
              {PROGRESSIONS.filter((p) => p.group === g).map((p) => (
                <ProgressionCard key={p.id} p={p} leftHanded={leftHanded} onChord={setOpen} goTheory={goTheory} onJam={() => onGo('jam')} />
              ))}
            </section>
          ))}
        </>
      )}

      {open && (
        <ChordSheet
          chord={open}
          leftHanded={leftHanded}
          learned={learned.includes(open.id)}
          onLearned={() => toggleLearned(open.id)}
          onClose={() => setOpen(null)}
          goTheory={goTheory}
        />
      )}
    </div>
  )
}

function ChordSheet({
  chord,
  leftHanded,
  learned,
  onLearned,
  onClose,
  goTheory,
}: {
  chord: LearnChord
  leftHanded: boolean
  learned: boolean
  onLearned: () => void
  onClose: () => void
  goTheory: (p: Parameters<typeof setTheoryPrefs>[0]) => void
}) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  const tones = chordTones(chord)
  const keys = keysOf(chord).slice(0, 4)
  const home = keys[0]
  const triadOnly = chord.kind === 'maj' || chord.kind === 'min'
  const midis = shapeMidis(chord)
  const arpeggio = () => {
    const t = audioNow() + 0.05
    midis.forEach((m, i) => playToneAt(m, t + i * 0.28, 1.4, 0.4))
  }
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div ref={panel} className="sheet ch-sheet" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id={id}>{chord.name}</h2>
          <button className="sheet-done" onClick={onClose}>
            Done
          </button>
        </div>
        <div className="sheet-body ch-sheet-body">
          <div className="ch-sheet-top">
            <ChordDiagram chord={chord} leftHanded={leftHanded} className="big" />
            <div className="ch-sheet-side">
              <p className="ch-why">{chord.why}</p>
              <div className="row">
                <button className="primary" onClick={() => strum(midis)}>
                  <Icon name="play" size={16} /> Strum
                </button>
                <button onClick={arpeggio}>One by one</button>
              </div>
              <button className={learned ? 'ch-learned on' : 'ch-learned'} aria-pressed={learned} onClick={onLearned}>
                {learned ? '✓ Learned' : 'Mark as learned'}
              </button>
            </div>
          </div>

          <h3 className="ch-h3">How to fret it</h3>
          <ol className="ch-steps">
            {fretSteps(chord).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {chord.tip && <p className="ch-tip">{chord.tip}</p>}

          <h3 className="ch-h3">The theory</h3>
          <div className="ch-tones">
            {tones.map((t) => (
              <span key={t.name} className={t.degree === 'R' ? 'ch-tone root' : 'ch-tone'}>
                <strong>{t.name}</strong>
                <small>{t.degree}</small>
              </span>
            ))}
          </div>
          <p className="hint">{FORMULA[chord.kind]}</p>
          {keys.length > 0 && (
            <>
              <p className="ch-subhead">Where it lives</p>
              <div className="ch-keys">
                {keys.map((k) => (
                  <button key={`${k.keyLabel}${k.degree}`} className="ch-key" onClick={() => goTheory({ tab: 'chords', tonic: k.key.tonic, mode: k.key.mode, chord: k.degree })}>
                    <strong>{k.roman}</strong>
                    <span>in {k.keyLabel}</span>
                  </button>
                ))}
              </div>
              <p className="hint">Tap a key to see all its chords and progressions in Theory.</p>
            </>
          )}
          {home && (
            <div className="row ch-theory-links">
              <button onClick={() => goTheory({ tab: 'triads', tonic: home.key.tonic, mode: home.key.mode, chord: home.degree })}>
                {triadOnly ? `${chord.name} triads up the neck` : 'Its triad up the neck'}
              </button>
              <button onClick={() => goTheory({ tab: 'scale', tonic: home.key.tonic, mode: home.key.mode })}>{keyName(home.key)} scale</button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** A progression: the chord boxes, a bar strip that lights up as it plays, and links to the theory. */
function ProgressionCard({
  p,
  leftHanded,
  onChord,
  goTheory,
  onJam,
}: {
  p: ChordProgression
  leftHanded: boolean
  onChord: (c: LearnChord) => void
  goTheory: (x: Parameters<typeof setTheoryPrefs>[0]) => void
  onJam: () => void
}) {
  const [bpm, setBpm] = useState(80)
  const [bar, setBar] = useState(-1)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  const unique = [...new Set(p.bars)].map((id) => chordById(id)!)

  const play = () => {
    if (stop.current) return stop.current()
    markActive('theory')
    const beat = 60 / bpm
    let start = audioNow() + 0.1
    let next = 0
    let timer = 0
    let raf = 0
    // Schedules a bar a little ahead of time, so the audio never waits on the page
    const schedule = () => {
      while (start + next * 4 * beat < audioNow() + 0.6) {
        const ch = chordById(p.bars[next % p.bars.length])!
        const t0 = start + next * 4 * beat
        const notes = shapeMidis(ch)
        for (let b = 0; b < 4; b++) {
          const hits = p.shuffle ? [0, 2 / 3] : [0]
          hits.forEach((h, hi) => {
            const t = t0 + (b + h) * beat
            // the bass on beats 1 and 3, the top of the chord in between
            const part = hi === 0 && b % 2 === 0 ? notes : notes.slice(-4)
            const vol = b === 0 && hi === 0 ? 0.34 : hi === 0 ? 0.24 : 0.16
            part.forEach((m, j) => playToneAt(m, t + j * 0.012, beat * 1.6, vol))
          })
        }
        next++
      }
      timer = window.setTimeout(schedule, 150)
    }
    const tick = () => {
      const pos = Math.floor((audioNow() - start) / (4 * beat))
      setBar(pos < 0 ? 0 : pos % p.bars.length)
      raf = requestAnimationFrame(tick)
    }
    schedule()
    tick()
    stop.current = () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      stop.current = null
      start = 0
      setBar(-1)
    }
  }
  const playing = bar >= 0
  const current = playing ? chordById(p.bars[bar]) : null

  return (
    <article className={`tn-card ch-prog${playing ? ' playing' : ''}`}>
      <div className="ch-prog-head">
        <div>
          <h3>{p.name}</h3>
          <span className="ch-roman">
            {p.roman} · {keyName(p.key)}
          </span>
        </div>
      </div>
      <p className="hint">{p.about}</p>
      <ol className={`ch-bars${p.bars.length > 4 ? ' many' : ''}`} aria-label="Bars">
        {p.bars.map((id, i) => (
          <li key={i} className={bar === i ? 'now' : ''}>
            <button onClick={() => onChord(chordById(id)!)}>{chordById(id)!.name}</button>
          </li>
        ))}
      </ol>
      <ul className="ch-prog-shapes">
        {unique.map((c) => (
          <li key={c.id}>
            <button className={`tn-chord${current?.id === c.id ? ' is-next' : ''}`} onClick={() => onChord(c)}>
              <strong>{c.name}</strong>
              <ChordDiagram chord={c} leftHanded={leftHanded} />
            </button>
          </li>
        ))}
      </ul>
      <div className="row ch-prog-controls">
        <button className="primary" onClick={play}>
          <Icon name={playing ? 'pause' : 'play'} size={16} /> {playing ? 'Stop' : 'Play along'}
        </button>
        <div className="segmented" role="radiogroup" aria-label="Tempo">
          {TEMPOS.map(([v, label]) => (
            <button key={v} role="radio" aria-checked={bpm === v} className={bpm === v ? 'active' : ''} disabled={playing} onClick={() => setBpm(v)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="row ch-theory-links">
        {p.theory ? (
          <button onClick={() => goTheory({ tab: 'chords', tonic: p.key.tonic, mode: p.key.mode, progression: p.theory, chord: 1 })}>Why it works: chords in {keyName(p.key)}</button>
        ) : (
          <button onClick={() => goTheory({ tab: 'chords', tonic: p.key.tonic, mode: p.key.mode, chord: 1 })}>Chords in {keyName(p.key)}</button>
        )}
        {p.group === 'Blues' && <button onClick={onJam}>Solo over it: pentatonic jam</button>}
      </div>
    </article>
  )
}
