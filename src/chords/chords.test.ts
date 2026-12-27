import { describe, expect, it } from 'vitest'
import { ALL_CHORDS, chordById, chordTones, fretSteps, keysOf, PROGRESSIONS, shapeMidis, STAGES } from './chords'
import { parsePitchClass, pitchClassName } from '../music/notes'
import { PROGRESSIONS as THEORY_PROGRESSIONS } from '../theory/theory'

describe.each(ALL_CHORDS)('$name', (ch) => {
  it('sounds exactly its chord tones', () => {
    const sounding = new Set(shapeMidis(ch).map((m) => pitchClassName(m)))
    expect(sounding).toEqual(new Set(ch.tones.map((t) => pitchClassName(parsePitchClass(t)!))))
  })
  it('has a finger on every fretted string and none on open or muted ones', () => {
    ch.frets.forEach((f, i) => expect(ch.fingers[i] > 0, `string ${6 - i}`).toBe(!!f))
  })
  it('a barre is the index on its lowest fret', () => {
    if (!ch.barre) return
    const fretted = ch.frets.filter((f): f is number => !!f)
    expect(Math.min(...fretted)).toBe(ch.barre)
    ch.frets.forEach((f, i) => f === ch.barre && expect(ch.fingers[i]).toBe(1))
  })
  it('has steps, tones and keys', () => {
    expect(fretSteps(ch).length).toBeGreaterThan(1)
    expect(chordTones(ch)[0].degree).toBe('R')
    expect(keysOf(ch).length).toBeGreaterThan(0)
  })
})

it('chord ids are unique', () => {
  expect(new Set(ALL_CHORDS.map((c) => c.id)).size).toBe(ALL_CHORDS.length)
})

it('the open chords come first', () => {
  expect(STAGES[0].chords.map((c) => c.id)).toEqual(['Em', 'Am', 'C', 'G', 'D', 'E', 'A', 'Dm'])
})

it('keys put a chord in its usual job first', () => {
  expect(keysOf(chordById('C')!)[0]).toMatchObject({ roman: 'I', keyLabel: 'C major' })
  expect(keysOf(chordById('E7')!)[0]).toMatchObject({ roman: 'V7', keyLabel: 'A major' })
  expect(keysOf(chordById('Am')!)[0]).toMatchObject({ roman: 'vi', keyLabel: 'C major' })
  expect(keysOf(chordById('Dm7')!).map((k) => `${k.roman} ${k.keyLabel}`)).toContain('ii7 C major')
})

it('steps describe a barre once', () => {
  const steps = fretSteps(chordById('F')!)
  expect(steps[0]).toBe('Lay your index flat across fret 1, from string 6 to string 1.')
  expect(steps.filter((s) => s.startsWith('Index'))).toEqual([])
  expect(fretSteps(chordById('D')!).at(-1)).toBe("Play from string 4 down to string 1; don't play string 6 or 5.")
})

describe.each(PROGRESSIONS)('$name', (p) => {
  it('uses chords from the library', () => {
    for (const b of p.bars) expect(chordById(b), b).toBeTruthy()
  })
  it('links to a real Theory progression in the same mode', () => {
    if (!p.theory) return
    const t = THEORY_PROGRESSIONS.find((x) => x.id === p.theory)
    expect(t?.mode).toBe(p.key.mode)
  })
})

it('has blues progressions', () => {
  expect(PROGRESSIONS.filter((p) => p.group === 'Blues').length).toBeGreaterThanOrEqual(3)
})
