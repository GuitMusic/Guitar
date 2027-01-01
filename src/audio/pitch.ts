import { PitchDetector } from 'pitchy'
import { frequencyToMidi, midiToFrequency } from '../music/notes'
import { correctOctave } from './octave'
import { registerAudioContext, sharedAudioContext } from './unlock'

export interface PitchReading {
  freq: number
  /** Fractional MIDI number, smoothed. */
  midi: number
  clarity: number
}

export interface PitchListener {
  stop: () => void
}

/**
 * Listens to the microphone and reports the pitch of single notes (McLeod pitch method).
 * Calls onReading with null when nothing clear is heard. `level` is the loudness
 * (RMS, 0 to 1) of every frame, pitched or not, so callers can spot a fresh pluck.
 */
export async function listenForPitch(
  onReading: (r: PitchReading | null, level: number) => void,
  /** For the voice: a looser clarity bar (vibrato, breath) and no guitar octave fix */
  options: { minClarity?: number; octaveFix?: boolean } = {},
): Promise<PitchListener> {
  const minClarity = options.minClarity ?? 0.92
  const octaveFix = options.octaveFix ?? true
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  })
  const ctx = new AudioContext()
  // Made after the microphone prompt, so outside the click: Safari can start it suspended
  const unregister = registerAudioContext(ctx)
  void ctx.resume().catch(() => {})
  const source = ctx.createMediaStreamSource(stream)
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 4096
  source.connect(analyser)
  const buffer = new Float32Array(analyser.fftSize)
  const detector = PitchDetector.forFloat32Array(analyser.fftSize)
  detector.minVolumeDecibels = -45
  let frame = 0
  let smoothed: number | null = null

  const tick = () => {
    analyser.getFloatTimeDomainData(buffer)
    let sum = 0
    for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i]
    const level = Math.sqrt(sum / buffer.length)
    const [raw, clarity] = detector.findPitch(buffer, ctx.sampleRate)
    if (clarity > minClarity && raw > 60 && raw < 1400) {
      // low strings are often heard an octave too high (see octave.ts)
      const freq = octaveFix ? correctOctave(buffer, ctx.sampleRate, raw) : raw
      const m = frequencyToMidi(freq)
      smoothed = smoothed === null || Math.abs(smoothed - m) > 0.5 ? m : smoothed * 0.7 + m * 0.3
      onReading({ freq, midi: smoothed, clarity }, level)
    } else {
      smoothed = null
      onReading(null, level)
    }
    frame = requestAnimationFrame(tick)
  }
  tick()

  return {
    stop: () => {
      cancelAnimationFrame(frame)
      unregister()
      stream.getTracks().forEach((t) => t.stop())
      void ctx.close()
    },
  }
}

export function micErrorMessage(e: unknown): string {
  if (e instanceof Error && e.name === 'NotAllowedError') return 'Microphone access was blocked. Allow it in your browser and try again.'
  if (e instanceof Error && e.name === 'NotFoundError') return 'No microphone was found.'
  return e instanceof Error ? e.message : String(e)
}

/** Plays a plucked-sounding reference tone. */
export function playTone(midi: number, seconds = 1.6): void {
  // A little ahead, so the attack is not cut off while the context wakes up
  playToneAt(midi, sharedAudioContext().currentTime + 0.02, seconds)
}

/** The audio clock, in seconds, for scheduling notes with playToneAt. */
export function audioNow(): number {
  return sharedAudioContext().currentTime
}

/**
 * A plucked nylon string, synthesised with the Karplus-Strong method: a burst of noise
 * circulating in a delay line one period long, softened a little on every pass, the way a
 * real string loses its high overtones first. The loop is one whole sample long and the
 * playback rate makes up the fraction, so the pitch is exact (it is also a reference tone).
 *
 * To sound like a classical guitar played with the flesh of the finger rather than a steel
 * string or a pick, the noise burst is smoothed several times and has the "pluck point"
 * comb of a string plucked near the sound hole, so it starts round and dark.
 */
const plucks = new Map<string, { buffer: AudioBuffer; rate: number }>()
function pluck(ctx: BaseAudioContext, midi: number, seconds: number, lead = false) {
  const key = `${ctx.sampleRate}:${midi}:${seconds}:${lead ? 'l' : 'n'}`
  const hit = plucks.get(key)
  if (hit) return hit
  const sr = ctx.sampleRate
  const period = sr / midiToFrequency(midi)
  // Averaging each sample with the next one out shortens the loop by half a sample
  const n = Math.max(3, Math.round(period + 0.5))
  const length = Math.ceil(seconds * sr)
  const buffer = ctx.createBuffer(1, length, sr)
  const out = buffer.getChannelData(0)
  let seed = 1234567 + midi * 7919
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1
  let ring = new Float32Array(n)
  for (let i = 0; i < n; i++) ring[i] = rand()
  // A soft fingertip: smooth the burst a few times (more for high notes, whose loop is short)
  const passes = lead ? 1 : midi > 64 ? 2 : 3
  for (let p = 0; p < passes; p++) {
    const next = new Float32Array(n)
    for (let i = 0; i < n; i++) next[i] = (ring[(i + n - 1) % n] + 2 * ring[i] + ring[(i + 1) % n]) / 4
    ring = next
  }
  // Plucked about a fifth of the way along the string: that overtone and its multiples go quiet
  const at = Math.max(1, Math.round(n / 5))
  const combed = new Float32Array(n)
  for (let i = 0; i < n; i++) combed[i] = ring[i] - ring[(i + n - at) % n]
  ring = combed
  let mean = 0
  for (let i = 0; i < n; i++) mean += ring[i] / n
  for (let i = 0; i < n; i++) ring[i] -= mean
  // Nylon rings a little shorter than steel, and higher notes shorter still
  // A lead note sings on much longer, like a string on an electric guitar
  const loss = lead ? (midi > 64 ? 0.9985 : 0.999) : midi > 64 ? 0.993 : 0.996
  let peak = 0
  for (let i = 0; i < length; i++) {
    const k = i % n
    const v = ring[k]
    out[i] = v
    peak = Math.max(peak, Math.abs(v))
    ring[k] = loss * 0.5 * (v + ring[(k + 1) % n])
  }
  // Even out loudness between notes, round off the first few milliseconds, and fade the
  // tail so nothing clicks
  const attack = Math.min(length, Math.round(sr * 0.004))
  const fade = Math.min(length, Math.round(sr * 0.08))
  for (let i = 0; i < length; i++) {
    out[i] /= peak || 1
    if (i < attack) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / attack)
    if (i > length - fade) out[i] *= (length - i) / fade
  }
  const entry = { buffer, rate: (n - 0.5) / period }
  plucks.set(key, entry)
  return entry
}

/**
 * Pitch changes while a plucked note rings, for lead guitar: slides (fret by fret), bends
 * (a smooth push up) and vibrato (a gentle wobble). Times are on the audio clock.
 */
export interface PitchMoves {
  /** Slide to a new pitch, `semis` from the plucked note, passing each fret on the way. */
  slides?: { at: number; semis: number; time: number }[]
  /** Push the string up `semis` semitones over `time` seconds. */
  bends?: { at: number; semis: number; time: number }[]
  /** Vibrato from this time to the end of the note. */
  vibrato?: number
}

function bendRate(p: AudioParam, rate: number, t: number, end: number, moves: PitchMoves) {
  const r = (semis: number) => rate * Math.pow(2, semis / 12)
  type Pt = { at: number; semis: number; step?: boolean }
  const pts: Pt[] = []
  let cur = 0
  const events = [...(moves.slides ?? []).map((m) => ({ ...m, slide: true })), ...(moves.bends ?? []).map((m) => ({ ...m, slide: false }))].sort((a, b) => a.at - b.at)
  for (const m of events) {
    const to = m.semis
    if (m.slide) {
      const n = Math.abs(to - cur)
      for (let k = 1; k <= n; k++) pts.push({ at: m.at + (m.time * k) / Math.max(1, n), semis: cur + Math.sign(to - cur) * k, step: true })
    } else {
      pts.push({ at: m.at, semis: cur }, { at: m.at + m.time, semis: to })
    }
    cur = to
  }
  p.setValueAtTime(rate, t)
  let last = 0
  for (const pt of pts) {
    if (pt.step) p.setValueAtTime(r(pt.semis), pt.at)
    else p.linearRampToValueAtTime(r(pt.semis), pt.at)
    last = pt.semis
  }
  if (moves.vibrato !== undefined && moves.vibrato < end) {
    // about 5.5 wobbles a second, up to nearly half a semitone, growing in
    const half = 1 / 11
    let k = 0
    for (let at = moves.vibrato; at < end; at += half, k++) {
      const depth = Math.min(1, (at - moves.vibrato) / 0.35) * 0.42
      p.linearRampToValueAtTime(r(last + (k % 2 ? depth : -depth * 0.3)), at + half)
    }
  }
}

/** Plays a plucked guitar note at a time on the audio clock (see audioNow), e.g. for a backing loop. */
export function playToneAt(midi: number, t: number, seconds = 1.6, volume = 0.5): void {
  const ctx = sharedAudioContext()
  pluckInto(ctx, ctx.destination, midi, t, seconds, volume)
}

/**
 * Buffer lengths come in a few sizes, so each pitch is synthesised once or twice instead of
 * for every note length (making a buffer is slow on a phone, and doing it for every note made
 * the sound stutter). A note shorter than its buffer is faded out at its own length.
 */
const LENGTHS = [0.8, 1.6, 3.2, 4.8]
const bucket = (seconds: number) => LENGTHS.find((l) => l >= seconds - 1e-6) ?? Math.ceil(seconds)

/** Builds a note's sound ahead of time, so scheduling it later is quick. */
export function warmPluck(ctx: BaseAudioContext, midi: number, seconds: number, lead = false): void {
  pluck(ctx, midi, bucket(lead ? Math.min(4, seconds) : seconds), lead)
}

/** Fades a note out at its own end when its buffer rings on longer. */
function endAt(g: GainNode, src: AudioBufferSourceNode, t: number, seconds: number, length: number, level: number) {
  if (length <= seconds + 0.02) return
  const end = t + seconds
  g.gain.setValueAtTime(level, Math.max(t, end - 0.08))
  g.gain.linearRampToValueAtTime(0.0001, end)
  src.stop(end + 0.02)
}

/** Schedules one plucked note into any audio context (also used to render samples offline). */
export function pluckInto(ctx: BaseAudioContext, dest: AudioNode, midi: number, t: number, seconds = 1.6, volume = 0.5, moves?: PitchMoves): void {
  const length = bucket(seconds)
  const { buffer, rate } = pluck(ctx, midi, length)
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.playbackRate.value = rate
  if (moves) bendRate(src.playbackRate, rate, t, t + seconds, moves)
  const f0 = midiToFrequency(midi)
  // A classical guitar body: highs rolled off early (a nylon string has few of them) ...
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = Math.min(3800, Math.max(1400, f0 * 5))
  tone.Q.value = 0.5
  // ... and a little extra warmth from the air resonance of the box, around 100 to 250 Hz
  const body = ctx.createBiquadFilter()
  body.type = 'peaking'
  body.frequency.value = 180
  body.Q.value = 0.8
  body.gain.value = 3
  const g = ctx.createGain()
  g.gain.value = volume * 0.95
  src.connect(tone).connect(body).connect(g).connect(dest)
  src.start(t)
  endAt(g, src, t, seconds, length, volume * 0.95)
  src.onended = () => g.disconnect()
}

/** The drive curve for the lead voice: soft clipping, so loud notes round off and sustain. */
let driveCurve: Float32Array<ArrayBuffer> | null = null
function drive(): Float32Array<ArrayBuffer> {
  if (!driveCurve) {
    const n = 1024
    driveCurve = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1
      driveCurve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2)
    }
  }
  return driveCurve
}

/** A little echo and room after the lead voice, one per output, so notes hang in the air. */
const echoes = new WeakMap<AudioNode, AudioNode>()
function echoInto(ctx: BaseAudioContext, dest: AudioNode): AudioNode {
  let input = echoes.get(dest)
  if (!input) {
    const inGain = ctx.createGain()
    const dry = ctx.createGain()
    dry.gain.value = 1
    const delay = ctx.createDelay(1)
    delay.delayTime.value = 0.29
    const fb = ctx.createGain()
    fb.gain.value = 0.27
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = 2400
    const wet = ctx.createGain()
    wet.gain.value = 0.2
    inGain.connect(dry).connect(dest)
    inGain.connect(delay)
    delay.connect(tone).connect(fb).connect(delay)
    tone.connect(wet).connect(dest)
    echoes.set(dest, inGain)
    input = inGain
  }
  return input
}

/**
 * A singing lead-guitar note: the same plucked string, but brighter, with a long sustain,
 * a soft overdrive and a short echo, the way a solo is usually played. Takes the same pitch
 * moves (slides, bends, vibrato) as pluckInto.
 */
export function leadInto(ctx: BaseAudioContext, dest: AudioNode, midi: number, t: number, seconds = 1.6, volume = 0.5, moves?: PitchMoves): void {
  seconds = Math.min(4, seconds)
  const { buffer, rate } = pluck(ctx, midi, bucket(seconds), true)
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.playbackRate.value = rate
  if (moves) bendRate(src.playbackRate, rate, t, t + seconds, moves)
  const f0 = midiToFrequency(midi)
  const pre = ctx.createGain()
  pre.gain.value = 0.9 + volume * 1.6
  const shaper = ctx.createWaveShaper()
  shaper.curve = drive()
  // no oversampling: it doubles the work per note, too much for a phone
  shaper.oversample = 'none'
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = Math.min(5200, Math.max(2400, f0 * 9))
  tone.Q.value = 0.9
  const mid = ctx.createBiquadFilter()
  mid.type = 'peaking'
  mid.frequency.value = 900
  mid.Q.value = 0.9
  mid.gain.value = 4
  const g = ctx.createGain()
  g.gain.setValueAtTime(volume * 0.5, t)
  // let go at the end of the note rather than stopping dead
  const end = t + seconds
  g.gain.setValueAtTime(volume * 0.5, Math.max(t, end - 0.12))
  g.gain.linearRampToValueAtTime(0.0001, end)
  src.connect(pre).connect(shaper).connect(tone).connect(mid).connect(g).connect(echoInto(ctx, dest))
  src.start(t)
  src.stop(end + 0.02)
  src.onended = () => g.disconnect()
}

/** A short, quiet two-note chime for a right answer ('right'), or one low tone for a miss. */
export function playChime(kind: 'right' | 'late' | 'miss'): void {
  const ctx = sharedAudioContext()
  const notes = kind === 'right' ? [88, 95] : kind === 'late' ? [88] : [52]
  notes.forEach((midi, i) => {
    const t = ctx.currentTime + 0.02 + i * 0.09
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = kind === 'miss' ? 'triangle' : 'sine'
    osc.frequency.value = midiToFrequency(midi)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(kind === 'miss' ? 0.12 : 0.08, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'miss' ? 0.35 : 0.5))
    osc.connect(g).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.6)
    osc.onended = () => g.disconnect()
  })
}
