import { useEffect, useRef, useState } from 'react'
import { audioNow, playToneAt } from '../audio/pitch'
import { drum } from '../jam/band'
import { useFretboardView } from '../components/fretboardView'
import { Icon } from '../components/PlayerBar'
import { SongCover } from '../components/SongCover'
import { markActive } from '../progress/activity'
import { ChordDiagram } from '../tunings/ChordDiagram'
import {
  barChords,
  COVERS,
  coverById,
  FAVS_KEY,
  noteMidi,
  PATTERNS,
  recordLinks,
  setCoverOpen,
  SHAPES,
  songShapes,
  stepNotes,
  TUNING_LABEL,
  type CoverSong,
  type Pattern,
  type Section,
} from './covers'

const LEVEL = { 2: 'Easy', 3: 'Intermediate', 4: 'Intermediate+' } as const
const SPEEDS: [number, string][] = [
  [0.6, 'Slow'],
  [0.8, 'Practice'],
  [1, 'Record'],
]
const STRING_NAMES = ['e', 'B', 'G', 'D', 'A', 'E']

/** A song as the cover art expects it: the art only needs a stable id. */
const coverSong = (c: CoverSong) => ({ id: `cover-${c.id}`, title: c.title, format: 'tex' as const, data: '', builtIn: false })

function savedId(): string {
  try {
    const id = localStorage.getItem(FAVS_KEY)
    return id && coverById(id) ? id : COVERS[0].id
  } catch {
    return COVERS[0].id
  }
}

interface Pos {
  section: number
  bar: number
  step: number
}

/** Chords and an original fingerstyle pattern for rock and modern songs, to play along with the record. */
export function CoversPage() {
  const { leftHanded } = useFretboardView()
  const [id, setIdState] = useState(savedId)
  const setId = (next: string) => {
    stop()
    setIdState(next)
    setCoverOpen(next)
  }
  const song = coverById(id) ?? COVERS[0]
  const [speed, setSpeed] = useState(0.8)
  const [click, setClick] = useState(false)
  const [pos, setPos] = useState<Pos | null>(null)
  const [playing, setPlaying] = useState<number | 'all' | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const stop = () => {
    stopRef.current?.()
    stopRef.current = null
    setPlaying(null)
    setPos(null)
  }
  useEffect(() => () => stopRef.current?.(), [])

  const strumShape = (shapeId: string) => {
    const ch = SHAPES[shapeId]
    const t = audioNow() + 0.03
    ch.frets.forEach((f, i) => f !== null && playToneAt(noteMidi(song, 6 - i, f), t + i * 0.03, 1.8, 0.32))
  }

  /** Plays one section on a loop, or the whole song through and around again. */
  const play = (which: number | 'all') => {
    if (playing === which) return stop()
    stop()
    markActive('theory')
    // Every bar of the run, with its section, in play order
    const plan: { section: number; bar: number }[] = []
    const secs = which === 'all' ? song.sections.map((_, i) => i) : [which]
    for (const si of secs) {
      const s = song.sections[si]
      for (let r = 0; r < (which === 'all' ? s.repeat : 1); r++) s.bars.forEach((_, bi) => plan.push({ section: si, bar: bi }))
    }
    const meter = PATTERNS[song.sections[secs[0]].pattern].meter
    const beat = 60 / (song.bpm * speed)
    const stepLen = meter === 6 ? beat / 3 : beat / 2
    const barLen = stepLen * (meter === 6 ? 6 : 8)
    const start = audioNow() + 0.15 + (click ? barLen : 0)
    const countIn = click ? start - barLen : start
    if (click) for (let b = 0; b < (meter === 6 ? 2 : 4); b++) drum('stick', countIn + b * (meter === 6 ? beat : beat), b === 0 ? 1.2 : 0.9)
    let scheduled = 0
    let timer = 0
    let raf = 0
    const schedule = () => {
      while (start + scheduled * barLen < audioNow() + 0.7) {
        const { section, bar } = plan[scheduled % plan.length]
        const sec = song.sections[section]
        const pattern = PATTERNS[sec.pattern]
        const chords = barChords(sec.bars[bar])
        const t0 = start + scheduled * barLen
        pattern.steps.forEach((slots, si) => {
          const ch = SHAPES[chords[Math.min(chords.length - 1, Math.floor((si / pattern.steps.length) * chords.length))]]
          const t = t0 + si * stepLen
          stepNotes(ch, slots).forEach((n, k) => playToneAt(noteMidi(song, n.string, n.fret), t + k * 0.006, stepLen * 4, n.finger === 'p' ? 0.42 : 0.28))
          if (click && si % (meter === 6 ? 3 : 2) === 0) drum('stick', t, si === 0 ? 0.7 : 0.4)
        })
        scheduled++
      }
      timer = window.setTimeout(schedule, 120)
    }
    const tick = () => {
      const elapsed = audioNow() - start
      if (elapsed >= 0) {
        const n = Math.floor(elapsed / barLen)
        const { section, bar } = plan[n % plan.length]
        const steps = PATTERNS[song.sections[section].pattern].steps.length
        setPos({ section, bar, step: Math.floor(((elapsed % barLen) / barLen) * steps) })
      }
      raf = requestAnimationFrame(tick)
    }
    schedule()
    tick()
    setPlaying(which)
    stopRef.current = () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }

  const links = recordLinks(song)
  const facts = [song.key, TUNING_LABEL[song.tuning], song.capo ? `Capo ${song.capo}` : 'No capo', `About ${song.bpm} bpm`, LEVEL[song.level]]

  return (
    <div className="chords-page covers-page">
      <div className="theory-head">
        <h1>Rock songs</h1>
        <p className="hint">The chords of each section and a fingerstyle pattern that suits them. Learn it here slowly, then play along with the record. No lyrics or tabs of the recording: for the riffs and melody, import a tab you have.</p>
      </div>

      <ul className="cv-picker" aria-label="Songs">
        {COVERS.map((c) => (
          <li key={c.id}>
            <button className={c.id === song.id ? 'active' : ''} aria-pressed={c.id === song.id} onClick={() => setId(c.id)}>
              <span className="cv-art">
                <SongCover song={coverSong(c)} square dots={false} />
              </span>
              <strong>{c.title}</strong>
              <small>{c.artist}</small>
            </button>
          </li>
        ))}
      </ul>

      <section className="tn-card cv-head">
        <div className="cv-head-art">
          <SongCover song={coverSong(song)} square />
        </div>
        <div className="cv-head-text">
          <span className="ch-eyebrow">
            {song.artist} · {song.year}
          </span>
          <h2>{song.title}</h2>
          <div className="cv-facts">
            {facts.map((f) => (
              <span key={f} className="cv-fact">
                {f}
              </span>
            ))}
          </div>
          <p>{song.about}</p>
          {song.tuningNote && <p className="hint">{song.tuningNote}</p>}
          <div className="row cv-links">
            <a className="button" href={links.youtube} target="_blank" rel="noreferrer">
              Find it on YouTube
            </a>
            <a className="button" href={links.spotify} target="_blank" rel="noreferrer">
              Find it on Spotify
            </a>
          </div>
        </div>
      </section>

      <section className="tn-card">
        <h3 className="cv-title">The chords</h3>
        <p className="hint">Tap one to hear it{song.capo ? ` with the capo at fret ${song.capo}` : ''}{song.tuning === 'half-down' ? ', tuned a half step down' : ''}.</p>
        <ul className="ch-prog-shapes">
          {songShapes(song).map((sid) => {
            const now = pos ? barChords(song.sections[pos.section].bars[pos.bar]).includes(sid) : false
            return (
              <li key={sid}>
                <button className={`tn-chord${now ? ' is-next' : ''}`} onClick={() => strumShape(sid)} title={SHAPES[sid].tip}>
                  <strong>{SHAPES[sid].name}</strong>
                  <ChordDiagram chord={SHAPES[sid]} leftHanded={leftHanded} />
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="row cv-controls">
        <button className="primary" onClick={() => play('all')}>
          <Icon name={playing === 'all' ? 'pause' : 'play'} size={16} /> {playing === 'all' ? 'Stop' : 'Play the whole song'}
        </button>
        <div className="segmented" role="radiogroup" aria-label="Speed">
          {SPEEDS.map(([v, label]) => (
            <button key={v} role="radio" aria-checked={speed === v} className={speed === v ? 'active' : ''} disabled={playing !== null} onClick={() => setSpeed(v)}>
              {label}
            </button>
          ))}
        </div>
        <label className="cv-click">
          <input type="checkbox" checked={click} disabled={playing !== null} onChange={(e) => setClick(e.target.checked)} /> Click
        </label>
      </div>

      {song.sections.map((s, si) => (
        <SectionCard
          key={`${song.id}-${si}`}
          section={s}
          playing={playing === si || (playing === 'all' && pos?.section === si)}
          pos={pos?.section === si ? pos : null}
          onPlay={() => play(si)}
          looping={playing === si}
          onChord={strumShape}
        />
      ))}

      <section className="tn-card">
        <h3 className="cv-title">Tips</h3>
        <ul className="cv-tips">
          {song.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="hint">Chords were checked against public chord charts, which don’t always agree. If something sounds off against the record, trust your ears.</p>
      </section>
    </div>
  )
}

function SectionCard({ section, playing, pos, onPlay, looping, onChord }: { section: Section; playing: boolean; pos: Pos | null; onPlay: () => void; looping: boolean; onChord: (id: string) => void }) {
  const pattern = PATTERNS[section.pattern]
  const [shown, setShown] = useState(0)
  const bar = pos ? pos.bar : shown
  const chords = barChords(section.bars[bar])
  const chordAt = (step: number) => chords[Math.min(chords.length - 1, Math.floor((step / pattern.steps.length) * chords.length))]
  return (
    <article className={`tn-card ch-prog cv-section${playing ? ' playing' : ''}`}>
      <div className="ch-prog-head">
        <div>
          <h3>{section.name}</h3>
          <span className="ch-roman">
            {section.bars.length} bars{section.repeat > 1 ? ` × ${section.repeat}` : ''} · {pattern.name}
          </span>
        </div>
        <button className={looping ? 'primary' : ''} onClick={onPlay}>
          <Icon name={looping ? 'pause' : 'play'} size={16} /> {looping ? 'Stop' : 'Loop it'}
        </button>
      </div>
      <ol className={`ch-bars${section.bars.length > 4 ? ' many' : ''}`} aria-label="Bars">
        {section.bars.map((b, i) => (
          <li key={i} className={(pos ? pos.bar === i : shown === i) ? 'now' : ''}>
            <button
              onClick={() => {
                setShown(i)
                barChords(b).forEach((c, k) => window.setTimeout(() => onChord(c), k * 500))
              }}
            >
              {barChords(b)
                .map((c) => SHAPES[c].name)
                .join(' · ')}
            </button>
          </li>
        ))}
      </ol>
      <PatternTab pattern={pattern} chordAt={chordAt} step={pos ? pos.step : -1} />
      <p className="hint">{pattern.about}</p>
    </article>
  )
}

/** The pattern written out as tab on the chord of the bar, with the picking finger under each step. */
function PatternTab({ pattern, chordAt, step }: { pattern: Pattern; chordAt: (step: number) => string; step: number }) {
  const cols = pattern.steps.map((slots, i) => {
    const ch = SHAPES[chordAt(i)]
    return { ch: chordAt(i), notes: stepNotes(ch, slots) }
  })
  const counts = pattern.meter === 6 ? ['1', '2', '3', '4', '5', '6'] : ['1', '&', '2', '&', '3', '&', '4', '&']
  const label = [...new Set(cols.map((c) => SHAPES[c.ch].name))].join(' then ')
  return (
    <div className="cv-tab" role="img" aria-label={`${pattern.name} on ${label}`}>
      <div className="cv-tab-chord">On {label}</div>
      <div className="cv-tab-grid" style={{ gridTemplateColumns: `1.6em repeat(${cols.length}, minmax(0, 1fr))` }}>
        <span className="cv-tab-lbl" />
        {counts.map((c, i) => (
          <span key={`c${i}`} className={`cv-tab-count${step === i ? ' now' : ''}`}>
            {c}
          </span>
        ))}
        {STRING_NAMES.map((name, r) => (
          <Row key={name} name={name} cells={cols.map((c) => c.notes.find((n) => n.string === r + 1)?.fret)} step={step} />
        ))}
        <span className="cv-tab-lbl" />
        {cols.map((c, i) => (
          <span key={`f${i}`} className={`cv-tab-finger${step === i ? ' now' : ''}`}>
            {[...new Set(c.notes.map((n) => n.finger))].join('+')}
          </span>
        ))}
      </div>
    </div>
  )
}

function Row({ name, cells, step }: { name: string; cells: (number | undefined)[]; step: number }) {
  return (
    <>
      <span className="cv-tab-lbl">{name}</span>
      {cells.map((f, i) => (
        <span key={i} className={`cv-tab-cell${step === i ? ' now' : ''}`}>
          {f !== undefined && <b>{f}</b>}
        </span>
      ))}
    </>
  )
}
