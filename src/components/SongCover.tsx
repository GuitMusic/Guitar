import { collectionOf, type Collection } from '../library/collections'
import type { OpenSong } from '../library/songs'

export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Each shelf has its own family of colours, so a shelf reads as one set of records. */
const HUES: Record<Collection | 'mine', [number, number][]> = {
  arab: [
    [28, 44],
    [168, 186],
  ],
  classical: [
    [212, 268],
  ],
  folk: [
    [138, 178],
  ],
  study: [
    [318, 352],
    [6, 18],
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
  const dots = Array.from({ length: 2 + ((h >>> 4) % 3) }, (_, i) => {
    const r = hash(`${id}:${i}`)
    const fret = 3 + (r % 8)
    return { x: (FRETS[fret - 1] + FRETS[fret]) / 2, s: (r >>> 8) % 6, f: (r >>> 16) % 4 }
  })
  const gid = `c-${id}${square ? '-s' : ''}`
  const bx = 0.15 + ((h >>> 3) % 50) / 100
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
      {motif === 'arab' && (
        <g transform={`translate(${w * 0.78} ${hgt * 0.24})`} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4">
          <rect x="-22" y="-22" width="44" height="44" />
          <rect x="-22" y="-22" width="44" height="44" transform="rotate(45)" />
          <circle r="9" />
        </g>
      )}
      {motif === 'classical' && (
        <g transform={`translate(${w * 0.8} ${hgt * 0.22})`} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.4">
          <circle r="26" />
          <circle r="17" />
        </g>
      )}
      {motif === 'study' && (
        <g transform={`translate(${w * 0.74} ${hgt * 0.14})`} stroke="rgba(255,255,255,0.22)" strokeWidth="1.4">
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1={i * 12} y1="0" x2={i * 12} y2="40" />
          ))}
        </g>
      )}
      <g transform={`translate(${square ? 0 : 10} ${square ? 58 : 40}) rotate(-24 160 60)`}>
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
