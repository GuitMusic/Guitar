import { Icon, type IconName } from './icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ACCEPTED_FILES, songFromAsciiTab, songFromFile } from '../import/importFile'
import { db } from '../library/db'
import { BUILT_IN_SONGS, findSong, toOpenSong, type OpenSong } from '../library/songs'
import { minutesToday, useDailyGoal } from '../progress/goals'
import { GoalRing } from '../progress/DailyGoal'
import { localDate, minutesByDay, needsRevisit, streak, summarize, type SongProgress } from '../progress/practiceLog'
import { activeDays } from '../progress/activity'
import { COLLECTIONS, collectionOf, groupTunes, type Collection, type Tune } from '../library/collections'
import { coverHue, SongCover } from './SongCover'
import { COVERS, setCoverOpen } from '../covers/covers'

export { SongCover }

export type ShortcutPage = 'covers' | 'tunings' | 'quiz' | 'theory' | 'ears' | 'jam' | 'solo' | 'chords' | 'tools' | 'progress'

interface Props {
  onOpen: (song: OpenSong) => void
  onGo: (page: ShortcutPage) => void
}

const EXAMPLE_TAB = `e|-------0-------|-------0-------|
B|-----1---1-----|-----3---3-----|
G|---0-------0---|---0-------0---|
D|---------------|---------------|
A|-3-------------|---------------|
E|---------------|-3-------------|`

const LEVELS = { 1: 'Beginner', 2: 'Easy', 3: 'Intermediate', 4: 'Intermediate+' } as const
const TUNING_NAMES = { dadgad: 'DADGAD', 'open-d': 'Open D' } as const

/** The song to suggest when nothing has been played yet. */
// Pitched at an intermediate fingerstyle player, who already knows the beginner pieces
const FIRST_SONG = 'song-spanish-romance'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Late night session'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

/** Tempo and time signature, read from an alphaTex header. */
function songFacts(song: OpenSong): string[] {
  const tex = song.data
  if (typeof tex !== 'string') return []
  const tempo = /\\tempo\s+(\d+)/.exec(tex)?.[1]
  // The signature that covers the most bars (a signature holds until the next \ts), so a
  // pickup bar (1/4, 3/16 …) or one odd bar in the middle is not taken for the song's metre
  const sigs = [...tex.matchAll(/\\ts\s+(\d+)\s+(\d+)/g)]
  const bars = new Map<string, number>()
  sigs.forEach((m, k) => {
    const sig = `${m[1]}/${m[2]}`
    const text = tex.slice(m.index, sigs[k + 1]?.index ?? tex.length)
    bars.set(sig, (bars.get(sig) ?? 0) + (text.match(/\|/g)?.length ?? 0) + 1)
  })
  const ts = [...bars.entries()].reduce<[string, number] | null>((best, e) => (!best || e[1] > best[1] ? e : best), null)?.[0]
  return [tempo && `${tempo} BPM`, ts].filter((x): x is string => !!x)
}

function SongTile({
  song,
  p,
  onOpen,
  onRemove,
  versions,
  onOpenVersion,
}: {
  song: OpenSong
  p?: SongProgress
  onOpen: () => void
  onRemove?: () => void
  /** Other arrangements of the same tune, in other tunings */
  versions?: OpenSong[]
  onOpenVersion?: (s: OpenSong) => void
}) {
  const facts = songFacts(song)
  const pct = p ? Math.min(100, Math.round(p.topSpeed * 100)) : 0
  const sub = [song.level ? LEVELS[song.level] : song.format === 'tex' ? 'Text tab' : 'Imported score', ...facts]
  return (
    <li className="tile">
      <button className="tile-main" onClick={onOpen} title={song.description}>
        <div className="tile-art">
          <SongCover song={song} square />
          {song.tuning && <span className="tile-tuning">{TUNING_NAMES[song.tuning]}</span>}
          <span className="tile-play" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
          </span>
          {p && (
            <span className="tile-meter" title={`Played up to ${pct}% speed`}>
              <i style={{ width: `${pct}%` }} />
            </span>
          )}
        </div>
        <strong className="tile-title">{song.title}</strong>
        <span className="tile-sub">
          {song.level && <i className={`lvl-dot lvl-${song.level}`} aria-hidden="true" />}
          {sub.join(' · ')}
        </span>
        {p && <span className="tile-played">{Math.max(1, Math.round(p.totalSeconds / 60))} min played</span>}
      </button>
      {versions && versions.length > 0 && (
        <div className="tile-versions">
          <span>Also in</span>
          {versions.map((v) => (
            <button key={v.id} className="chip" onClick={() => onOpenVersion?.(v)}>
              {v.tuning ? TUNING_NAMES[v.tuning] : 'Standard'}
            </button>
          ))}
        </div>
      )}
      {onRemove && (
        <button className="tile-remove" aria-label={`Remove ${song.title}`} onClick={onRemove}>
          ×
        </button>
      )}
    </li>
  )
}

type Kind = 'all' | Collection | 'mine'
type TuningFilter = 'any' | 'standard' | 'dadgad' | 'open-d'
interface Filter {
  kind: Kind
  level: 0 | 1 | 2 | 3 | 4
  tuning: TuningFilter
}
const TUNING_FILTERS: { id: TuningFilter; label: string }[] = [
  { id: 'any', label: 'Any tuning' },
  { id: 'standard', label: 'Standard' },
  { id: 'dadgad', label: 'DADGAD' },
  { id: 'open-d', label: 'Open D' },
]
const KINDS: { id: Kind; label: string }[] = [
  { id: 'all', label: 'All' },
  ...COLLECTIONS.map((c) => ({ id: c.id, label: c.label })),
  { id: 'mine', label: 'Imported' },
]
const FILTER_KEY = 'home-filter-v2'
function loadFilter(): Filter {
  try {
    const f = JSON.parse(localStorage.getItem(FILTER_KEY) ?? '') as Filter
    if (KINDS.some((k) => k.id === f.kind) && [0, 1, 2, 3, 4].includes(f.level))
      return { ...f, tuning: TUNING_FILTERS.some((t) => t.id === f.tuning) ? f.tuning : 'any' }
  } catch {
    // No saved filter yet
  }
  return { kind: 'all', level: 0, tuning: 'any' }
}

const SHORTCUTS: { page: ShortcutPage; title: string; sub: string; icon: IconName; tone: string }[] = [
  { page: 'quiz', title: 'Note finder', sub: 'Learn the neck, games', icon: 'fretboard', tone: 'violet' },
  { page: 'ears', title: 'Intervals', sub: 'Train your ears, play by ear', icon: 'ear', tone: 'sky' },
  { page: 'jam', title: 'Pentatonic jam', sub: 'Five notes and a band', icon: 'jam', tone: 'lime' },
  { page: 'solo', title: 'Soloing lessons', sub: 'Animated lead lines', icon: 'solo', tone: 'amber' },
  { page: 'chords', title: 'Chords', sub: 'Shapes and progressions', icon: 'guitar', tone: 'rose' },
  { page: 'theory', title: 'Theory', sub: 'Scales, chords, freestyle', icon: 'triad', tone: 'amber' },
  { page: 'tunings', title: 'DADGAD & Open D', sub: 'Lessons, chords, songs', icon: 'headstock', tone: 'rose' },
  { page: 'tools', title: 'Tools', sub: 'Tuner, timing, singing', icon: 'metronome', tone: 'teal' },
]

/** A sideways row of tunes with a link to the full, filtered list. */
function Shelf({ title, note, count, onSeeAll, children }: { title: string; note?: string; count?: number; onSeeAll?: () => void; children: ReactNode }) {
  return (
    <section className="shelf">
      <div className="shelf-head">
        <h2>{title}</h2>
        {note && <span className="shelf-note">{note}</span>}
        {onSeeAll && (
          <button className="link shelf-all" onClick={onSeeAll}>
            See all{count ? ` ${count}` : ''}
          </button>
        )}
      </div>
      <ul className="tiles shelf-row">{children}</ul>
    </section>
  )
}

/** The home screen: what to play next, quick tools, and every song. */
export function Library({ onOpen, onGo }: Props) {
  const songs = useLiveQuery(() => db.songs.orderBy('addedAt').reverse().toArray(), [])
  const practice = useLiveQuery(() => db.practice.toArray(), [])
  const progress = practice ? summarize(practice) : []
  const due = needsRevisit(progress).slice(0, 3)
  const bySong = new Map(progress.map((p) => [p.songId, p]))
  const last = progress[0]
  const days = practice ? streak([...practice, ...activeDays()]) : 0
  const goal = useDailyGoal()
  const today = practice ? minutesToday(practice) : 0
  const week = practice ? minutesByDay(practice, 7, localDate()).reduce((a, d) => a + d.minutes, 0) : 0
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteTitle, setPasteTitle] = useState('')
  const [pasteText, setPasteText] = useState('')
  const [pasteCapo, setPasteCapo] = useState('')
  const [pasteTempo, setPasteTempo] = useState('80')
  const [dragging, setDragging] = useState(false)
  const [query, setQuery] = useState('')
  const [{ kind: savedKind, level, tuning }, setFilterState] = useState<Filter>(loadFilter)
  const setFilter = (f: Filter) => {
    setFilterState(f)
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify(f))
    } catch {
      // Private mode: the filter just isn't remembered
    }
  }
  const mine = (songs ?? []).map(toOpenSong)
  // A saved 'Imported' filter is meaningless once every import is removed
  const kind: Kind = savedKind === 'mine' && songs?.length === 0 ? 'all' : savedKind
  const all = [...mine, ...BUILT_IN_SONGS]
  const q = query.trim().toLowerCase()
  const [showAll, setShowAll] = useState(false)
  const browseRef = useRef<HTMLElement>(null)
  const filtered = kind !== 'all' || level !== 0 || tuning !== 'any' || q !== ''
  const shown = all
    .filter((s) => (kind === 'all' ? true : kind === 'mine' ? !s.builtIn : collectionOf(s) === kind))
    .filter((s) => !level || s.level === level)
    .filter((s) => tuning === 'any' || (s.tuning ?? 'standard') === tuning)
    .filter((s) => !q || `${s.title} ${s.description ?? ''} ${s.tuning ? TUNING_NAMES[s.tuning] : ''}`.toLowerCase().includes(q))
    .sort((a, b) => (a.builtIn === b.builtIn ? (a.level ?? 0) - (b.level ?? 0) : a.builtIn ? 1 : -1))
  const shownTunes = groupTunes(shown)
  const builtInTunes = groupTunes(BUILT_IN_SONGS)
  const seeAll = (k: Kind, lvl: Filter['level'] = 0) => {
    setFilter({ kind: k, level: lvl, tuning: 'any' })
    setQuery('')
    setShowAll(true)
    requestAnimationFrame(() => browseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const importFiles = async (files: FileList | File[]) => {
    const added: string[] = []
    for (const file of Array.from(files)) {
      try {
        const song = await songFromFile(file)
        await db.songs.add(song)
        added.push(song.title)
      } catch (e) {
        setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
        return
      }
    }
    if (added.length) setMessage({ kind: 'ok', text: `Added ${added.join(', ')}.` })
  }

  const importPaste = async () => {
    try {
      const song = songFromAsciiTab(pasteText, pasteTitle, pasteCapo.trim() ? Number(pasteCapo) : undefined, Number(pasteTempo) || 80)
      await db.songs.add(song)
      setPasteOpen(false)
      setPasteText('')
      setPasteTitle('')
      setMessage({ kind: 'ok', text: `Added ${song.title}. Text tabs have no rhythm, so note lengths are a guess from the spacing.` })
    } catch (e) {
      setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
    }
  }

  const open = async (song: OpenSong) => {
    if (!song.builtIn) await db.songs.update(song.id, { lastOpenedAt: Date.now() })
    onOpen(song)
  }
  const openById = async (id: string) => {
    const s = await findSong(id)
    if (s) void open(s)
  }

  const tile = (t: Tune) => (
    <SongTile
      key={t.key}
      song={t.main}
      p={bySong.get(t.main.id)}
      onOpen={() => void open(t.main)}
      versions={t.versions.slice(1)}
      onOpenVersion={(v) => void open(v)}
      onRemove={
        t.main.builtIn
          ? undefined
          : () => {
              if (window.confirm(`Remove ${t.main.title} from your library?`)) {
                void db.songs.delete(t.main.id)
                void db.settings.delete(t.main.id)
              }
            }
      }
    />
  )
  const featuredId = last?.songId ?? FIRST_SONG
  // Each piece shows once on Home: the hero's piece stays out of the shelves
  const isFeatured = (t: (typeof builtInTunes)[number]) => t.main.id === featuredId || t.versions.some((v) => v.id === featuredId)
  // Pieces at the player's level (intermediate) that they have played least, standard tuning first
  const forYou = builtInTunes
    .filter((t) => (t.main.level ?? 0) >= 3 && t.main.kind === 'song' && !isFeatured(t))
    .sort((a, b) => (bySong.get(a.main.id)?.totalSeconds ?? 0) - (bySong.get(b.main.id)?.totalSeconds ?? 0))
    .slice(0, 12)
  const inForYou = new Set(forYou.map((t) => t.main.id))
  const featuredSong: OpenSong | undefined =
    all.find((s) => s.id === featuredId) ?? (last ? { id: featuredId, title: last.title, format: 'tex', data: '', builtIn: false } : undefined)
  const featuredTitle = last?.title ?? featuredSong?.title ?? ''
  const featuredFacts = featuredSong ? songFacts(featuredSong) : []

  const importCard = (
        <section className={`import-card${mine.length ? ' compact' : ''}`}>
          <span className="import-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
            </svg>
          </span>
          <div className="import-text">
            <h2>{mine.length ? 'Add more of your songs' : 'Bring your own songs'}</h2>
            <p>
              Landslide, Blackbird and other songs under copyright can’t ship with the app, but any tab you own works: Guitar Pro
              (.gp, .gpx, .gp5, .gp4, .gp3), MusicXML or a plain text tab. Drop a file here. It stays on this device.
            </p>
          </div>
          <div className="import-actions">
            <button className="primary" onClick={() => fileInput.current?.click()}>
              Import a file
            </button>
            <button className="ghost" onClick={() => setPasteOpen((o) => !o)}>
              Paste a text tab
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED_FILES}
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) void importFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </div>
          {message && <div className={message.kind === 'error' ? 'error' : 'notice'}>{message.text}</div>}
          {pasteOpen && (
            <div className="paste-box">
              <div className="row">
                <label className="field grow">
                  Title
                  <input value={pasteTitle} onChange={(e) => setPasteTitle(e.target.value)} placeholder="Song title" />
                </label>
                <label className="field">
                  Capo
                  <input className="bar-input" type="number" min={0} max={12} value={pasteCapo} onChange={(e) => setPasteCapo(e.target.value)} placeholder="auto" />
                </label>
                <label className="field">
                  Tempo
                  <input className="bar-input" type="number" min={30} max={240} value={pasteTempo} onChange={(e) => setPasteTempo(e.target.value)} />
                </label>
              </div>
              <textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder={EXAMPLE_TAB} rows={10} spellCheck={false} />
              <div className="row">
                <button className="primary" disabled={!pasteText.trim()} onClick={importPaste}>
                  Add to library
                </button>
                <button className="ghost" onClick={() => setPasteOpen(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
  )

  return (
    <div
      className={`home${dragging ? ' dragging' : ''}`}
      style={featuredSong ? ({ '--hue': coverHue(featuredSong) } as CSSProperties) : undefined}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        void importFiles(e.dataTransfer.files)
      }}
    >
      <header className="home-head">
        <div>
          <p className="eyebrow">{greeting()}</p>
          <h1 className="display">{last ? 'Ready to play?' : 'What will you learn today?'}</h1>
        </div>
        <div className="stat-pills">
          <span className={`stat-pill${days > 0 ? ' hot' : ''}`} title="Days in a row with practice">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.8 1.2 2.8 2.3 3C10 9 11 5 12 2z" fill="currentColor" />
            </svg>
            <b>{days}</b> day{days === 1 ? '' : 's'}
          </span>
          <span className={`stat-pill goal-pill${today >= goal ? ' met' : ''}`} title={`Today's goal: ${goal} minutes of songs`}>
            <GoalRing value={today} of={goal} size={18} stroke={3} />
            <b>{today}/{goal}</b> min today
          </span>
          <span className="stat-pill week-pill" title="Minutes played in the last 7 days">
            <b>{week}</b> min this week
          </span>
        </div>
      </header>

      {featuredSong && (
        <button className="hero" onClick={() => void openById(featuredId)}>
          <span className="hero-glow" aria-hidden="true" />
          <span className="hero-art">
            <SongCover song={featuredSong} square />
          </span>
          <span className="hero-body">
            <span className="eyebrow">{last ? 'Pick up where you left off' : 'A classic to start with'}</span>
            <strong className="hero-title">{featuredTitle}</strong>
            <span className="hero-sub">
              {last
                ? `${Math.max(1, Math.round(last.totalSeconds / 60))} min played · up to ${Math.round(last.topSpeed * 100)}% speed${last.bestAccuracy !== undefined ? ` · best ${Math.round(last.bestAccuracy * 100)}%` : ''}`
                : (featuredSong.description ?? '')}
            </span>
            <span className="hero-foot">
              <span className="hero-cta">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
                {last ? 'Continue' : 'Start playing'}
              </span>
              {featuredFacts.map((f) => (
                <span key={f} className="hero-fact">
                  {f}
                </span>
              ))}
            </span>
          </span>
        </button>
      )}

      {due.length > 0 && (
        <div className="revisit">
          <span>Haven’t played these in a while:</span>
          {due.map((d) => (
            <button key={d.songId} className="chip" onClick={() => void openById(d.songId)}>
              {d.title} <small>{d.daysSince} days</small>
            </button>
          ))}
        </div>
      )}

      <div className="shortcuts">
        {SHORTCUTS.map((s) => (
          <button key={s.page} className={`shortcut tone-${s.tone}`} onClick={() => onGo(s.page)}>
            <span className="shortcut-icon">
              <Icon name={s.icon} />
            </span>
            <span className="shortcut-text">
              <strong>{s.title}</strong>
              <small>{s.sub}</small>
            </span>
          </button>
        ))}
      </div>

      {mine.length === 0 && importCard}

      {mine.length > 0 && (
        <Shelf title="Your songs" note="Imported on this device" count={mine.length} onSeeAll={() => seeAll('mine')}>
          <li className="tile tile-add">
            <button className="tile-main" onClick={() => fileInput.current?.click()}>
              <div className="tile-art tile-add-art" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </div>
              <strong className="tile-title">Add a song</strong>
              <span className="tile-sub">Guitar Pro, MusicXML or text tab</span>
            </button>
          </li>
          {groupTunes(mine).map(tile)}
        </Shelf>
      )}

      <Shelf
        title="For your level"
        note="Intermediate pieces you have played least"
        onSeeAll={() => seeAll('all', 3)}
      >
        {forYou.map(tile)}
      </Shelf>

      <section className="shelf">
        <div className="shelf-head">
          <h2>Rock songs</h2>
          <span className="shelf-note">Chords and a picking pattern, to play along with the record</span>
          <button className="link shelf-all" onClick={() => onGo('covers')}>
            See all {COVERS.length}
          </button>
        </div>
        <ul className="tiles shelf-row">
          {COVERS.map((c) => (
            <li key={c.id} className="tile">
              <button
                className="tile-main"
                onClick={() => {
                  setCoverOpen(c.id)
                  onGo('covers')
                }}
              >
                <div className="tile-art">
                  <SongCover song={{ id: `cover-${c.id}`, title: c.title, format: 'tex', data: '', builtIn: false }} square />
                  <span className="tile-play" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
                  </span>
                </div>
                <strong className="tile-title">{c.title}</strong>
                <span className="tile-sub">{c.artist}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {COLLECTIONS.map((c) => {
        const tunes = builtInTunes.filter((t) => collectionOf(t.main) === c.id)
        // The row leaves out what the hero and For your level already show; See all still has everything
        const row = tunes.filter((t) => !isFeatured(t) && !inForYou.has(t.main.id))
        if (row.length === 0) return null
        return (
          <Shelf key={c.id} title={c.label} note={c.note} count={tunes.length} onSeeAll={() => seeAll(c.id)}>
            {row.slice(0, 12).map(tile)}
          </Shelf>
        )
      })}

      {mine.length > 0 && importCard}

      <section className="shelf browse" ref={browseRef}>
        <div className="shelf-head">
          <h2>All songs and studies</h2>
          <span className="shelf-note">
            {shownTunes.length} of {groupTunes(all).length}
          </span>
        </div>
        <div className="browse-bar">
          <label className="browse-search">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search songs and studies" aria-label="Search songs and studies" />
          </label>
          <div className="seg" role="group" aria-label="Type">
            {KINDS.filter((k) => k.id !== 'mine' || mine.length > 0).map((k) => (
              <button key={k.id} className={kind === k.id ? 'on' : ''} aria-pressed={kind === k.id} onClick={() => setFilter({ kind: k.id, level, tuning })}>
                {k.label}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Level">
            {([0, 1, 2, 3, 4] as const).map((l) => (
              <button
                key={l}
                className={`${level === l ? 'on' : ''}${l ? ` level-${l}` : ''}`}
                aria-pressed={level === l}
                onClick={() => setFilter({ kind, level: l, tuning })}
              >
                {l ? LEVELS[l] : 'Any level'}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Tuning">
            {TUNING_FILTERS.map((t) => (
              <button key={t.id} className={tuning === t.id ? 'on' : ''} aria-pressed={tuning === t.id} onClick={() => setFilter({ kind, level, tuning: t.id })}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {!filtered && !showAll ? (
          <button className="ghost browse-show" onClick={() => setShowAll(true)}>
            Show all {groupTunes(all).length}
          </button>
        ) : shownTunes.length > 0 ? (
          <ul className="tiles">{shownTunes.map(tile)}</ul>
        ) : (
          <div className="browse-empty">
            Nothing matches.{' '}
            <button className="link" onClick={() => { setQuery(''); setFilter({ kind: 'all', level: 0, tuning: 'any' }); setShowAll(true) }}>
              Show everything
            </button>
          </div>
        )}
      </section>

    </div>
  )
}
