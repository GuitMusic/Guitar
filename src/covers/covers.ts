import type { ChordShape } from '../tunings/guide'
import { STANDARD_TUNING } from '../music/notes'

/**
 * Rock and modern songs to play along with the record: each song's chords by section, with an
 * original fingerstyle pattern that suits it. There are no lyrics and nothing transcribed from the
 * recordings (no riffs, melodies or signature parts): chord names and a generic pattern only.
 * Chords, tuning and capo were checked against two or more public chord charts in January 2027.
 */

/** Where a note in a pattern goes: B = the chord's bass string, A = the alternate bass, 3 2 1 = treble strings. */
export type Slot = 'B' | 'A' | 3 | 2 | 1

export interface Pattern {
  id: string
  name: string
  /** 4 = four beats of eighths (8 steps), 6 = 6/8 (6 steps, two beats of three) */
  meter: 4 | 6
  steps: Slot[][]
  about: string
}

const x = null
const shape = (name: string, frets: (number | null)[], fingers: number[], tones: string[], tip?: string, barre?: number): ChordShape => ({ name, frets, fingers, tones, tip, barre, group: '' })

/** Every shape the songs use, by id. Frets and fingers run from the 6th string to the 1st; finger 5 is the thumb. */
export const SHAPES: Record<string, ChordShape> = {
  Em: shape('Em', [0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0], ['E', 'G', 'B']),
  'Em-5': shape('Em', [x, x, 2, 0, 0, 0], [0, 0, 2, 0, 0, 0], ['E', 'G', 'B'], 'Em from the 4th string up: in Drop D the low strings would clash.'),
  Em7: shape('Em7', [0, 2, 2, 0, 3, 3], [0, 1, 2, 0, 3, 4], ['E', 'G', 'B', 'D'], 'Ring and little fingers stay on the 2nd and 1st strings, fret 3, for every chord.'),
  G: shape('G', [3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3], ['G', 'B', 'D']),
  'G-33': shape('G', [3, 2, 0, 0, 3, 3], [2, 1, 0, 0, 3, 4], ['G', 'B', 'D'], 'The rock G: ring and little fingers on fret 3 of the top two strings.'),
  'G/B': shape('G/B', [x, 2, 0, 0, 0, 3], [0, 1, 0, 0, 0, 3], ['B', 'D', 'G'], 'Only the middle finger moves from C: the bass walks down C, B, A.'),
  C: shape('C', [x, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0], ['C', 'E', 'G']),
  'C/B': shape('C/B', [x, 2, 2, 0, 1, 0], [0, 2, 3, 0, 1, 0], ['B', 'C', 'E', 'G'], 'C with the bass one fret lower: the walk down to Am.'),
  Cmaj7: shape('Cmaj7', [x, 3, 2, 0, 0, 0], [0, 3, 2, 0, 0, 0], ['C', 'E', 'G', 'B'], 'C with the index lifted.'),
  Cadd9: shape('Cadd9', [x, 3, 2, 0, 3, 0], [0, 2, 1, 0, 3, 0], ['C', 'E', 'G', 'D'], 'C with the ring finger on the 2nd string, fret 3.'),
  'Cadd9-33': shape('Cadd9', [x, 3, 2, 0, 3, 3], [0, 2, 1, 0, 3, 4], ['C', 'E', 'G', 'D'], 'The rock G shape moved over one string: the top two fingers stay where they are.'),
  Cm: shape('Cm', [x, 3, 5, 5, 4, 3], [0, 1, 3, 4, 2, 1], ['C', 'Eb', 'G'], 'Am shape barred at fret 3. From C, slide straight up.', 3),
  D: shape('D', [x, x, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2], ['D', 'F#', 'A']),
  Dsus4: shape('Dsus4', [x, x, 0, 2, 3, 3], [0, 0, 0, 1, 3, 4], ['D', 'G', 'A'], 'D with the little finger on the 1st string, fret 3.'),
  'D/F#': shape('D/F#', [2, x, 0, 2, 3, 2], [5, 0, 0, 1, 3, 2], ['F#', 'D', 'A'], 'Thumb over the top for the F# in the bass; let it touch the 5th string to mute it.'),
  Dm: shape('Dm', [x, x, 0, 2, 3, 1], [0, 0, 0, 2, 3, 1], ['D', 'F', 'A']),
  Dm7: shape('Dm7', [x, x, 0, 2, 1, 1], [0, 0, 0, 2, 1, 1], ['D', 'F', 'A', 'C'], 'Lay the index across the top two strings at fret 1.'),
  Dsus2: shape('Dsus2', [x, x, 0, 2, 3, 0], [0, 0, 0, 1, 2, 0], ['D', 'E', 'A']),
  Am: shape('Am', [x, 0, 2, 2, 1, 0], [0, 0, 2, 3, 1, 0], ['A', 'C', 'E']),
  'Am/E': shape('Am/E', [0, 0, 2, 2, 1, 0], [0, 0, 2, 3, 1, 0], ['E', 'A', 'C'], 'Am with the low E ringing under it.'),
  Asus2: shape('Asus2', [x, 0, 2, 2, 0, 0], [0, 0, 1, 2, 0, 0], ['A', 'B', 'E']),
  Asus4: shape('Asus4', [x, 0, 2, 2, 3, 0], [0, 0, 1, 2, 3, 0], ['A', 'D', 'E']),
  A: shape('A', [x, 0, 2, 2, 2, 0], [0, 0, 1, 2, 3, 0], ['A', 'C#', 'E']),
  A7sus4: shape('A7sus4', [x, 0, 2, 2, 3, 3], [0, 0, 1, 2, 3, 4], ['A', 'D', 'E', 'G'], 'Same top two fingers again: only the index and middle move.'),
  B: shape('B', [x, 2, 4, 4, 4, 2], [0, 1, 2, 3, 4, 1], ['B', 'D#', 'F#'], 'A shape barred at fret 2. If the barre is hard, skip the 1st string and the index only holds the 5th.', 2),
  B7: shape('B7', [x, 2, 1, 2, 0, 2], [0, 2, 1, 3, 0, 4], ['B', 'D#', 'F#', 'A']),
  Bm: shape('Bm', [x, 2, 4, 4, 3, 2], [0, 1, 3, 4, 2, 1], ['B', 'D', 'F#'], 'Am shape barred at fret 2.', 2),
  'F#': shape('F#', [2, 4, 4, 3, 2, 2], [1, 3, 4, 2, 1, 1], ['F#', 'A#', 'C#'], 'E shape barred at fret 2. Thumb low behind the neck.', 2),
  Fmaj7: shape('Fmaj7', [x, x, 3, 2, 1, 0], [0, 0, 3, 2, 1, 0], ['F', 'A', 'C', 'E'], 'Stands in for F with no barre.'),
}

export const PATTERNS: Record<string, Pattern> = {
  rolling: { id: 'rolling', name: 'Rolling arpeggio', meter: 4, steps: [['B'], [3], [2], [1], ['A'], [3], [2], [1]], about: 'Thumb, then index, middle, ring up the strings, twice a bar. Let every note ring into the next.' },
  ballad: { id: 'ballad', name: 'Ballad arpeggio', meter: 4, steps: [['B'], [3], [2], [3], [1], [3], [2], [3]], about: 'Bass once, then the fingers rock up and back. Soft and even, with the ring finger on top as the highest note.' },
  travis: { id: 'travis', name: 'Travis picking', meter: 4, steps: [['B', 1], [2], ['A'], [3], ['B'], [2], ['A'], [3]], about: 'The thumb swings between two bass strings on every beat while the fingers fill the off-beats. Start with a pinch.' },
  pinch: { id: 'pinch', name: 'Pinch and roll', meter: 4, steps: [['B', 1], [3], [2], [3], ['A', 1], [3], [2], [3]], about: 'Pinch bass and top string together on beats 1 and 3, then roll the inner strings. Fuller than the ballad arpeggio, good for a chorus.' },
  pluck: { id: 'pluck', name: 'Thumb and pluck', meter: 4, steps: [['B'], [], [3, 2, 1], [], ['A'], [], [3, 2, 1], []], about: 'Bass on 1 and 3, the three fingers pluck together on 2 and 4, like a drummer\'s kick and snare. Drives a chorus.' },
  drive: { id: 'drive', name: 'Thumb and pluck, eighths', meter: 4, steps: [['B'], [3, 2, 1], ['A'], [3, 2, 1], ['B'], [3, 2, 1], ['A'], [3, 2, 1]], about: 'The thumb on every beat, a three-finger pluck on every off-beat. Keep the pluck lighter than the bass.' },
  slow: { id: 'slow', name: 'Slow arpeggio', meter: 4, steps: [['B'], [], [3], [2], [1], [], [2], [3]], about: 'Room to breathe: bass, a rest, then up and down once. For slow, heavy songs.' },
  waltz: { id: 'waltz', name: '6/8 arpeggio', meter: 6, steps: [['B'], [3], [2], [1], [2], [3]], about: 'Six even notes: up the strings and back down. Count 1-2-3 4-5-6 with the weight on 1 and 4.' },
  waltzPinch: { id: 'waltzPinch', name: '6/8 pinch', meter: 6, steps: [['B', 1], [3], [2], ['A', 1], [3], [2]], about: 'Pinch on 1 and 4, the inner strings between. A little heavier than the 6/8 arpeggio.' },
}

export type Tuning = 'standard' | 'half-down' | 'drop-d'
export const TUNING_LABEL: Record<Tuning, string> = { standard: 'Standard tuning', 'half-down': 'Half step down (Eb)', 'drop-d': 'Drop D' }
/** How many semitones the open strings sit below standard, for playback at the record's pitch. */
export const TUNING_OFFSET: Record<Tuning, number> = { standard: 0, 'half-down': -1, 'drop-d': 0 }

export interface Section {
  name: string
  /** One entry per bar: a shape id, or two ids with a space for two chords in the bar */
  bars: string[]
  repeat: number
  pattern: string
}

export interface CoverSong {
  id: string
  title: string
  artist: string
  year: number
  /** Key as it sounds on the record */
  key: string
  tuning: Tuning
  capo: number
  /** About the record's tempo: quarter notes per minute in 4/4, dotted quarters in 6/8 */
  bpm: number
  level: 2 | 3 | 4
  about: string
  tuningNote?: string
  sections: Section[]
  tips: string[]
}

export const COVERS: CoverSong[] = [
  {
    id: 'nutshell',
    title: 'Nutshell',
    artist: 'Alice in Chains',
    year: 1994,
    key: 'D# minor',
    tuning: 'half-down',
    capo: 0,
    bpm: 62,
    level: 3,
    about: 'One four-chord loop for the whole song. Slow and dark, so every note has time to ring.',
    tuningNote: 'Tune every string down a half step (Eb Ab Db Gb Bb Eb) to match the record. In standard tuning the same shapes sound a half step higher.',
    sections: [
      { name: 'Intro', bars: ['Cadd9-33', 'Em7', 'G-33', 'Dsus4'], repeat: 2, pattern: 'slow' },
      { name: 'Verse', bars: ['Cadd9-33', 'Em7', 'G-33', 'Dsus4'], repeat: 6, pattern: 'rolling' },
      { name: 'Solo', bars: ['Cadd9-33', 'Em7', 'G-33', 'Dsus4'], repeat: 4, pattern: 'pinch' },
      { name: 'Outro', bars: ['Cadd9-33', 'Em7', 'G-33', 'Dsus4', 'Cadd9-33'], repeat: 1, pattern: 'slow' },
    ],
    tips: [
      'Keep the ring and little fingers on fret 3 of the top two strings the whole song: only the other two fingers move.',
      'Charts write the last chord as D or Dsus4. With the anchor fingers down it is Dsus4; lift the little finger for plain D.',
    ],
  },
  {
    id: 'down-in-a-hole',
    title: 'Down in a Hole',
    artist: 'Alice in Chains',
    year: 1992,
    key: 'G# minor',
    tuning: 'half-down',
    capo: 0,
    bpm: 50,
    level: 3,
    about: 'Three chords in the verse, a falling line in the chorus. Play it from the Unplugged version: slow, open and heavy.',
    tuningNote: 'Tune down a half step (Eb Ab Db Gb Bb Eb) to match the record.',
    sections: [
      { name: 'Verse', bars: ['Asus2', 'G', 'D', 'D'], repeat: 4, pattern: 'slow' },
      { name: 'Chorus', bars: ['Dm', 'Cadd9', 'G', 'G'], repeat: 3, pattern: 'ballad' },
      { name: 'Chorus end', bars: ['Am', 'Fmaj7'], repeat: 1, pattern: 'ballad' },
    ],
    tips: [
      'Charts differ on the chorus (Dm, C, G, then Am and F); this is the common reading, so check it by ear against the record.',
      'Asus2 can be plain Am; Asus2 is closer to the open sound of the record.',
    ],
  },
  {
    id: 'one-last-breath',
    title: 'One Last Breath',
    artist: 'Creed',
    year: 2001,
    key: 'D major',
    tuning: 'standard',
    capo: 0,
    bpm: 63,
    level: 3,
    about: 'The pop loop in D, with F# in the chorus for the lift. Two barre chords, both at fret 2.',
    sections: [
      { name: 'Intro', bars: ['D', 'A', 'Bm', 'G'], repeat: 2, pattern: 'ballad' },
      { name: 'Verse', bars: ['D', 'A', 'Bm', 'G'], repeat: 2, pattern: 'ballad' },
      { name: 'Chorus', bars: ['D', 'F#', 'Bm', 'G'], repeat: 2, pattern: 'pinch' },
      { name: 'Bridge', bars: ['Em', 'G', 'D', 'A', 'Bm', 'G'], repeat: 2, pattern: 'rolling' },
      { name: 'Outro', bars: ['D', 'A', 'Bm', 'G', 'D'], repeat: 1, pattern: 'ballad' },
    ],
    tips: ['Bm to G is the hard change: lift the barre early and let the last eighth of the Bm bar ring open.', 'F# is the E-shape barre at fret 2; the Bm barre is already there, so slide into it.'],
  },
  {
    id: 'with-arms-wide-open',
    title: 'With Arms Wide Open',
    artist: 'Creed',
    year: 1999,
    key: 'C major',
    tuning: 'drop-d',
    capo: 0,
    bpm: 70,
    level: 2,
    about: 'A bass line that walks down C, B, A under the verse, then a big chorus. No barre chords.',
    tuningNote: 'Recorded in Drop D. These shapes leave out the 6th string, so they work in standard tuning too.',
    sections: [
      { name: 'Verse', bars: ['C', 'C/B', 'Am', 'Am'], repeat: 2, pattern: 'travis' },
      { name: 'Chorus', bars: ['Fmaj7', 'C', 'Em-5', 'Dm', 'C', 'C/B', 'Am', 'Am'], repeat: 1, pattern: 'pinch' },
      { name: 'Bridge', bars: ['C', 'C/B', 'Am', 'Am'], repeat: 2, pattern: 'rolling' },
    ],
    tips: [
      'Chord charts for this song disagree (some have E and Dsus2 in the chorus), so treat these as a guide and check them by ear.',
      'Fmaj7 stands in for F; use the full F barre once it is easy.',
    ],
  },
  {
    id: 'nothing-else-matters',
    title: 'Nothing Else Matters',
    artist: 'Metallica',
    year: 1991,
    key: 'E minor',
    tuning: 'standard',
    capo: 0,
    bpm: 46,
    level: 3,
    about: 'A ballad in 6/8 built on open E minor. Count six eighths to the bar: 1-2-3 4-5-6.',
    sections: [
      { name: 'Verse', bars: ['Em', 'D C', 'Em', 'D C', 'Em', 'D C', 'G B7', 'Em'], repeat: 1, pattern: 'waltz' },
      { name: 'Chorus', bars: ['C', 'Am D', 'C', 'Am D', 'C', 'Am D', 'Em', 'Em'], repeat: 1, pattern: 'waltzPinch' },
    ],
    tips: ['The famous intro is a part of its own and is not here: this is the chord backing for the verse and chorus.', 'B7 to Em is the one awkward change: keep the middle finger on the 5th string, fret 2, it is in both chords.'],
  },
  {
    id: 'wish-you-were-here',
    title: 'Wish You Were Here',
    artist: 'Pink Floyd',
    year: 1975,
    key: 'G major',
    tuning: 'standard',
    capo: 0,
    bpm: 60,
    level: 3,
    about: 'Open chords with ringing top strings and a bass that walks through D/F# and Am/E.',
    sections: [
      { name: 'Intro', bars: ['Em7', 'G-33', 'Em7', 'G-33', 'Em7', 'A7sus4', 'Em7', 'A7sus4', 'G-33'], repeat: 1, pattern: 'slow' },
      { name: 'Verse', bars: ['C', 'D/F#', 'Am/E', 'G', 'D/F#', 'C', 'Am', 'G'], repeat: 1, pattern: 'travis' },
    ],
    tips: ['Em7, G and A7sus4 share the ring and little fingers on fret 3: keep them down.', 'D/F# uses the thumb over the neck for the bass. Without it, play plain D and skip the bass.'],
  },
  {
    id: 'dust-in-the-wind',
    title: 'Dust in the Wind',
    artist: 'Kansas',
    year: 1977,
    key: 'C major',
    tuning: 'standard',
    capo: 0,
    bpm: 98,
    level: 3,
    about: 'Fingerpicked from start to end. The changes inside C and A minor (maj7, add9, sus2, sus4) are one finger at a time.',
    sections: [
      { name: 'Intro', bars: ['C', 'Cmaj7', 'Cadd9', 'C', 'Asus2', 'Asus4', 'Am', 'Asus2'], repeat: 1, pattern: 'travis' },
      { name: 'Verse', bars: ['C G/B', 'Am G', 'Dm7', 'Am'], repeat: 2, pattern: 'travis' },
      { name: 'Chorus', bars: ['D/F#', 'G', 'Am', 'Am'], repeat: 2, pattern: 'pinch' },
      { name: 'Outro', bars: ['Am', 'Asus2', 'Asus4', 'Am'], repeat: 2, pattern: 'travis' },
    ],
    tips: ['The record has its own picking part; this Travis pattern fits under it and is a good first way in.', 'C to Cmaj7 to Cadd9: only the finger on the 2nd string moves (fret 1, open, fret 3).'],
  },
  {
    id: 'wonderwall',
    title: 'Wonderwall',
    artist: 'Oasis',
    year: 1995,
    key: 'F# minor',
    tuning: 'standard',
    capo: 2,
    bpm: 87,
    level: 2,
    about: 'Five shapes that all keep the same two fingers on the top strings. Usually strummed; picked, it turns into a soft ballad.',
    sections: [
      { name: 'Verse', bars: ['Em7', 'G-33', 'Dsus4', 'A7sus4'], repeat: 4, pattern: 'rolling' },
      { name: 'Pre-chorus', bars: ['Cadd9-33', 'Dsus4', 'Em7', 'Em7', 'Cadd9-33', 'Dsus4', 'Em7', 'Em7', 'Cadd9-33', 'Dsus4', 'A7sus4', 'A7sus4'], repeat: 1, pattern: 'pinch' },
      { name: 'Chorus', bars: ['Cadd9-33', 'Em7', 'G-33', 'Em7'], repeat: 3, pattern: 'drive' },
    ],
    tips: ['Ring and little fingers never leave fret 3 of the top two strings.', 'The chord names are for the shapes with a capo at fret 2.'],
  },
  {
    id: 'good-riddance',
    title: 'Good Riddance (Time of Your Life)',
    artist: 'Green Day',
    year: 1997,
    key: 'G major',
    tuning: 'standard',
    capo: 0,
    bpm: 95,
    level: 2,
    about: 'G, Cadd9 and D with the top two fingers anchored. Strummed on the record; a Travis pattern makes it a fingerstyle piece.',
    sections: [
      { name: 'Intro', bars: ['G-33', 'Cadd9-33', 'Dsus4', 'Dsus4'], repeat: 2, pattern: 'travis' },
      { name: 'Verse', bars: ['G-33', 'Cadd9-33', 'Dsus4', 'Dsus4', 'G-33', 'Cadd9-33', 'Dsus4', 'Dsus4', 'Em', 'D', 'C', 'G', 'Em', 'D', 'C', 'G'], repeat: 1, pattern: 'travis' },
      { name: 'Chorus', bars: ['Em', 'G', 'Em', 'G', 'Em', 'D', 'G', 'G'], repeat: 1, pattern: 'pinch' },
    ],
    tips: ['Charts write D; with the little finger kept down it is Dsus4, which is how the anchored shapes sound.', 'Keep the thumb steady on every beat, even through the chord changes.'],
  },
  {
    id: 'creep',
    title: 'Creep',
    artist: 'Radiohead',
    year: 1992,
    key: 'G major',
    tuning: 'standard',
    capo: 0,
    bpm: 92,
    level: 3,
    about: 'Four chords, the whole song: G, B, C, then C minor. The B and Cm are barres, a good workout.',
    sections: [
      { name: 'Verse', bars: ['G', 'B', 'C', 'Cm'], repeat: 4, pattern: 'rolling' },
      { name: 'Chorus', bars: ['G', 'B', 'C', 'Cm'], repeat: 2, pattern: 'drive' },
    ],
    tips: ['C to Cm: slide the C shape idea up to the barre at fret 3. Keep the bass on the 5th string.', 'If the B barre is tiring, play B7 (x21202) for now.'],
  },
  {
    id: 'zombie',
    title: 'Zombie',
    artist: 'The Cranberries',
    year: 1994,
    key: 'E minor',
    tuning: 'standard',
    capo: 0,
    bpm: 84,
    level: 2,
    about: 'Em, C, G and D/F# all the way through: the epic minor loop. Quiet picking in the verse, a heavy pluck in the chorus.',
    sections: [
      { name: 'Verse', bars: ['Em', 'Cmaj7', 'G', 'D/F#'], repeat: 4, pattern: 'ballad' },
      { name: 'Chorus', bars: ['Em', 'Cmaj7', 'G', 'D/F#'], repeat: 4, pattern: 'drive' },
    ],
    tips: ['Cmaj7 is what most charts write; plain C works too.', 'The F# bass walks the loop back to Em: make it clear with the thumb.'],
  },
]

export const coverById = (id: string) => COVERS.find((c) => c.id === id)

/** The chords of a bar: one or two shape ids. */
export const barChords = (bar: string) => bar.split(' ')

/** Strings (6 = low E … 1 = high E) the shape plays, lowest first. */
function played(ch: ChordShape): number[] {
  return ch.frets.flatMap((f, i) => (f === null ? [] : [6 - i]))
}

/** The bass string and the alternate bass string a pattern's thumb plays on this chord. */
export function bassStrings(ch: ChordShape): { bass: number; alt: number } {
  const strings = played(ch)
  const bass = strings[0]
  // From the 6th the thumb skips to the 4th, otherwise it goes one string higher
  const alt = bass === 6 ? 4 : Math.max(3, bass - 1)
  return { bass, alt: strings.includes(alt) ? alt : (strings[1] ?? bass) }
}

export interface Note {
  string: number
  fret: number
  /** Which finger picks it: p thumb, i index, m middle, a ring */
  finger: 'p' | 'i' | 'm' | 'a'
}

/** The notes one step of a pattern plays on a chord. Strings the shape mutes are left out. */
export function stepNotes(ch: ChordShape, slots: Slot[]): Note[] {
  const { bass, alt } = bassStrings(ch)
  const out: Note[] = []
  for (const s of slots) {
    const string = s === 'B' ? bass : s === 'A' ? alt : s
    const fret = ch.frets[6 - string]
    if (fret === null || out.some((n) => n.string === string)) continue
    out.push({ string, fret, finger: s === 'B' || s === 'A' ? 'p' : s === 3 ? 'i' : s === 2 ? 'm' : 'a' })
  }
  return out
}

/** MIDI note of a string and fret, at the record's pitch (capo and tuning included). */
export function noteMidi(song: CoverSong, string: number, fret: number): number {
  const open = STANDARD_TUNING[string - 1] + (song.tuning === 'drop-d' && string === 6 ? -2 : 0)
  return open + TUNING_OFFSET[song.tuning] + song.capo + fret
}

/** The shapes a song uses, in order of first appearance. */
export function songShapes(song: CoverSong): string[] {
  return [...new Set(song.sections.flatMap((s) => s.bars.flatMap(barChords)))]
}

/** Links to find the record on YouTube and Spotify, to play along with. */
export function recordLinks(song: CoverSong) {
  const q = encodeURIComponent(`${song.artist} ${song.title}`)
  return { youtube: `https://www.youtube.com/results?search_query=${q}`, spotify: `https://open.spotify.com/search/${q}` }
}

export const FAVS_KEY = 'covers-open'

/** Opens the Rock songs page at a song (Home's shelf uses this). */
export function setCoverOpen(id: string) {
  try {
    localStorage.setItem(FAVS_KEY, id)
  } catch {
    // opens at the last one
  }
}
