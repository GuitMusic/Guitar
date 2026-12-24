import { describe, expect, it } from 'vitest'
import { extensionFor, pickMime, takeLabel, takesToDrop } from './takes'

describe('takes', () => {
  it('keeps only the newest takes', () => {
    const takes = [1, 5, 3, 9, 7].map((t) => ({ id: `t${t}`, createdAt: t }))
    expect(takesToDrop(takes, 3).sort()).toEqual(['t1', 't3'])
    expect(takesToDrop(takes, 8)).toEqual([])
  })
  it('picks a format the browser supports', () => {
    expect(pickMime((t) => t === 'audio/mp4')).toBe('audio/mp4')
    expect(pickMime(() => true)).toBe('audio/webm;codecs=opus')
    expect(pickMime(() => false)).toBe('')
    expect(extensionFor('audio/mp4')).toBe('m4a')
    expect(extensionFor('audio/webm;codecs=opus')).toBe('webm')
  })
  it('labels today and yesterday', () => {
    const now = new Date(2026, 11, 24, 21, 0).getTime()
    expect(takeLabel(new Date(2026, 11, 24, 9, 5).getTime(), now)).toMatch(/^Today/)
    expect(takeLabel(new Date(2026, 11, 23, 23, 5).getTime(), now)).toMatch(/^Yesterday/)
    expect(takeLabel(new Date(2026, 11, 2, 10, 0).getTime(), now)).not.toMatch(/^(Today|Yesterday)/)
  })
})
