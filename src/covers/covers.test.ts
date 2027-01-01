import { describe, expect, it } from 'vitest'
import { barChords, bassStrings, COVERS, noteMidi, PATTERNS, SHAPES, songShapes, stepNotes } from './covers'
import { shapeMidis } from '../chords/chords'
import { parsePitchClass, pitchClassName } from '../music/notes'

describe.each(Object.entries(SHAPES))('%s', (_, ch) => {
  it('sounds exactly its chord tones', () => {
    const sounding = new Set(shapeMidis(ch).map((m) => pitchClassName(m)))
    expect(sounding).toEqual(new Set(ch.tones.map((t) => pitchClassName(parsePitchClass(t)!))))
  })
  it('has a finger on every fretted string and none on open or muted ones', () => {
    ch.frets.forEach((f, i) => expect(ch.fingers[i] > 0, `string ${6 - i}`).toBe(!!f))
  })
  it('its bass is the root or the named slash bass', () => {
    const { bass } = bassStrings(ch)
    const low = ch.frets[6 - bass]!
    const bassName = ch.name.includes('/') ? ch.name.split('/')[1] : ch.tones[0]
    expect(pitchClassName(shapeMidis({ ...ch, frets: ch.frets.map((_, i) => (i === 6 - bass ? low : null)) })[0])).toBe(pitchClassName(parsePitchClass(bassName)!))
  })
})

describe.each(COVERS)('$title', (song) => {
  it('uses only known shapes and patterns', () => {
    for (const s of song.sections) {
      expect(PATTERNS[s.pattern], s.pattern).toBeDefined()
      for (const b of s.bars) for (const c of barChords(b)) expect(SHAPES[c], c).toBeDefined()
      expect(s.bars.length).toBeGreaterThan(0)
      expect(s.repeat).toBeGreaterThan(0)
    }
  })
  it('keeps one meter through the song', () => {
    expect(new Set(song.sections.map((s) => PATTERNS[s.pattern].meter)).size).toBe(1)
  })
  it('every pattern plays the bass on the downbeat of every chord', () => {
    for (const s of song.sections)
      for (const id of s.bars.flatMap(barChords)) {
        const notes = stepNotes(SHAPES[id], PATTERNS[s.pattern].steps[0])
        expect(notes.some((n) => n.finger === 'p'), `${s.name} ${id}`).toBe(true)
        const all = PATTERNS[s.pattern].steps.flatMap((st) => stepNotes(SHAPES[id], st))
        expect(all.length).toBeGreaterThan(3)
      }
  })
  it('uses more than one shape', () => {
    expect(songShapes(song).length).toBeGreaterThan(1)
  })
})

it('plays at the record pitch: half step down and capo', () => {
  const nutshell = COVERS.find((c) => c.id === 'nutshell')!
  const wonderwall = COVERS.find((c) => c.id === 'wonderwall')!
  expect(noteMidi(nutshell, 6, 0)).toBe(39)
  expect(noteMidi(wonderwall, 6, 0)).toBe(42)
})
