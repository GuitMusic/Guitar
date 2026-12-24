import { db, newId, type Take } from '../library/db'

/** How many recordings each song keeps; the oldest goes when a new one comes in. */
export const MAX_TAKES = 8

/** Recordings shorter than this are a stray tap and are not kept. */
export const MIN_TAKE_SECONDS = 2

/** The recording format this browser can make: webm/opus on Chrome and Firefox, mp4/aac on Safari. */
export function pickMime(isSupported: (t: string) => boolean = (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)): string {
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) if (isSupported(t)) return t
  return ''
}

/** File extension for a downloaded recording. */
export function extensionFor(mime: string): string {
  if (mime.includes('mp4') || mime.includes('aac')) return 'm4a'
  if (mime.includes('ogg')) return 'ogg'
  return 'webm'
}

/** Which takes to delete so that only the newest `max` stay. */
export function takesToDrop(takes: Pick<Take, 'id' | 'createdAt'>[], max = MAX_TAKES): string[] {
  return [...takes]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(max)
    .map((t) => t.id)
}

export async function saveTake(take: Omit<Take, 'id' | 'createdAt'>): Promise<Take | null> {
  if (take.seconds < MIN_TAKE_SECONDS || take.audio.size === 0) return null
  const full: Take = { ...take, id: newId(), createdAt: Date.now() }
  await db.transaction('rw', db.takes, async () => {
    await db.takes.add(full)
    const all = await db.takes.where('songId').equals(take.songId).toArray()
    const drop = takesToDrop(all)
    if (drop.length) await db.takes.bulkDelete(drop)
  })
  return full
}

export function deleteTake(id: string): Promise<void> {
  return db.takes.delete(id)
}

/** "Today 21:04", "Yesterday 08:10" or "12 Dec 18:30". */
export function takeLabel(createdAt: number, now = Date.now()): string {
  const d = new Date(createdAt)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(new Date(now)) - day(d)) / 864e5)
  if (diff === 0) return `Today ${time}`
  if (diff === 1) return `Yesterday ${time}`
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`
}
