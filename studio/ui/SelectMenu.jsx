import { Pop, PopLayer } from './Pop'
import { within } from './popFloat'
import { CaretDown, Check, PencilSimple, Trash } from './icons'
import RenameField from './RenameField'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import HighlightGroup from './HighlightGroup'
import { LightLap } from './LightLap'
import { moveFocus, openedByKeyboard, returnFocus } from './menuKeys'

// Custom listbox used instead of native <select>. `emptyLabel` adds a leading "all" choice;
// `placement="up"` opens above the trigger (editor footers); `variant` picks the trigger style
// (`toolbar` sits inside FilterToolbar, `crumb` is a breadcrumb level). Options may carry an `icon` or a
// `marker` node, and `disabled` (shown, not chosen: a kind on its way; with a `hint` it stays hoverable so the tooltip can say why). `actions` ({ label, icon, onSelect }) follow a divider and run instead of choosing a value.
// `display` replaces the trigger's text (a filter chip reads "出处：生成" while its options read "生成").
// An option's `badge` node follows its label, in the list and on the trigger (a model's tags). Its `hint`
// shows in the tooltip while the row is hovered or focused (what a short label cannot say).
// `onRename(value, name)` gives every option a rename button (also F2): the row becomes a field with its
// own save button, and the list stays open. `onTriggerDoubleClick` (with `hint` as its tooltip) is a
// double-click on the trigger: the list closes and the caller renames the current value in place.
// `onDelete(value)` (with `deleteLabel`) puts a delete button after the rename one on every row (2026-12-01:
// the canvas menu deletes a canvas from its own row, not from a 删除当前画布 action); the list closes and the
// caller asks before deleting.
export default function SelectMenu({ value, options, onChange, emptyLabel, label, heading, actions = [], disabled = false, placement = 'down', variant = 'toolbar', icon: Icon, className = '', display, onRename, renameLabel, renameFieldLabel, saveLabel, onDelete, deleteLabel, lit = false, hint, onTriggerDoubleClick }) {
  const [open, setOpen] = useState(false), [editing, setEditing] = useState(null)
  const root = useRef(null), trigger = useRef(null), entries = useRef([]), keyboard = useRef(false)
  const text = useRef(null), picked = useRef(undefined)
  const menuId = useId()
  const choices = emptyLabel === undefined ? options : [{ value: '', label: emptyLabel }, ...options]
  const count = choices.length + actions.length
  const selected = Math.max(0, choices.findIndex(option => option.value === value))
  const current = choices[selected]
  const TriggerIcon = Icon || current?.icon
  useEffect(() => {
    if (!open) return
    keyboard.current = openedByKeyboard()
    entries.current[selected]?.focus({ focusVisible: keyboard.current })
    const dismiss = event => { if (!within(root.current, event.target)) setOpen(false) }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
    // Focus the current value only when opening; pointer movement must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  // Focus goes back to the trigger with a ring only when the list was opened from the keyboard.
  function close() { setOpen(false); returnFocus(trigger.current, keyboard.current) }
  useEffect(() => { if (!open) setEditing(null) }, [open])
  // A value picked from the list with the pointer settles into the trigger: the new text comes into focus
  // from a slight blur. A value changed from outside, or picked with the keyboard, just appears.
  useLayoutEffect(() => {
    if (picked.current !== value) return
    picked.current = undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    text.current?.animate?.([{ opacity: .6, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 160, easing: 'ease' })
  }, [value])
  // Leaving the rename field puts focus back on its row, so the list stays open.
  function endRename(index) { setEditing(null); requestAnimationFrame(() => entries.current[index]?.focus({ focusVisible: keyboard.current })) }
  function navigate(event) {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return }
    moveFocus(event, entries.current.slice(0, count).filter(entry => entry && !entry.disabled && entry.getAttribute('aria-disabled') !== 'true'))
  }
  return <div className={`select-menu ${className}`} ref={root} onBlur={event => { if (!within(event.currentTarget, event.relatedTarget)) setOpen(false) }}>
    <button ref={trigger} type="button" className={`select-trigger select-trigger-${variant} focus-ring`} data-highlight-row="" disabled={disabled} aria-label={display ?? `${label}: ${current?.label ?? ''}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen(state => !state)} data-hint={hint} onDoubleClick={onTriggerDoubleClick ? () => { setOpen(false); onTriggerDoubleClick() } : undefined} onKeyDown={event => { if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); setOpen(true) } }}>
      {TriggerIcon && <TriggerIcon size={variant === 'toolbar' ? 16 : 14} aria-hidden="true" className="select-trigger-icon" />}
      {current?.marker}<span ref={text}>{display ?? current?.label}</span>{display === undefined && current?.badge}<CaretDown size={14} aria-hidden="true" className="select-trigger-caret" />
      {lit && <LightLap active />}
    </button>
    <Pop>{open && <PopLayer float as={HighlightGroup} id={menuId} role="listbox" aria-label={label} className="menu-panel" data-placement={placement} onKeyDown={navigate}>
      {heading && <p className="menu-heading" aria-hidden="true">{heading}</p>}
      {choices.map((option, index) => {
        const renamable = Boolean(onRename) && option.value !== ''
        const deletable = Boolean(onDelete) && option.value !== ''
        if (renamable && editing === option.value) return <RenameField key={String(option.value)} className="menu-rename" value={option.label} label={renameFieldLabel} saveLabel={saveLabel} onSave={name => onRename(option.value, name)} onClose={() => endRename(index)} />
        const row = <button key={String(option.value)} ref={element => { entries.current[index] = element }} type="button" role="option" aria-selected={option.value === value} aria-description={option.hint} data-hint={option.hint} tabIndex={-1} className="menu-item" disabled={option.disabled && !option.hint} aria-disabled={option.disabled || undefined} onClick={event => { if (option.disabled) return; picked.current = event.detail !== 0 && option.value !== value ? option.value : undefined; onChange(option.value); close() }}
          onKeyDown={renamable ? event => { if (event.key === 'F2') { event.preventDefault(); setEditing(option.value) } } : undefined}>
          {option.icon && <option.icon size={16} aria-hidden="true" className="menu-item-icon" />}
          {option.marker}<span className="menu-item-label">{option.label}</span>{option.badge}<Check size={14} aria-hidden="true" className={`menu-item-check ${option.value === value ? '' : 'invisible'}`} />
        </button>
        return renamable || deletable ? <div key={String(option.value)} className="menu-row" data-acts={renamable && deletable ? 2 : 1}>{row}
          <span className="menu-row-acts">
            {renamable && <button type="button" tabIndex={-1} className="menu-row-action" aria-label={renameLabel} onClick={() => setEditing(option.value)}><PencilSimple size={14} aria-hidden="true" /></button>}
            {deletable && <button type="button" tabIndex={-1} className="menu-row-action menu-row-danger" aria-label={deleteLabel} onClick={() => { close(); onDelete(option.value) }}><Trash size={14} aria-hidden="true" /></button>}
          </span>
        </div> : row
      })}
      {actions.length > 0 && <span className="menu-divider" aria-hidden="true" />}
      {actions.map((action, index) => <button key={action.label} ref={element => { entries.current[choices.length + index] = element }} type="button" role="option" aria-selected="false" tabIndex={-1} className={`menu-item${action.danger ? ' library-menu-danger' : ''}`} onClick={() => { close(); action.onSelect() }}>
        {action.icon && <action.icon size={16} aria-hidden="true" className="menu-item-icon" />}<span className="menu-item-label">{action.label}</span>
      </button>)}
    </PopLayer>}</Pop>
  </div>
}
