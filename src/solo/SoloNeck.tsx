import { useEffect, useRef, useState } from 'react'
import type { SoloEvent, SoloNote } from './lessons'

/** Units of the neck drawing. Frets are evenly spaced, like a close-up of one area of the neck. */
const FW = 64
const NUT = 46
const GAP = 30
const NECK_H = 5 * GAP + 28
const R = 13
const INLAYS = [3, 5, 7, 9, 15, 17]

export interface NeckDot extends SoloNote {
  label: string
  role: 'root' | 'scale' | 'extra' | 'chord'
  /** An extra note that sweetens the sound (the 3 or 6), not the blue note. */
  sweet?: boolean
  /** Shape colour, 0 to 4. */
  hue?: number
}

export interface NeckShape {
  key: string
  name: string
  hue: number
  from: number
  to: number
  notes: SoloNote[]
}

interface Props {
  frets: number
  shapes: NeckShape[]
  dots: NeckDot[]
  events: SoloEvent[]
  /** The event sounding now, or -1. */
  index: number
  /** Notes to ring, e.g. the chord playing now. */
  rings?: SoloNote[]
  /** Frets to show when nothing is playing. */
  home: [number, number]
  leftHanded: boolean
  bassOnTop: boolean
  labelOf: (n: SoloNote) => string
  onTap?: (n: SoloNote) => void
}

const slot = (f: number) => (f === 0 ? NUT - 20 : NUT + (f - 0.5) * FW)

/**
 * A close-up of the neck for lead lines: the scale shapes as coloured lanes along the
 * strings, the note playing now lit up with a trail back to the notes before it, and
 * hammer-ons, pull-offs, slides, bends and vibrato drawn where they happen. The view
 * glides along the neck to follow the line.
 */
export function SoloNeck({ frets, shapes, dots, events, index, rings = [], home, leftHanded, bassOnTop, labelOf, onTap }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(360)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const span = Math.max(6, Math.min(13, Math.round(width / 52)))
  const NW = NUT + frets * FW + 10
  const VW = Math.min(NW, span * FW + 30)

  // ---- Camera: the first fret slot in view
  const clampStart = (s: number) => Math.max(0, Math.min(frets - span + 1, s))
  const centre = (a: number, b: number) => clampStart(Math.round((a + b) / 2 - span / 2 + 0.5))
  const [start, setStart] = useState(() => centre(home[0], home[1]))
  const homeKey = `${home[0]}-${home[1]}-${span}`
  useEffect(() => {
    setStart(centre(home[0], home[1]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeKey])
  const now = index >= 0 ? events[index] : undefined
  useEffect(() => {
    if (!now) return
    const fs = now.notes.map((n) => n.fret).filter((f) => f > 0)
    if (!fs.length) return
    const lo = Math.min(...fs)
    const hi = Math.max(...fs)
    setStart((s) => {
      // keep a fret of room on each side of the note playing
      if (lo < s + 1 && s > 0) return clampStart(lo - 1.5)
      if (hi > s + span - 2) return clampStart(hi - span + 2)
      return s
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, span])

  // Shape names sit above the neck, on a second row where two shapes overlap
  const rowEnds: number[] = []
  const tagRow = new Map<string, number>()
  for (const sh of [...shapes].sort((a, b) => a.from - b.from)) {
    let r = rowEnds.findIndex((end) => end < sh.from)
    if (r < 0) r = rowEnds.length
    rowEnds[r] = sh.to
    tagRow.set(sh.key, r)
  }
  const rows = Math.max(1, rowEnds.length)
  const NECK_TOP = 12 + rows * 20
  const H = NECK_TOP + NECK_H + 28

  const nx = (f: number) => slot(f)
  const X = (x: number) => (leftHanded ? NW - x : x)
  const wireX = (n: number) => X(NUT + n * FW)
  const left0 = Math.max(0, Math.min(NW - VW, NUT + (start - 1) * FW - 18))
  const left = leftHanded ? NW - left0 - VW : left0
  const sy = (s: number) => NECK_TOP + 14 + (bassOnTop ? 6 - s : s - 1) * GAP
  const pos = (n: SoloNote) => ({ x: X(nx(n.fret)), y: sy(n.string) })

  // ---- Trail: the last few notes, fading
  const trail: { a: SoloNote; b: SoloNote; age: number }[] = []
  for (let k = 0; k < 4 && index - k > 0; k++) {
    const a = events[index - k - 1].notes[0]
    const b = events[index - k].notes[0]
    trail.push({ a, b, age: k })
  }
  const recent = new Map<string, number>()
  for (let k = 1; k <= 3 && index - k >= 0; k++) for (const n of events[index - k].notes) if (!recent.has(`${n.string}:${n.fret}`)) recent.set(`${n.string}:${n.fret}`, k)

  const prev = index > 0 ? events[index - 1] : undefined
  const nowNote = now?.notes[0]
  const prevNote = prev?.notes[0]

  const bars = shapes.flatMap((sh) => {
    const per = new Map<number, number[]>()
    for (const n of sh.notes) per.set(n.string, [...(per.get(n.string) ?? []), n.fret])
    return [...per.entries()].map(([s, fs]) => {
      const a = X(nx(Math.min(...fs)))
      const b = X(nx(Math.max(...fs)))
      return { key: `${sh.key}-${s}`, hue: sh.hue, x: Math.min(a, b) - R - 3, w: Math.abs(b - a) + 2 * R + 6, y: sy(s) - 11 }
    })
  })

  const ringSet = new Set(rings.map((n) => `${n.string}:${n.fret}`))
  const fretNumbers = Array.from({ length: frets }, (_, i) => i + 1)

  return (
    <div className="solo-neck" ref={box}>
      <svg viewBox={`0 0 ${VW} ${H}`} role="img" aria-label="Neck">
        <defs>
          <linearGradient id="solo-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a1d17" />
            <stop offset="0.5" stopColor="#21160f" />
            <stop offset="1" stopColor="#1a110c" />
          </linearGradient>
          <radialGradient id="solo-glow">
            <stop offset="0" stopColor="var(--solo-now)" stopOpacity="0.75" />
            <stop offset="1" stopColor="var(--solo-now)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="solo-cam" style={{ transform: `translateX(${-left}px)` }}>
          {/* neck */}
          <rect x={leftHanded ? 0 : NUT} y={NECK_TOP} width={NW - NUT} height={NECK_H} fill="url(#solo-wood)" rx="4" />
          {INLAYS.filter((f) => f <= frets).map((f) => (
            <circle key={f} cx={X(nx(f))} cy={NECK_TOP + NECK_H / 2} r="6" className="solo-inlay" />
          ))}
          {frets >= 12 && (
            <>
              <circle cx={X(nx(12))} cy={NECK_TOP + NECK_H / 2 - GAP} r="6" className="solo-inlay" />
              <circle cx={X(nx(12))} cy={NECK_TOP + NECK_H / 2 + GAP} r="6" className="solo-inlay" />
            </>
          )}
          {fretNumbers.map((n) => (
            <line key={n} x1={wireX(n)} x2={wireX(n)} y1={NECK_TOP} y2={NECK_TOP + NECK_H} className="solo-wire" />
          ))}
          <rect x={leftHanded ? wireX(0) : wireX(0) - 7} y={NECK_TOP - 1} width="7" height={NECK_H + 2} rx="2" className="solo-nut" />
          {[1, 2, 3, 4, 5, 6].map((s) => (
            <line key={s} x1={X(NUT - 34)} x2={X(NW)} y1={sy(s)} y2={sy(s)} className="solo-string" strokeWidth={0.8 + (s - 1) * 0.32} />
          ))}
          {fretNumbers.map((n) => (
            <text key={n} x={X(nx(n))} y={H - 8} className={`solo-fretno${INLAYS.includes(n) || n === 12 ? ' on' : ''}`}>
              {n}
            </text>
          ))}

          {/* shapes: lanes along the strings, and their names above the neck */}
          {bars.map((b) => (
            <rect key={b.key} x={b.x} y={b.y} width={b.w} height="22" rx="11" className={`solo-lane hue-${b.hue}`} />
          ))}
          {shapes.map((sh) => {
            const a = wireX(sh.from === 0 ? 0 : sh.from - 1)
            const b = wireX(sh.to)
            const x = Math.min(a, b) + 3
            const w = Math.abs(b - a) - 6
            return (
              <g key={sh.key} className={`solo-shape-tag hue-${sh.hue}`}>
                <rect x={x} y={6 + (tagRow.get(sh.key) ?? 0) * 20} width={w} height="17" rx="8.5" />
                <text x={x + w / 2} y={18.5 + (tagRow.get(sh.key) ?? 0) * 20}>
                  {sh.name}
                </text>
              </g>
            )
          })}

          {/* the line so far */}
          {trail.map(({ a, b, age }) => {
            const p = pos(a)
            const q = pos(b)
            return <line key={`${index}-${age}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={`solo-trail age-${age}`} />
          })}

          {dots.map((d) => {
            const p = pos(d)
            const k = `${d.string}:${d.fret}`
            const age = recent.get(k)
            return (
              <g
                key={k}
                className={`solo-dot ${d.role}${d.sweet ? ' sweet' : ''}${d.hue !== undefined ? ` hue-${d.hue}` : ''}${age ? ` was-${age}` : ''}${ringSet.has(k) ? ' ringed' : ''}`}
                onClick={onTap ? () => onTap(d) : undefined}
              >
                <circle cx={p.x} cy={p.y} r={R} />
                <text x={p.x} y={p.y + 4.5}>
                  {d.label}
                </text>
              </g>
            )
          })}

          {/* techniques */}
          {now && nowNote && prevNote && now.legato && prevNote.string === nowNote.string && <Legato from={pos(prevNote)} to={pos(nowNote)} kind={now.legato} key={`l${index}`} />}
          {now?.bend && nowNote && <Bend at={pos(nowNote)} semis={now.bend} release={now.release} key={`b${index}`} />}
          {now?.grace && nowNote && <Grace from={pos({ ...nowNote, fret: Math.max(0.6, nowNote.fret - 1.6) })} to={pos(nowNote)} key={`g${index}`} />}
          {now?.vibrato && nowNote && <Vibrato at={pos(nowNote)} key={`v${index}`} />}

          {/* the note playing now */}
          {now?.notes.map((n) => {
            const p = pos(n)
            return (
              <g key={`${index}-${n.string}`} className="solo-now">
                <circle cx={p.x} cy={p.y} r={R * 2.6} fill="url(#solo-glow)" className="solo-now-glow" />
                <circle cx={p.x} cy={p.y} r={R + 3} className="solo-now-dot" />
                <text x={p.x} y={p.y + 5}>
                  {labelOf(n)}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
    </div>
  )
}

type P = { x: number; y: number }

function Legato({ from, to, kind }: { from: P; to: P; kind: 'h' | 'p' | 'slide' }) {
  const mx = (from.x + to.x) / 2
  if (kind === 'slide') {
    return (
      <g className="solo-tech">
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="solo-slide" />
        <text x={mx} y={from.y - 19}>
          slide
        </text>
      </g>
    )
  }
  const top = from.y - 30
  return (
    <g className="solo-tech">
      <path d={`M${from.x} ${from.y - 15} Q${mx} ${top} ${to.x} ${to.y - 15}`} className="solo-arc" />
      <text x={mx} y={top + 4}>
        {kind === 'h' ? 'H' : 'P'}
      </text>
    </g>
  )
}

function Grace({ from, to }: { from: P; to: P }) {
  return (
    <g className="solo-tech">
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="solo-slide" />
    </g>
  )
}

function Bend({ at, semis, release }: { at: P; semis: number; release?: boolean }) {
  const up = at.y - 44
  return (
    <g className="solo-tech solo-bend">
      <path d={`M${at.x + 10} ${at.y - 10} Q${at.x + 22} ${at.y - 24} ${at.x + 22} ${up + 8}`} className="solo-arc" />
      <path d={`M${at.x + 16} ${up + 14} L${at.x + 22} ${up + 4} L${at.x + 28} ${up + 14}`} className="solo-arc" />
      <text x={at.x + 22} y={up - 2}>
        {semis === 2 ? 'full' : semis === 1 ? '½' : semis === 3 ? '1½' : `${semis / 2}`}
        {release ? ' ↓' : ''}
      </text>
    </g>
  )
}

function Vibrato({ at }: { at: P }) {
  const x = at.x + 20
  const y = at.y - 20
  let d = `M${x} ${y}`
  for (let i = 0; i < 4; i++) d += ` q4 -5 8 0 q4 5 8 0`
  return (
    <g className="solo-tech">
      <path d={d} className="solo-wave" />
      <text x={x + 32} y={y - 8}>
        vib
      </text>
    </g>
  )
}
