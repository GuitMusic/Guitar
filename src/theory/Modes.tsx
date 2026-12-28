import { NeckScroll } from '../components/NeckScroll'
import { Fretboard, type FretboardOptions } from '../components/Fretboard'
import type { FretNote } from '../music/types'
import { audioNow, playTone, playToneAt } from '../audio/pitch'
import { dot, voice } from './neck'
import { spotsOf } from './theory'
import { MODES, MAJOR_STEPS, modeDegrees, modeNames, modePcs, modeSemis, modeSteps, parentMajor } from './modes'

interface Props {
  tuning: number[]
  root: number
  mode: number
  view: 'stairs' | 'lined'
  labels: 'names' | 'degrees'
  options: FretboardOptions
  onChange: (p: { tonic?: number; modeIdx?: number; modeView?: 'stairs' | 'lined'; labels?: 'names' | 'degrees' }) => void
}

/** The seven modes as one staircase of whole and half steps, then the chosen mode on the neck. */
export function Modes({ tuning, root, mode: modeIdx, view, labels, options, onChange }: Props) {
  const m = MODES[modeIdx] ?? MODES[0]
  const names = modeNames(root, m)
  const degrees = modeDegrees(m)
  const steps = modeSteps(m)
  const pcs = modePcs(root, m)
  const parent = parentMajor(root, m)
  const colourName = names[m.colour - 1]

  const neckDots: FretNote[] = spotsOf(tuning, pcs).map((s) => {
    const d = pcs.indexOf(s.midi % 12) + 1
    return dot(tuning, s.string, s.fret, {
      label: labels === 'degrees' ? degrees[d - 1] : names[d - 1],
      tone: d === 1 ? 'root' : d === m.colour ? 'chord' : 'scale',
    })
  })

  /** Up and down the mode over a drone on the root, so its colour can be heard. */
  const hear = (withDrone = true) => {
    const t = audioNow() + 0.05
    const start = voice(root, 52)
    const up = [...modeSemis(m).map((s) => start + s), start + 12]
    const line = [...up, ...up.slice(0, -1).reverse()]
    const gap = 0.36
    if (withDrone) {
      const low = voice(root, 40)
      for (let i = 0; i < line.length; i += 4) {
        playToneAt(low, t + i * gap, gap * 4.2, 0.28)
        playToneAt(low + 7, t + i * gap, gap * 4.2, 0.16)
      }
    }
    line.forEach((n, i) => playToneAt(n, t + i * gap, 0.7, 0.42))
  }

  const rootPicker = (
    <div className="theory-tonics" role="radiogroup" aria-label="Root note">
      {Array.from({ length: 12 }, (_, t) => (
        <button key={t} role="radio" aria-checked={root === t} className={root === t ? 'chip active' : 'chip'} onClick={() => onChange({ tonic: t })}>
          {modeNames(t, m)[0]}
        </button>
      ))}
    </div>
  )

  return (
    <section className="theory-section modes">
      <h2>The seven modes</h2>
      <p className="hint">
        Every mode is the major scale's step pattern, W W H W W W H, started one step later. Take the first step off the front, put it on the back, and you have the next mode. W = 2 frets, H = 1 fret.
      </p>
      <div className="segmented" role="radiogroup" aria-label="Chart layout">
        <button role="radio" aria-checked={view === 'stairs'} className={view === 'stairs' ? 'active' : ''} onClick={() => onChange({ modeView: 'stairs' })}>
          Staircase
        </button>
        <button role="radio" aria-checked={view === 'lined'} className={view === 'lined' ? 'active' : ''} onClick={() => onChange({ modeView: 'lined' })}>
          Lined up
        </button>
      </div>
      <div className={`mode-chart ${view}`} role="radiogroup" aria-label="Mode">
        {MODES.map((mode, i) => {
          const s = modeSteps(mode)
          return (
            <button key={mode.id} role="radio" aria-checked={i === modeIdx} className={`mode-row${i === modeIdx ? ' active' : ''}`} onClick={() => onChange({ modeIdx: i })}>
              <span className="mode-row-name">
                <strong>{mode.name}</strong>
                <small>from note {mode.start}</small>
              </span>
              <span className="mode-row-steps" aria-label={s.join(' ')}>
                {s.map((step, j) => (
                  <span key={j} className={`mode-step ${step === 'H' ? 'half' : 'whole'}`} style={{ gridColumn: (view === 'stairs' ? i : 0) + j + 1 }}>
                    {step}
                  </span>
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <p className="hint">
        {view === 'stairs'
          ? `Read down a column: the steps stay the same, each row just starts one step further along the major pattern (${MAJOR_STEPS.join(' ')}).`
          : 'Lined up from the same root, you can see where the two half steps move. That is what gives each mode its sound.'}
      </p>

      <h2>
        {names[0]} {m.name}
      </h2>
      {rootPicker}
      <div className="degree-strip">
        {names.map((n, i) => (
          <span key={i} className="degree-cell">
            <span className={`degree-note${i === 0 ? ' root' : i + 1 === m.colour ? ' chord' : ''}`}>
              <strong>{n}</strong>
              <small>{degrees[i]}</small>
            </span>
            <span className="degree-step">{steps[i]}</span>
          </span>
        ))}
        <span className="degree-note root">
          <strong>{names[0]}</strong>
          <small>8</small>
        </span>
      </div>
      <div className="mode-facts">
        <p>
          <strong>{m.mood}.</strong> {m.vs} Its colour note is {colourName} ({degrees[m.colour - 1]}), coloured orange.
        </p>
        <p>
          Same notes as <strong>{parent.name} major</strong>, but starting and resting on {names[0]}. {m.heard}
        </p>
      </div>
      <div className="row theory-controls">
        <div className="segmented" role="radiogroup" aria-label="Labels">
          <button className={labels === 'names' ? 'active' : ''} onClick={() => onChange({ labels: 'names' })}>
            Names
          </button>
          <button className={labels === 'degrees' ? 'active' : ''} onClick={() => onChange({ labels: 'degrees' })}>
            Numbers
          </button>
        </div>
        <button onClick={() => hear(false)}>Scale only</button>
        <button className="primary" onClick={() => hear(true)}>
          Hear it over a drone
        </button>
      </div>
      <NeckScroll frets={12} leftHanded={options.leftHanded}>
        <Fretboard notes={neckDots} ghosts={[]} tuning={tuning} capo={0} maxFret={12} showPickZone={false} options={options} onNoteClick={(n) => playTone(n.midi, 1.2)} />
      </NeckScroll>
      <p className="hint">
        Try it: hold the root {names[0]} as a drone (an open string works if it matches) and play the mode slowly, leaning on {colourName}. Then switch modes on the same root and listen to the mood change.
      </p>
    </section>
  )
}
