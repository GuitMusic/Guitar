import { useCallback, useEffect, useRef, useState } from 'react'
import { pickMime } from './takes'

export interface Recording {
  audio: Blob
  seconds: number
}

/**
 * Records the microphone. Echo cancellation, noise suppression and auto gain are off, since they
 * are made for speech and squash a guitar's sound.
 */
export function useRecorder(onDone: (rec: Recording) => void) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[]; started: number; timer: number } | null>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  const stop = useCallback(() => {
    const r = rec.current
    if (!r) return
    rec.current = null
    window.clearInterval(r.timer)
    if (r.mr.state !== 'inactive') r.mr.stop()
    setRecording(false)
  }, [])

  const start = useCallback(async (): Promise<boolean> => {
    if (rec.current) return true
    setError(null)
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('This browser can’t record sound.')
      return false
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
    } catch {
      setError('The microphone is blocked. Allow it in the browser’s site settings to record.')
      return false
    }
    const mime = pickMime()
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    const chunks: Blob[] = []
    const started = performance.now()
    mr.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data)
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      const secs = (performance.now() - started) / 1000
      done.current({ audio: new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' }), seconds: Math.round(secs * 10) / 10 })
    }
    const timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - started) / 1000)), 250)
    rec.current = { mr, stream, chunks, started, timer }
    mr.start(500)
    setSeconds(0)
    setRecording(true)
    return true
  }, [])

  // Leaving Practice stops the recording and frees the microphone
  useEffect(() => stop, [stop])

  return { recording, seconds, error, start, stop, clearError: () => setError(null) }
}
