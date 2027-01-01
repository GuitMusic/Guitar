import { leadInto, pluckInto } from '../audio/pitch'
import { drum } from '../jam/band'
import type { PentMode } from '../jam/pentatonic'
import { mod12, movesAt, plucksFor, type BackingChord, type Scene } from './lessons'

export interface PassOptions {
  scene: Scene
  tuning: number[]
  tonic: number
  mode: PentMode
  /** Seconds per beat. */
  spb: number
  /** When the phrase starts, on the context's clock. */
  start: number
  backing: boolean
  drums: boolean
  tone: 'lead' | 'nylon'
}

/** The band's chord for a bar: the scene's own chords, else its chord cards, else the key's chord. */
export function backingFor(scene: Scene, mode: PentMode, bar: number): BackingChord {
  if (scene.backing) return scene.backing[bar % scene.backing.length]
  if (scene.cards) return scene.cards[bar % scene.cards.length]
  return { offset: 0, kind: mode === 'major' ? 'maj' : 'min' }
}

/**
 * Schedules one time through a lesson phrase into `out`: the lead line, played with a little
 * human feel, over bass, soft chords and drums (a shuffle when the scene swings).
 */
export function playPass(ctx: BaseAudioContext, out: AudioNode, o: PassOptions): void {
  const { scene, spb, start } = o
  const voice = o.tone === 'lead' ? leadInto : pluckInto
  for (const p of plucksFor(scene.events, o.tuning, spb, true)) voice(ctx, out, p.midi, start + p.t, p.dur, p.vol, movesAt(p.moves, start))
  const band = ctx.createGain()
  band.gain.value = 0.8
  band.connect(out)
  const off = (scene.swing ? 2 / 3 : 0.5) * spb
  for (let bar = 0; bar < scene.length / 4; bar++) {
    const ch = backingFor(scene, o.mode, bar)
    const root = 40 + mod12(o.tonic + ch.offset - 4)
    const tones = [root + 12, root + 12 + (ch.kind === 'min' ? 3 : 4), root + 19, ...(ch.kind === '7' ? [root + 22] : [])]
    for (let b = 0; b < 4; b++) {
      const t = start + (bar * 4 + b) * spb
      if (o.backing) {
        if (scene.swing) {
          // a shuffle bass: root, 5, 6, 5, each long-short
          const step = [0, 7, 9, 7][b]
          pluckInto(ctx, band, root + step, t, spb * 0.62, 0.3)
          pluckInto(ctx, band, root + step, t + off, spb * 0.3, 0.2)
        } else if (b === 0 || b === 2) pluckInto(ctx, band, b === 0 ? root : root + 7, t, Math.min(3, 2 * spb), 0.26)
        // soft chords on 2 and 4, out of the lead's way
        if (b === 1 || b === 3) tones.forEach((m, i) => pluckInto(ctx, band, m, t + 0.012 * i, Math.min(2, spb * 0.9), 0.075))
      }
      if (o.drums) {
        if (b === 0 || b === 2) drum('kick', t, 0.8, band)
        if (b === 1 || b === 3) drum('snare', t, 0.55, band)
        drum('hat', t, b === 0 ? 0.9 : 0.7, band)
        drum('hat', t + off, 0.45, band)
      }
    }
  }
}
