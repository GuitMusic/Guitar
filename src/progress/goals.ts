import { useSyncExternalStore } from 'react'
import type { PracticeDay } from '../library/db'
import type { Activity } from './activity'
import { localDate, longestStreak, practiceDays } from './practiceLog'

/* ---------- Daily goal (idea from Yousician and Simply Guitar): minutes of songs a day ---------- */

export const GOAL_CHOICES = [5, 10, 15, 20, 30, 45] as const
const GOAL_KEY = 'daily-goal'
const listeners = new Set<() => void>()

export function getDailyGoal(): number {
  const v = Number(localStorage.getItem(GOAL_KEY))
  return GOAL_CHOICES.includes(v as (typeof GOAL_CHOICES)[number]) ? v : 10
}

export function setDailyGoal(minutes: number): void {
  try {
    localStorage.setItem(GOAL_KEY, String(minutes))
  } catch {
    // storage unavailable
  }
  listeners.forEach((l) => l())
}

export function useDailyGoal(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    getDailyGoal,
    () => 10,
  )
}

/** Whole minutes of songs played today. */
export function minutesToday(rows: PracticeDay[], today = localDate()): number {
  return Math.floor(rows.filter((r) => r.date === today).reduce((s, r) => s + r.seconds, 0) / 60)
}

/** Days in the last `n` (today included) on which the goal was met. */
export function goalDays(rows: PracticeDay[], goal: number, n = 7, today = localDate()): boolean[] {
  const secs = new Map<string, number>()
  for (const r of rows) secs.set(r.date, (secs.get(r.date) ?? 0) + r.seconds)
  const end = Date.parse(today)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(end - (n - 1 - i) * 864e5).toISOString().slice(0, 10)
    return (secs.get(d) ?? 0) >= goal * 60
  })
}

/* ---------- Year in guitar (idea from the Gibson app's Wrapped) ---------- */

export interface YearRecap {
  year: number
  minutes: number
  days: number
  longest: number
  songs: number
  top: { songId: string; title: string; minutes: number }[]
  busiestMonth: { month: number; minutes: number } | null
  trainingDays: number
  takes: number
}

export function yearRecap(rows: PracticeDay[], training: Record<string, Activity[]>, takeTimes: number[], year: number): YearRecap {
  const inYear = rows.filter((r) => r.date.startsWith(`${year}-`))
  const bySong = new Map<string, { songId: string; title: string; seconds: number }>()
  const byMonth = new Array<number>(12).fill(0)
  let seconds = 0
  for (const r of inYear) {
    seconds += r.seconds
    byMonth[Number(r.date.slice(5, 7)) - 1] += r.seconds
    const s = bySong.get(r.songId) ?? { songId: r.songId, title: r.title, seconds: 0 }
    s.seconds += r.seconds
    s.title = r.title
    bySong.set(r.songId, s)
  }
  const trainingRows = Object.keys(training)
    .filter((d) => d.startsWith(`${year}-`))
    .map((date) => ({ date }))
  const all = [...inYear, ...trainingRows]
  const month = byMonth.reduce((best, v, i) => (v > byMonth[best] ? i : best), 0)
  return {
    year,
    minutes: Math.round(seconds / 60),
    days: practiceDays(all).size,
    longest: longestStreak(all, year),
    songs: [...bySong.values()].filter((s) => s.seconds >= 60).length,
    top: [...bySong.values()]
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 3)
      .map((s) => ({ songId: s.songId, title: s.title, minutes: Math.round(s.seconds / 60) })),
    busiestMonth: byMonth[month] > 0 ? { month, minutes: Math.round(byMonth[month] / 60) } : null,
    trainingDays: trainingRows.length,
    takes: takeTimes.filter((t) => new Date(t).getFullYear() === year).length,
  }
}
