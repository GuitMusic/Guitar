/**
 * Soloing lessons: short animated phrases on one area of the neck, each showing a lead
 * guitar idea (mixing rhythms, triads inside a scale shape, sliding between shapes, bends).
 * Every phrase here is original, written for this app.
 *
 * Phrases are written in a small text format, one token per note:
 *   `@8` sets the note length for the notes after it: @w @dh @h @dq @q @8 @t (triplet) @16
 *   `3:7`  string 3, fret 7 (string 1 is the highest, as in tab)
 *   `3:7+2:8+1:7`  notes played together
 *   after a note: h hammer-on, p pull-off, / slide (from the note before, same string),
 *   ~ vibrato, b bend a whole step, B bend a half step, R bend a whole step and let it back
 *   down, ^ slide into the note from two frets below. `>` before a note: accent.
 *   `r` a rest, `|` a bar line (only for reading).
 */

import { pentBoxes, type PentMode } from '../jam/pentatonic'
import type { PitchMoves } from '../audio/pitch'

export const mod12 = (n: number) => ((n % 12) + 12) % 12

export const KEY_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

/** Scale-degree name of a note, counted in semitones from the key's root. */
export const DEGREE_NAME = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

export interface SoloNote {
  string: number
  fret: number
}

export type Legato = 'h' | 'p' | 'slide'

export interface SoloEvent {
  notes: SoloNote[]
  /** Start, in beats from the start of the phrase. */
  at: number
  beats: number
  legato?: Legato
  /** Semitones the string is bent up. */
  bend?: number
  /** Let the bend back down before the next note. */
  release?: boolean
  /** Slide into the note from two frets below. */
  grace?: boolean
  vibrato?: boolean
  accent?: boolean
  /** Notes per beat in this bit of the phrase: 1, 2 (8ths), 3 (triplets) or 4 (16ths). */
  perBeat: number
}

const LENGTHS: Record<string, number> = { w: 4, dh: 3, h: 2, dq: 1.5, q: 1, d8: 0.75, '8': 0.5, t: 1 / 3, '16': 0.25 }

/** Reads a phrase written in the format above. */
export function parsePhrase(text: string): SoloEvent[] {
  const out: SoloEvent[] = []
  let len = 1
  let at = 0
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    if (tok === '|') continue
    if (tok.startsWith('@')) {
      const l = LENGTHS[tok.slice(1)]
      if (l === undefined) throw new Error(`Unknown length ${tok}`)
      len = l
      continue
    }
    if (tok === 'r') {
      at = Math.round((at + len) * 48) / 48
      continue
    }
    const m = /^(>?)(\d:\d+(?:\+\d:\d+)*)([hp/~bBR^]*)$/.exec(tok)
    if (!m) throw new Error(`Can't read ${tok}`)
    const notes = m[2].split('+').map((n) => {
      const [s, f] = n.split(':').map(Number)
      return { string: s, fret: f }
    })
    const flags = m[3]
    const ev: SoloEvent = { notes, at, beats: len, perBeat: len >= 1 ? 1 : Math.round(1 / len) }
    if (flags.includes('h')) ev.legato = 'h'
    if (flags.includes('p')) ev.legato = 'p'
    if (flags.includes('/')) ev.legato = 'slide'
    if (flags.includes('~')) ev.vibrato = true
    if (flags.includes('b')) ev.bend = 2
    if (flags.includes('B')) ev.bend = 1
    if (flags.includes('R')) Object.assign(ev, { bend: 2, release: true })
    if (flags.includes('^')) ev.grace = true
    if (m[1]) ev.accent = true
    out.push(ev)
    // keep triplets exact after three of them
    at = Math.round((at + len) * 48) / 48
  }
  return out
}

export interface ChordCard {
  roman: string
  /** Semitones above the key's root, and the chord's kind, for its name and the backing. */
  offset: number
  kind: ChordKind
  /** Strings 3, 2 and 1, low to high. */
  notes: SoloNote[]
}

export type ChordKind = 'maj' | 'min' | '7'
export interface BackingChord {
  offset: number
  kind: ChordKind
}

export interface Scene {
  /** Small label above the title, e.g. "Tip 1". */
  tag: string
  title: string
  sub: string
  /** How to practise it. */
  how: string[]
  /** Shapes shown on the neck, by id; the first is the home shape. */
  shapes: string[]
  bpm: number
  events: SoloEvent[]
  /** Length in beats, whole bars. */
  length: number
  /** Show the notes-per-beat meter. */
  rhythm?: boolean
  /** Show the picking groups with their accents. */
  picking?: boolean
  /** One chord per bar, in turn. */
  cards?: ChordCard[]
  /** Notes from outside the scale to show, e.g. the blue note. */
  extra?: { semis: number; label: string }[]
  /** Captions that change during the phrase. */
  parts?: { at: number; text: string }[]
  /** The band's chords, one per bar (else the cards, else the key's chord). */
  backing?: BackingChord[]
  /** Shuffle feel: off-beat 8ths come late, long-short, long-short. */
  swing?: boolean
  /** The theory behind the tip, in plain words. */
  theory?: { title: string; lines: string[] }
}

export interface Lesson {
  id: string
  title: string
  sub: string
  mode: PentMode
  /** The key the lesson is written in. */
  tonic: number
  scenes: Scene[]
}

// ---- Shapes

export interface ShapeInfo {
  id: string
  name: string
  /** 0 to 4, for its colour. */
  hue: number
}

/** The five shapes of the major pentatonic, named after the CAGED chord shape each sits on, in the order pentBoxes makes them. */
const MAJOR_SHAPES: ShapeInfo[] = [
  { id: 'E', name: 'E shape', hue: 0 },
  { id: 'D', name: 'D shape', hue: 1 },
  { id: 'C', name: 'C shape', hue: 2 },
  { id: 'A', name: 'A shape', hue: 3 },
  { id: 'G', name: 'G shape', hue: 4 },
]
const MINOR_SHAPES: ShapeInfo[] = [1, 2, 3, 4, 5].map((n, i) => ({ id: String(n), name: `Box ${n}`, hue: i }))

export const shapesOf = (mode: PentMode) => (mode === 'major' ? MAJOR_SHAPES : MINOR_SHAPES)

export interface ShapeOnNeck extends ShapeInfo {
  from: number
  to: number
  notes: (SoloNote & { midi: number })[]
}

/** Every place a shape sits on the neck up to `maxFret`, an octave apart. */
export function shapesOnNeck(tuning: number[], tonic: number, mode: PentMode, ids: string[], maxFret: number): ShapeOnNeck[] {
  const infos = shapesOf(mode)
  const boxes = pentBoxes(tuning, tonic, mode)
  const out: ShapeOnNeck[] = []
  for (const id of ids) {
    const i = infos.findIndex((s) => s.id === id)
    if (i < 0) continue
    const box = boxes[i]
    for (const k of [-12, 0, 12]) {
      const frets = box.notes.map((n) => n.fret + k)
      if (Math.min(...frets) < 0 || Math.max(...frets) > maxFret) continue
      out.push({ ...infos[i], from: box.from + k, to: box.to + k, notes: box.notes.map((n) => ({ string: n.string, fret: n.fret + k, midi: n.midi + k })) })
    }
  }
  return out
}

// ---- Keys

/** How many frets to move a lesson to play it in another key, or null if it doesn't fit on the neck. */
export function shiftFor(lesson: Lesson, tonic: number, maxFret = 18): number | null {
  const d0 = mod12(tonic - lesson.tonic)
  const frets = lesson.scenes.flatMap((s) => [...s.events.flatMap((e) => e.notes), ...(s.cards ?? []).flatMap((c) => c.notes)].map((n) => n.fret))
  const lo = Math.min(...frets)
  const hi = Math.max(...frets)
  const options = [d0, d0 - 12].filter((d) => lo + d >= 1 && hi + d <= maxFret).sort((a, b) => Math.abs(a) - Math.abs(b))
  return options.length ? options[0] : null
}

export function shiftScene(scene: Scene, d: number): Scene {
  if (!d) return scene
  const mv = (n: SoloNote) => ({ ...n, fret: n.fret + d })
  return {
    ...scene,
    events: scene.events.map((e) => ({ ...e, notes: e.notes.map(mv) })),
    cards: scene.cards?.map((c) => ({ ...c, notes: c.notes.map(mv) })),
  }
}

export function chordLabel(tonic: number, c: BackingChord) {
  return KEY_NAMES[mod12(tonic + c.offset)] + (c.kind === 'min' ? 'm' : c.kind === '7' ? '7' : '')
}

// ---- Playing

export interface Pluck {
  midi: number
  /** Seconds from the start of the phrase. */
  t: number
  dur: number
  vol: number
  moves?: PitchMoves
}

/**
 * The plucked notes for a phrase, `spb` seconds per beat. A slide doesn't pluck again: the
 * note before it changes pitch. Hammer-ons and pull-offs are quieter. With `human`, notes
 * on the beat are a little stronger than the ones between, long notes lean in, and
 * loudness and timing wobble a touch, the way a person plays.
 */
export function plucksFor(events: SoloEvent[], tuning: number[], spb: number, human = false): Pluck[] {
  const out: Pluck[] = []
  let last: Pluck | null = null
  let seed = 7
  const wobble = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  for (const [k, e] of events.entries()) {
    const jitter = human && k > 0 ? wobble() * 0.007 : 0
    const t = e.at * spb + jitter
    const len = e.beats * spb
    // let a note ring into the next one a little, like a real string, but stop it when the
    // same string is played again (a string can only sound one note)
    const next = events[k + 1]
    const gap = next ? (next.at - e.at) * spb : len
    let ring = Math.min(4, Math.max(len, gap) + 0.3)
    if (e.notes.length === 1) {
      const again = events.slice(k + 1).find((x) => x.legato !== 'slide' && x.notes.some((n) => n.string === e.notes[0].string))
      if (again) ring = Math.min(ring, Math.max(0.08, (again.at - e.at) * spb + 0.03))
    }
    if (e.legato === 'slide' && last && e.notes.length === 1) {
      const to = tuning[e.notes[0].string - 1] + e.notes[0].fret
      const time = Math.min(0.14, len * 0.6)
      last.moves = { ...last.moves, slides: [...(last.moves?.slides ?? []), { at: t - time * 0.5, semis: to - last.midi, time }] }
      last.dur = Math.min(4, t + ring - last.t)
      if (e.vibrato) last.moves.vibrato = t + Math.min(0.25, len / 3)
      continue
    }
    let vol = e.legato === 'h' || e.legato === 'p' ? 0.32 : e.accent ? 0.62 : 0.46
    if (human) {
      const frac = e.at - Math.floor(e.at)
      const onBar = Math.abs(e.at % 4) < 1e-6
      vol *= frac < 1e-6 ? (onBar ? 1.12 : 1.04) : 0.86
      if (e.beats >= 1) vol *= 1.08
      if (e.bend) vol *= 1.1
      vol *= 1 + wobble() * 0.06
    }
    for (const [i, n] of e.notes.entries()) {
      const midi = tuning[n.string - 1] + n.fret
      const p: Pluck = { midi, t: t + i * 0.022, dur: ring, vol: e.notes.length > 1 ? vol * 0.75 : vol }
      const moves: PitchMoves = {}
      if (e.grace) {
        // start two frets low and slide up at once
        p.midi = midi - 2
        moves.slides = [{ at: p.t + 0.015, semis: 2, time: 0.07 }]
      }
      const base = e.grace ? 2 : 0
      if (e.bend) {
        const up = p.t + Math.min(0.05, len / 5)
        const upTime = Math.min(0.22, len / 2.5)
        moves.bends = [{ at: up, semis: base + e.bend, time: upTime }]
        if (e.release) moves.bends.push({ at: p.t + len * 0.62, semis: base, time: Math.min(0.2, len / 3) })
      }
      if (e.vibrato) moves.vibrato = p.t + Math.min(e.bend ? 0.32 : 0.2, len / 2)
      if (moves.slides || moves.bends || moves.vibrato !== undefined) p.moves = moves
      out.push(p)
      last = p
    }
  }
  return out
}

/** Pitch moves planned from time 0, moved to start at `t` on the audio clock. */
export const movesAt = (m: PitchMoves | undefined, t: number): PitchMoves | undefined =>
  m && {
    slides: m.slides?.map((s) => ({ ...s, at: s.at + t })),
    bends: m.bends?.map((s) => ({ ...s, at: s.at + t })),
    vibrato: m.vibrato === undefined ? undefined : m.vibrato + t,
  }

/** Index of the event sounding at a beat, or -1 before the first. */
export function eventAt(events: SoloEvent[], beat: number): number {
  let i = -1
  for (let k = 0; k < events.length; k++) if (events[k].at <= beat + 1e-6) i = k
  return i
}

// ---- The lessons

/** Where a beat position falls in a shuffle: an off-beat 8th comes two thirds of the way through the beat. */
export function swung(at: number): number {
  const whole = Math.floor(at + 1e-6)
  const frac = at - whole
  return whole + (Math.abs(frac - 0.5) < 1e-6 ? 2 / 3 : frac)
}

const scene = (s: Omit<Scene, 'events' | 'length'> & { phrase: string }): Scene => {
  let events = parsePhrase(s.phrase)
  if (s.swing) events = events.map((e) => ({ ...e, at: swung(e.at), beats: swung(e.at + e.beats) - swung(e.at) }))
  const end = Math.max(...events.map((e) => e.at + e.beats))
  const { phrase: _, ...rest } = s
  return { ...rest, events, length: Math.ceil(end / 4 - 1e-6) * 4 }
}

/** A box played up and back down in 8th notes. */
function upDownPhrase(tuning: number[], tonic: number, mode: PentMode, shape: number): string {
  const box = pentBoxes(tuning, tonic, mode)[shape]
  const seq = [...box.notes, ...box.notes.slice(0, -1).reverse()]
  const last = seq.pop()!
  return '@8 ' + seq.map((x) => `${x.string}:${x.fret}`).join(' ') + ` @q ${last.string}:${last.fret}~`
}

const triad = (roman: string, offset: number, kind: 'maj' | 'min', frets: [number, number, number]): ChordCard => ({
  roman,
  offset,
  kind,
  notes: [
    { string: 3, fret: frets[0] },
    { string: 2, fret: frets[1] },
    { string: 1, fret: frets[2] },
  ],
})

const n = (x: SoloNote) => `${x.string}:${x.fret}`

export function makeLessons(tuning: number[]): Lesson[] {
  const G = 7
  const A = 9
  const cards = [triad('I', 0, 'maj', [7, 8, 7]), triad('vi', 9, 'min', [9, 8, 7]), triad('IV', 5, 'maj', [9, 8, 8]), triad('V', 7, 'maj', [11, 10, 10])]
  const strumBars = cards.map((c) => {
    const [lo, mid, hi] = c.notes.map(n)
    return `@q ${lo}+${mid}+${hi} @8 ${lo} ${mid} ${hi} ${mid} @q ${lo}+${mid}+${hi}`
  })
  const threeBars = cards.map((c) => {
    const [lo, mid, hi] = c.notes.map(n)
    return `@8 >${hi} ${mid} ${lo} >${hi} ${mid} ${lo} >${hi} ${mid}`
  })

  // The five major shapes in the order they climb the neck, two strings of each
  const boxes = pentBoxes(tuning, G, 'major')
    .map((b, i) => ({ b, i }))
    .sort((x, y) => x.b.from - y.b.from)
  const climb = boxes.map(({ b }) => b.notes.filter((x) => x.string <= 2).map(n).join(' ')).join(' ')
  const top = boxes[boxes.length - 1].b.notes.filter((x) => x.string === 1)

  return [
    {
      id: 'c-shape',
      title: 'C shape soloing',
      sub: 'Major pentatonic in the middle of the neck',
      mode: 'major',
      tonic: G,
      scenes: [
        scene({
          tag: 'The shape',
          title: 'The C shape',
          sub: 'Two notes on every string, four frets wide',
          how: [
            'The numbers are scale degrees: 1 is the root, the home note.',
            'Play it up and back down with one finger per fret, slowly.',
            'Say the numbers as you go. Soon you will see the 1s without looking.',
          ],
          shapes: ['C'],
          bpm: 84,
          phrase: upDownPhrase(tuning, G, 'major', 2),
        }),
        scene({
          tag: 'Tip 1',
          title: 'Mix triplets and 16th notes',
          sub: '3 then 4 notes per beat: loose, then tight',
          how: [
            'Count "tri-pul-let" for 3 per beat and "1 e and a" for 4 per beat.',
            'Hammer-ons (H) and pull-offs (P) sound the note with the fretting hand only, so a run stays smooth.',
            'Start at half speed. The change from 3 to 4 is the whole trick.',
          ],
          shapes: ['C'],
          bpm: 60,
          rhythm: true,
          phrase:
            '@t 3:7 3:9h 2:8 2:10 2:8p 3:9 @16 3:7 3:9h 2:8 2:10h 1:7 1:10h 1:7p 2:10 | @t 2:8 3:9 3:7p 4:9 4:7p 5:10 @16 4:9 4:7p 5:10 5:7p @q 5:10h~',
          parts: [
            { at: 0, text: 'Triplets up the shape, with a hammer-on and a pull-off' },
            { at: 2, text: '16th notes: the same idea, tighter' },
            { at: 4, text: 'Back down: a figure in triplets…' },
            { at: 6, text: '…then the same figure in 16ths, and home to the root' },
          ],
        }),
        scene({
          tag: 'Tip 2',
          title: 'Triads on the top 3 strings',
          sub: 'Four chords hiding inside the shape: I, vi, IV and V',
          how: [
            'G to Em moves one note: the D on the G string goes up to E.',
            'Em to C moves one note too: the B on the top string goes up to C.',
            'These little chords are great for fills: strum, then pick the three notes.',
          ],
          shapes: ['C'],
          bpm: 72,
          cards,
          phrase: strumBars.join(' | '),
        }),
        scene({
          tag: 'Tip 2',
          title: 'Arpeggiate in threes',
          sub: 'Eight 8th notes a bar, picked in groups of three',
          how: [
            'Pick high, middle, low, and accent the first of each group.',
            'Groups of three over a beat of two move the accent: on the beat, off the beat, on again.',
            'That shifting accent is what makes the arpeggio roll.',
          ],
          shapes: ['C'],
          bpm: 84,
          cards,
          picking: true,
          phrase: threeBars.join(' | '),
        }),
        scene({
          tag: 'Tip 3',
          title: 'Slide between shapes',
          sub: 'Up into the A shape, down into the D shape',
          how: [
            'A slide (/) is the easiest way to change position: the finger travels and keeps the note ringing.',
            'The shape above starts where the C shape ends, so the two share notes.',
            'Link neighbouring shapes like this and the whole neck opens up.',
          ],
          shapes: ['C', 'A', 'D'],
          bpm: 72,
          phrase:
            '@8 3:7 3:9 2:8 2:10 @q 2:12/ @8 1:12 1:15h | 1:12p 2:15 2:12p 3:14 @h 3:12~ | @8 3:12 3:9/ 3:7 4:9 @q 4:7 @8 4:5/ 5:7 | 5:5 5:7h 4:5 4:7h @h 4:5p~',
          parts: [
            { at: 0, text: 'Start in the C shape' },
            { at: 2, text: 'Slide up into the A shape' },
            { at: 8, text: 'Slide back down through the C shape' },
            { at: 11, text: 'Into the D shape, and home to the root' },
          ],
        }),
        scene({
          tag: 'Solo',
          title: 'Put it together',
          sub: 'An 8-bar solo over G, Em, C and D',
          how: [
            'Play it with the band. Sing it first if you can: if you can sing it, it sounds like music.',
            'Make every long note sing with vibrato, and let the rests really be silent.',
            'Then keep bar 1 and make up your own bar 2.',
          ],
          shapes: ['C'],
          bpm: 76,
          extra: [{ semis: 3, label: 'b3' }],
          backing: [
            { offset: 0, kind: 'maj' },
            { offset: 9, kind: 'min' },
            { offset: 5, kind: 'maj' },
            { offset: 7, kind: 'maj' },
            { offset: 0, kind: 'maj' },
            { offset: 9, kind: 'min' },
            { offset: 7, kind: 'maj' },
            { offset: 0, kind: 'maj' },
          ],
          phrase:
            '@8 r 1:7^ @dq 1:10b~ @8 1:7 @q 2:8~ | @h r @8 2:10 2:8 3:9 2:8 | @q 3:9^~ @8 3:7 3:9h @q 2:8 @8 2:10 2:8p | 3:7 3:9h @q 3:7 @h 2:10~ | @8 r 1:7^ @dq 1:10b~ @8 1:7 @q 2:8~ | @h r @8 2:10 2:8 3:9 3:7 | @8 4:8 4:9h 4:7 r @q 5:10 4:7~ | @h 5:10~ r',
          parts: [
            { at: 0, text: 'Start after the beat, slide in, bend up and let it sing' },
            { at: 4, text: 'Leave a gap, then answer with a short line' },
            { at: 8, text: 'Slide into the E: it is a note of the C chord' },
            { at: 16, text: 'Bar 1 again: repeating an idea is what makes it a tune' },
            { at: 24, text: 'The blue note: b3 hammered up to the 3, then home' },
          ],
          theory: {
            title: 'Why this sounds like a solo and not a scale',
            lines: [
              'Space: it starts after the beat and leaves gaps. A scale never stops.',
              'Repetition: bar 5 is bar 1 again. Your ear hears a tune when an idea comes back.',
              'Long notes on chord notes: each bar lands on a note of the chord playing, and holds it with vibrato.',
              'Bends and slides: the pitch moves between notes, like a voice does.',
              'A blue note: in a major key the blue note is the b3 (B flat in G), hammered up to the 3.',
            ],
          },
        }),
      ],
    },
    {
      id: 'minor-blues',
      title: 'Bends and the blue note',
      sub: 'Minor pentatonic, Box 1, the blues way',
      mode: 'minor',
      tonic: A,
      scenes: [
        scene({
          tag: 'The shape',
          title: 'Box 1',
          sub: 'The minor pentatonic shape everyone starts with',
          how: ['First finger on fret 5 for the whole box.', 'The 1s are the root, on both E strings under your first finger.', 'Up and down, slowly, until your hand finds it alone.'],
          shapes: ['1'],
          bpm: 84,
          phrase: upDownPhrase(tuning, A, 'minor', 0),
        }),
        scene({
          tag: 'Tip 1',
          title: 'Bend up to the next note',
          sub: 'Push the string until it sounds like the next scale note',
          how: [
            'Bend with three fingers on the string, not one: the 3rd finger frets, the 1st and 2nd push with it.',
            'Play the target note first, then bend until the bend matches it.',
            'The half bend at the end pushes the b3 just a little sharp: that bluesy whine.',
          ],
          shapes: ['1'],
          bpm: 72,
          swing: true,
          phrase: '@q 2:8b~ @8 r 2:5 @q 3:7 @8 3:5 4:7 | @h 4:7~ r | @8 r 3:5 @q 3:7R @8 3:5 4:7 @q 4:5 | @8 1:8B 1:5 2:8 2:5 @h 4:7~',
          parts: [
            { at: 0, text: 'Bend the G up to A, add vibrato, then walk down' },
            { at: 4, text: 'Hold the root and let it ring: space' },
            { at: 8, text: 'Bend up and let it back down (R)' },
            { at: 12, text: 'A half bend on the b3, a little whine, then home' },
          ],
        }),
        scene({
          tag: 'Tip 2',
          title: 'Add the blue note',
          sub: 'One extra note, the b5, between 4 and 5',
          how: [
            'The blue note is a passing note: slide or hammer through it, don’t stop on it.',
            'Pentatonic plus the b5 is the blues scale.',
            'Try hammering 4, b5, 5 in one go with fingers 1, 2 and 3.',
          ],
          shapes: ['1'],
          bpm: 76,
          swing: true,
          extra: [{ semis: 6, label: 'b5' }],
          phrase: '@8 5:5 5:6h 5:7h 4:5 @q 4:7~ @8 r 5:7 | 5:5 5:6h 5:7h 4:5 @q 5:7 @8 5:5 6:8 | @h 6:5~ r | @8 3:5 3:7h 3:8h 3:7p 3:5 4:5 @q 4:7^~',
          parts: [
            { at: 0, text: '4, b5, 5: hammer through the blue note' },
            { at: 4, text: 'The same idea again, ending lower' },
            { at: 8, text: 'Rest' },
            { at: 12, text: 'The blue note on the G string, then slide home' },
          ],
          theory: {
            title: 'What is the blue note?',
            lines: [
              'Count the notes of A minor pentatonic up from the root: 1 (A), b3 (C), 4 (D), 5 (E), b7 (G).',
              'The blue note is the b5, “flat five”: the fret between the 4 and the 5. In A it is E flat. It is the blue dot on the neck.',
              'It is not the 7. The b7 (G) is already one of your five notes.',
              'Five notes plus the b5 makes six: that is called the blues scale.',
              'It sounds tense on its own, so use it on the way from 4 to 5 (or back), with a hammer-on or a slide. Don’t stop on it.',
            ],
          },
        }),
        scene({
          tag: 'Tip 3',
          title: 'Question and answer',
          sub: 'Two bars that ask, two bars that answer',
          how: [
            'The question ends on the 5, so it sounds unfinished. The answer comes home to the 1.',
            'Leave the rests empty: silence is part of the phrase.',
            'Then make your own answer to the same question.',
          ],
          shapes: ['1'],
          bpm: 76,
          swing: true,
          phrase: '@8 r 1:5 1:8 1:5 @dq 2:8b~ @8 r | 2:8 2:5 @q 3:7 @h 2:5~ | @8 r 1:5 1:8 1:5 @dq 2:8R @8 2:5 | 3:7 3:5 4:5 @dq 4:7^~ @q r',
          parts: [
            { at: 0, text: 'Question: ends on the 5' },
            { at: 8, text: 'Answer: starts the same way, comes home to the 1' },
          ],
        }),
        scene({
          tag: 'Solo',
          title: 'A 12-bar blues solo',
          sub: 'Bends, the blue note and lots of space, over A7, D7 and E7',
          how: [
            'Listen for the chord changes: bar 5 moves to D7, bar 9 to E7.',
            'Bars 1 and 3 say the same thing twice, then bar 4 answers. That is how the blues talks.',
            'Slow it right down first. The feel (long-short shuffle) matters more than speed.',
          ],
          shapes: ['1'],
          bpm: 84,
          swing: true,
          extra: [{ semis: 6, label: 'b5' }],
          backing: [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map((offset) => ({ offset, kind: '7' as const })),
          phrase:
            '@8 r 3:7 @q 3:7R @8 3:5 4:7 @q 4:5 | @h 4:7~ r | @8 r 3:7 @q 3:7R @8 3:5 4:7 @q 5:7 | @8 5:5 5:6h 5:7h 4:5 @h 4:7~ | @dq 2:8b~ @8 2:5 @q 3:7 @8 3:5 r | 2:8 2:5 @q 3:7~ @h r | @8 r 1:5 1:8 1:5 @q 2:8 2:5 | @h 4:7~ @q r @8 3:5 3:7 | @dq 2:5^~ @8 2:8 @q 2:5 3:7 | @8 3:5 3:7h 3:8h 3:7p @q 3:5 4:7 | @h 4:7~ @8 r 1:8B @q 1:5 | @8 2:8 2:5 3:7 3:5 @h 2:5~',
          parts: [
            { at: 0, text: 'A7: a bend that comes back down' },
            { at: 8, text: 'Say it again…' },
            { at: 12, text: '…and answer through the blue note' },
            { at: 16, text: 'D7: bend up to A, the 5 of D' },
            { at: 24, text: 'Back to A7' },
            { at: 32, text: 'E7: slide into E, the root of the chord' },
            { at: 36, text: 'D7: the blue note on the G string' },
            { at: 40, text: 'A7: a half bend on C, pushing it towards C#' },
            { at: 44, text: 'E7: the turnaround, ends on E to start again' },
          ],
        }),
      ],
    },
    {
      id: 'blues-solos',
      title: 'Blues solos',
      sub: 'Four full solos that travel up the neck',
      mode: 'minor',
      tonic: A,
      scenes: [
        scene({
          tag: 'Slow blues',
          title: 'Slow blues, sweet and sour',
          sub: 'Box 1, then up to Box 4 for the big moment',
          how: [
            'Slow blues is all about the long notes: give every held note a wide, slow vibrato.',
            'Bars 1 and 3 start the same. Bar 9 jumps up the neck, the way a singer goes up for the high line.',
            'Play it at 70% speed with the band before you try full speed.',
          ],
          shapes: ['1', '4'],
          bpm: 56,
          swing: true,
          extra: [
            { semis: 4, label: '3' },
            { semis: 9, label: '6' },
          ],
          backing: [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map((offset) => ({ offset, kind: '7' as const })),
          phrase:
            '@8 r 1:5^ @q 1:8B~ @8 1:5 2:8 @q 2:5~ | @h 4:7~ r | @8 r 1:5^ @q 1:8B~ @8 1:5 2:8 2:5 3:7 | @dq 3:6p~ @8 r @h r | @dq 2:8b~ @8 2:5 @q 3:7 3:5~ | @8 3:7 3:5p 4:7 r @h 4:4^~ | @8 r 2:5 2:8 2:5 @q 3:7 @8 3:5 3:6h | @h 4:7~ @q r @8 5:10 5:12h | @dq 2:15b~ @8 2:13 @q 3:14 @8 3:12 r | 1:12 @q 1:15R @8 1:12 2:15 2:13 @q 3:14 | @8 3:14 3:12p 4:14 4:12p @q 5:12~ @8 r 4:12 | 4:14 4:12p 5:15 5:12p @h 6:12~',
          parts: [
            { at: 0, text: 'A7: push the C up a little towards C#' },
            { at: 8, text: 'The same start again…' },
            { at: 12, text: '…landing on C#, the sweet major 3rd' },
            { at: 16, text: 'D7: bend up to A, then the F#, D7’s own 3rd' },
            { at: 24, text: 'A7: C hammered to C#, then climb up the neck' },
            { at: 32, text: 'E7: up in Box 4, bend D up to E' },
            { at: 36, text: 'D7: bend and let it down' },
            { at: 40, text: 'Walk back down to E for the turnaround' },
          ],
          theory: {
            title: 'Sweet and sour: mixing minor and major',
            lines: [
              'The five minor pentatonic notes are the “sour” side of the blues. The blues chords are major, so good players add two “sweet” notes too.',
              'The 3 (C# in A): hammer the b3 (C) up to it, or bend the C a little sharp. That rub between C and C# is a blue note in its own right.',
              'The 6 (F# in A): it is the 3rd of the D7 chord, so it sounds great in bars 5 and 6.',
              'Those sweet notes come from A major pentatonic, which is the same box shape moved three frets down, starting at fret 2.',
            ],
          },
        }),
        scene({
          tag: 'Shuffle',
          title: 'Fast shuffle',
          sub: 'Short riffs, repeated, in Box 5 and Box 1',
          how: [
            'At this speed, play small: a three-note idea, played again and again, drives harder than lots of notes.',
            'Mute the string after each short note so the rests really are silent.',
            'Bar 7 slides down into Box 5, the low shape under Box 1.',
          ],
          shapes: ['5', '1'],
          bpm: 112,
          swing: true,
          extra: [
            { semis: 4, label: '3' },
            { semis: 9, label: '6' },
          ],
          backing: [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map((offset) => ({ offset, kind: '7' as const })),
          phrase:
            '@8 4:5 4:7h 3:5 r 4:5 4:7h 3:5 r | 4:5 4:7h 3:5 3:7 @q 3:5~ r | @8 4:5 4:7h 3:5 r 4:5 4:7h 3:5 r | 3:5 3:7h 2:5 2:8 @q 2:5 r | @8 3:7 3:7 @q 3:7R @8 3:5 4:7 r 4:5 | 4:4 4:5h 4:7 r 4:4 4:5h 4:7 r | 3:5 3:2/ 4:5 4:2 @q 5:5 @8 5:3 5:5h | @h 6:5~ r | @dq 2:5^~ @8 2:3 @q 3:5 3:2 | @8 3:2 3:5h 3:2p 4:4 @h 4:7^~ | @8 r 3:5 3:6h 3:7 @q 3:5 @8 4:7 r | 2:5 2:8 2:5 3:7 @h 2:5~',
          parts: [
            { at: 0, text: 'A riff of three notes…' },
            { at: 4, text: '…played again with a new ending' },
            { at: 16, text: 'D7: the D bent and released, then F# to G' },
            { at: 24, text: 'Slide down into Box 5' },
            { at: 32, text: 'E7: slide into E' },
            { at: 40, text: 'C, C#, D: a chromatic walk up' },
          ],
          theory: {
            title: 'Why repeating works',
            lines: [
              'Your ear loves patterns. Play an idea twice and it becomes a riff. Change its ending the third time and it tells a story.',
              'Over a fast shuffle, rests make the groove: the band fills the gaps for you.',
            ],
          },
        }),
        scene({
          tag: 'Minor blues',
          title: 'Minor blues, up three boxes',
          sub: 'Am, Dm and Em: darker, and the same idea one box higher',
          how: [
            'Bars 1 and 3 are the same rhythm, one box apart: a sequence. It pulls the listener up the neck with you.',
            'The chords are minor here, so leave out the sweet C#: the minor pentatonic fits perfectly.',
            'Play it straight, not swung, and let the bends cry.',
          ],
          shapes: ['1', '2', '3'],
          bpm: 66,
          backing: [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map((offset) => ({ offset, kind: 'min' as const })),
          phrase:
            '@q r 1:5 @q 1:8b~ @8 1:5 1:8 | 1:5 2:8 @dh 2:5~ | @q r 1:8 @q 1:10b~ @8 1:8 1:10 | 1:8 2:10 @dh 2:8~ | @8 r 2:10 @q 2:13R @8 2:10 1:10 @q 1:12~ | @8 1:12 1:10p 2:13 @dq 2:10p~ @q r | @8 r 3:9 @q 3:12b~ @8 3:9 4:12 @q 4:10 | @h 5:12~ r | @dq 1:12^~ @8 1:10 @q 2:13 2:10 | @8 2:10 2:13h 2:10p 3:12 @h 4:12~ | @8 r 4:10 4:12h 4:10p @h 5:12~ | @8 5:10 5:12h 5:10p 6:10 @h 6:12^~',
          parts: [
            { at: 0, text: 'Am: a bend in Box 1' },
            { at: 8, text: 'The same idea in Box 2' },
            { at: 16, text: 'Dm: Box 2 to 3, bend C up to D, Dm’s root' },
            { at: 24, text: 'Am: Box 3, bend G up to A' },
            { at: 32, text: 'Em: slide into E' },
            { at: 40, text: 'Down to the low E for the turnaround' },
          ],
          theory: {
            title: 'Minor blues',
            lines: [
              'Same 12 bars, but every chord is minor: Am, Dm and Em.',
              'All five notes of A minor pentatonic fit every chord, so you can relax and focus on feel.',
            ],
          },
        }),
        scene({
          tag: 'Whole neck',
          title: 'Climb the whole neck',
          sub: 'Box 5 to Box 4, one slide at a time, then back down',
          how: [
            'Every two bars, a slide on the G and B strings takes you into the next box.',
            'The top notes of one box are the bottom notes of the next, so you are never lost.',
            'Once it flows, play only bars 1 to 8 and make up your own slides.',
          ],
          shapes: ['5', '1', '2', '3', '4'],
          bpm: 88,
          swing: true,
          extra: [{ semis: 4, label: '3' }],
          backing: [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map((offset) => ({ offset, kind: '7' as const })),
          phrase:
            '@8 4:2 4:5h 3:2 3:5h @q 2:5~ @8 r 3:5 | 3:5 3:7/ 2:5 2:8/ @h 2:8~ | @8 r 1:5 1:8 1:5 @q 2:8b~ @8 2:5 3:7 | 3:7 3:9/ 2:8 2:10/ @h 1:10~ | @8 r 1:8 1:10 1:8 @q 2:10~ @8 2:8 3:9 | 3:9 3:12/ 2:10 2:13/ @h 1:12~ | @8 r 1:10 1:12 1:10 @q 2:13B~ @8 2:10 3:12 | 3:12 3:14/ 2:13 2:15/ @h 1:15~ | @dq 1:12^~ @8 1:15 @q 1:17b~ @8 1:15 1:12 | 2:15 2:13p 3:14 3:12p @h 2:15^~ | @8 2:13 2:10/ 3:12 3:9/ 4:10 4:7/ @q 5:7 | @8 5:7 5:5p 6:8 6:5p @h 5:7^~',
          parts: [
            { at: 0, text: 'Box 5, low on the neck' },
            { at: 4, text: 'Slide up into Box 1' },
            { at: 12, text: 'Slide up into Box 2' },
            { at: 20, text: 'Slide up into Box 3' },
            { at: 28, text: 'Slide up into Box 4' },
            { at: 32, text: 'E7: at the top, bend A up to B' },
            { at: 40, text: 'Slide all the way back down' },
          ],
          theory: {
            title: 'How the five boxes join up',
            lines: [
              'The same five notes repeat all along the neck. The five boxes are just five windows onto them.',
              'Each box starts where the last one ends: Box 5 (frets 2 to 5), Box 1 (5 to 8), Box 2 (7 to 10), Box 3 (9 to 13), Box 4 (12 to 15), then Box 5 again an octave up.',
              'A slide is the easy way across: it keeps the note singing while your hand moves.',
            ],
          },
        }),
      ],
    },
    {
      id: 'five-shapes',
      title: 'All five shapes',
      sub: 'Major pentatonic across the whole neck',
      mode: 'major',
      tonic: G,
      scenes: [
        scene({
          tag: 'The map',
          title: 'Meet the five shapes',
          sub: 'E, D, C, A, G: each one starts where the last one ends',
          how: [
            'The five shapes are the same five notes, in five places.',
            'Each shape is named after the open chord shape it sits around.',
            'Learn one new shape at a time, and always know where its 1s are.',
          ],
          shapes: ['E', 'D', 'C', 'A', 'G'],
          bpm: 80,
          phrase: `@8 ${climb} @h ${n(top[1])}~`,
          parts: boxes.map(({ i }, k) => ({ at: k * 2, text: `${MAJOR_SHAPES[i].name}: the top two strings` })),
        }),
        scene({
          tag: 'Tip',
          title: 'Slide through them all',
          sub: 'One long line, from the E shape to the G shape and back',
          how: [
            'Each slide (/) carries you into the next shape.',
            'Keep the slides short and in time: land the new note on the beat.',
            'Once it flows, make up your own line: two notes, slide, two notes, slide.',
          ],
          shapes: ['E', 'D', 'C', 'A', 'G'],
          bpm: 72,
          phrase:
            '@8 3:4 3:7/ 2:5 2:8/ 1:7 1:10/ 2:10 2:8p | 3:9 3:12/ 2:12 2:15/ 1:12 1:15h @q 1:17/ | @8 1:15 1:12p 2:15 2:12p 3:14 3:12p 4:14 4:12p | 3:12 3:9/ 4:9 4:7p 5:7 5:5p @q 6:3~',
          parts: [
            { at: 0, text: 'Up from the E shape through D and C' },
            { at: 4, text: 'On into the A and G shapes' },
            { at: 8, text: 'Down the G shape' },
            { at: 12, text: 'Slide down through C and D, home to the E shape' },
          ],
        }),
      ],
    },
  ]
}
