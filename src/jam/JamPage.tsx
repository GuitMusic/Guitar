import { useEffect, useRef, useState } from 'react'
import { audioNow, leadInto, listenForPitch, micErrorMessage, playToneAt, warmPluck } from '../audio/pitch'
import { sharedAudioContext } from '../audio/unlock'
import { movesAt, plucksFor, type SoloEvent } from '../solo/lessons'
import { Fretboard, type FretMark } from '../components/Fretboard'
import { useFretboardView } from '../components/fretboardView'
import { NeckScroll } from '../components/NeckScroll'
import { STANDARD_TUNING } from '../music/notes'
import type { FretNote } from '../music/types'
import { NoteEvents } from '../quiz/quiz'
import { dot } from '../theory/neck'
import { spotsOf } from '../theory/theory'
import { swingAt, useBand } from './band'
import {
  chordName,
  climbTempo,
  chordPcs,
  DEGREE_LABELS,
  GROOVES,
  LICKS,
  lickNotes,
  matchedNotes,
  NOTE_NAMES,
  pentBoxes,
  pentDegree,
  pentScale,
  starterNotes,
  upAndDown,
  type BoxNote,
  type PlacedNote,
  type PentMode,
} from './pentatonic'

type Labels = 'fingers' | 'notes' | 'degrees'

interface Prefs {
  step: number
  tonic: number
  mode: PentMode
  groove: string
  bpm: number
  drums: boolean
  labels: Labels
  box: number
  lick: string
  done: number[]
  /** Speed trainer: off, five faster every 8 bars, or five faster each time you nail a Copy me lick. */
  climb: 'off' | 'bars' | 'nail'
  /** The tempo the speed trainer stops at. */
  goal: number
  /** Copy me: hear the lick without seeing it, then see it in the last bar of your turn. */
  earsOnly: boolean
  /** Copy me: move on to the next lick once you have played one back note for note. */
  autoNext: boolean
}

const DEFAULTS: Prefs = { step: 0, tonic: 9, mode: 'minor', groove: 'vamp', bpm: 80, drums: true, labels: 'fingers', box: 0, lick: 'home', done: [], climb: 'off', goal: 110, earsOnly: false, autoNext: true }
const PREFS_KEY = 'jam-prefs'

function loadPrefs(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

const STEPS = [
  { title: 'Learn the shape', short: 'Shape' },
  { title: 'Jam with four notes', short: '4 notes' },
  { title: 'Jam with the whole box', short: 'Box' },
  { title: 'Copy me', short: 'Copy' },
  { title: 'Move up the neck', short: 'Neck' },
]

const TIPS: string[][] = [
  [
    'Two notes on each string. The numbers on the dots are your fingers: 1 and 4 where the notes are 3 frets apart, 1 and 3 where they are 2 apart.',
    'Pink dots are the root, the home note of the key.',
    'Tap Show me, then play it yourself, slowly, up and back down. Say the finger numbers out loud.',
  ],
  [
    'Start the band and play only these four notes. That is enough to make music.',
    'Try one note per beat, then long notes, then repeat a tiny idea of two or three notes.',
    'When you want to sound finished, end on the pink root.',
  ],
  [
    'Now all twelve notes of the box. None of them sounds wrong over this band.',
    'Orange dots belong to the chord playing right now: landing on one when the chord changes sounds great.',
    'Leave gaps. A few notes and some silence beat a stream of notes.',
  ],
  [
    'The band plays on. For two bars you hear a short phrase and see it on the neck, then you get two bars to play it back.',
    'Turn on Listen to me and the app marks each note you got right. Nail one note for note and the next lick comes up.',
    'Ears only trains your ear: you hear the lick without seeing it, and the last bar of your turn shows you where it was.',
    'Set Speed up to "When I nail a Copy me lick" and the band gets 5 BPM faster each time you get one right, up to your goal.',
  ],
  [
    'The same five notes repeat all the way up the neck, in five boxes. Each box shares notes with the next one.',
    'Jam in one box, then slide up one string into the next box and keep going.',
    'The faint dots show the scale outside your box, so you can see where to go.',
  ],
]

/** A placed lick as lead-guitar notes: legato only where it stays on one string. */
function lickEvents(notes: PlacedNote[], shuffle: boolean): SoloEvent[] {
  return notes.map((n, i) => {
    const prev = notes[i - 1]?.note
    const same = prev && prev.string === n.note.string
    const at = swingAt(n.at, shuffle)
    const e: SoloEvent = { notes: [{ string: n.note.string, fret: n.note.fret }], at, beats: swingAt(n.at + n.beats, shuffle) - at, perBeat: 2 }
    if (n.tech.includes('h') && same && n.note.fret > prev.fret) e.legato = 'h'
    if (n.tech.includes('p') && same && n.note.fret < prev.fret) e.legato = 'p'
    if (n.tech.includes('b') || n.tech.includes('R')) e.bend = n.bend
    if (n.tech.includes('R')) e.release = true
    if (n.tech.includes('~')) e.vibrato = true
    if (n.tech.includes('^') && n.note.fret >= 2) e.grace = true
    return e
  })
}

/** Each new note the mic hears, as a MIDI number. */
function useMicNotes(on: boolean, onNote: (midi: number) => void, onError: (msg: string) => void) {
  const cb = useRef({ onNote, onError })
  useEffect(() => {
    cb.current = { onNote, onError }
  })
  useEffect(() => {
    if (!on) return
    let stopped = false
    let stop: (() => void) | null = null
    const events = new NoteEvents(5)
    listenForPitch((r) => {
      const n = events.push(r ? r.midi : null)
      if (n !== null) cb.current.onNote(n)
    })
      .then((l) => {
        if (stopped) l.stop()
        else stop = l.stop
      })
      .catch((e) => cb.current.onError(micErrorMessage(e)))
    return () => {
      stopped = true
      stop?.()
    }
  }, [on])
}

/**
 * Pentatonic jam: learn one box of the pentatonic scale, then improvise over a backing band,
 * a few notes at a time, with call-and-response licks and the other boxes to move into.
 */
export function JamPage() {
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs)
  const setPrefs = (p: Partial<Prefs>) => setPrefsState((old) => ({ ...old, ...p }))
  const markDone = (s: number) => setPrefsState((old) => (old.done.includes(s) ? old : { ...old, done: [...old.done, s] }))
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // storage unavailable
    }
  }, [prefs])

  const view = useFretboardView()
  const options = { ...view, labelMode: 'note' as const, showGhosts: false }
  const tuning = STANDARD_TUNING
  const { tonic, mode, step } = prefs
  const boxes = pentBoxes(tuning, tonic, mode)
  const box = boxes[Math.min(4, Math.max(0, prefs.box))]
  const grooves = GROOVES.filter((g) => g.mode === mode)
  const groove = grooves.find((g) => g.id === prefs.groove) ?? grooves[0]
  const frets = Math.max(15, ...boxes.map((b) => b.to))
  const shuffle = groove.feel === 'shuffle'
  const keyLabel = `${NOTE_NAMES[tonic]} ${mode} pentatonic`

  // ---- Band (steps 2 to 5)
  const [playing, setPlaying] = useState(false)
  const usesBand = step > 0
  useEffect(() => {
    if (!usesBand) setPlaying(false)
  }, [usesBand])

  // ---- Copy me: the band calls a lick for two bars, then you answer for two
  const lick = LICKS.find((l) => l.id === prefs.lick) ?? LICKS[0]
  const placed = lickNotes(box, lick)
  // build the lick's sounds in spare moments, so playing it on the bar doesn't stutter
  const lickKey = placed.map((n) => `${n.note.midi}:${n.at}:${n.beats}`).join(' ') + `|${prefs.bpm}|${shuffle}`
  useEffect(() => {
    const ctx = sharedAudioContext()
    const todo = plucksFor(lickEvents(placed, shuffle), STANDARD_TUNING, 60 / prefs.bpm, true)
    const id = window.setInterval(() => {
      const p = todo.shift()
      if (p) warmPluck(ctx, p.midi, p.dur, true)
      else window.clearInterval(id)
    }, 30)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lickKey])
  const [phase, setPhase] = useState<'call' | 'you' | null>(null)
  const [lickAt, setLickAt] = useState(-1)
  const [copyResult, setCopyResult] = useState<{ names: string[]; flags: boolean[]; moved: string | null } | null>(null)
  const [reveal, setReveal] = useState(false)
  const answer = useRef<number[] | null>(null)
  const callTimers = useRef<number[]>([])
  const copyLive = useRef({ step, box, lickId: lick.id, listen: false, prefs })
  const later = (fn: () => void, t: number) => callTimers.current.push(window.setTimeout(fn, Math.max(0, (t - audioNow()) * 1000)))

  // ---- Speed trainer: the band gets a little faster as you go
  const [tempo, setTempo] = useState(prefs.bpm)
  const climbing = playing && prefs.climb !== 'off' && !(prefs.climb === 'nail' && step !== 3)
  const bandBpm = climbing ? tempo : prefs.bpm
  const speedUp = () => setTempo((t) => climbTempo(t, copyLive.current.prefs.goal))

  const onBar = (bar: number, start: number, spb: number) => {
    const { step: s, box: b, lickId, listen: on, prefs: pr } = copyLive.current
    if (pr.climb === 'bars' && bar > 0 && bar % 8 === 0) later(speedUp, start)
    if (s !== 3) return
    const cycle = bar % 4
    if (cycle === 0) {
      // the previous answer is over: score it, maybe move on, then play the lick
      const heard = answer.current
      answer.current = null
      let id = lickId
      if (heard && on) {
        const before = lickNotes(b, LICKS.find((l) => l.id === lickId) ?? LICKS[0])
        const flags = matchedNotes(before.map((n) => n.note.midi), heard)
        const nailed = flags.every(Boolean)
        let moved: string | null = null
        if (nailed && pr.climb === 'nail') later(speedUp, start)
        if (nailed && pr.autoNext) {
          const next = LICKS[(LICKS.findIndex((l) => l.id === lickId) + 1) % LICKS.length]
          id = next.id
          moved = next.name
          copyLive.current.lickId = id
          setPrefsState((old) => ({ ...old, lick: next.id }))
        }
        setCopyResult({ names: before.map((n) => NOTE_NAMES[n.note.midi % 12]), flags, moved })
      }
      const notes = lickNotes(b, LICKS.find((l) => l.id === id) ?? LICKS[0])
      later(() => {
        setReveal(false)
        setPhase('call')
      }, start)
      // played like a lead guitarist: bends, vibrato, hammer-ons, a singing tone
      const events = lickEvents(notes, shuffle)
      const ctx = sharedAudioContext()
      for (const p of plucksFor(events, STANDARD_TUNING, spb, true)) leadInto(ctx, ctx.destination, p.midi, start + p.t, p.dur, p.vol * 0.9, movesAt(p.moves, start))
      events.forEach((e, i) => later(() => setLickAt(i), start + e.at * spb))
    }
    if (cycle === 2)
      later(() => {
        setLickAt(-1)
        setPhase('you')
        answer.current = []
      }, start)
    // ears only: the last bar of your turn shows the lick, so you can check and try once more
    if (cycle === 3 && pr.earsOnly) later(() => setReveal(true), start)
  }
  const pos = useBand({ tonic, groove, bpm: bandBpm, drums: prefs.drums, playing, onBar })
  useEffect(() => {
    if (playing) return
    callTimers.current.forEach((t) => window.clearTimeout(t))
    callTimers.current = []
    setPhase(null)
    setLickAt(-1)
    setReveal(false)
    answer.current = null
  }, [playing])
  useEffect(() => {
    setCopyResult(null)
  }, [step])
  const chord = pos.bar >= 0 ? groove.bars[pos.bar % groove.bars.length] : null
  const chordTones = chord && playing ? chordPcs(tonic, chord) : []

  // ---- Learn the shape: a dot that walks up and down the box
  const seq = upAndDown(box)
  const [follow, setFollow] = useState<{ mode: 'show' | 'wait'; i: number } | null>(null)
  const [shapeDone, setShapeDone] = useState(false)
  const showTimers = useRef<number[]>([])
  const stopFollow = () => {
    showTimers.current.forEach((t) => window.clearTimeout(t))
    showTimers.current = []
    setFollow(null)
  }
  const showMe = () => {
    stopFollow()
    setShapeDone(false)
    const spb = 60 / prefs.bpm
    const t0 = audioNow() + 0.1
    seq.forEach((n, i) => {
      const t = t0 + i * spb
      playToneAt(n.midi, t, spb * 1.4, 0.5)
      showTimers.current.push(window.setTimeout(() => setFollow({ mode: 'show', i }), Math.max(0, (t - audioNow()) * 1000)))
    })
    showTimers.current.push(window.setTimeout(() => setFollow(null), (t0 - audioNow() + seq.length * spb) * 1000))
  }
  const waitForMe = () => {
    stopFollow()
    setShapeDone(false)
    setError(null)
    setFollow({ mode: 'wait', i: 0 })
  }
  useEffect(() => stopFollow, [])
  useEffect(() => {
    stopFollow()
    setShapeDone(false)
  }, [tonic, mode, prefs.box, step])

  // ---- Mic
  const [listen, setListen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [heard, setHeard] = useState<FretMark[]>([])
  const [score, setScore] = useState({ in: 0, all: 0 })
  const micOn = listen || follow?.mode === 'wait'
  useEffect(() => {
    copyLive.current = { step, box, lickId: lick.id, listen, prefs }
  })
  useEffect(() => {
    setScore({ in: 0, all: 0 })
    setHeard([])
  }, [tonic, mode, step, listen])
  const counter = useRef(0)
  useMicNotes(
    micOn,
    (midi) => {
      const pc = midi % 12
      if (follow?.mode === 'wait') {
        const want = seq[follow.i]
        if (want && want.midi % 12 === pc) {
          const i = follow.i + 1
          counter.current++
          setHeard([{ key: `w${counter.current}`, string: want.string, fret: want.fret, result: 'hit', fade: true }])
          if (i >= seq.length) {
            setFollow(null)
            setShapeDone(true)
            markDone(0)
          } else setFollow({ mode: 'wait', i })
        }
        return
      }
      const inScale = pentDegree(tonic, mode, pc) !== null
      if (answer.current) answer.current.push(midi)
      setScore((s) => ({ in: s.in + (inScale ? 1 : 0), all: s.all + 1 }))
      counter.current++
      const n = counter.current
      const spots = spotsOf(tuning, [pc], frets).filter((s) => s.midi === midi)
      setHeard(spots.map((s) => ({ key: `h${n}-${s.string}:${s.fret}`, string: s.string, fret: s.fret, result: inScale ? 'hit' : 'miss', fade: true })))
    },
    (msg) => {
      setError(msg)
      setListen(false)
      setFollow(null)
    },
  )

  const goStep = (s: number) => setPrefs({ step: s })
  const next = () => {
    markDone(step)
    if (step < STEPS.length - 1) goStep(step + 1)
  }

  // ---- Dots on the neck
  const label = (n: BoxNote) => (prefs.labels === 'fingers' ? String(n.finger) : prefs.labels === 'notes' ? NOTE_NAMES[n.midi % 12] : DEGREE_LABELS[mode][n.degree])
  const tone = (n: BoxNote): FretNote['tone'] => (n.degree === 0 ? 'root' : chordTones.includes(n.midi % 12) ? 'chord' : 'scale')
  const shown = step === 1 ? starterNotes(box) : box.notes
  const dots = shown.map((n) => dot(tuning, n.string, n.fret, { label: label(n), tone: tone(n) }))
  const marks: FretMark[] = [...heard]
  const current = step === 0 && follow ? seq[follow.i] : step === 3 && lickAt >= 0 && !prefs.earsOnly ? placed[lickAt]?.note : undefined
  if (current) marks.push({ key: `now-${current.string}:${current.fret}`, string: current.string, fret: current.fret, result: 'waiting' })
  if (step === 3 && reveal)
    for (const n of placed)
      if (!marks.some((m) => m.string === n.note.string && m.fret === n.note.fret)) marks.push({ key: `lick-${n.note.string}:${n.note.fret}`, string: n.note.string, fret: n.note.fret, result: 'waiting' })
  const inBox = (s: { string: number; fret: number }) => box.notes.some((n) => n.string === s.string && n.fret === s.fret)
  const faint =
    step === 4
      ? spotsOf(tuning, pentScale(tonic, mode), frets)
          .filter((s) => !inBox(s))
          .map((s) => dot(tuning, s.string, s.fret, { tone: s.midi % 12 === tonic ? 'root' : undefined }))
      : []

  const keyBar = (
    <div className="jam-key">
      <label className="field">
        Key
        <select value={tonic} onChange={(e) => setPrefs({ tonic: Number(e.target.value) })}>
          {NOTE_NAMES.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="segmented jam-mode" role="radiogroup" aria-label="Minor or major">
        {(['minor', 'major'] as const).map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={mode === m}
            className={mode === m ? 'active' : ''}
            onClick={() => setPrefs({ mode: m, groove: m === 'minor' ? 'vamp' : 'vamp-major' })}
          >
            <strong>{m === 'minor' ? 'Minor' : 'Major'}</strong>
            <small>{m === 'minor' ? 'blues, rock' : 'country, pop'}</small>
          </button>
        ))}
      </div>
      <div className="jam-five" aria-label="The five notes">
        {pentScale(tonic, mode).map((pc, i) => (
          <span key={pc} className={i === 0 ? 'root' : ''}>
            <strong>{NOTE_NAMES[pc]}</strong>
            <small>{DEGREE_LABELS[mode][i]}</small>
          </span>
        ))}
      </div>
    </div>
  )

  const bandBar = (
    <div className="jam-band">
      <button className={`jam-play${playing ? ' on' : ''}`} onClick={() => {
          setTempo(prefs.bpm)
          setPlaying((p) => !p)
        }} aria-label={playing ? 'Stop the band' : 'Start the band'}>
        {playing ? (
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
          </svg>
        )}
        <span>{playing ? 'Stop' : 'Start the band'}</span>
      </button>
      <div className="jam-now">
        <div className="jam-chord">
          {playing && pos.bar < 0 ? (
            <span className="jam-count">{pos.beat + 1}</span>
          ) : (
            <strong>{chordName(tonic, chord ?? groove.bars[0])}</strong>
          )}
          <div className="freestyle-beats" aria-hidden="true">
            {[0, 1, 2, 3].map((b) => (
              <i key={b} className={playing && pos.beat === b ? (b === 0 ? 'on one' : 'on') : ''} />
            ))}
          </div>
        </div>
        <div className="jam-bars" aria-hidden="true">
          {groove.bars.map((b, i) => (
            <span key={i} className={playing && pos.bar >= 0 && pos.bar % groove.bars.length === i ? 'on' : ''}>
              {chordName(tonic, b)}
            </span>
          ))}
        </div>
      </div>
      <div className="jam-band-controls">
        <label className="field">
          Groove
          <select value={groove.id} onChange={(e) => setPrefs({ groove: e.target.value })}>
            {grooves.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {climbing ? `Start ${prefs.bpm} · now ${tempo}` : `Tempo ${prefs.bpm}`}
          <input
            type="range"
            min={50}
            max={130}
            step={5}
            value={prefs.bpm}
            onChange={(e) => {
              setPrefs({ bpm: Number(e.target.value) })
              setTempo(Number(e.target.value))
            }}
          />
        </label>
        <label className="field">
          Speed up
          <select value={prefs.climb} onChange={(e) => setPrefs({ climb: e.target.value as Prefs['climb'] })}>
            <option value="off">Off</option>
            <option value="bars">A little every 8 bars</option>
            <option value="nail">When I nail a Copy me lick</option>
          </select>
        </label>
        {prefs.climb !== 'off' && (
          <label className="field">
            Up to {prefs.goal}
            <input type="range" min={60} max={160} step={5} value={prefs.goal} onChange={(e) => setPrefs({ goal: Number(e.target.value) })} />
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={prefs.drums} onChange={(e) => setPrefs({ drums: e.target.checked })} /> Drums
        </label>
        {climbing && tempo >= prefs.goal && <span className="jam-score">Goal tempo reached!</span>}
        {prefs.climb === 'nail' && step !== 3 && <span className="hint">Speeds up in step 4, Copy me.</span>}
      </div>
    </div>
  )

  const listenToggle = (
    <label className="check">
      <input
        type="checkbox"
        checked={listen}
        onChange={(e) => {
          setError(null)
          setListen(e.target.checked)
        }}
      />{' '}
      Listen to me
    </label>
  )

  return (
    <div className="theory jam">
      <div className="theory-head">
        <h1>Pentatonic jam</h1>
        <p className="hint">Five notes, one shape, and a band to play with. There are no wrong notes in the box, so you can just play.</p>
      </div>

      {keyBar}

      <ol className="jam-steps" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button className={`${step === i ? 'active' : ''}${prefs.done.includes(i) ? ' done' : ''}`} aria-current={step === i ? 'step' : undefined} onClick={() => goStep(i)}>
              <span className="jam-step-no">{prefs.done.includes(i) && step !== i ? '✓' : i + 1}</span>
              <span className="tab-long">{s.title}</span>
              <span className="tab-short">{s.short}</span>
            </button>
          </li>
        ))}
      </ol>

      <section className="theory-section jam-card">
        <h2>
          {step + 1}. {STEPS[step].title}
        </h2>
        <p className="jam-sub">
          {keyLabel} · Box {box.index + 1}, frets {box.from} to {box.to}
          {step === 1 ? ' · four notes' : ''}
        </p>

        {step > 0 && bandBar}
        {step > 0 && <p className="hint jam-about">{groove.about}</p>}

        {step === 0 && (
          <div className="row theory-controls">
            <button className="primary" onClick={follow?.mode === 'show' ? stopFollow : showMe}>
              {follow?.mode === 'show' ? 'Stop' : 'Show me'}
            </button>
            <button onClick={follow?.mode === 'wait' ? stopFollow : waitForMe}>{follow?.mode === 'wait' ? 'Stop' : 'Wait for me (mic)'}</button>
            <label className="field">
              Speed {prefs.bpm}
              <input type="range" min={50} max={130} step={5} value={prefs.bpm} onChange={(e) => setPrefs({ bpm: Number(e.target.value) })} />
            </label>
          </div>
        )}
        {step === 0 && follow?.mode === 'wait' && (
          <p className="jam-banner">
            Play the ringed note: string {seq[follow.i].string}, fret {seq[follow.i].fret}, finger {seq[follow.i].finger || 'none (open)'}. {follow.i + 1} of {seq.length}
          </p>
        )}
        {step === 0 && shapeDone && <p className="jam-banner good">You played the whole box, up and down. On to jamming!</p>}

        {step === 3 && (
          <>
            <div className="row chord-chips">
              {LICKS.map((l) => (
                <button key={l.id} className={l.id === lick.id ? 'chip active' : 'chip'} onClick={() => {
                    setPrefs({ lick: l.id })
                    setCopyResult(null)
                  }}>
                  {l.name}
                </button>
              ))}
            </div>
            <div className="row jam-copy-opts">
              <div className="segmented" role="radiogroup" aria-label="How you get the lick">
                <button role="radio" aria-checked={!prefs.earsOnly} className={prefs.earsOnly ? '' : 'active'} onClick={() => setPrefs({ earsOnly: false })}>
                  Ears and eyes
                </button>
                <button role="radio" aria-checked={prefs.earsOnly} className={prefs.earsOnly ? 'active' : ''} onClick={() => setPrefs({ earsOnly: true })}>
                  Ears only
                </button>
              </div>
              <label className="check">
                <input type="checkbox" checked={prefs.autoNext} onChange={(e) => setPrefs({ autoNext: e.target.checked })} /> Next lick when I nail it
              </label>
            </div>
            <p className={`jam-banner${phase === 'you' ? ' you' : ''}`}>
              {!playing
                ? prefs.earsOnly
                  ? 'Start the band: listen for two bars without looking, then play it back. The last bar shows you the lick.'
                  : 'Start the band: after the count-in, listen for two bars, then play it back for two.'
                : phase === 'call'
                  ? prefs.earsOnly
                    ? 'Listen closely…'
                    : 'Listen and watch…'
                  : phase === 'you'
                    ? reveal
                      ? 'Here it is on the neck: play it once more!'
                      : 'Your turn: play it back!'
                    : 'Get ready…'}
              {copyResult && (
                <span className="jam-result">
                  Last time:{' '}
                  {copyResult.flags.every(Boolean) ? 'every note, lovely! ' : `${copyResult.flags.filter(Boolean).length} of ${copyResult.flags.length} notes. `}
                  <span className="jam-notes">
                    {copyResult.names.map((n, i) => (
                      <span key={i} className={copyResult.flags[i] ? 'hit' : 'miss'}>
                        {n}
                      </span>
                    ))}
                  </span>
                  {copyResult.moved && ` Next up: ${copyResult.moved}.`}
                </span>
              )}
            </p>
            {!listen && (prefs.autoNext || prefs.climb === 'nail') && <p className="hint">Turn on Listen to me below, so the app can hear when you nail a lick.</p>}
          </>
        )}

        {step === 4 && (
          <div className="row chord-chips" role="radiogroup" aria-label="Box">
            {boxes.map((b) => (
              <button key={b.index} role="radio" aria-checked={b.index === box.index} className={b.index === box.index ? 'chip active' : 'chip'} onClick={() => setPrefs({ box: b.index })}>
                Box {b.index + 1} <small>frets {b.from}–{b.to}</small>
              </button>
            ))}
          </div>
        )}

        <div className="row jam-view">
          <div className="segmented" role="radiogroup" aria-label="Labels on the dots">
            {(['fingers', 'notes', 'degrees'] as const).map((l) => (
              <button key={l} role="radio" aria-checked={prefs.labels === l} className={prefs.labels === l ? 'active' : ''} onClick={() => setPrefs({ labels: l })}>
                {l === 'fingers' ? 'Fingers' : l === 'notes' ? 'Notes' : 'R b3 4 5'}
              </button>
            ))}
          </div>
          {step > 0 && listenToggle}
          {step > 0 && listen && score.all > 0 && (
            <span className="jam-score">
              {score.in} of {score.all} in the scale
            </span>
          )}
        </div>
        {error && <div className="error">{error}</div>}

        <NeckScroll frets={frets} leftHanded={options.leftHanded} focus={[box.from, box.to]} recenter={`${tonic}-${mode}-${box.index}`}>
          <Fretboard notes={dots} ghosts={[]} names={faint} tuning={tuning} capo={0} maxFret={frets} showPickZone={false} options={options} marks={marks} onNoteClick={(n) => playToneAt(n.midi, audioNow() + 0.02, 1.2)} />
        </NeckScroll>

        <ul className="jam-tips">
          {TIPS[step].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <div className="row jam-next">
          {step > 0 && <button onClick={() => goStep(step - 1)}>Back</button>}
          {step < STEPS.length - 1 ? (
            <button className="primary" onClick={next}>
              Next: {STEPS[step + 1].title}
            </button>
          ) : (
            <button className="primary" onClick={() => { markDone(step); setPrefs({ box: (box.index + 1) % 5 }) }}>
              Try Box {((box.index + 1) % 5) + 1}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
