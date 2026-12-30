import { HugeiconsIcon } from '@hugeicons/react'
import { MODIFIERS, splitKeys } from './keycaps'

/*
 * A shortcut as keycaps (2026-11-26): one rounded cap per key, modifiers as icons. Give it the label
 * shortcuts.js writes (`keyLabel(id)`, `label(combo)`) or the caps themselves (`caps`, from `caps(combo)`).
 * Every menu row, rail row, the cheat sheet and the settings list use this; the tooltip builds the same caps
 * as DOM (keycaps.js). Nothing renders when there is no key.
 */
export function Keys({ label, caps: list, className = '', lost = false, pending = false, ...props }) {
  const keys = list || splitKeys(label)
  if (!keys.length && !pending) return null
  return <span className={`keys${className ? ' ' + className : ''}`} data-lost={lost || undefined} {...props}>
    {keys.map((cap, i) => <Key key={i} cap={cap} />)}
    {pending && <kbd className="key key-ghost">…</kbd>}
  </span>
}

export function Key({ cap }) {
  if (cap === '/') return <span className="keys-or">/</span>
  const modifier = MODIFIERS[cap]
  if (!modifier) return <kbd className="key">{cap}</kbd>
  return <kbd className="key" aria-label={modifier.name}><HugeiconsIcon icon={modifier.icon} size={12} absoluteStrokeWidth strokeWidth={1.5} aria-hidden="true" /></kbd>
}
