import { describe, expect, it } from 'vitest'
import type { PracticeDay } from '../library/db'
import { goalDays, minutesToday, yearRecap } from './goals'
import { achievements, type AchievementStats } from './achievements'
import { longestStreak } from './practiceLog'
import { recapYear } from './YearRecap'

const row = (songId: string, date: string, seconds: number, topSpeed = 0.8): PracticeDay => ({ id: `${songId}:${date}`, songId, title: songId, date, seconds, topSpeed })

describe('daily goal', () => {
  const rows = [row('a', '2026-12-24', 300), row('b', '2026-12-24', 330), row('a', '2026-12-22', 900)]
  it('adds up today', () => expect(minutesToday(rows, '2026-12-24')).toBe(10))
  it('marks the days the goal was met', () => {
    expect(goalDays(rows, 10, 3, '2026-12-24')).toEqual([true, false, true])
    expect(goalDays(rows, 15, 3, '2026-12-24')).toEqual([true, false, false])
  })
})

describe('longest streak', () => {
  it('finds the longest run and ignores stray taps', () => {
    const rows = [row('a', '2026-11-01', 60), row('a', '2026-11-02', 60), row('a', '2026-11-03', 5), { date: '2026-11-03' }, row('a', '2026-11-04', 60), row('a', '2026-11-10', 60)]
    expect(longestStreak(rows)).toBe(4)
    expect(longestStreak([row('a', '2026-11-01', 5)])).toBe(0)
    expect(longestStreak(rows, 2025)).toBe(0)
  })
})

describe('year recap', () => {
  it('sums the year and ranks songs', () => {
    const rows = [row('a', '2026-11-01', 600), row('b', '2026-12-01', 1800), row('b', '2026-12-02', 600), row('c', '2025-12-01', 6000)]
    const r = yearRecap(rows, { '2026-12-05': ['notes'] }, [Date.parse('2026-12-03T10:00:00')], 2026)
    expect(r.minutes).toBe(50)
    expect(r.days).toBe(4)
    expect(r.longest).toBe(2)
    expect(r.top.map((t) => t.songId)).toEqual(['b', 'a'])
    expect(r.busiestMonth).toEqual({ month: 11, minutes: 40 })
    expect(r.trainingDays).toBe(1)
    expect(r.takes).toBe(1)
  })
  it('shows in December and early January only', () => {
    expect(recapYear(new Date(2026, 11, 24))).toBe(2026)
    expect(recapYear(new Date(2027, 0, 10))).toBe(2026)
    expect(recapYear(new Date(2027, 2, 1))).toBeNull()
  })
})

describe('achievements', () => {
  const none: AchievementStats = { minutes: 0, songs: 0, longest: 0, fullSpeed: false, bestCheck: 0, stars: 0, neckKnown: 0, rhythmDone: 0, gamesPlayed: 0, takes: 0, kinds: 0 }
  it('starts with nothing earned and has unique ids', () => {
    const list = achievements(none)
    expect(list.filter((a) => a.value >= a.of)).toEqual([])
    expect(new Set(list.map((a) => a.id)).size).toBe(list.length)
  })
  it('earns and caps progress', () => {
    const list = achievements({ ...none, minutes: 75, longest: 4, bestCheck: 0.93, takes: 2 })
    const done = list.filter((a) => a.value >= a.of).map((a) => a.id)
    expect(done).toEqual(['first-song', 'hour', 'clean', 'three-days', 'first-take'])
    expect(list.find((a) => a.id === 'hour')!.value).toBe(60)
  })
})
