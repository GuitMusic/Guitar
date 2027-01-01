import { describe, expect, it } from 'vitest'
import { STANDARD_TUNING } from '../music/notes'
import { climbTempo, LICKS, lickNotes, matchedInOrder, matchedNotes, pentBoxes, starterNotes } from './pentatonic'

const frets = (b: { notes: { string: number; fret: number }[] }) => b.notes.map((n) => `${n.string}:${n.fret}`).join(' ')

describe('pentatonic boxes', () => {
  it('A minor box 1 is the classic shape at fret 5', () => {
    const [b1, b2] = pentBoxes(STANDARD_TUNING, 9, 'minor')
    expect(frets(b1)).toBe('6:5 6:8 5:5 5:7 4:5 4:7 3:5 3:7 2:5 2:8 1:5 1:8')
    expect(b1.notes.map((n) => n.finger).join('')).toBe('141313131414')
    expect([b1.from, b1.to]).toEqual([5, 8])
    expect([b2.from, b2.to]).toEqual([7, 10])
  })
  it('keeps every box on frets 0 to 15, at most 5 frets wide', () => {
    for (let t = 0; t < 12; t++)
      for (const mode of ['minor', 'major'] as const)
        for (const b of pentBoxes(STANDARD_TUNING, t, mode)) {
          expect(b.from).toBeGreaterThanOrEqual(0)
          expect(b.to).toBeLessThanOrEqual(17)
          expect(b.to - b.from).toBeLessThanOrEqual(4)
          expect(b.notes).toHaveLength(12)
        }
  })
  it('E minor box 1 is in open position', () => {
    const b1 = pentBoxes(STANDARD_TUNING, 4, 'minor')[0]
    expect(frets(b1)).toBe('6:0 6:3 5:0 5:2 4:0 4:2 3:0 3:2 2:0 2:3 1:0 1:3')
  })
  it('starter notes sit around a middle root', () => {
    const b1 = pentBoxes(STANDARD_TUNING, 9, 'minor')[0]
    expect(frets({ notes: starterNotes(b1) })).toBe('4:5 4:7 3:5 3:7')
  })
  it('every lick fits in every box', () => {
    for (const b of pentBoxes(STANDARD_TUNING, 9, 'minor'))
      for (const l of LICKS) {
        expect(lickNotes(b, l).length).toBe(l.notes.filter((n) => n.step !== null).length)
        expect(l.notes.reduce((a, n) => a + n.beats, 0)).toBeLessThanOrEqual(8)
      }
  })
  it('matches notes in order', () => {
    expect(matchedInOrder([57, 60, 62], [45, 50, 60, 62])).toBe(3)
    expect(matchedInOrder([57, 60, 62], [62, 60])).toBe(0)
  })
  it('marks each lick note that was played, forgiving extra notes', () => {
    expect(matchedNotes([57, 60, 62, 57], [57, 59, 62, 57])).toEqual([true, false, true, true])
    expect(matchedNotes([57, 60], [])).toEqual([false, false])
    expect(matchedNotes([57, 60], [48, 45])).toEqual([false, true])
  })
  it('speeds up five at a time, never past the goal', () => {
    expect(climbTempo(80, 110)).toBe(85)
    expect(climbTempo(108, 110)).toBe(110)
    expect(climbTempo(110, 110)).toBe(110)
  })
})
