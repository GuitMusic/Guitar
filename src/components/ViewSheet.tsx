import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './PlayerBar'

/** One choice out of a few, as a row of buttons. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="sheet-row">
      <span className="sheet-label">{label}</span>
      <div className={options.length > 3 ? 'segmented segmented-grid' : 'segmented'} role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={v} role="radio" aria-checked={value === v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** An on/off setting with a switch, the whole row tappable. */
export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="sheet-row sheet-switch">
      <span className="sheet-switch-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
    </label>
  )
}

/**
 * A button that opens a panel of settings: a sheet that slides up from the bottom on phones,
 * a card in the middle of the screen on wider ones. It is drawn at the top of the page so no
 * scrolling area or effect around the button can cut it off.
 */
export function ViewSheet({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <button className="view-sheet-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <Icon name="sliders" size={18} />
        {title}
      </button>
      {open &&
        createPortal(
          <div className="sheet-backdrop" onClick={() => setOpen(false)}>
            <div
              ref={panel}
              className="sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby={id}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-grip" aria-hidden="true" />
              <div className="sheet-head">
                <h2 id={id}>{title}</h2>
                <button className="sheet-done" onClick={() => setOpen(false)}>
                  Done
                </button>
              </div>
              <div className="sheet-body">{children}</div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
