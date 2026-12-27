import type { ChordShape } from '../tunings/guide'
import { STANDARD_TUNING, parsePitchClass } from '../music/notes'
import { keyChords, tonicName, type Key, type Quality } from '../theory/theory'

/** What kind of chord a shape is, which decides its formula and where it lives in a key. */
export type Kind = 'maj' | 'min' | '7' | 'maj7' | 'm7' | 'sus2' | 'sus4' | 'add9' | 'slash'

export interface LearnChord extends ChordShape {
  id: string
  kind: Kind
  /** One line on why this chord comes at this point in the order. */
  why: string
}

export interface Stage {
  id: string
  title: string
  about: string
  chords: LearnChord[]
}

const c = (id: string, name: string, kind: Kind, frets: (number | null)[], fingers: number[], tones: string[], why: string, tip: string, barre?: number): LearnChord => ({
  id,
  name,
  kind,
  frets,
  fingers,
  tones,
  why,
  tip,
  barre,
  group: '',
})
const x = null

/**
 * The chords, in the order to learn them: each stage needs the ones before it, and inside a
 * stage the most useful (or easiest) chord comes first. Frets and fingers run from the 6th
 * string to the 1st; finger 5 is the thumb.
 */
export const STAGES: Stage[] = [
  {
    id: 'open',
    title: 'The first eight',
    about: 'Open chords: no barre, open strings ringing. These eight play most songs in G, C, D and A, so learn them before anything else.',
    chords: [
      c('Em', 'Em', 'min', [0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0], ['E', 'G', 'B'], 'Two fingers, all six strings: the easiest full chord.', 'Keep both fingers on the tips so the open 3rd string rings.'),
      c('Am', 'Am', 'min', [x, 0, 2, 2, 1, 0], [0, 0, 2, 3, 1, 0], ['A', 'C', 'E'], 'Em moved over one string, plus your index finger.', 'Same 2-3 shape as Em, one string higher. Add the index on the 2nd string.'),
      c('C', 'C', 'maj', [x, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0], ['C', 'E', 'G'], 'The home chord of C major. Am to C moves only one finger.', 'From Am, keep fingers 1 and 2 where they are and move the ring finger to the 5th string.'),
      c('G', 'G', 'maj', [3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3], ['G', 'B', 'D'], 'The home chord of G, the most common key on guitar.', 'Arch the fingers high so the open 4th, 3rd and 2nd strings ring.'),
      c('D', 'D', 'maj', [x, x, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2], ['D', 'F#', 'A'], 'With G and C it makes the I, IV and V of G major.', 'A small triangle on the top three strings. Strum from the 4th string only.'),
      c('E', 'E', 'maj', [0, 2, 2, 1, 0, 0], [0, 2, 3, 1, 0, 0], ['E', 'G#', 'B'], 'Em plus one finger. It is also the shape the F barre is built on.', 'Play Em, then add the index on the 3rd string, fret 1.'),
      c('A', 'A', 'maj', [x, 0, 2, 2, 2, 0], [0, 0, 1, 2, 3, 0], ['A', 'C#', 'E'], 'With D and E it plays songs in A. Its shape is the A-shape barre.', 'Three fingers in a row on fret 2. Squeeze them in at an angle so the open 1st string rings.'),
      c('Dm', 'Dm', 'min', [x, x, 0, 2, 3, 1], [0, 0, 0, 2, 3, 1], ['D', 'F', 'A'], 'The sad sister of D, and the ii chord of C major.', 'Like D, but the index drops to fret 1 on the 1st string.'),
    ],
  },
  {
    id: 'sevenths',
    title: 'Seventh chords',
    about: 'Add one note to a major chord and it wants to move on. These are the V chords that pull home, and the sound of the blues.',
    chords: [
      c('E7', 'E7', '7', [0, 2, 0, 1, 0, 0], [0, 2, 0, 1, 0, 0], ['E', 'G#', 'B', 'D'], 'E with one finger lifted. The V of A, and the first blues chord.', 'Play E and lift the ring finger: the open 4th string adds the 7th.'),
      c('A7', 'A7', '7', [x, 0, 2, 0, 2, 0], [0, 0, 2, 0, 3, 0], ['A', 'C#', 'E', 'G'], 'The V of D and the IV of the blues in E.', 'Like A with the middle string left open.'),
      c('D7', 'D7', '7', [x, x, 0, 2, 1, 2], [0, 0, 0, 2, 1, 3], ['D', 'F#', 'A', 'C'], 'The V of G: it pulls straight back to G.', 'An upside-down D triangle. Strum from the 4th string.'),
      c('B7', 'B7', '7', [x, 2, 1, 2, 0, 2], [0, 2, 1, 3, 0, 4], ['B', 'D#', 'F#', 'A'], 'The V of E. Needed for every blues and song in E.', 'All four fingers. Place the middle finger first, then the index tucks in behind it.'),
      c('G7', 'G7', '7', [3, 2, 0, 0, 0, 1], [3, 2, 0, 0, 0, 1], ['G', 'B', 'D', 'F'], 'The V of C: makes C sound like home.', 'G with the fingers flipped: index on the 1st string, fret 1.'),
      c('C7', 'C7', '7', [x, 3, 2, 3, 1, 0], [0, 3, 2, 4, 1, 0], ['C', 'E', 'Bb'], 'The V of F and the IV of the blues in G.', 'Play C and add the little finger on the 3rd string, fret 3.'),
    ],
  },
  {
    id: 'f',
    title: 'The F chord',
    about: 'F is the wall most players hit. Climb it in three steps: no barre, a small barre on two strings, then the full barre.',
    chords: [
      c('Fmaj7', 'Fmaj7', 'maj7', [x, x, 3, 2, 1, 0], [0, 0, 3, 2, 1, 0], ['F', 'A', 'C', 'E'], 'Step 1: an F sound with no barre. Use it in place of F at first.', 'Like C moved one string up, with the open 1st string ringing.'),
      c('F-small', 'F (small)', 'maj', [x, x, 3, 2, 1, 1], [0, 0, 3, 2, 1, 1], ['F', 'A', 'C'], 'Step 2: lay the index across two strings.', 'Flatten the index over the 2nd and 1st strings at fret 1. Roll it a little onto its bony side.', 1),
      c('F', 'F', 'maj', [1, 3, 3, 2, 1, 1], [1, 3, 4, 2, 1, 1], ['F', 'A', 'C'], 'Step 3: the full barre. The E shape, moved up one fret.', 'Index straight across fret 1, thumb low behind the neck, elbow in. Pull back with the arm rather than squeezing.', 1),
    ],
  },
  {
    id: 'e-barre',
    title: 'Barre chords: E shape',
    about: 'The full F, slid up the neck, plays every major chord. Lift one finger for minor or seventh. The root is on the 6th string.',
    chords: [
      c('G-barre', 'G (barre)', 'maj', [3, 5, 5, 4, 3, 3], [1, 3, 4, 2, 1, 1], ['G', 'B', 'D'], 'The F shape at fret 3. Each fret up is a new chord.', 'Slide the whole F shape up two frets. The fret under your index names the chord.', 3),
      c('Fm', 'Fm', 'min', [1, 3, 3, 1, 1, 1], [1, 3, 4, 1, 1, 1], ['F', 'Ab', 'C'], 'Em shape plus a barre: every minor chord.', 'F with the middle finger lifted. The barre now holds four strings.', 1),
      c('F#m', 'F#m', 'min', [2, 4, 4, 2, 2, 2], [1, 3, 4, 1, 1, 1], ['F#', 'A', 'C#'], 'The vi chord of A major, used in a lot of songs.', 'The Fm shape one fret higher. Easier than Fm, the strings are lower here.', 2),
      c('Gm', 'Gm', 'min', [3, 5, 5, 3, 3, 3], [1, 3, 4, 1, 1, 1], ['G', 'Bb', 'D'], 'The ii of F and the i of G minor.', 'The Fm shape at fret 3.', 3),
      c('F7', 'F7', '7', [1, 3, 1, 2, 1, 1], [1, 3, 1, 2, 1, 1], ['F', 'A', 'C', 'Eb'], 'E7 shape with a barre: the blues in any key.', 'F with the little finger lifted. The barre covers the 4th string too.', 1),
    ],
  },
  {
    id: 'a-barre',
    title: 'Barre chords: A shape',
    about: 'The A shape with a barre, root on the 5th string. With the E shape you can play any chord in two places.',
    chords: [
      c('Bm', 'Bm', 'min', [x, 2, 4, 4, 3, 2], [0, 1, 3, 4, 2, 1], ['B', 'D', 'F#'], 'The vi of D and the iii of G: the barre chord you need first.', 'Barre fret 2 from the 5th string down, then the Am shape two frets up. Skip the 6th string.', 2),
      c('C-barre', 'C (barre)', 'maj', [x, 3, 5, 5, 5, 3], [0, 1, 2, 3, 4, 1], ['C', 'E', 'G'], 'The A shape at fret 3. Each fret up is a new chord.', 'Barre fret 3, then three fingers in a row on fret 5. Many players use one ring-finger barre for those three.', 3),
      c('Bb', 'Bb', 'maj', [x, 1, 3, 3, 3, 1], [0, 1, 2, 3, 4, 1], ['Bb', 'D', 'F'], 'The IV of F. The A shape at fret 1.', 'Same as C (barre), two frets lower.', 1),
      c('C#m', 'C#m', 'min', [x, 4, 6, 6, 5, 4], [0, 1, 3, 4, 2, 1], ['C#', 'E', 'G#'], 'The vi of E and the iii of A.', 'The Bm shape two frets higher.', 4),
      c('Bm7', 'Bm7', 'm7', [x, 2, 4, 2, 3, 2], [0, 1, 3, 1, 2, 1], ['B', 'D', 'F#', 'A'], 'A softer Bm, easier to hold.', 'Bm with the little finger lifted.', 2),
    ],
  },
  {
    id: 'colour',
    title: 'Colour chords',
    about: 'Sevenths, suspended and added notes: small changes to chords you know that make fingerstyle sound rich. Most are easier than the plain chord.',
    chords: [
      c('Em7', 'Em7', 'm7', [0, 2, 0, 0, 3, 0], [0, 2, 0, 0, 3, 0], ['E', 'G', 'B', 'D'], 'A softer Em, and it shares fingers with G and Cadd9.', 'Middle finger on the 5th string, ring finger on the 2nd string.'),
      c('Cadd9', 'Cadd9', 'add9', [x, 3, 2, 0, 3, 3], [0, 2, 1, 0, 3, 4], ['C', 'E', 'G', 'D'], 'Pairs with the G below: ring and little fingers never move.', 'Ring and little on fret 3 of the top two strings, then the C bass with fingers 2 and 1.'),
      c('G-rock', 'G (full)', 'maj', [3, 2, 0, 0, 3, 3], [2, 1, 0, 0, 3, 4], ['G', 'B', 'D'], 'A fuller G that moves to Cadd9, D and Em7 easily.', 'Ring and little on fret 3 of the top two strings. Swap with Cadd9 by moving only two fingers.'),
      c('Am7', 'Am7', 'm7', [x, 0, 2, 0, 1, 0], [0, 0, 2, 0, 1, 0], ['A', 'C', 'E', 'G'], 'Am with a finger lifted: easier and softer.', 'Play Am and lift the ring finger.'),
      c('Cmaj7', 'Cmaj7', 'maj7', [x, 3, 2, 0, 0, 0], [0, 3, 2, 0, 0, 0], ['C', 'E', 'G', 'B'], 'A dreamy C: the I chord of a jazz cadence.', 'C with the index lifted, so the open 2nd string rings.'),
      c('Dm7', 'Dm7', 'm7', [x, x, 0, 2, 1, 1], [0, 0, 0, 2, 1, 1], ['D', 'F', 'A', 'C'], 'The ii of C: with G7 and Cmaj7 it makes the jazz ii–V–I.', 'Index flat across the top two strings at fret 1.', 1),
      c('Dsus4', 'Dsus4', 'sus4', [x, x, 0, 2, 3, 3], [0, 0, 0, 1, 3, 4], ['D', 'G', 'A'], 'D with the 3rd raised a step. Play D, Dsus4, D for movement.', 'Play D and add the little finger on the 1st string, fret 3.'),
      c('Dsus2', 'Dsus2', 'sus2', [x, x, 0, 2, 3, 0], [0, 0, 0, 1, 3, 0], ['D', 'E', 'A'], 'D with the 3rd lowered a step. Open and floating.', 'Play D and lift the middle finger.'),
      c('Asus2', 'Asus2', 'sus2', [x, 0, 2, 2, 0, 0], [0, 0, 1, 2, 0, 0], ['A', 'B', 'E'], 'A with an open, shimmering top.', 'A with the 2nd string left open.'),
      c('Asus4', 'Asus4', 'sus4', [x, 0, 2, 2, 3, 0], [0, 0, 1, 2, 3, 0], ['A', 'D', 'E'], 'A with the 3rd raised. A, Asus4, A is a classic move.', 'Ring finger moves from fret 2 to fret 3 on the 2nd string.'),
    ],
  },
  {
    id: 'slash',
    title: 'Bass-note chords',
    about: 'A chord over a different bass note, written chord/bass. Fingerstyle loves them: the bass walks while the chord stays. Play these after the open chords feel easy.',
    chords: [
      c('G/B', 'G/B', 'slash', [x, 2, 0, 0, 0, 3], [0, 1, 0, 0, 0, 3], ['G', 'B', 'D'], 'Walks the bass from C down to G, or from G up to C.', 'G with the 6th string dropped: the index on the 5th string carries the bass.'),
      c('C/G', 'C/G', 'slash', [3, 3, 2, 0, 1, 0], [3, 4, 2, 0, 1, 0], ['C', 'E', 'G'], 'C over a low G: a deeper C for fingerstyle.', 'Play C and add the ring finger on the 6th string; the little finger takes the 5th.'),
      c('Am/G', 'Am/G', 'slash', [3, 0, 2, 2, 1, 0], [4, 0, 2, 3, 1, 0], ['A', 'C', 'E', 'G'], 'The walk Am, Am/G, F: a descending bass line.', 'Am with the little finger reaching to fret 3 on the 6th string.'),
      c('D/F#', 'D/F#', 'slash', [2, x, 0, 2, 3, 2], [5, 0, 0, 1, 3, 2], ['D', 'F#', 'A'], 'Walks the bass from G to Em: G, D/F#, Em.', 'D, with the thumb hooked over the neck on the 6th string, fret 2 (T). Mute the 5th string with it too.'),
    ],
  },
]

export const ALL_CHORDS: LearnChord[] = STAGES.flatMap((s) => s.chords)
export const chordById = (id: string) => ALL_CHORDS.find((ch) => ch.id === id)

/** MIDI notes the shape sounds, lowest string first. */
export function shapeMidis(ch: ChordShape): number[] {
  return ch.frets.flatMap((f, i) => (f === null ? [] : [STANDARD_TUNING[5 - i] + f]))
}

const FINGER = ['', 'index (1)', 'middle (2)', 'ring (3)', 'little (4)', 'thumb (T)']

/** How to put the chord down, step by step: the barre first, then the fingers from the bass up. */
export function fretSteps(ch: LearnChord): string[] {
  const steps: string[] = []
  const barred = ch.barre ? ch.frets.map((f, i) => (f === ch.barre && ch.fingers[i] === 1 ? 6 - i : 0)).filter(Boolean) : []
  if (barred.length > 1) steps.push(`Lay your index flat across fret ${ch.barre}, from string ${Math.max(...barred)} to string ${Math.min(...barred)}.`)
  ch.frets.forEach((f, i) => {
    if (!f || (barred.length > 1 && ch.fingers[i] === 1 && f === ch.barre)) return
    steps.push(`${FINGER[ch.fingers[i]][0].toUpperCase()}${FINGER[ch.fingers[i]].slice(1)}: string ${6 - i}, fret ${f}.`)
  })
  const played = ch.frets.map((f, i) => (f === null ? null : 6 - i)).filter((s): s is number => s !== null)
  const muted = ch.frets.map((f, i) => (f === null ? 6 - i : null)).filter((s): s is number => s !== null)
  steps.push(
    muted.length === 0
      ? 'Play all six strings.'
      : `Play from string ${Math.max(...played)} down to string 1; don't play string ${muted.sort((a, b) => b - a).join(' or ')}.`,
  )
  return steps
}

const INTERVAL_NAMES: Record<number, string> = { 0: 'R', 1: 'b2', 2: '9', 3: 'b3', 4: '3', 5: '4', 6: 'b5', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7' }
/** The root of a shape: its first tone (for G/B that is G, not the bass). */
export const rootOf = (ch: LearnChord) => parsePitchClass(ch.tones[0])!
/** Each chord tone with its name and its step from the root (R, 3, 5, b7 …). */
export function chordTones(ch: LearnChord): { name: string; degree: string }[] {
  const r = rootOf(ch)
  return ch.tones.map((t) => {
    const semis = (((parsePitchClass(t)! - r) % 12) + 12) % 12
    return { name: t, degree: ch.kind === 'sus2' && semis === 2 ? '2' : INTERVAL_NAMES[semis] }
  })
}

export const FORMULA: Record<Kind, string> = {
  maj: 'A major triad: root, major 3rd (4 frets up) and 5th. Bright and settled.',
  min: 'A minor triad: root, minor 3rd (3 frets up) and 5th. Darker than major, one note apart.',
  '7': 'A dominant 7th: a major triad plus the b7, two frets below the root. It sounds unfinished and wants to resolve, usually to the chord a 5th below.',
  maj7: 'A major 7th: a major triad plus the 7th, one fret below the root. Soft and dreamy.',
  m7: 'A minor 7th: a minor triad plus the b7. Mellow; used for ii, iii and vi chords.',
  sus2: 'Suspended 2nd: the 3rd is swapped for the 2nd, so it is neither major nor minor.',
  sus4: 'Suspended 4th: the 3rd is swapped for the 4th. It leans back to the plain chord.',
  add9: 'Added 9th: a major triad plus the 9th (the 2nd, an octave up). Open and ringing.',
  slash: 'A chord over another bass note. The chord stays the same; only the lowest note changes, so the bass can walk.',
}

/** The triad the chord is built on, for finding it in keys. */
const BASE: Record<Kind, Quality> = { maj: 'maj', min: 'min', '7': 'maj', maj7: 'maj', m7: 'min', sus2: 'maj', sus4: 'maj', add9: 'maj', slash: 'maj' }

export interface KeyUse {
  key: Key
  /** 1 to 7, the chord's degree in the key */
  degree: number
  roman: string
  keyLabel: string
}

/**
 * The keys the chord belongs to, most natural first: a major chord is I, IV and V of three
 * major keys, a minor chord is vi, ii and iii, and i of its own minor key. A 7th chord is
 * listed as V first, the job it almost always does.
 */
export function keysOf(ch: LearnChord): KeyUse[] {
  const root = ch.kind === 'slash' ? parsePitchClass(ch.name.split('/')[0].replace('m', ''))! : rootOf(ch)
  const quality: Quality = ch.kind === 'slash' && ch.name.startsWith('Am') ? 'min' : BASE[ch.kind]
  const uses: KeyUse[] = []
  for (let t = 0; t < 12; t++) {
    for (const mode of ['major', 'minor'] as const) {
      const key: Key = { tonic: t, mode }
      keyChords(key).forEach((kc, i) => {
        if (kc.root === root && kc.quality === quality) uses.push({ key, degree: i + 1, roman: kc.roman, keyLabel: `${tonicName(key)} ${mode}` })
      })
    }
  }
  const order: Partial<Record<string, number>> =
    ch.kind === '7' ? { 'major:5': 0, 'major:1': 1, 'major:4': 2 }
    : ch.kind === 'maj7' ? { 'major:1': 0, 'major:4': 1 }
    : quality === 'min' ? { 'major:6': 0, 'minor:1': 1, 'major:2': 2, 'major:3': 3 }
    : { 'major:1': 0, 'major:4': 1, 'major:5': 2 }
  const suffix = ch.kind === '7' || ch.kind === 'm7' ? '7' : ch.kind === 'maj7' ? 'maj7' : ''
  const rank = (u: KeyUse) => order[`${u.key.mode}:${u.degree}`] ?? 99
  return uses
    .filter((u) => rank(u) < 99)
    .sort((a, b) => rank(a) - rank(b))
    .map((u) => ({ ...u, roman: u.roman + suffix }))
}

// ---- Progressions

export interface ChordProgression {
  id: string
  name: string
  roman: string
  group: 'Popular' | 'Blues'
  key: Key
  /** Chord ids from the library, one per bar */
  bars: string[]
  about: string
  shuffle?: boolean
  /** Theory page progression id, when it has one */
  theory?: string
}

export const PROGRESSIONS: ChordProgression[] = [
  { id: 'pop', name: 'The pop loop', roman: 'I – V – vi – IV', group: 'Popular', key: { tonic: 7, mode: 'major' }, bars: ['G', 'D', 'Em', 'C'], about: 'Hundreds of hits use these four chords. Start on any of them and it still works.', theory: 'pop' },
  { id: 'fifties', name: 'Fifties ballad', roman: 'I – vi – IV – V', group: 'Popular', key: { tonic: 7, mode: 'major' }, bars: ['G', 'Em', 'C', 'D'], about: 'Doo-wop and slow-dance songs: the same chords as the pop loop in a different order.', theory: 'fifties' },
  { id: 'sad-pop', name: 'Minor-start pop', roman: 'vi – IV – I – V', group: 'Popular', key: { tonic: 0, mode: 'major' }, bars: ['Am', 'Fmaj7', 'C', 'G'], about: 'The pop loop started on the minor chord, so it feels wistful. Fmaj7 stands in for F until the barre is easy.' },
  { id: 'three', name: 'Three-chord song', roman: 'I – IV – V – IV', group: 'Popular', key: { tonic: 2, mode: 'major' }, bars: ['D', 'G', 'A', 'G'], about: 'Folk, country and rock: the three major chords of the key.', theory: 'blues' },
  { id: 'jazz', name: 'Jazz cadence', roman: 'ii – V – I', group: 'Popular', key: { tonic: 0, mode: 'major' }, bars: ['Dm7', 'G7', 'Cmaj7', 'Cmaj7'], about: 'Tension on the V7, release on the Imaj7. The backbone of jazz standards and bossa nova.', theory: 'jazz' },
  { id: 'andalusian', name: 'Andalusian cadence', roman: 'i – VII – VI – V', group: 'Popular', key: { tonic: 9, mode: 'minor' }, bars: ['Am', 'G', 'F', 'E'], about: 'Flamenco and Arab-Andalusian music: four chords stepping down to a major V.', theory: 'andalusian' },
  { id: 'epic', name: 'Epic minor', roman: 'i – VI – III – VII', group: 'Popular', key: { tonic: 4, mode: 'minor' }, bars: ['Em', 'C', 'G', 'D'], about: 'Dark and driving: the pop chords again, but Em is home.', theory: 'minor-pop' },
  { id: 'canon', name: 'Canon', roman: 'I – V – vi – iii – IV – I – IV – V', group: 'Popular', key: { tonic: 2, mode: 'major' }, bars: ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'], about: "Pachelbel's Canon and the songs that borrowed it. A good first barre-chord workout." },
  { id: 'blues-e', name: '12-bar blues in E', roman: 'I7 ×4 – IV7 ×2 – I7 ×2 – V7 – IV7 – I7 – V7', group: 'Blues', key: { tonic: 4, mode: 'major' }, bars: ['E7', 'E7', 'E7', 'E7', 'A7', 'A7', 'E7', 'E7', 'B7', 'A7', 'E7', 'B7'], about: 'The blues form: twelve bars, three seventh chords. Bar 12 is the turnaround that sends you back to the top.', shuffle: true },
  { id: 'blues-a', name: 'Quick-change blues in A', roman: 'I7 – IV7 – I7 ×2 – IV7 ×2 – I7 ×2 – V7 – IV7 – I7 – V7', group: 'Blues', key: { tonic: 9, mode: 'major' }, bars: ['A7', 'D7', 'A7', 'A7', 'D7', 'D7', 'A7', 'A7', 'E7', 'D7', 'A7', 'E7'], about: 'The 12-bar with a "quick change" to IV7 in bar 2. Used in most Chicago blues.', shuffle: true },
  { id: 'blues-minor', name: 'Minor blues in A', roman: 'i7 ×4 – iv7 ×2 – i7 ×2 – V7 – iv7 – i7 – V7', group: 'Blues', key: { tonic: 9, mode: 'minor' }, bars: ['Am7', 'Am7', 'Am7', 'Am7', 'Dm7', 'Dm7', 'Am7', 'Am7', 'E7', 'Dm7', 'Am7', 'E7'], about: 'The same twelve bars with minor chords: moodier, closer to B.B. King\'s slow blues. The V7 stays major to pull home.' },
  { id: 'blues-8', name: '8-bar blues in G', roman: 'I7 – V7 – IV7 ×2 – I7 – V7 – I7 – V7', group: 'Blues', key: { tonic: 7, mode: 'major' }, bars: ['G7', 'D7', 'C7', 'C7', 'G7', 'D7', 'G7', 'D7'], about: 'A shorter blues form, common in early blues and gospel.', shuffle: true },
]

/** The Theory page reads its settings from storage when it opens; this opens it at a spot. */
export function setTheoryPrefs(p: { tab?: 'scale' | 'triads' | 'chords'; tonic?: number; mode?: 'major' | 'minor'; chord?: number; progression?: string }) {
  try {
    const old = JSON.parse(localStorage.getItem('theory-prefs') ?? '{}')
    localStorage.setItem('theory-prefs', JSON.stringify({ ...old, ...p }))
  } catch {
    // storage unavailable: Theory opens where it was
  }
}

export const LEARNED_KEY = 'chords-learned'
export function loadLearned(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(LEARNED_KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
export function saveLearned(ids: string[]) {
  try {
    localStorage.setItem(LEARNED_KEY, JSON.stringify(ids))
  } catch {
    // not saved
  }
}
