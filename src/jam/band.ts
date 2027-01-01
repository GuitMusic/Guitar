import { useEffect, useRef, useState } from 'react'
import { audioNow, playToneAt } from '../audio/pitch'
import { sharedAudioContext } from '../audio/unlock'
import { CHORD_TONES, type Groove } from './pentatonic'

/**
 * A small backing band for jamming: drums, bass and soft chords, scheduled a little ahead
 * on the audio clock. One bar of sticks counts you in.
 */

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>()
function noise(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseBuffers.get(ctx)
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = b.getChannelData(0)
    let seed = 99991
    for (let i = 0; i < d.length; i++) d[i] = ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1
    noiseBuffers.set(ctx, b)
  }
  return b
}

export type Drum = 'kick' | 'snare' | 'hat' | 'stick'

/** One drum hit at a time on the audio clock, into `dest` (the speakers by default). */
export function drum(kind: Drum, t: number, volume = 1, dest?: AudioNode) {
  const ctx = dest?.context ?? sharedAudioContext()
  const g = ctx.createGain()
  g.connect(dest ?? ctx.destination)
  if (kind === 'kick') {
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(130, t)
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.55 * volume, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
    o.connect(g)
    o.start(t)
    o.stop(t + 0.3)
    o.onended = () => g.disconnect()
    return
  }
  const src = ctx.createBufferSource()
  src.buffer = noise(ctx)
  const f = ctx.createBiquadFilter()
  const len = kind === 'snare' ? 0.16 : kind === 'stick' ? 0.03 : 0.045
  f.type = kind === 'snare' ? 'bandpass' : 'highpass'
  f.frequency.value = kind === 'snare' ? 1800 : kind === 'stick' ? 2500 : 7000
  f.Q.value = kind === 'snare' ? 0.7 : 0.5
  const peak = (kind === 'snare' ? 0.32 : kind === 'stick' ? 0.3 : 0.09) * volume
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  src.connect(f).connect(g)
  src.start(t, Math.random() * 0.5)
  src.stop(t + len + 0.02)
  src.onended = () => g.disconnect()
}

/** Bass note for a pitch class: between E2 and D#3. */
const bassOf = (pc: number) => 40 + ((((pc - 4) % 12) + 12) % 12)

/** Close chord voicing from G3 up. */
function chordVoicing(rootPc: number, tones: number[]): number[] {
  const r = 55 + ((((rootPc - 7) % 12) + 12) % 12)
  return tones.map((s) => r + s)
}

export interface BandPos {
  /** Bar number since the start, counting from 0; -1 during the count-in. */
  bar: number
  beat: number
}

export interface BandOptions {
  tonic: number
  groove: Groove
  bpm: number
  drums: boolean
  playing: boolean
  /** Called as each bar is scheduled, with its start on the audio clock and the length of a beat. */
  onBar?: (bar: number, start: number, spb: number) => void
}

/** Where an off-beat eighth falls: halfway in a straight feel, two thirds of the way in a shuffle. */
export const swingAt = (beats: number, shuffle: boolean) => {
  const whole = Math.floor(beats)
  const frac = beats - whole
  return whole + (shuffle && Math.abs(frac - 0.5) < 1e-6 ? 2 / 3 : frac)
}

export function useBand({ tonic, groove, bpm, drums, playing, onBar }: BandOptions): BandPos {
  const [pos, setPos] = useState<BandPos>({ bar: -1, beat: 0 })
  const live = useRef({ tonic, groove, bpm, drums, onBar })
  useEffect(() => {
    live.current = { tonic, groove, bpm, drums, onBar }
  })

  useEffect(() => {
    if (!playing) return
    let next = audioNow() + 0.12
    let beatNo = -4
    const shows: number[] = []
    const tick = () => {
      const { tonic: key, groove: g, bpm: tempo, drums: withDrums, onBar: barCb } = live.current
      const spb = 60 / tempo
      const shuffle = g.feel === 'shuffle'
      const off = swingAt(0.5, shuffle) * spb
      while (next < audioNow() + 0.25) {
        const t = next
        if (beatNo < 0) {
          // count-in: four sticks
          drum('stick', t, beatNo === -4 ? 1.2 : 0.9)
          const b = beatNo
          shows.push(window.setTimeout(() => setPos({ bar: -1, beat: b + 4 }), Math.max(0, (t - audioNow()) * 1000)))
        } else {
          const bar = Math.floor(beatNo / 4)
          const beat = beatNo % 4
          const ch = g.bars[bar % g.bars.length]
          const root = (key + ch.offset) % 12
          const tones = CHORD_TONES[ch.kind]
          if (beat === 0) barCb?.(bar, t, spb)
          if (withDrums) {
            if (beat === 0 || beat === 2) drum('kick', t)
            if (g.bass === 'pulse' && beat === 1) drum('kick', t + off, 0.7)
            if (beat === 1 || beat === 3) drum('snare', t)
            drum('hat', t, beat === 0 ? 1 : 0.8)
            drum('hat', t + off, 0.6)
          }
          // bass
          const b = bassOf(root)
          if (g.bass === 'half') {
            if (beat === 0) playToneAt(b, t, spb * 1.9, 0.5)
            if (beat === 2) playToneAt(bassOf(root + 7), t, spb * 1.9, 0.4)
          } else if (g.bass === 'pulse') {
            playToneAt(b, t, spb * 0.5, beat === 0 ? 0.5 : 0.4)
            playToneAt(b, t + off, spb * 0.4, 0.32)
          } else {
            // boogie: root, fifth, sixth (or flat seventh in minor), fifth, each long-short
            const top = ch.kind === 'min' ? 10 : 9
            const step = [0, 7, top, 7][beat]
            playToneAt(b + step, t, spb * 0.6, 0.45)
            playToneAt(b + step, t + off, spb * 0.3, 0.3)
          }
          // soft chords on 1 and 3, leaving room for you
          if (beat === 0 || beat === 2)
            chordVoicing(root, tones).forEach((m, i) => playToneAt(m, t + i * 0.014, spb * 1.6, beat === 0 ? 0.16 : 0.1))
          shows.push(window.setTimeout(() => setPos({ bar, beat }), Math.max(0, (t - audioNow()) * 1000)))
        }
        next += spb
        beatNo++
      }
    }
    tick()
    const timer = window.setInterval(tick, 40)
    return () => {
      window.clearInterval(timer)
      shows.forEach((s) => window.clearTimeout(s))
      setPos({ bar: -1, beat: 0 })
    }
  }, [playing])

  return pos
}
