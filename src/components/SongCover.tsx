import { collectionOf, type Collection } from '../library/collections'
import type { OpenSong } from '../library/songs'

export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/**
 * Each shelf has its own families of colours, so a shelf reads as one set of records, with
 * enough different families that two covers side by side rarely look alike.
 */
const HUES: Record<Collection | 'mine', [number, number][]> = {
  arab: [
    [26, 42],
    [166, 184],
    [6, 16],
  ],
  classical: [
    [214, 236],
    [250, 272],
    [190, 204],
    [338, 352],
  ],
  folk: [
    [132, 158],
    [40, 52],
    [176, 188],
  ],
  study: [
    [318, 336],
    [6, 18],
    [282, 300],
  ],
  mine: [[0, 360]],
}

export function coverHue(song: OpenSong): number {
  const h = hash(song.id)
  const ranges = HUES[collectionOf(song) ?? 'mine']
  const [lo, hi] = ranges[h % ranges.length]
  return Math.round(lo + ((h >>> 8) % 1000) / 1000 * (hi - lo))
}

// Fret positions along a neck, spaced like a real guitar (each fret 1/12 octave shorter)
const FRETS = Array.from({ length: 16 }, (_, n) => -30 + 380 * (1 - 2 ** (-n / 12)))

/**
 * Generated cover art, like a record sleeve: a soft mesh of the song's colours, a slice of
 * fretboard seen at an angle with real fret spacing, and a few glowing finger dots.
 * Every song gets a different, stable picture from its id.
 */
export function SongCover({ song, square = false, dots: showDots = true }: { song: OpenSong; square?: boolean; dots?: boolean }) {
  const id = song.id
  const h = hash(id)
  const hue = coverHue(song)
  const hue2 = (hue + 25 + ((h >>> 5) % 30)) % 360
  const hue3 = (hue + 330 + ((h >>> 11) % 25)) % 360
  const motif = collectionOf(song)
  const w = square ? 200 : 320
  const hgt = square ? 200 : 180
  const gid = `c-${id}${square ? '-s' : ''}`
  const bx = 0.15 + ((h >>> 3) % 50) / 100
  // Each cover tilts its neck its own way and places its motif in its own corner
  const angle = -14 - ((h >>> 13) % 22)
  const tx = square ? 0 : 10
  const ty = (square ? 58 : 40) + (((h >>> 17) % 5) - 2) * 6
  const variant = (h >>> 21) % 3
  const corner = (h >>> 23) % 2 ? [w * 0.78, hgt * 0.22] : [w * 0.22, hgt * 0.8]
  // Where a point on the neck lands on the cover, so every finger dot stays inside it
  const rad = (angle * Math.PI) / 180
  const onCover = (x: number, y: number) => [
    160 + (x - 160) * Math.cos(rad) - (y - 60) * Math.sin(rad) + tx,
    60 + (x - 160) * Math.sin(rad) + (y - 60) * Math.cos(rad) + ty,
  ]
  const inside = (x: number, y: number) => {
    const [cx, cy] = onCover(x, y)
    return cx > 18 && cx < w - 18 && cy > 18 && cy < hgt - 18
  }
  const dots: { x: number; s: number; f: number }[] = []
  for (let i = 0; dots.length < 2 + ((h >>> 4) % 3) && i < 24; i++) {
    const r = hash(`${id}:${i}`)
    const fret = 2 + (r % 10)
    const d = { x: (FRETS[fret - 1] + FRETS[fret]) / 2, s: (r >>> 8) % 6, f: (r >>> 16) % 4 }
    if (inside(d.x, 25 + d.s * 14) && !dots.some((o) => Math.abs(o.x - d.x) < 20 && o.s === d.s)) dots.push(d)
  }
  return (
    <svg className={`cover${square ? ' cover-square' : ''}`} viewBox={`0 0 ${w} ${hgt}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={`${gid}-a`} cx={bx} cy="0.15" r="0.9">
          <stop offset="0" stopColor={`hsl(${hue} 85% 58%)`} />
          <stop offset="1" stopColor={`hsl(${hue} 85% 58% / 0)`} />
        </radialGradient>
        <radialGradient id={`${gid}-b`} cx="0.95" cy="0.9" r="0.8">
          <stop offset="0" stopColor={`hsl(${hue2} 80% 45%)`} />
          <stop offset="1" stopColor={`hsl(${hue2} 80% 45% / 0)`} />
        </radialGradient>
        <radialGradient id={`${gid}-c`} cx="0" cy="1" r="0.7">
          <stop offset="0" stopColor={`hsl(${hue3} 70% 30%)`} />
          <stop offset="1" stopColor={`hsl(${hue3} 70% 30% / 0)`} />
        </radialGradient>
      </defs>
      <rect width={w} height={hgt} fill={`hsl(${hue} 45% 11%)`} />
      <rect width={w} height={hgt} fill={`url(#${gid}-c)`} />
      <rect width={w} height={hgt} fill={`url(#${gid}-b)`} opacity="0.85" />
      <rect width={w} height={hgt} fill={`url(#${gid}-a)`} opacity="0.75" />
      <g transform={`translate(${corner[0]} ${corner[1]})`} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4">
        {motif === 'arab' && variant === 0 && (
          <>
            <rect x="-22" y="-22" width="44" height="44" />
            <rect x="-22" y="-22" width="44" height="44" transform="rotate(45)" />
            <circle r="9" />
          </>
        )}
        {motif === 'arab' && variant === 1 && (
          // A horseshoe arch
          <path d="M-20 26V0a20 20 0 1 1 40 0v26M-12 26V2a12 12 0 1 1 24 0v24" />
        )}
        {motif === 'arab' && variant === 2 && (
          // Zellige: a small eight-point star in a lattice
          <>
            <path d="M0-24 7-7 24 0 7 7 0 24-7 7-24 0-7-7z" />
            <circle r="5" />
          </>
        )}
        {motif === 'classical' && variant === 0 && (
          <>
            <circle r="26" />
            <circle r="17" />
          </>
        )}
        {motif === 'classical' && variant === 1 && (
          // A soundhole rosette
          <>
            <circle r="24" strokeDasharray="2 3" />
            <circle r="19" />
            <circle r="14" strokeDasharray="1 2" />
          </>
        )}
        {motif === 'classical' && variant === 2 &&
          // Staff lines
          [0, 1, 2, 3, 4].map((i) => <line key={i} x1="-28" x2="28" y1={-16 + i * 8} y2={-16 + i * 8} />)}
        {motif === 'folk' && variant === 0 && (
          // Rolling hills
          <path d="M-34 14q17-22 34 0t34 0M-34 26q17-18 34 0t34 0" />
        )}
        {motif === 'folk' && variant === 1 && (
          // A low sun
          <>
            <circle r="12" />
            {[0, 45, 90, 135, 180].map((a) => (
              <line key={a} x1="17" x2="25" transform={`rotate(${-a})`} />
            ))}
          </>
        )}
        {motif === 'folk' && variant === 2 && (
          // Three birds
          <path d="M-24-6q6-6 12 0q6-6 12 0M0 10q5-5 10 0q5-5 10 0M-14 22q4-4 8 0q4-4 8 0" />
        )}
        {motif === 'study' && variant === 0 &&
          [0, 1, 2, 3].map((i) => <line key={i} x1={-18 + i * 12} y1="-20" x2={-18 + i * 12} y2="20" />)}
        {motif === 'study' && variant === 1 &&
          // A dot grid, like a chord chart
          [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={-14 + c * 14} cy={-14 + r * 14} r="2.5" />))}
        {motif === 'study' && variant === 2 && (
          // A metronome's swing
          <path d="M0 22-14-20M0 22 14-20M-18 22h36" />
        )}
      </g>
      <g transform={`translate(${tx} ${ty}) rotate(${angle} 160 60)`}>
        <rect x="-60" y="18" width="460" height="84" fill="rgba(0,0,0,0.28)" />
        {FRETS.map((x, n) => (
          <line key={n} x1={x} x2={x} y1="18" y2="102" stroke={n === 0 ? 'rgba(255,245,225,0.7)' : 'rgba(255,255,255,0.28)'} strokeWidth={n === 0 ? 4 : 1.6} />
        ))}
        {[0, 1, 2, 3, 4, 5].map((s) => (
          <line key={s} x1="-60" x2="400" y1={25 + s * 14} y2={25 + s * 14} stroke="rgba(255,255,255,0.55)" strokeWidth={0.5 + (5 - s) * 0.3} />
        ))}
        {showDots &&
          dots.map((d, i) => (
            <g key={i}>
              <circle cx={d.x} cy={25 + d.s * 14} r="14" className={`cover-halo cover-dot-${d.f + 1}`} />
              <circle cx={d.x} cy={25 + d.s * 14} r="6.5" className={`cover-dot cover-dot-${d.f + 1}`} />
            </g>
          ))}
      </g>
    </svg>
  )
}
