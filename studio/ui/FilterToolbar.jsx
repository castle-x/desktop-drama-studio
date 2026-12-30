import { MagnifyingGlass, X } from './icons'
import { Children, Fragment, useRef, useState, useSyncExternalStore } from 'react'
import HighlightGroup from './HighlightGroup'

const NARROW = '(max-width: 767px)'
const subscribeNarrow = callback => { const query = window.matchMedia?.(NARROW); query?.addEventListener('change', callback); return () => query?.removeEventListener('change', callback) }
const isNarrow = () => Boolean(window.matchMedia?.(NARROW).matches)

// Compound search-and-filter control shared by every list page. Children are toolbar items
// (ToolbarSearch, SelectMenu); dividers are inserted between them. It is a capsule
// as tall as the page buttons beside it.
export function FilterToolbar({ label, className = '', children }) {
  const items = Children.toArray(children)
  return <HighlightGroup role="toolbar" aria-label={label} className={`filter-toolbar ${className}`}>
    {items.map((item, index) => <Fragment key={item.key ?? index}>
      {index > 0 && <span className="filter-toolbar-divider" aria-hidden="true" />}
      {item}
    </Fragment>)}
  </HighlightGroup>
}

// Collapses to its icon while empty on wide screens; programmatic focus of the input expands it.
// `always` keeps the field open (a page whose list is searched all the time, like the inspiration feed).
export function ToolbarSearch({ value, onChange, onClear, label, clearLabel, placeholder = label, inputRef, onSubmit, always = false, ...inputProps }) {
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false)
  const [open, setOpen] = useState(false)
  const ownInput = useRef(null), trigger = useRef(null)
  const input = inputRef || ownInput
  const expanded = always || narrow || open || Boolean(value)
  function clear() { if (onClear) onClear(); else onChange(''); input.current?.focus() }
  // The whole field is one highlight row, so hovering the input does not leave the surface on the icon.
  return <form role="search" className="toolbar-search" data-highlight-row="" data-expanded={expanded} data-filtered={value ? '' : undefined}
    onSubmit={event => { event.preventDefault(); onSubmit?.() }}
    onBlur={event => { if (!value && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    onKeyDown={event => { if (event.key === 'Escape' && open && !value && !narrow && !always) { event.preventDefault(); setOpen(false); trigger.current?.focus() } }}>
    <button ref={trigger} type="button" className="toolbar-search-trigger focus-ring" aria-label={label} aria-expanded={expanded} onClick={() => { setOpen(true); input.current?.focus() }}>
      <MagnifyingGlass size={16} aria-hidden="true" />
    </button>
    <input {...inputProps} ref={input} type="search" aria-label={label} placeholder={placeholder} value={value} tabIndex={expanded ? undefined : -1}
      onFocus={event => { setOpen(true); inputProps.onFocus?.(event) }} onChange={event => onChange(event.target.value)} />
    {value && <button type="button" className="toolbar-search-clear focus-ring" aria-label={clearLabel} onClick={clear}><X size={14} aria-hidden="true" /></button>}
  </form>
}
