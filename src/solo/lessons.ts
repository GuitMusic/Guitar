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
 *   ~ vibrato, b bend a whole step, B bend a half step. `>` before a note: accent.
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
  bend?: 1 | 2
  vibrato?: boolean
  accent?: boolean
  /** Notes per beat in this bit of the phrase: 1, 2 (8ths), 3 (triplets) or 4 (16ths). */
  perBeat: number
}

const LENGTHS: Record<string, number> = { w: 4, dh: 3, h: 2, dq: 1.5, q: 1, '8': 0.5, t: 1 / 3, '16': 0.25 }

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
    const m = /^(>?)(\d:\d+(?:\+\d:\d+)*)([hp/~bB]*)$/.exec(tok)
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
  kind: 'maj' | 'min'
  /** Strings 3, 2 and 1, low to high. */
  notes: SoloNote[]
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

export function chordLabel(tonic: number, c: { offset: number; kind: 'maj' | 'min' }) {
  return KEY_NAMES[mod12(tonic + c.offset)] + (c.kind === 'min' ? 'm' : '')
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
 * The plucked notes for a phrase, `spb` seconds per beat. A slide or a held bend doesn't
 * pluck again: the note before it changes pitch. Hammer-ons and pull-offs are quieter.
 */
export function plucksFor(events: SoloEvent[], tuning: number[], spb: number): Pluck[] {
  const out: Pluck[] = []
  let last: Pluck | null = null
  for (const e of events) {
    const t = e.at * spb
    const len = e.beats * spb
    const ring = Math.min(3, len + 0.25)
    if (e.legato === 'slide' && last && e.notes.length === 1) {
      const to = tuning[e.notes[0].string - 1] + e.notes[0].fret
      const time = Math.min(0.14, len * 0.6)
      last.moves = { ...last.moves, slides: [...(last.moves?.slides ?? []), { at: t - time * 0.5, semis: to - last.midi, time }] }
      last.dur = Math.min(4, t + ring - last.t)
      if (e.vibrato) last.moves.vibrato = t + Math.min(0.15, len / 3)
      continue
    }
    const vol = e.legato === 'h' || e.legato === 'p' ? 0.32 : e.accent ? 0.62 : 0.46
    for (const [i, n] of e.notes.entries()) {
      const midi = tuning[n.string - 1] + n.fret
      const p: Pluck = { midi, t: t + i * 0.022, dur: ring, vol: e.notes.length > 1 ? vol * 0.75 : vol }
      if (e.bend) p.moves = { bends: [{ at: p.t + Math.min(0.06, len / 4), semis: e.bend, time: Math.min(0.2, len / 2) }] }
      if (e.vibrato) p.moves = { ...p.moves, vibrato: p.t + Math.min(e.bend ? 0.3 : 0.15, len / 2) }
      out.push(p)
      last = p
    }
  }
  return out
}

/** Index of the event sounding at a beat, or -1 before the first. */
export function eventAt(events: SoloEvent[], beat: number): number {
  let i = -1
  for (let k = 0; k < events.length; k++) if (events[k].at <= beat + 1e-6) i = k
  return i
}

// ---- The lessons

const scene = (s: Omit<Scene, 'events' | 'length'> & { phrase: string }): Scene => {
  const events = parsePhrase(s.phrase)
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
          bpm: 70,
          phrase: '@q 2:8b 2:5 @8 3:7 3:5 @q 4:7 | @q 3:7b @8 3:5 3:7h @h 4:7~ | @8 1:5 1:8 @q 1:8B @8 2:8 2:5 @q 3:7 | @8 3:5 3:7h @dh 4:7~',
          parts: [
            { at: 0, text: 'A whole-step bend on the B string' },
            { at: 4, text: 'Another on the G string, then vibrato' },
            { at: 8, text: 'A half bend: just a little push' },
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
          bpm: 72,
          extra: [{ semis: 6, label: 'b5' }],
          phrase: '@8 5:5 5:6h 5:7h 4:5 @q 4:7 @8 5:7 5:5 | @8 6:8 5:5 5:6 5:5p @h 6:5~ | @8 3:5 3:7 3:8h 3:7p @q 3:5 4:7 | @8 4:5 5:7 @dh 4:7~',
          parts: [
            { at: 0, text: 'Hammer through the blue note on the A string' },
            { at: 8, text: 'And on the G string' },
          ],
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
          phrase: '@8 3:5 3:7h 2:5 2:8 @q 1:5 2:8 | @h 2:5~ r | @8 1:8 1:5p 2:8 2:5 @q 3:7 3:5 | @h 4:7~ r',
          parts: [
            { at: 0, text: 'Question: ends on the 5' },
            { at: 8, text: 'Answer: comes home to the 1' },
          ],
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
