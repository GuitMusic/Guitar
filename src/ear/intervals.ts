/**
 * Interval ear training: hear two notes and name the distance between them.
 *
 * Ideas taken from popular ear trainers:
 * - start with a few very different intervals and add more as you improve (Functional Ear Trainer, Perfect Ear)
 * - up, down and together (melodic and harmonic) as separate skills (EarMaster, Tenuto)
 * - a song you already know for every interval, to hang the sound on (ToneDear, musictheory.net tips)
 * - after a miss, hear your answer next to the right one (EarMaster, Perfect Ear)
 * - pick your own set of intervals for free practice (Tenuto)
 * - per-interval accuracy, with weak intervals asked more often (EarMaster statistics)
 * - play the interval back on your instrument (EarMaster sing-back, here with the guitar and mic)
 */

import type { Difficulty } from '../components/DifficultySlider'

export type Direction = 'up' | 'down' | 'together'

export interface IntervalInfo {
  semis: number
  short: string
  name: string
  /** A well-known tune that starts with this interval going up. */
  up: string
  /** And one going down, when there is a common one. */
  down?: string
  /** What it feels like, in a few words. */
  feel: string
}

export const INTERVALS: IntervalInfo[] = [
  { semis: 1, short: 'm2', name: 'Minor 2nd', up: 'Jaws theme', down: 'Für Elise (in the app)', feel: 'Tense, rubbing, one fret' },
  { semis: 2, short: 'M2', name: 'Major 2nd', up: 'Happy Birthday', down: 'Mary Had a Little Lamb', feel: 'A plain step, two frets' },
  { semis: 3, short: 'm3', name: 'Minor 3rd', up: 'Greensleeves (in the app)', down: 'This Old Man', feel: 'Sad, soft' },
  { semis: 4, short: 'M3', name: 'Major 3rd', up: 'When the Saints Go Marching In', down: 'Swing Low, Sweet Chariot', feel: 'Bright, happy' },
  { semis: 5, short: 'P4', name: 'Perfect 4th', up: 'Here Comes the Bride, Amazing Grace (in the app)', down: 'Eine kleine Nachtmusik', feel: 'Open, a call to start' },
  { semis: 6, short: 'TT', name: 'Tritone', up: 'The Simpsons theme, Maria (West Side Story)', feel: 'Unstable, wants to move' },
  { semis: 7, short: 'P5', name: 'Perfect 5th', up: 'Twinkle Twinkle Little Star', down: 'The Flintstones theme', feel: 'Strong, hollow, a power chord' },
  { semis: 8, short: 'm6', name: 'Minor 6th', up: 'The Entertainer (the jump to the high note)', feel: 'Bittersweet, yearning' },
  { semis: 9, short: 'M6', name: 'Major 6th', up: 'My Bonnie Lies Over the Ocean', down: 'Nobody Knows the Trouble I’ve Seen', feel: 'Warm, a wide smile' },
  { semis: 10, short: 'm7', name: 'Minor 7th', up: 'Somewhere (West Side Story), Star Trek theme', feel: 'Bluesy, unfinished' },
  { semis: 11, short: 'M7', name: 'Major 7th', up: 'Take On Me (the chorus jump)', down: 'I Love You (Cole Porter)', feel: 'Dreamy, almost an octave' },
  { semis: 12, short: 'P8', name: 'Octave', up: 'Somewhere Over the Rainbow', down: 'Willow Weep for Me', feel: 'The same note, higher' },
]

export const intervalInfo = (semis: number): IntervalInfo => INTERVALS.find((i) => i.semis === semis) ?? INTERVALS[0]

export interface IntervalLevel {
  id: string
  title: string
  blurb: string
  semis: number[]
}

/** Start with intervals that sound very different, then add the close calls. */
export const LEVELS: IntervalLevel[] = [
  { id: 'i1', title: 'Third, fifth, octave', blurb: 'The three that make a major chord. Very different, a good start.', semis: [4, 7, 12] },
  { id: 'i2', title: 'Add the 4th and the step', blurb: 'The 4th against the 5th is the classic first trap.', semis: [2, 4, 5, 7, 12] },
  { id: 'i3', title: 'Minor and major 3rds', blurb: 'Sad against happy, plus the major 6th.', semis: [2, 3, 4, 5, 7, 9, 12] },
  { id: 'i4', title: 'Half step and minor 6th', blurb: 'The smallest interval and the bittersweet minor 6th.', semis: [1, 2, 3, 4, 5, 7, 8, 9, 12] },
  { id: 'i5', title: 'The 7ths', blurb: 'Bluesy minor 7th and dreamy major 7th join in.', semis: [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12] },
  { id: 'i6', title: 'All twelve', blurb: 'With the tritone. Every interval in the octave.', semis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
]

/** Questions in a round, and right answers for each star. */
export const ROUND = 12
export const starsFor = (right: number): number => (right >= ROUND ? 3 : right >= 10 ? 2 : right >= 8 ? 1 : 0)
export const isUnlocked = (i: number, stars: Record<string, number>): boolean => i === 0 || (stars[LEVELS[i - 1].id] ?? 0) >= 1

/** Easy: going up only. Medium: up and down. Hard: up, down and both notes together. */
export const directionsFor = (d: Difficulty): Direction[] => (d === 0 ? ['up'] : d === 1 ? ['up', 'down'] : ['up', 'down', 'together'])
export const DIRECTION_DETAIL = [
  'Notes go up only: low note first, then the high one.',
  'Up or down, so the high note can come first.',
  'Up, down, or both notes at once, like a chord.',
]

export interface Question {
  semis: number
  direction: Direction
  /** The lower note, as MIDI. */
  low: number
}

/** Lowest note to start from (A2) and highest root, so both notes stay in the guitar's middle range. */
const LOW_ROOT = 45
const HIGH_TOP = 72

/** The two notes in the order they are played. Together means both at once. */
export const notesOf = (q: Question): [number, number] => (q.direction === 'down' ? [q.low + q.semis, q.low] : [q.low, q.low + q.semis])

/**
 * The next question: intervals you miss come up more often (each miss adds weight, up to 4×),
 * and the same interval never comes three times in a row.
 */
export function nextQuestion(
  semis: number[],
  directions: Direction[],
  stats: Record<number, Tally>,
  recent: number[] = [],
  rand: () => number = Math.random,
): Question {
  const banned = recent.length >= 2 && recent[recent.length - 1] === recent[recent.length - 2] ? recent[recent.length - 1] : null
  const pool = semis.length > 1 && banned !== null ? semis.filter((s) => s !== banned) : semis
  const weights = pool.map((s) => {
    const t = stats[s]
    if (!t || t.n === 0) return 1.5
    return 1 + Math.min(3, ((t.n - t.ok) / t.n) * 4)
  })
  let r = rand() * weights.reduce((a, b) => a + b, 0)
  let pick = pool[pool.length - 1]
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]
    if (r <= 0) {
      pick = pool[i]
      break
    }
  }
  const direction = directions[Math.floor(rand() * directions.length)] ?? 'up'
  const span = HIGH_TOP - pick - LOW_ROOT
  const low = LOW_ROOT + Math.floor(rand() * (span + 1))
  return { semis: pick, direction, low }
}

export interface Tally {
  n: number
  ok: number
}

const STATS_KEY = 'intervals-stats'
const STARS_KEY = 'intervals-stars'

function read<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return v && typeof v === 'object' ? (v as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, v: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    // storage unavailable: only kept for this visit
  }
}

export const loadStats = (): Record<number, Tally> => read(STATS_KEY, {})
export const saveStats = (s: Record<number, Tally>): void => write(STATS_KEY, s)
export const loadStars = (): Record<string, number> => read(STARS_KEY, {})
export const saveStars = (s: Record<string, number>): void => write(STARS_KEY, s)

export function addTally(stats: Record<number, Tally>, semis: number, ok: boolean): Record<number, Tally> {
  const t = stats[semis] ?? { n: 0, ok: 0 }
  return { ...stats, [semis]: { n: t.n + 1, ok: t.ok + (ok ? 1 : 0) } }
}

export interface NeckSpot {
  string: number
  fret: number
  midi: number
}

/**
 * A comfortable way to play two notes on the neck: the low note on a thicker string, the high
 * note on the same or a thinner one, within a four-fret reach where possible.
 */
export function neckShape(low: number, high: number, tuning: number[], maxFret = 12): [NeckSpot, NeckSpot] | null {
  let best: { a: NeckSpot; b: NeckSpot; cost: number } | null = null
  for (let s1 = tuning.length; s1 >= 1; s1--) {
    const f1 = low - tuning[s1 - 1]
    if (f1 < 0 || f1 > maxFret) continue
    for (let s2 = s1; s2 >= 1; s2--) {
      const f2 = high - tuning[s2 - 1]
      if (f2 < 0 || f2 > maxFret) continue
      if (s2 === s1 && f2 === f1) continue
      const reach = Math.abs(f2 - f1)
      // prefer a small reach, adjacent strings, and low frets
      const cost = Math.max(0, reach - 3) * 4 + reach * 0.5 + (s1 - s2) * 0.6 + (f1 + f2) * 0.05 + (s1 === s2 && reach > 4 ? 6 : 0)
      if (!best || cost < best.cost) best = { a: { string: s1, fret: f1, midi: low }, b: { string: s2, fret: f2, midi: high }, cost }
    }
  }
  return best ? [best.a, best.b] : null
}
