import { useEffect, useMemo, useRef, useState } from 'react'
import { audioNow, leadInto, pluckInto, playToneAt } from '../audio/pitch'
import { passItems } from './play'
import { sharedAudioContext } from '../audio/unlock'
import { useFretboardView } from '../components/fretboardView'
import { pitchClassName, STANDARD_TUNING } from '../music/notes'
import {
  chordLabel,
  DEGREE_NAME,
  eventAt,
  KEY_NAMES,
  makeLessons,
  mod12,
  movesAt,
  plucksFor,
  shapesOnNeck,
  shiftFor,
  shiftScene,
  type ChordCard,
  type SoloNote,
} from './lessons'
import { SoloNeck, type NeckDot } from './SoloNeck'

const FRETS = 18
const PREFS_KEY = 'solo-prefs'

interface Prefs {
  lesson: string
  scene: number
  keys: Record<string, number>
  speed: number
  loop: boolean
  backing: boolean
  labels: 'degrees' | 'notes'
  drums: boolean
  tone: 'lead' | 'nylon'
}
const DEFAULTS: Prefs = { lesson: 'c-shape', scene: 0, keys: {}, speed: 0.8, loop: true, backing: true, labels: 'degrees', drums: true, tone: 'lead' }

function loadPrefs(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

/**
 * Soloing lessons: a phrase plays on a close-up of the neck, note by note, with the scale
 * shapes as lanes, a trail behind the notes and the lead-guitar techniques marked. Slow it
 * down, loop it, or step through it one note at a time.
 */
export function SoloPage() {
  const tuning = STANDARD_TUNING
  const lessons = useMemo(() => makeLessons(tuning), [tuning])
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs)
  const setPrefs = (p: Partial<Prefs>) => setPrefsState((o) => ({ ...o, ...p }))
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // storage unavailable
    }
  }, [prefs])
  const view = useFretboardView()
  // on a phone the lesson and tip rows scroll sideways: keep the open ones in view
  const lessonRow = useRef<HTMLDivElement>(null)
  const sceneRow = useRef<HTMLOListElement>(null)
  useEffect(() => {
    for (const row of [lessonRow.current, sceneRow.current]) {
      const on = row?.querySelector<HTMLElement>('.active')
      if (row && on && row.scrollWidth > row.clientWidth) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2
    }
  }, [prefs.lesson, prefs.scene])

  const lesson = lessons.find((l) => l.id === prefs.lesson) ?? lessons[0]
  const sceneNo = Math.min(lesson.scenes.length - 1, Math.max(0, prefs.scene))
  const tonic = prefs.keys[lesson.id] ?? lesson.tonic
  const shift = shiftFor(lesson, tonic) ?? 0
  const scene = useMemo(() => shiftScene(lesson.scenes[sceneNo], shift), [lesson, sceneNo, shift])
  const events = scene.events
  const spb = 60 / (scene.bpm * prefs.speed)
  const midiOf = (n: SoloNote) => tuning[n.string - 1] + n.fret
  const degreeOf = (n: SoloNote) => DEGREE_NAME[mod12(midiOf(n) - tonic)]
  const labelOf = (n: SoloNote) => (prefs.labels === 'degrees' ? degreeOf(n) : pitchClassName(midiOf(n)))

  // ---- Playback
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(-1)
  const [beat, setBeat] = useState(-1)
  const loopRef = useRef(prefs.loop)
  loopRef.current = prefs.loop
  const voice = prefs.tone === 'lead' ? leadInto : pluckInto

  useEffect(() => {
    if (!playing) return
    const ctx = sharedAudioContext()
    const out = ctx.createGain()
    out.gain.value = 0.8
    out.connect(ctx.destination)
    const passLen = scene.length * spb
    const t0 = ctx.currentTime + 0.3
    const opts = (start: number) => ({ scene, tuning, tonic, mode: lesson.mode, spb, start, backing: prefs.backing, drums: prefs.drums, tone: prefs.tone })
    let raf = 0
    let lastIndex = -2
    let lastBeat = -2
    // Sounds are scheduled a little ahead of the music, a few at a time, rather than a whole
    // pass at once: building them all at once froze a phone for a second and made the sound
    // stutter. The sounds for the pass ahead are built in spare moments.
    let pass = 0
    let queue = passItems(ctx, out, opts(t0))
    let done = false
    let warmAt = 0
    const AHEAD = 0.6
    const pump = () => {
      const now = ctx.currentTime
      while (queue.length && queue[0].t < now + AHEAD) queue.shift()!.run()
      // build a few upcoming sounds early, within a small time budget
      const until = performance.now() + 6
      while (warmAt < queue.length && performance.now() < until) queue[warmAt++].warm?.()
      const passEnd = t0 + (pass + 1) * passLen
      if (!queue.length && !done) {
        if (loopRef.current) {
          pass++
          queue = passItems(ctx, out, opts(t0 + pass * passLen))
          warmAt = 0
        } else if (now > passEnd + 0.1) {
          done = true
          // go on to the next tip, like turning a page, and stop after the last one
          if (sceneNo < lesson.scenes.length - 1) setPrefsState((o) => ({ ...o, scene: sceneNo + 1 }))
          else setPlaying(false)
        }
      }
    }
    pump()
    const timer = window.setInterval(pump, 40)
    const tick = () => {
      const b = (ctx.currentTime - t0) / spb
      const inPass = b < 0 ? -1 : !loopRef.current && b >= scene.length ? scene.length - 1e-3 : b - Math.floor(b / scene.length) * scene.length
      const i = inPass < 0 ? -1 : eventAt(events, inPass)
      if (i !== lastIndex) {
        lastIndex = i
        setIndex(i)
      }
      const whole = Math.floor(inPass)
      if (whole !== lastBeat) {
        lastBeat = whole
        setBeat(whole)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(timer)
      const now = ctx.currentTime
      out.gain.setValueAtTime(out.gain.value, now)
      out.gain.linearRampToValueAtTime(0, now + 0.06)
      window.setTimeout(() => out.disconnect(), 120)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, scene, spb, prefs.backing, prefs.drums, prefs.tone, tonic])

  // a new tip starts from the top
  useEffect(() => {
    setIndex(-1)
    setBeat(-1)
  }, [scene])

  const playEvent = (i: number) => {
    const e = events[i]
    if (!e) return
    const t = audioNow() + 0.02
    plucksFor([{ ...e, at: 0, legato: undefined }], tuning, Math.max(0.5, spb)).forEach((p) => voice(sharedAudioContext(), sharedAudioContext().destination, p.midi, t + p.t, p.dur, p.vol, movesAt(p.moves, t)))
  }
  const step = (d: number) => {
    setPlaying(false)
    const i = Math.max(0, Math.min(events.length - 1, index + d))
    setIndex(i)
    setBeat(Math.floor(events[i].at))
    playEvent(i)
  }
  const goScene = (s: number) => {
    setPlaying(false)
    setPrefs({ scene: s })
  }

  // ---- What the neck shows
  const shapes = shapesOnNeck(tuning, tonic, lesson.mode, scene.shapes, FRETS)
  const eventFrets = events.flatMap((e) => e.notes.map((n) => n.fret))
  const lo = Math.min(...eventFrets)
  const hi = Math.max(...eventFrets)
  const shown = shapes.filter((s) => s.to >= lo - 1 && s.from <= hi + 1)
  const home: [number, number] = [Math.max(1, lo), Math.min(hi, lo + 5)]
  const dots = new Map<string, NeckDot>()
  const add = (n: SoloNote, role: NeckDot['role'], hue?: number) => {
    const k = `${n.string}:${n.fret}`
    if (!dots.has(k)) dots.set(k, { ...n, label: labelOf(n), role: role === 'scale' && degreeOf(n) === '1' ? 'root' : role, hue, sweet: role === 'extra' && degreeOf(n) !== 'b5' })
  }
  for (const sh of shown) for (const n of sh.notes) add(n, 'scale', sh.hue)
  // extra notes (the blue note, the sweet 3 and 6) inside the shapes on show, and wherever the line plays them
  const extraSemis = (scene.extra ?? []).map((x) => x.semis)
  for (const sh of shown)
    for (let s = 1; s <= 6; s++)
      for (let f = Math.max(1, sh.from - 1); f <= sh.to + 1; f++) if (extraSemis.includes(mod12(tuning[s - 1] + f - tonic))) add({ string: s, fret: f }, 'extra')
  for (const c of scene.cards ?? []) for (const n of c.notes) add(n, 'chord')
  for (const e of events) for (const n of e.notes) add(n, extraSemis.includes(mod12(midiOf(n) - tonic)) ? 'extra' : 'scale')

  const now = index >= 0 ? events[index] : undefined
  const bar = beat >= 0 ? Math.floor(beat / 4) : now ? Math.floor(now.at / 4) : -1
  const activeCard = scene.cards && bar >= 0 ? bar % scene.cards.length : -1
  const part = scene.parts ? [...scene.parts].reverse().find((p) => p.at <= Math.max(0, now?.at ?? 0)) : undefined

  const strum = (c: ChordCard) => {
    const t = audioNow() + 0.02
    c.notes.forEach((n, i) => playToneAt(midiOf(n), t + i * 0.03, 1.6, 0.4))
  }

  const keyOptions = KEY_NAMES.map((name, pc) => ({ name, pc, ok: shiftFor(lesson, pc) !== null }))

  return (
    <div className="theory solo">
      <div className="theory-head">
        <h1>Soloing lessons</h1>
        <p className="hint">Watch a lead line move across the neck, then play it. Slow it down, loop it, or step through it note by note.</p>
      </div>

      <div className="solo-lessons" role="radiogroup" aria-label="Lesson" ref={lessonRow}>
        {lessons.map((l, i) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={l.id === lesson.id}
            className={`solo-lesson hue-${[2, 4, 3, 0][i % 4]}${l.id === lesson.id ? ' active' : ''}`}
            onClick={() => {
              setPlaying(false)
              setPrefs({ lesson: l.id, scene: 0 })
            }}
          >
            <span className="solo-lesson-no">{i + 1}</span>
            <span>
              <strong>{l.title}</strong>
              <small>{l.sub}</small>
            </span>
          </button>
        ))}
      </div>

      <section className="theory-section solo-card">
        <ol className="solo-scenes" aria-label="Tips" ref={sceneRow}>
          {lesson.scenes.map((s, i) => (
            <li key={s.title}>
              <button className={i === sceneNo ? 'active' : ''} aria-current={i === sceneNo ? 'step' : undefined} onClick={() => goScene(i)}>
                <small>{s.tag}</small>
                <span>{s.title}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="solo-stage">
          <div className="solo-title">
            <span className="solo-tag">{scene.tag}</span>
            <h2>{scene.title}</h2>
            <p className="solo-sub">{scene.sub}</p>
            <p className="solo-key">
              {KEY_NAMES[tonic]} {lesson.mode} pentatonic
              {scene.shapes.length === 1 && shown[0] ? ` · ${shown[0].name}, frets ${shown[0].from} to ${shown[0].to}` : ''}
            </p>
          </div>

          {scene.rhythm && <RhythmMeter events={events} index={index} />}
          {scene.cards && (
            <div className="solo-cards">
              {scene.cards.map((c, i) => (
                <button key={c.roman} className={`solo-chord${i === activeCard ? ' on' : ''}`} onClick={() => strum(c)} aria-label={`Play ${chordLabel(tonic, c)}`}>
                  <span className="solo-chord-name">
                    <small>{c.roman}</small> {chordLabel(tonic, c)}
                  </span>
                  <MiniTriad notes={c.notes} leftHanded={view.leftHanded} bassOnTop={view.stringOrder === 'player'} />
                </button>
              ))}
            </div>
          )}

          <SoloNeck
            frets={FRETS}
            shapes={shown.map((s) => ({ key: `${s.id}${s.from}`, name: s.name, hue: s.hue, from: s.from, to: s.to, notes: s.notes }))}
            dots={[...dots.values()]}
            events={events}
            index={index}
            rings={activeCard >= 0 && scene.cards ? scene.cards[activeCard].notes : []}
            home={home}
            leftHanded={view.leftHanded}
            bassOnTop={view.stringOrder === 'player'}
            labelOf={labelOf}
            onTap={(n) => playToneAt(midiOf(n), audioNow() + 0.02, 1.2, 0.5)}
          />

          {scene.picking && <PickingGroups events={events} index={index} bar={Math.max(0, bar)} labelOf={labelOf} />}
          <p className="solo-caption" aria-live="polite">
            {part?.text ?? '\u00a0'}
          </p>
        </div>

        <div className="solo-transport">
          <button className="solo-step" onClick={() => step(-1)} aria-label="Previous note" disabled={index <= 0 && !playing}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button className={`solo-play${playing ? ' on' : ''}`} onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Stop' : 'Play'}>
            {playing ? (
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
              </svg>
            )}
          </button>
          <button className="solo-step" onClick={() => step(1)} aria-label="Next note" disabled={index >= events.length - 1}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="solo-count">{index >= 0 ? `Note ${index + 1} of ${events.length}` : `${events.length} notes`}</span>
          <label className="field solo-speed">
            Speed {Math.round(prefs.speed * 100)}% · {Math.round(scene.bpm * prefs.speed)} bpm
            <input type="range" min={0.4} max={1.2} step={0.05} value={prefs.speed} onChange={(e) => setPrefs({ speed: Number(e.target.value) })} />
          </label>
        </div>

        <div className="row solo-options">
          <label className="check">
            <input type="checkbox" checked={prefs.loop} onChange={(e) => setPrefs({ loop: e.target.checked })} /> Loop
          </label>
          <label className="check">
            <input type="checkbox" checked={prefs.backing} onChange={(e) => setPrefs({ backing: e.target.checked })} /> Bass and chords
          </label>
          <label className="check">
            <input type="checkbox" checked={prefs.drums} onChange={(e) => setPrefs({ drums: e.target.checked })} /> Drums
          </label>
          <div className="segmented" role="radiogroup" aria-label="Guitar sound">
            {(['lead', 'nylon'] as const).map((t) => (
              <button key={t} role="radio" aria-checked={prefs.tone === t} className={prefs.tone === t ? 'active' : ''} onClick={() => setPrefs({ tone: t })}>
                {t === 'lead' ? 'Lead tone' : 'Nylon'}
              </button>
            ))}
          </div>
          <div className="segmented" role="radiogroup" aria-label="Labels on the dots">
            {(['degrees', 'notes'] as const).map((l) => (
              <button key={l} role="radio" aria-checked={prefs.labels === l} className={prefs.labels === l ? 'active' : ''} onClick={() => setPrefs({ labels: l })}>
                {l === 'degrees' ? '1 2 3 5 6' : 'Notes'}
              </button>
            ))}
          </div>
          <label className="field solo-keypick">
            Key
            <select
              value={tonic}
              onChange={(e) => {
                setPlaying(false)
                setPrefs({ keys: { ...prefs.keys, [lesson.id]: Number(e.target.value) } })
              }}
            >
              {keyOptions.map((k) => (
                <option key={k.pc} value={k.pc} disabled={!k.ok}>
                  {k.name}
                  {k.ok ? '' : ' (off the neck)'}
                </option>
              ))}
            </select>
          </label>
        </div>

        {scene.theory && (
          <details className="solo-theory" open>
            <summary>{scene.theory.title}</summary>
            <ul>
              {scene.theory.lines.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </details>
        )}
        <ul className="jam-tips">
          {scene.how.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <div className="row jam-next">
          {sceneNo > 0 && <button onClick={() => goScene(sceneNo - 1)}>Back</button>}
          {sceneNo < lesson.scenes.length - 1 ? (
            <button className="primary" onClick={() => goScene(sceneNo + 1)}>
              Next: {lesson.scenes[sceneNo + 1].title}
            </button>
          ) : (
            lessons.indexOf(lesson) < lessons.length - 1 && (
              <button
                className="primary"
                onClick={() => {
                  setPlaying(false)
                  setPrefs({ lesson: lessons[lessons.indexOf(lesson) + 1].id, scene: 0 })
                }}
              >
                Next lesson: {lessons[lessons.indexOf(lesson) + 1].title}
              </button>
            )
          )}
        </div>
      </section>
    </div>
  )
}

/** "3 per beat ↔ 4 per beat", with a dot for every note grouped by beat. */
function RhythmMeter({ events, index }: { events: { at: number; perBeat: number }[]; index: number }) {
  const per = index >= 0 ? events[index].perBeat : events[0].perBeat
  const beats = new Map<number, number[]>()
  events.forEach((e, i) => {
    const b = Math.floor(e.at + 1e-6)
    beats.set(b, [...(beats.get(b) ?? []), i])
  })
  return (
    <div className="solo-rhythm">
      <div className="solo-per">
        <span className={per === 3 ? 'on' : ''}>3 per beat</span>
        <span aria-hidden="true">↔</span>
        <span className={per === 4 ? 'on' : ''}>4 per beat</span>
      </div>
      <div className="solo-beats" aria-hidden="true">
        {[...beats.entries()].map(([b, is]) => (
          <span key={b} className={`solo-beat n${is.length}`}>
            {is.map((i) => (
              <i key={i} className={i === index ? 'now' : i < index ? 'past' : ''} />
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

/** The notes of one bar as picks, with the accent on the first of each group of three. */
function PickingGroups({ events, index, bar, labelOf }: { events: { at: number; accent?: boolean; notes: SoloNote[] }[]; index: number; bar: number; labelOf: (n: SoloNote) => string }) {
  const inBar = events.map((e, i) => ({ e, i })).filter(({ e }) => Math.floor(e.at / 4 + 1e-6) === bar)
  return (
    <div className="solo-picks" aria-hidden="true">
      {inBar.map(({ e, i }, k) => (
        <span key={i} className={`solo-pick${e.accent ? ' accent' : ''}${i === index ? ' now' : ''}${k % 2 === 0 ? ' onbeat' : ''}`}>
          <b>{e.accent ? '>' : '\u00a0'}</b>
          <span>{labelOf(e.notes[0])}</span>
          <small>{k % 2 === 0 ? k / 2 + 1 : '&'}</small>
        </span>
      ))}
    </div>
  )
}

/** A tiny three-string chord box, drawn sideways like the neck. */
function MiniTriad({ notes, leftHanded, bassOnTop }: { notes: SoloNote[]; leftHanded: boolean; bassOnTop: boolean }) {
  const lo = Math.min(...notes.map((n) => n.fret)) - 1
  const W = 70
  const fx = (f: number) => {
    const x = 6 + (f - lo - 0.5) * 14
    return leftHanded ? W - x : x
  }
  const sy = (s: number) => 8 + (bassOnTop ? 3 - s : s - 1) * 9
  return (
    <svg viewBox={`0 0 ${W} 34`} width="70" height="34" className="solo-mini">
      {[0, 1, 2, 3, 4].map((k) => {
        const x = leftHanded ? W - (6 + k * 14) : 6 + k * 14
        return <line key={k} x1={x} x2={x} y1="4" y2="30" className="solo-mini-fret" />
      })}
      {[1, 2, 3].map((s) => (
        <line key={s} x1="2" x2={W - 2} y1={sy(s)} y2={sy(s)} className="solo-mini-string" />
      ))}
      {notes.map((n) => (
        <circle key={n.string} cx={fx(n.fret)} cy={sy(n.string)} r="4" className="solo-mini-dot" />
      ))}
      <text x={leftHanded ? W - 4 : 4} y="33.5" textAnchor={leftHanded ? 'end' : 'start'} className="solo-mini-fretno">
        {lo + 1}
      </text>
    </svg>
  )
}
