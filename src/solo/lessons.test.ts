import { describe, expect, it } from 'vitest'
import { STANDARD_TUNING } from '../music/notes'
import { eventAt, makeLessons, mod12, parsePhrase, plucksFor, shapesOnNeck, shiftFor, shiftScene } from './lessons'
import { PENT_STEPS } from '../jam/pentatonic'

const tuning = STANDARD_TUNING
const lessons = makeLessons(tuning)
const midi = (s: number, f: number) => tuning[s - 1] + f

describe('parsePhrase', () => {
  it('reads lengths, chords and techniques', () => {
    const ev = parsePhrase('@t 3:7 3:9h 2:8 @q 3:7+2:8+1:7 @8 >1:7~ 1:10/ r 2:8b')
    expect(ev.map((e) => e.at)).toEqual([0, 1 / 3, 2 / 3, 1, 2, 2.5, 3.5].map((x) => Math.round(x * 48) / 48))
    expect(ev[0].perBeat).toBe(3)
    expect(ev[1].legato).toBe('h')
    expect(ev[3].notes).toHaveLength(3)
    expect(ev[4]).toMatchObject({ accent: true, vibrato: true, perBeat: 2 })
    expect(ev[5].legato).toBe('slide')
    expect(ev[6].bend).toBe(2)
  })
})

describe('lessons', () => {
  for (const lesson of lessons)
    for (const sc of lesson.scenes)
      it(`${lesson.id} / ${sc.title}: notes in the scale, legato on one string, whole bars`, () => {
        const scale = PENT_STEPS[lesson.mode]
        const extra = (sc.extra ?? []).map((x) => x.semis)
        const cardNotes = new Set((sc.cards ?? []).flatMap((c) => c.notes.map((x) => `${x.string}:${x.fret}`)))
        sc.events.forEach((e, i) => {
          for (const x of e.notes) {
            const deg = mod12(midi(x.string, x.fret) - lesson.tonic)
            if (!cardNotes.has(`${x.string}:${x.fret}`)) expect(scale.includes(deg) || extra.includes(deg), `${sc.title} note ${i} ${x.string}:${x.fret}`).toBe(true)
          }
          if (e.legato && i > 0) {
            const prev = sc.events[i - 1].notes[0]
            const cur = e.notes[0]
            expect(cur.string, `${sc.title} note ${i}`).toBe(prev.string)
            if (e.legato === 'h') expect(cur.fret).toBeGreaterThan(prev.fret)
            if (e.legato === 'p') expect(cur.fret).toBeLessThan(prev.fret)
          }
        })
        const end = Math.max(...sc.events.map((e) => e.at + e.beats))
        expect(Math.abs(end - Math.round(end))).toBeLessThan(1e-6)
        expect(sc.length % 4).toBe(0)
        expect(sc.length - end).toBeLessThan(4)
      })

  it('C shape is frets 7 to 10 in G', () => {
    const [c] = shapesOnNeck(tuning, 7, 'major', ['C'], 18)
    expect([c.from, c.to]).toEqual([7, 10])
  })

  it('triad cards are the chords they say', () => {
    const sc = lessons[0].scenes.find((s) => s.cards)!
    for (const c of sc.cards!) {
      const want = (c.kind === 'maj' ? [0, 4, 7] : [0, 3, 7]).map((x) => mod12(7 + c.offset + x)).sort()
      const got = c.notes.map((x) => mod12(midi(x.string, x.fret))).sort()
      expect(got).toEqual(want)
    }
  })

  it('moves to other keys when it fits', () => {
    expect(shiftFor(lessons[0], 7)).toBe(0)
    expect(shiftFor(lessons[0], 4)).toBe(-3)
    expect(shiftFor(lessons[0], 9)).toBe(2)
    const s = shiftScene(lessons[0].scenes[1], 2)
    expect(s.events[0].notes[0].fret).toBe(9)
  })
})

describe('plucksFor', () => {
  it('slides change the pitch of the note before instead of plucking again', () => {
    const p = plucksFor(parsePhrase('@8 2:10 @q 2:12/ 1:12'), tuning, 0.5)
    expect(p).toHaveLength(2)
    expect(p[0].moves?.slides?.[0].semis).toBe(2)
  })
  it('hammer-ons are quieter, bends push the pitch', () => {
    const p = plucksFor(parsePhrase('@8 3:7 3:9h @q 2:8b'), tuning, 0.5)
    expect(p[1].vol).toBeLessThan(p[0].vol)
    expect(p[2].moves?.bends?.[0].semis).toBe(2)
  })
  it('eventAt finds the sounding note', () => {
    const ev = parsePhrase('@q 1:5 1:8 r 2:5')
    expect(eventAt(ev, -0.1)).toBe(-1)
    expect(eventAt(ev, 1.5)).toBe(1)
    expect(eventAt(ev, 2.5)).toBe(1)
    expect(eventAt(ev, 3)).toBe(2)
  })
})
