import type * as alphaTab from '@coderline/alphatab'
import { useEffect, useMemo, useRef } from 'react'
import { beatToFretNotes } from '../player/alphaTabAdapter'

type Beat = alphaTab.model.Beat
type Staff = alphaTab.model.Staff

/** Screen pixels per quarter note (960 ticks). */
const PX_PER_QUARTER = 92
const PX_PER_TICK = PX_PER_QUARTER / 960
/** Where the playhead sits, as a share of the strip's width. */
const PLAYHEAD = 0.26

interface StripNote {
  string: number
  label: string
  tie: boolean
}
interface StripBeat {
  tick: number
  end: number
  notes: StripNote[]
  technique: string | null
}

/** A short name for what a beat asks of the player, shown under the strip while it plays. */
function techniqueOf(beat: Beat): string | null {
  const notes = beat.notes.filter((n) => n.isStringed && !n.isTieDestination)
  if (notes.length === 0) return null
  const has = (test: (n: alphaTab.model.Note) => boolean) => notes.some(test)
  if (has((n) => n.hasBend)) return 'Bend'
  if (beat.vibrato || has((n) => Number(n.vibrato) > 0)) return 'Vibrato'
  if (has((n) => Number(n.slideOutType) > 0 || Number(n.slideInType) > 0)) return 'Slide'
  if (has((n) => n.isHammerPullDestination)) return 'Hammer-on / pull-off'
  if (has((n) => Number(n.harmonicType) > 0)) return 'Harmonic'
  if (has((n) => n.isPalmMute)) return 'Palm mute'
  if (has((n) => n.isDead)) return 'Muted'
  if (has((n) => n.isLetRing)) return 'Let ring'
  if (notes.length >= 3) return 'Chord'
  if (notes.length === 2) return 'Two notes'
  return null
}

function stripBeats(staff: Staff): StripBeat[] {
  const out: StripBeat[] = []
  for (const bar of staff.bars) {
    const voice = bar.voices[0]
    if (!voice) continue
    for (const beat of voice.beats) {
      if (beat.isRest || beat.notes.length === 0) continue
      const tick = beat.absolutePlaybackStart
      out.push({
        tick,
        end: tick + beat.playbackDuration,
        notes: beatToFretNotes(beat).map((n) => ({
          string: n.string,
          label: n.isDead ? '×' : String(n.tabFret),
          tie: !!n.isTieContinuation,
        })),
        technique: techniqueOf(beat),
      })
    }
  }
  return out
}

/**
 * The song as a line of tab that slides past a fixed playhead, so you read ahead like a
 * scrolling score: the notes under the playhead light up, and what to do with them (vibrato,
 * slide, a chord…) shows beneath. It follows the player smoothly between position updates.
 */
export function TabStrip({
  api,
  staff,
  tuningNames,
  playing,
  beatTick,
}: {
  api: alphaTab.AlphaTabApi | null
  staff: Staff
  /** String names from the highest string down, e.g. e B G D A E */
  tuningNames: string[]
  playing: boolean
  /**
   * Where the beat being played starts, in the score's own ticks. The player counts ticks
   * with repeats unrolled, so the strip anchors to each new beat and adds the player's
   * progress since then.
   */
  beatTick: number
}) {
  const beats = useMemo(() => stripBeats(staff), [staff])
  const strings = tuningNames.length
  const track = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const pos = useRef({ tick: 0, at: performance.now(), rate: 0 })
  const anchor = useRef({ score: beatTick, player: 0 })
  const lit = useRef<number>(-1)

  // Keep the last reported position and how fast ticks go, to move smoothly between reports
  useEffect(() => {
    if (!api) return
    const onPos = (e: { currentTick: number }) => {
      const now = performance.now()
      const p = pos.current
      const dt = now - p.at
      if (dt > 20 && e.currentTick > p.tick && e.currentTick - p.tick < 4000) p.rate = 0.7 * p.rate + 0.3 * ((e.currentTick - p.tick) / dt)
      p.tick = e.currentTick
      p.at = now
    }
    api.playerPositionChanged.on(onPos)
    return () => api.playerPositionChanged.off(onPos)
  }, [api])

  useEffect(() => {
    anchor.current = { score: beatTick, player: now() }
    if (!playing) draw(beatTick)
    // draw only touches refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beatTick, playing, beats])

  /** The player's position now, between its reports. */
  const now = () => {
    const p = pos.current
    return p.tick + Math.min(400, performance.now() - p.at) * p.rate
  }

  const draw = (t: number) => {
    const el = track.current
    const w = box.current?.clientWidth ?? 0
    if (!el) return
    el.style.transform = `translate3d(${Math.round(w * PLAYHEAD - t * PX_PER_TICK)}px,0,0)`
    // The beat under the playhead lights up
    let i = -1
    for (let lo = 0, hi = beats.length - 1; lo <= hi; ) {
      const mid = (lo + hi) >> 1
      if (beats[mid].tick <= t + 1) {
        i = mid
        lo = mid + 1
      } else hi = mid - 1
    }
    if (i >= 0 && t > beats[i].end + 480) i = -1
    if (i !== lit.current) {
      el.children[lit.current]?.classList.remove('on')
      el.children[i]?.classList.add('on')
      lit.current = i
      if (label.current) {
        const tech = i >= 0 ? beats[i].technique : null
        label.current.textContent = tech ?? ''
        label.current.classList.toggle('shown', !!tech)
      }
    }
  }

  useEffect(() => {
    if (!playing) return
    let raf = 0
    const loop = () => {
      const a = anchor.current
      // Never more than a beat or so ahead of the beat the player says it is on
      draw(a.score + Math.max(0, Math.min(1920, now() - a.player)))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, beats])

  const rowY = (s: number) => `${((s - 0.5) / strings) * 100}%`
  return (
    <div className="tab-strip" aria-hidden="true">
      <div className="tab-strip-names">
        {tuningNames.map((n, i) => (
          <span key={i} style={{ top: rowY(i + 1) }}>
            {n}
          </span>
        ))}
      </div>
      <div className="tab-strip-staff" ref={box}>
        {tuningNames.map((_, i) => (
          <i key={i} className="tab-strip-line" style={{ top: rowY(i + 1) }} />
        ))}
        <div className="tab-strip-track" ref={track}>
          {beats.map((b, i) => (
            <div key={i} className="tab-strip-beat" style={{ left: b.tick * PX_PER_TICK }}>
              {b.notes.map((n) => (
                <b key={n.string} className={n.tie ? 'tie' : undefined} style={{ top: rowY(n.string) }}>
                  {n.label}
                </b>
              ))}
            </div>
          ))}
        </div>
        <i className="tab-strip-head" style={{ left: `${PLAYHEAD * 100}%` }} />
      </div>
      <div className="tab-strip-tech" ref={label} />
    </div>
  )
}
