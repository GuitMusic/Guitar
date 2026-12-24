/**
 * Achievements (idea from the Gibson app and Yousician): small goals across songs, habit, the
 * neck, rhythm and recording. Worked out from what the app already stores, so nothing new is tracked.
 */
import type { PracticeDay } from '../library/db'
import type { IconName } from '../components/icons'
import { GAMES, loadBest } from '../quiz/games'
import { LEVELS } from '../quiz/quiz'
import { LESSONS } from '../rhythm/rhythm'
import type { Activity } from './activity'
import { longestStreak } from './practiceLog'

export interface AchievementStats {
  /** Song minutes, ever. */
  minutes: number
  /** Songs with 5+ minutes. */
  songs: number
  longest: number
  fullSpeed: boolean
  bestCheck: number
  stars: number
  neckKnown: number
  rhythmDone: number
  gamesPlayed: number
  takes: number
  /** Kinds of practice ever done: songs plus the training kinds. */
  kinds: number
}

export type AchievementGroup = 'Songs' | 'Habit' | 'Neck' | 'Rhythm' | 'Studio'

export interface Achievement {
  id: string
  group: AchievementGroup
  icon: IconName
  title: string
  how: string
  value: number
  of: number
}

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

export function gatherStats(rows: PracticeDay[], training: Record<string, Activity[]>, takes: number): AchievementStats {
  const perSong = new Map<string, number>()
  for (const r of rows) perSong.set(r.songId, (perSong.get(r.songId) ?? 0) + r.seconds)
  const neck = load<Record<string, { n: number; ok: number }>>('quiz-neck', {})
  const rhythm = load<{ done?: Record<string, boolean> }>('rhythm-trainer', {})
  const best = [loadBest(0), loadBest(1), loadBest(2)]
  const kinds = new Set<string>(Object.values(training).flat())
  if (rows.length) kinds.add('songs')
  return {
    minutes: Math.floor(rows.reduce((s, r) => s + r.seconds, 0) / 60),
    songs: [...perSong.values()].filter((s) => s >= 300).length,
    longest: longestStreak([...rows, ...Object.keys(training).map((date) => ({ date }))]),
    fullSpeed: rows.some((r) => r.topSpeed >= 1 && r.seconds >= 60),
    bestCheck: Math.max(0, ...rows.map((r) => r.bestAccuracy ?? 0)),
    stars: Object.values(load<Record<string, number>>('quiz-path', {})).reduce((a, b) => a + b, 0),
    neckKnown: Object.values(neck).filter((t) => t.n >= 2 && t.ok / t.n >= 0.75).length,
    rhythmDone: LESSONS.filter((l) => rhythm.done?.[l.id]).length,
    gamesPlayed: GAMES.filter((g) => best.some((b) => b[g.id] !== undefined)).length,
    takes,
    kinds: kinds.size,
  }
}

export function achievements(s: AchievementStats): Achievement[] {
  const a = (group: AchievementGroup, icon: IconName, id: string, title: string, how: string, value: number, of: number): Achievement => ({
    id,
    group,
    icon,
    title,
    how,
    value: Math.min(value, of),
    of,
  })
  return [
    a('Songs', 'guitar', 'first-song', 'First notes', 'Play a song for a minute', s.minutes, 1),
    a('Songs', 'guitar', 'hour', 'One hour in', 'Play songs for 60 minutes in all', s.minutes, 60),
    a('Songs', 'guitar', 'ten-hours', 'Ten hours', 'Play songs for 10 hours in all', s.minutes, 600),
    a('Songs', 'headstock', 'five-songs', 'Growing repertoire', 'Spend 5 minutes or more on 5 different songs', s.songs, 5),
    a('Songs', 'headstock', 'fifteen-songs', 'Songbook', 'Spend 5 minutes or more on 15 different songs', s.songs, 15),
    a('Songs', 'bolt', 'full-speed', 'Full speed', 'Play a song at 100% speed for a minute', s.fullSpeed ? 1 : 0, 1),
    a('Songs', 'target', 'clean', 'Clean take', 'Score 90% in Check me', Math.floor(s.bestCheck * 100), 90),
    a('Habit', 'flame', 'three-days', 'Three in a row', 'Practise 3 days in a row', s.longest, 3),
    a('Habit', 'flame', 'week', 'Week streak', 'Practise 7 days in a row', s.longest, 7),
    a('Habit', 'flame', 'month', 'Month streak', 'Practise 30 days in a row', s.longest, 30),
    a('Habit', 'jam', 'all-round', 'All-rounder', 'Try songs, the Note finder, games, metronome lessons and theory', s.kinds, 5),
    a('Neck', 'fretboard', 'stars', 'Star collector', `Earn 15 of the ${LEVELS.length * 3} Note finder stars`, s.stars, 15),
    a('Neck', 'fretboard', 'half-neck', 'Half the neck', 'Know 39 spots up to fret 12', s.neckKnown, 39),
    a('Neck', 'fretboard', 'whole-neck', 'Whole neck', 'Know all 78 spots up to fret 12', s.neckKnown, 78),
    a('Neck', 'octave', 'gamer', 'Game night', 'Play every Note finder game', s.gamesPlayed, GAMES.length),
    a('Rhythm', 'metronome', 'first-beat', 'On the beat', 'Finish a metronome lesson', s.rhythmDone, 1),
    a('Rhythm', 'metronome', 'all-beats', 'Human metronome', 'Finish every metronome lesson', s.rhythmDone, LESSONS.length),
    a('Studio', 'mic', 'first-take', 'On tape', 'Record yourself playing a song', s.takes, 1),
    a('Studio', 'mic', 'five-takes', 'Hear the difference', 'Make 5 recordings', s.takes, 5),
  ]
}

const SEEN_KEY = 'achievements-seen'

export function loadSeen(): string[] {
  return load<string[]>(SEEN_KEY, [])
}

export function saveSeen(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids))
  } catch {
    // storage unavailable
  }
}
