/**
 * The seven modes of the major scale. Each one is the major step pattern W W H W W W H
 * started one step later: take the first step off the front and put it on the back.
 */

export interface Mode {
  id: string
  name: string
  /** Which note of the major scale it starts on (1 = Ionian, 2 = Dorian, ...). */
  start: number
  /** Brighter or darker than its neighbours: 'major' or 'minor' sound, or 'dim'. */
  family: 'major' | 'minor' | 'dim'
  mood: string
  /** The degree (1 to 7) that gives the mode its colour. */
  colour: number
  /** What makes it different from the plain major or minor scale. */
  vs: string
  /** Where you hear it. Traditional tunes and styles only. */
  heard: string
}

export const MODES: Mode[] = [
  { id: 'ionian', name: 'Ionian', start: 1, family: 'major', colour: 7, mood: 'Bright and settled', vs: 'This is the major scale itself.', heard: 'Most pop and folk songs. Arab maqam Ajam is the same scale.' },
  { id: 'dorian', name: 'Dorian', start: 2, family: 'minor', colour: 6, mood: 'Minor, but warm and hopeful', vs: 'Natural minor with a raised 6th.', heard: 'Scarborough Fair, Drunken Sailor, a lot of funk and Santana-style soloing.' },
  { id: 'phrygian', name: 'Phrygian', start: 3, family: 'minor', colour: 2, mood: 'Dark and Spanish, very close to Arab music', vs: 'Natural minor with a flat 2nd, one fret above the root.', heard: 'Flamenco, metal riffs. Arab maqam Kurd is the same scale.' },
  { id: 'lydian', name: 'Lydian', start: 4, family: 'major', colour: 4, mood: 'Dreamy and floating', vs: 'Major with a raised 4th.', heard: 'Film music and dreamy intros.' },
  { id: 'mixolydian', name: 'Mixolydian', start: 5, family: 'major', colour: 7, mood: 'Major, but bluesy and relaxed', vs: 'Major with a flat 7th.', heard: 'Old Joe Clark, Celtic reels, classic rock and blues riffs.' },
  { id: 'aeolian', name: 'Aeolian', start: 6, family: 'minor', colour: 6, mood: 'Sad and serious', vs: 'This is the natural minor scale.', heard: 'Most minor-key songs. Close to maqam Nahawand.' },
  { id: 'locrian', name: 'Locrian', start: 7, family: 'dim', colour: 5, mood: 'Unstable, it never feels at home', vs: 'Phrygian with a flat 5th too. Rare as a home scale.', heard: 'Mostly heard in short passages and metal.' },
]

export const MAJOR_STEPS: ('W' | 'H')[] = ['W', 'W', 'H', 'W', 'W', 'W', 'H']

/** The mode's whole and half steps: the major pattern rotated to start at its note. */
export function modeSteps(m: Mode): ('W' | 'H')[] {
  const k = m.start - 1
  return [...MAJOR_STEPS.slice(k), ...MAJOR_STEPS.slice(0, k)]
}

/** Semitones above the root for each degree. */
export function modeSemis(m: Mode): number[] {
  const out = [0]
  for (const s of modeSteps(m).slice(0, 6)) out.push(out[out.length - 1] + (s === 'W' ? 2 : 1))
  return out
}

const MAJOR_SEMIS = [0, 2, 4, 5, 7, 9, 11]

/** Degree labels compared with the major scale: 1 2 b3 4 5 6 b7 for Dorian. */
export function modeDegrees(m: Mode): string[] {
  return modeSemis(m).map((s, i) => {
    const d = s - MAJOR_SEMIS[i]
    return (d < 0 ? 'b'.repeat(-d) : '#'.repeat(d)) + (i + 1)
  })
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11]

function spell(pc: number, letter: number): string {
  let diff = (((pc - LETTER_PC[letter]) % 12) + 12) % 12
  if (diff > 6) diff -= 12
  return LETTERS[letter] + (diff === 0 ? '' : diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff))
}

function spellFrom(root: number, letter: number, m: Mode): string[] {
  return modeSemis(m).map((s, i) => spell((root + s) % 12, (letter + i) % 7))
}

const accidentals = (names: string[]) => names.reduce((n, s) => n + s.length - 1, 0)

/** The mode's notes from a root (pitch class), each letter once, picking the spelling with fewest sharps or flats. */
export function modeNames(root: number, m: Mode): string[] {
  const r = ((root % 12) + 12) % 12
  let best: string[] | null = null
  for (let letter = 0; letter < 7; letter++) {
    const first = spell(r, letter)
    if (first.length > 2) continue
    const names = spellFrom(r, letter, m)
    if (names.some((n) => n.length > 2)) continue
    if (!best || accidentals(names) < accidentals(best)) best = names
  }
  return best ?? spellFrom(r, LETTERS.findIndex((_, i) => LETTER_PC[i] <= r && r - LETTER_PC[i] <= 1), m)
}

/** The major scale the mode borrows its notes from, e.g. D Dorian -> C major. */
export function parentMajor(root: number, m: Mode): { tonic: number; name: string } {
  const names = modeNames(root, m)
  const k = m.start - 1
  return { tonic: (((root - MAJOR_SEMIS[k]) % 12) + 12) % 12, name: names[(7 - k) % 7] }
}

/** Pitch classes of the mode from a root. */
export function modePcs(root: number, m: Mode): number[] {
  return modeSemis(m).map((s) => (root + s) % 12)
}
