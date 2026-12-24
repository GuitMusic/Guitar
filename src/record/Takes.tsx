import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Take } from '../library/db'
import { deleteTake, extensionFor, MAX_TAKES, takeLabel } from './takes'
import { formatTime } from '../components/practiceHelpers'

function TakeRow({ take, tag, fresh }: { take: Take; tag?: string; fresh: boolean }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    const u = URL.createObjectURL(take.audio)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [take.audio])
  const name = `${take.title} ${new Date(take.createdAt).toISOString().slice(0, 16).replace('T', ' ').replace(':', 'h')}.${extensionFor(take.audio.type)}`
  return (
    <li className={`take${fresh ? ' fresh' : ''}`}>
      <div className="take-head">
        <strong>{takeLabel(take.createdAt)}</strong>
        {tag && <span className="take-tag">{tag}</span>}
        <span className="take-meta">
          {formatTime(take.seconds * 1000)} · {Math.round(take.speed * 100)}% speed
        </span>
      </div>
      <div className="take-actions">
        {url && <audio controls preload="metadata" src={url} />}
        {url && (
          <a className="chip" href={url} download={name}>
            Save
          </a>
        )}
        <button className="icon" aria-label={`Delete the recording from ${takeLabel(take.createdAt)}`} onClick={() => void deleteTake(take.id)}>
          ×
        </button>
      </div>
    </li>
  )
}

/** The song's recordings, newest first, with the first one kept in view so you can hear how far you've come. */
export function Takes({ songId, recording, seconds, error, freshId, onDismissError }: {
  songId: string
  recording: boolean
  seconds: number
  error: string | null
  freshId: string | null
  onDismissError: () => void
}) {
  const takes = useLiveQuery(() => db.takes.where('songId').equals(songId).reverse().sortBy('createdAt'), [songId])
  if (!recording && !error && (!takes || takes.length === 0)) return null
  const list = takes ?? []
  const oldest = list.length > 1 ? list[list.length - 1] : null
  return (
    <section className="takes" aria-label="Your recordings">
      <div className="takes-title">
        <h2>Your recordings</h2>
        {recording ? (
          <span className="rec-live" role="status">
            <i aria-hidden="true" /> Recording {formatTime(seconds * 1000)}
          </span>
        ) : (
          <small className="hint">Kept on this device, the last {MAX_TAKES} per song</small>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          <button className="link" onClick={onDismissError}>
            OK
          </button>
        </p>
      )}
      {list.length > 1 && <p className="hint">Play your first take, then your latest, to hear how much you’ve improved.</p>}
      {list.length > 0 && (
        <ul className="take-list">
          {list.map((t, i) => (
            <TakeRow key={t.id} take={t} fresh={t.id === freshId} tag={i === 0 && oldest ? 'Latest' : t === oldest ? 'First' : undefined} />
          ))}
        </ul>
      )}
    </section>
  )
}
