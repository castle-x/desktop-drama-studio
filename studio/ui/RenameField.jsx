import { useEffect, useRef, useState } from 'react'
import { Check } from './icons'

/*
 * A name edited in place: the field, and a save button that appears once the name differs. The button
 * or leaving the field saves; Esc cancels. Enter does nothing, so confirming an input-method candidate
 * never saves half a name. `onSave(name)` gets the trimmed name only when it changed; `onClose` always follows.
 */
// `allowEmpty` (2026-12-09, an author's line about themselves): clearing the text is a change that is saved.
export default function RenameField({ value, label, saveLabel, onSave, onClose, className = '', maxLength, allowEmpty = false }) {
  const [text, setText] = useState(value)
  const state = useRef({ text: value, done: false })
  state.current.text = text
  const changed = name => { const next = name.trim(); return next !== value && (next || allowEmpty) ? next : null }
  function finish() {
    if (state.current.done) return
    state.current.done = true
    const next = changed(state.current.text)
    if (next !== null) onSave(next)
    onClose()
  }
  // The field can leave the page without a blur (its menu closing under it): a changed name is still saved.
  useEffect(() => {
    const now = state.current
    return () => { const next = now.done ? null : changed(now.text); if (next !== null) { now.done = true; onSave(next) } }
    // Saved once, with the handlers of the render that opened the field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const dirty = changed(text) !== null
  return <span className={`rename-field ${className}`}>
    <input autoFocus value={text} aria-label={label} maxLength={maxLength} onChange={event => setText(event.target.value)} onFocus={event => event.currentTarget.select()} onBlur={finish}
      onKeyDown={event => {
        // Keys typed here belong to the name, not to the menu or the canvas around it.
        event.stopPropagation()
        // Enter saves (2026-11-22), except the Enter that picks an input-method candidate.
        if (event.key === 'Enter') { event.preventDefault(); if (!event.nativeEvent.isComposing && event.keyCode !== 229) finish() }
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.preventDefault(); state.current.done = true; onClose() }
      }} />
    <button type="button" className="rename-save focus-ring" data-on={dirty || undefined} disabled={!dirty} aria-label={saveLabel} onPointerDown={event => event.preventDefault()} onClick={finish}><Check size={16} aria-hidden="true" /></button>
  </span>
}
