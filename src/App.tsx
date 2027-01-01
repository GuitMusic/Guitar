import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Library } from './components/Library'
import type { OpenSong } from './library/songs'
import { setView, useFretboardView } from './components/fretboardView'
import { BrandMark, Icon as LineIcon, type IconName } from './components/icons'
import { Icon, Menu } from './components/PlayerBar'
import { setTheme, useTheme } from './components/theme'
import { findSong } from './library/songs'
import { promptInstall, useInstall } from './components/install'
import { DataSettings } from './components/DataSettings'
import { NoteColorStrip } from './components/NoteColorStrip'
import { setNoteColors, useNoteColors } from './music/noteColors'

// The score engine (alphaTab) is most of the app's code and only Practice needs it, so Home
// opens without it and the Practice code is fetched in the background once Home is up
const loadPractice = () => import('./components/Practice')
const Practice = lazy(() => loadPractice().then((m) => ({ default: m.Practice })))
// The other pages load when first opened, so Home starts with only what it shows
const NoteQuiz = lazy(() => import('./quiz/NoteQuiz').then((m) => ({ default: m.NoteQuiz })))
const JamPage = lazy(() => import('./jam/JamPage').then((m) => ({ default: m.JamPage })))
const SoloPage = lazy(() => import('./solo/SoloPage').then((m) => ({ default: m.SoloPage })))
const CoversPage = lazy(() => import('./covers/CoversPage').then((m) => ({ default: m.CoversPage })))
const ChordsPage = lazy(() => import('./chords/ChordsPage').then((m) => ({ default: m.ChordsPage })))
const TheoryPage = lazy(() => import('./theory/TheoryPage').then((m) => ({ default: m.TheoryPage })))
const IntervalsPage = lazy(() => import('./ear/IntervalsPage').then((m) => ({ default: m.IntervalsPage })))
const TuningsPage = lazy(() => import('./tunings/TuningsPage').then((m) => ({ default: m.TuningsPage })))
const ToolsPage = lazy(() => import('./tools/ToolsPage').then((m) => ({ default: m.ToolsPage })))
const Progress = lazy(() => import('./progress/Progress').then((m) => ({ default: m.Progress })))

type Page = 'library' | 'practice' | 'covers' | 'tunings' | 'quiz' | 'chords' | 'theory' | 'ears' | 'jam' | 'solo' | 'progress' | 'tools'

const PAGES: Page[] = ['library', 'practice', 'covers', 'tunings', 'quiz', 'chords', 'theory', 'ears', 'jam', 'solo', 'progress', 'tools']

// Note finder, Chords, Theory, Intervals, Jam, Solo and Tunings share one Learn tab, which reopens the one used last
type LearnPage = 'quiz' | 'chords' | 'theory' | 'ears' | 'jam' | 'solo' | 'tunings'
const LEARN: { page: LearnPage; label: string }[] = [
  { page: 'quiz', label: 'Note finder' },
  { page: 'chords', label: 'Chords' },
  { page: 'theory', label: 'Theory' },
  { page: 'ears', label: 'Intervals' },
  { page: 'jam', label: 'Jam' },
  { page: 'solo', label: 'Solo' },
  { page: 'tunings', label: 'Tunings' },
]
const isLearn = (p: Page): p is LearnPage => p === 'quiz' || p === 'chords' || p === 'theory' || p === 'ears' || p === 'jam' || p === 'solo' || p === 'tunings'
function lastLearn(): LearnPage {
  try {
    const p = localStorage.getItem('learn-page')
    return p === 'chords' || p === 'theory' || p === 'ears' || p === 'jam' || p === 'solo' || p === 'tunings' ? p : 'quiz'
  } catch {
    return 'quiz'
  }
}
function lastSongId(): string {
  try {
    return localStorage.getItem('last-song') ?? 'song-spanish-romance'
  } catch {
    return 'song-spanish-romance'
  }
}
const pageFromState = (state: unknown): Page => {
  const p = (state as { page?: Page } | null)?.page
  return p && PAGES.includes(p) ? p : 'library'
}

/** Page changes fade and rise like a native app, where the browser supports view transitions. */
function withPageTransition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
  if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return update()
  // a quick second tap skips the first fade, which is fine
  doc.startViewTransition(() => flushSync(update)).ready.catch(() => {})
}

export default function App() {
  const [page, setPageState] = useState<Page>('library')
  const pageRef = useRef<Page>('library')
  // The phone's back gesture (and the browser's Back button) always leads to Home: every other
  // page sits one history entry above Home, so going from one to another replaces that entry
  const setPage = useCallback((next: Page) => {
    const current = pageRef.current
    if (next === current) return
    if (next === 'library') {
      // Going Home the same way the back gesture does keeps the history one entry deep
      if (pageFromState(history.state) !== 'library') history.back()
    } else if (current === 'library') history.pushState({ page: next }, '')
    else history.replaceState({ page: next }, '')
    pageRef.current = next
    withPageTransition(() => setPageState(next))
    if (isLearn(next)) {
      try {
        localStorage.setItem('learn-page', next)
      } catch {
        // not remembered
      }
    }
  }, [])
  useEffect(() => {
    // After a reload no song is open, so the app starts from Home
    history.replaceState({ page: 'library' }, '')
    const onPop = (e: PopStateEvent) => {
      pageRef.current = pageFromState(e.state)
      withPageTransition(() => setPageState(pageRef.current))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const [song, setSongState] = useState<OpenSong | null>(null)
  const setSong = useCallback((s: OpenSong) => {
    setSongState(s)
    try {
      localStorage.setItem('last-song', s.id)
    } catch {
      // not remembered
    }
  }, [])
  // Practice is never greyed out: with no song open it reopens the last one played
  const openPractice = useCallback(() => {
    if (song) return setPage('practice')
    void findSong(lastSongId()).then((s) => findSong('song-spanish-romance').then((d) => s ?? d)).then((s) => {
      if (!s) return
      setSong(s)
      setPage('practice')
    })
  }, [song, setPage, setSong])
  useEffect(() => {
    // Fetch the other pages once Home is up, so they open instantly and work offline
    const preload = () => {
      void loadPractice().catch(() => {})
      for (const load of [() => import('./quiz/NoteQuiz'), () => import('./chords/ChordsPage'), () => import('./covers/CoversPage'), () => import('./theory/TheoryPage'), () => import('./ear/IntervalsPage'), () => import('./jam/JamPage'), () => import('./solo/SoloPage'), () => import('./tunings/TuningsPage'), () => import('./tools/ToolsPage'), () => import('./progress/Progress')])
        void load().catch(() => {})
    }
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number }
    if (w.requestIdleCallback) w.requestIdleCallback(preload)
    else window.setTimeout(preload, 1500)
  }, [])
  const { leftHanded } = useFretboardView()
  const { theme } = useTheme()
  const noteColors = useNoteColors()
  const install = useInstall()
  // Coming back Home lands where the song list was left; other pages open at the top
  const homeScroll = useRef(0)
  const shownPage = useRef<Page>('library')
  useEffect(() => {
    if (shownPage.current === 'library' && page !== 'library') homeScroll.current = window.scrollY
    shownPage.current = page
    window.scrollTo(0, page === 'library' ? homeScroll.current : 0)
  }, [page])

  const navButton = (active: boolean, icon: IconName, label: string, onClick: () => void) => (
    <button className={active ? 'nav-item active' : 'nav-item'} onClick={onClick} aria-current={active ? 'page' : undefined}>
      <LineIcon name={icon} className="nav-icon" />
      <span>{label}</span>
    </button>
  )
  const learnRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // on a phone the row scrolls sideways: keep the open page's tab in view
    const row = learnRef.current
    const tab = row?.querySelector<HTMLElement>('.active')
    if (row && tab && row.scrollWidth > row.clientWidth) row.scrollLeft += tab.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - tab.offsetWidth) / 2
  }, [page])
  const learnSwitch = (
    <div className="learn-switch segmented" role="tablist" aria-label="Learn" ref={learnRef}>
      {LEARN.map((l) => (
        <button key={l.page} role="tab" aria-selected={page === l.page} className={page === l.page ? 'active' : ''} onClick={() => setPage(l.page)}>
          {l.label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <BrandMark size={22} />
          </span>
          <span className="brand-name">
            Fingerstyle<span>Trainer</span>
          </span>
        </div>
        <nav className="main-nav" aria-label="Pages">
          {navButton(page === 'library' || page === 'covers', 'home', 'Home', () => setPage('library'))}
          {navButton(page === 'practice', 'guitar', 'Practice', openPractice)}
          {navButton(isLearn(page), 'fretboard', 'Learn', () => setPage(isLearn(page) ? page : lastLearn()))}
          {navButton(page === 'tools', 'metronome', 'Tools', () => setPage('tools'))}
          {navButton(page === 'progress', 'progress', 'Progress', () => setPage('progress'))}
        </nav>
        <Menu
          label="Settings"
          down
          trigger={
            <>
              <Icon name="settings" size={20} />
              <span className="settings-hand">{leftHanded ? 'Left' : 'Right'}</span>
            </>
          }
        >
          <div className="settings-row">
            <span className="settings-label">Fretboard</span>
            <div className="segmented" role="radiogroup" aria-label="Fretboard for">
              <button role="radio" aria-checked={leftHanded} className={leftHanded ? 'active' : ''} onClick={() => setView({ leftHanded: true })}>
                Left-handed
              </button>
              <button role="radio" aria-checked={!leftHanded} className={!leftHanded ? 'active' : ''} onClick={() => setView({ leftHanded: false })}>
                Right-handed
              </button>
            </div>
          </div>
          <div className="settings-row">
            <span className="settings-label">Theme</span>
            <div className="segmented" role="radiogroup" aria-label="Theme">
              {(
                [
                  ['dark', 'Dark'],
                  ['light', 'Light'],
                  ['system', 'Match device'],
                ] as const
              ).map(([t, label]) => (
                <button key={t} role="radio" aria-checked={theme === t} className={theme === t ? 'active' : ''} onClick={() => setTheme(t)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <span className="settings-label">Note colours</span>
            <div className="segmented" role="radiogroup" aria-label="Note colours">
              <button role="radio" aria-checked={noteColors} className={noteColors ? 'active' : ''} onClick={() => setNoteColors(true)}>
                On
              </button>
              <button role="radio" aria-checked={!noteColors} className={!noteColors ? 'active' : ''} onClick={() => setNoteColors(false)}>
                Off
              </button>
            </div>
            <NoteColorStrip compact />
          </div>
          <DataSettings />
          {install !== 'installed' && (
            <div className="settings-row">
              <span className="settings-label">Install on this device</span>
              {install === 'prompt' ? (
                <button className="primary" onClick={() => void promptInstall()}>
                  Install app
                </button>
              ) : install === 'ios' ? (
                <p className="install-hint">
                  In Safari, tap the Share button, then <b>Add to Home Screen</b>.
                </p>
              ) : (
                <p className="install-hint">
                  Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.
                </p>
              )}
            </div>
          )}
        </Menu>
      </header>
      <main className={page === 'practice' ? 'on-practice' : ''}>
        {/* Home stays mounted, so search and filters are still set when you come back */}
        <div hidden={page !== 'library'}>
          <Library
            onOpen={(s) => {
              setSong(s)
              setPage('practice')
            }}
            onGo={setPage}
          />
        </div>
        {song && (
          <div hidden={page !== 'practice'}>
            <Suspense fallback={<div className="practice-loading">Loading the song…</div>}>
              <Practice key={song.id} song={song} active={page === 'practice'} />
            </Suspense>
          </div>
        )}
        {isLearn(page) && learnSwitch}
        <Suspense fallback={<div className="practice-loading">Loading…</div>}>
          {page === 'tunings' && (
            <TuningsPage
              onOpen={(s) => {
                setSong(s)
                setPage('practice')
              }}
              onGo={setPage}
            />
          )}
          {page === 'quiz' && <NoteQuiz />}
          {page === 'covers' && <CoversPage />}
          {page === 'chords' && <ChordsPage onGo={setPage} />}
          {page === 'theory' && <TheoryPage onChordShape={() => setPage('chords')} />}
          {page === 'ears' && <IntervalsPage />}
          {page === 'jam' && <JamPage />}
          {page === 'solo' && <SoloPage />}
          {page === 'progress' && (
            <Progress
              onOpen={(s) => {
                setSong(s)
                setPage('practice')
              }}
            />
          )}
          {page === 'tools' && (
            <ToolsPage />
          )}
        </Suspense>
      </main>
    </div>
  )
}
