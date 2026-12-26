import { describe, expect, it } from 'vitest'
import { STANDARD_TUNING } from '../music/notes'
import { addTally, directionsFor, INTERVALS, isUnlocked, LEVELS, neckShape, nextQuestion, notesOf, starsFor } from './intervals'

describe('intervals', () => {
  it('has all twelve intervals, and every level uses known ones', () => {
    expect(INTERVALS.map((i) => i.semis)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    for (const l of LEVELS) for (const s of l.semis) expect(s).toBeGreaterThanOrEqual(1)
    expect(LEVELS[LEVELS.length - 1].semis).toHaveLength(12)
  })

  it('keeps both notes in the middle of the guitar', () => {
    for (let i = 0; i < 300; i++) {
      const q = nextQuestion([1, 7, 12], directionsFor(2), {})
      const [a, b] = notesOf(q)
      expect(Math.min(a, b)).toBeGreaterThanOrEqual(45)
      expect(Math.max(a, b)).toBeLessThanOrEqual(72)
      expect(Math.abs(a - b)).toBe(q.semis)
    }
  })

  it('plays the high note first when going down', () => {
    expect(notesOf({ semis: 7, direction: 'down', low: 50 })).toEqual([57, 50])
    expect(notesOf({ semis: 7, direction: 'up', low: 50 })).toEqual([50, 57])
  })

  it('asks missed intervals more often', () => {
    let seq = 0
    const rand = () => ((seq = (seq * 9301 + 49297) % 233280) / 233280)
    const stats = { 4: { n: 10, ok: 10 }, 7: { n: 10, ok: 0 } }
    let fifths = 0
    for (let i = 0; i < 2000; i++) if (nextQuestion([4, 7], ['up'], stats, [], rand).semis === 7) fifths++
    expect(fifths).toBeGreaterThan(1400)
  })

  it('never asks the same interval three times running', () => {
    for (let i = 0; i < 100; i++) expect(nextQuestion([4, 7], ['up'], {}, [7, 7]).semis).toBe(4)
  })

  it('counts stars and unlocks the next level', () => {
    expect(starsFor(12)).toBe(3)
    expect(starsFor(10)).toBe(2)
    expect(starsFor(8)).toBe(1)
    expect(starsFor(7)).toBe(0)
    expect(isUnlocked(0, {})).toBe(true)
    expect(isUnlocked(1, {})).toBe(false)
    expect(isUnlocked(1, { i1: 1 })).toBe(true)
  })

  it('tallies answers', () => {
    expect(addTally(addTally({}, 7, true), 7, false)).toEqual({ 7: { n: 2, ok: 1 } })
  })

  it('finds a playable shape on the neck', () => {
    // A2 to E3, a fifth: a power chord shape, open A string and fret 2 on the D string
    const shape = neckShape(45, 52, STANDARD_TUNING)
    expect(shape).not.toBeNull()
    const [a, b] = shape!
    expect(STANDARD_TUNING[a.string - 1] + a.fret).toBe(45)
    expect(STANDARD_TUNING[b.string - 1] + b.fret).toBe(52)
    expect(a.string).toBeGreaterThanOrEqual(b.string)
    expect(Math.abs(a.fret - b.fret)).toBeLessThanOrEqual(4)
  })
})
