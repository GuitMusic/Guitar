/**
 * The pentatonic scale on the neck, for jamming: its five box shapes, which finger plays
 * each note, short licks to copy, and backing grooves to play over.
 */

export type PentMode = 'minor' | 'major'

/** Semitones above the root for the five notes. */
export const PENT_STEPS: Record<PentMode, number[]> = {
  minor: [0, 3, 5, 7, 10],
  major: [0, 2, 4, 7, 9],
}

/** What musicians call each of the five notes, counted from the root. */
export const DEGREE_LABELS: Record<PentMode, string[]> = {
  minor: ['R', 'b3', '4', '5', 'b7'],
  major: ['R', '2', '3', '5', '6'],
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']

const mod12 = (n: number) => ((n % 12) + 12) % 12

export function pentScale(tonic: number, mode: PentMode): number[] {
  return PENT_STEPS[mode].map((s) => mod12(tonic + s))
}

/** Which of the five notes (0 = root) a pitch class is, or null if it is outside the scale. */
export function pentDegree(tonic: number, mode: PentMode, pc: number): number | null {
  const i = pentScale(tonic, mode).indexOf(mod12(pc))
  return i < 0 ? null : i
}

export interface BoxNote {
  /** 1 = highest string, as in tab. */
  string: number
  fret: number
  midi: number
  /** 0 = root, up to 4. */
  degree: number
  /** Fretting finger: 1 index to 4 little, 0 for an open string. */
  finger: number
}

export interface PentBox {
  /** 0 to 4: Box 1 has the root on the low string under the first finger. */
  index: number
  from: number
  to: number
  /** Two notes per string, from the low string up: the order you play the box in. */
  notes: BoxNote[]
}

/**
 * The five box shapes. Each takes two notes of the scale per string, starting on the low
 * string from one of the scale's notes; Box 1 starts from the root. A box that would start
 * above fret 12 is played an octave lower.
 */
export function pentBoxes(tuning: number[], tonic: number, mode: PentMode): PentBox[] {
  const low = tuning[tuning.length - 1]
  const steps = PENT_STEPS[mode]
  const rootFret = mod12(tonic - low)
  return steps.map((_, n) => {
    let f0 = rootFret + steps[n]
    if (f0 > 12) f0 -= 12
    let midi = low + f0
    let deg = n
    const raw: Omit<BoxNote, 'finger'>[] = []
    for (let s = tuning.length; s >= 1; s--) {
      for (let k = 0; k < 2; k++) {
        raw.push({ string: s, fret: midi - tuning[s - 1], midi, degree: deg })
        const next = (deg + 1) % 5
        midi += mod12(steps[next] - steps[deg]) || 12
        deg = next
      }
    }
    // A shape that would run behind the nut is played an octave up
    if (raw.some((r) => r.fret < 0)) for (const r of raw) Object.assign(r, { fret: r.fret + 12, midi: r.midi + 12 })
    const fretted = raw.map((r) => r.fret).filter((f) => f > 0)
    const min = Math.min(...fretted)
    const from = Math.min(...raw.map((r) => r.fret))
    const to = Math.max(...raw.map((r) => r.fret))
    const notes = raw.map((r) => ({ ...r, finger: r.fret === 0 ? 0 : Math.min(4, r.fret - (from === 0 ? 1 : min) + 1) }))
    return { index: n, from, to, notes }
  })
}

/** A handful of neighbouring notes around a root in the middle of the box: the first notes to jam with. */
export function starterNotes(box: PentBox): BoxNote[] {
  const r = middleRoot(box)
  return box.notes.slice(Math.max(0, r - 1), r + 3)
}

/** Index in box.notes of the root nearest the middle of the box. */
export function middleRoot(box: PentBox, lo = 2, hi = 6): number {
  const roots = box.notes.map((n, i) => (n.degree === 0 ? i : -1)).filter((i) => i >= 0)
  return roots.find((i) => i >= lo && i <= hi) ?? roots.sort((a, b) => Math.abs(a - 5) - Math.abs(b - 5))[0]
}

/** Up the box and back down, for learning the shape. */
export function upAndDown(box: PentBox): BoxNote[] {
  return [...box.notes, ...box.notes.slice(0, -1).reverse()]
}

export interface Lick {
  id: string
  name: string
  /**
   * Steps along the box from a root in its middle (0 = that root), each with its length in
   * beats; a step of null is a rest. `tech`: b bend up to the next note of the box, R bend
   * and let it back down, ~ vibrato, h hammer-on, p pull-off, ^ slide in from below.
   */
  notes: { step: number | null; beats: number; tech?: string }[]
}

const L = (step: number | null, beats: number, tech?: string) => ({ step, beats, tech })

/** Short phrases to copy, two bars long at most, played the way a guitarist would: with bends, vibrato and space. */
export const LICKS: Lick[] = [
  { id: 'home', name: 'Cry and come home', notes: [L(2, 1.5, 'b~'), L(1, 0.5), L(0, 2, '~')] },
  { id: 'there-back', name: 'There and back', notes: [L(null, 0.5), L(0, 0.5), L(1, 0.5, 'h'), L(2, 1.5, '~'), L(1, 0.5), L(0, 0.5, 'p'), L(0, 4, '^~')] },
  { id: 'bounce', name: 'Bounce', notes: [L(0, 0.5), L(0, 0.5), L(2, 1, 'R'), L(null, 0.5), L(0, 0.5), L(-1, 1), L(0, 4, '~')] },
  { id: 'question', name: 'Question', notes: [L(null, 0.5), L(0, 0.5), L(1, 0.5), L(2, 0.5, '^'), L(3, 2, 'b~'), L(null, 4)] },
  { id: 'answer', name: 'Answer', notes: [L(3, 1.5, 'R'), L(2, 0.5), L(1, 0.5), L(0, 1.5, '~'), L(null, 4)] },
  { id: 'fall', name: 'Falling', notes: [L(4, 1.5, 'b~'), L(3, 0.5), L(2, 0.5), L(1, 0.5), L(0, 1), L(-1, 1), L(0, 3, '^~')] },
  { id: 'growl', name: 'Low growl', notes: [L(-2, 0.5), L(-1, 0.5, 'h'), L(-2, 0.5, 'p'), L(null, 0.5), L(-2, 0.5), L(-1, 0.5, 'h'), L(-2, 1, 'p'), L(0, 4, '^~')] },
  { id: 'climb', name: 'Climb to the top', notes: [L(0, 0.5), L(1, 0.5), L(2, 0.5), L(3, 0.5), L(4, 0.5), L(5, 1.5, 'b~'), L(4, 0.5), L(5, 3.5, '~')] },
]

export interface PlacedNote {
  note: BoxNote
  at: number
  beats: number
  tech: string
  /** For a bend: how far up, in semitones (to the next note of the box). */
  bend: number
}

/** A lick placed in a box: the notes to play and when, in beats from its start (rests leave gaps). */
export function lickNotes(box: PentBox, lick: Lick): PlacedNote[] {
  const r = middleRoot(box)
  let at = 0
  const out: PlacedNote[] = []
  for (const n of lick.notes) {
    if (n.step !== null) {
      const i = Math.max(0, Math.min(box.notes.length - 1, r + n.step))
      const above = box.notes[i + 1]
      const gap = above ? above.midi - box.notes[i].midi : 2
      out.push({ note: box.notes[i], at, beats: n.beats, tech: n.tech ?? '', bend: gap >= 1 && gap <= 3 ? gap : 2 })
    }
    at += n.beats
  }
  return out
}

/** How many of the wanted pitch classes were played, in order (other notes in between are fine). */
export function matchedInOrder(wanted: number[], played: number[]): number {
  let i = 0
  for (const p of played) if (i < wanted.length && mod12(p) === mod12(wanted[i])) i++
  return i
}

/**
 * Which of the wanted notes were played, in order, with wrong or extra notes in between
 * forgiven (the longest common run of pitch classes). One flag per wanted note.
 */
export function matchedNotes(wanted: number[], played: number[]): boolean[] {
  const w = wanted.map(mod12)
  const p = played.map(mod12)
  const L = Array.from({ length: w.length + 1 }, () => new Array<number>(p.length + 1).fill(0))
  for (let i = w.length - 1; i >= 0; i--)
    for (let j = p.length - 1; j >= 0; j--) L[i][j] = w[i] === p[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const flags = w.map(() => false)
  let i = 0
  let j = 0
  while (i < w.length && j < p.length) {
    if (w[i] === p[j]) {
      flags[i] = true
      i++
      j++
    } else if (L[i + 1][j] >= L[i][j + 1]) i++
    else j++
  }
  return flags
}

/** Speed trainer: five beats per minute faster, up to the goal. */
export const climbTempo = (bpm: number, goal: number) => Math.min(Math.max(goal, bpm), bpm + 5)

export type ChordKind = 'maj' | 'min' | '7'
export const CHORD_TONES: Record<ChordKind, number[]> = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10] }

export interface GrooveChord {
  /** Semitones above the key's root. */
  offset: number
  kind: ChordKind
}

export interface Groove {
  id: string
  name: string
  mode: PentMode
  about: string
  feel: 'straight' | 'shuffle'
  bass: 'half' | 'pulse' | 'boogie'
  bars: GrooveChord[]
}

const c = (offset: number, kind: ChordKind): GrooveChord => ({ offset, kind })

export const GROOVES: Groove[] = [
  { id: 'vamp', name: 'One chord', mode: 'minor', about: 'One chord, so every note of the box fits. The best place to start.', feel: 'straight', bass: 'half', bars: [c(0, 'min'), c(0, 'min')] },
  { id: 'rock', name: 'Rock: i – bVII – bVI – bVII', mode: 'minor', about: 'A driving rock loop.', feel: 'straight', bass: 'pulse', bars: [c(0, 'min'), c(10, 'maj'), c(8, 'maj'), c(10, 'maj')] },
  { id: 'blues', name: 'Minor blues, 12 bars', mode: 'minor', about: 'The slow blues, with a shuffle feel: long-short, long-short.', feel: 'shuffle', bass: 'boogie', bars: [c(0, 'min'), c(0, 'min'), c(0, 'min'), c(0, 'min'), c(5, 'min'), c(5, 'min'), c(0, 'min'), c(0, 'min'), c(7, 'min'), c(5, 'min'), c(0, 'min'), c(7, 'min')] },
  { id: 'vamp-major', name: 'One chord', mode: 'major', about: 'One chord, so every note of the box fits. The best place to start.', feel: 'straight', bass: 'half', bars: [c(0, 'maj'), c(0, 'maj')] },
  { id: 'pop', name: 'Pop: I – V – vi – IV', mode: 'major', about: 'The most used chords in pop songs.', feel: 'straight', bass: 'pulse', bars: [c(0, 'maj'), c(7, 'maj'), c(9, 'min'), c(5, 'maj')] },
  { id: 'country', name: 'Country: I – IV – I – V', mode: 'major', about: 'A bright, easy country loop.', feel: 'straight', bass: 'half', bars: [c(0, 'maj'), c(5, 'maj'), c(0, 'maj'), c(7, 'maj')] },
  { id: 'blues-major', name: 'Blues, 12 bars', mode: 'major', about: 'The classic 12-bar blues, with a shuffle feel.', feel: 'shuffle', bass: 'boogie', bars: [c(0, '7'), c(0, '7'), c(0, '7'), c(0, '7'), c(5, '7'), c(5, '7'), c(0, '7'), c(0, '7'), c(7, '7'), c(5, '7'), c(0, '7'), c(7, '7')] },
]

export function chordName(tonic: number, ch: GrooveChord): string {
  return NOTE_NAMES[mod12(tonic + ch.offset)] + (ch.kind === 'min' ? 'm' : ch.kind === '7' ? '7' : '')
}

export function chordPcs(tonic: number, ch: GrooveChord): number[] {
  return CHORD_TONES[ch.kind].map((s) => mod12(tonic + ch.offset + s))
}
