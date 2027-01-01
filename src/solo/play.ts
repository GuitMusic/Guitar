import { leadInto, pluckInto, warmPluck } from '../audio/pitch'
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

/** One sound to schedule at time `t`. */
export interface PassItem {
  t: number
  run: () => void
  /** Builds the sound ahead of time, so run() is quick. */
  warm?: () => void
}

/**
 * One time through a lesson phrase, as sounds to schedule into `out`: the lead line, played
 * with a little human feel, over bass, soft chords and drums (a shuffle when the scene
 * swings). Sorted by time, so a player can schedule just ahead of the music.
 */
export function passItems(ctx: BaseAudioContext, out: AudioNode, o: PassOptions): PassItem[] {
  const { scene, spb, start } = o
  const lead = o.tone === 'lead'
  const voice = lead ? leadInto : pluckInto
  const items: PassItem[] = []
  const note = (into: () => AudioNode, midi: number, t: number, dur: number, vol: number, isLead = false, moves?: Parameters<typeof voice>[6]) =>
    items.push({ t, run: () => (isLead ? voice : pluckInto)(ctx, into(), midi, t, dur, vol, moves), warm: () => warmPluck(ctx, midi, dur, isLead && lead) })
  for (const p of plucksFor(scene.events, o.tuning, spb, true)) note(() => out, p.midi, start + p.t, p.dur, p.vol, true, movesAt(p.moves, start))
  let bandBus: GainNode | null = null
  const band = () => {
    if (!bandBus) {
      bandBus = ctx.createGain()
      bandBus.gain.value = 0.8
      bandBus.connect(out)
    }
    return bandBus
  }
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
          note(band, root + step, t, spb * 0.62, 0.3)
          note(band, root + step, t + off, spb * 0.3, 0.2)
        } else if (b === 0 || b === 2) note(band, b === 0 ? root : root + 7, t, Math.min(3, 2 * spb), 0.26)
        // soft chords on 2 and 4, out of the lead's way
        if (b === 1 || b === 3) tones.forEach((m, i) => note(band, m, t + 0.012 * i, Math.min(2, spb * 0.9), 0.075))
      }
      if (o.drums) {
        const hit = (kind: Parameters<typeof drum>[0], at: number, vol: number) => items.push({ t: at, run: () => drum(kind, at, vol, band()) })
        if (b === 0 || b === 2) hit('kick', t, 0.8)
        if (b === 1 || b === 3) hit('snare', t, 0.55)
        hit('hat', t, b === 0 ? 0.9 : 0.7)
        hit('hat', t + off, 0.45)
      }
    }
  }
  return items.sort((x, y) => x.t - y.t)
}

/** Schedules a whole pass at once, e.g. to render it offline. */
export function playPass(ctx: BaseAudioContext, out: AudioNode, o: PassOptions): void {
  for (const it of passItems(ctx, out, o)) it.run()
}
