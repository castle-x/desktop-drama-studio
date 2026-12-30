/*
 * A toggle (2026-12-10): a 28×16 track and its knob, primary while on. It is only the
 * picture: the row or button it sits in is the control, `role="switch"` with `aria-checked`, so the whole row
 * answers the pointer and shares its list's hover slider.
 */
export default function SwitchTrack({ on, className = '' }) {
  return <span className={`switch-track ${className}`} data-on={on || undefined} aria-hidden="true"><i /></span>
}
