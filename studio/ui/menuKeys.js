/*
 * The one keyboard and focus kernel every menu shares.
 *
 * Focus moved for the user shows a ring only when the user opened the thing with the keyboard:
 * Chromium marks whatever is focused after any key press as :focus-visible, so a menu
 * opened with the mouse and closed with Esc must say `focusVisible: false` when it gives focus back.
 */

let keyboard = false
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta'])

// What the user last acted with: a key (not a lone modifier) or a pointer.
function noteInput(event) {
  if (event.type === 'pointerdown') keyboard = false
  else if (event.type === 'keydown' && !MODIFIERS.has(event.key)) keyboard = true
}

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', noteInput, true)
  document.addEventListener('pointerdown', noteInput, true)
}

// Read when something opens: true when the key press that opened it came from the keyboard.
export const openedByKeyboard = () => keyboard

/*
 * Gives focus back to the control that opened something. An element that already holds focus is
 * blurred first, so the ring the Esc press lit on it is taken off again after a pointer open.
 */
export function returnFocus(element, viaKeyboard, options = {}, active = typeof document === 'undefined' ? null : document.activeElement) {
  if (!element || element.isConnected === false) return
  if (active === element) element.blur()
  element.focus({ ...options, focusVisible: Boolean(viaKeyboard) })
}

// Up and Down wrap around (Left and Right too in a `row`), Home and End jump to the ends. Returns whether the key was a move.
export function moveFocus(event, items, current = typeof document === 'undefined' ? null : document.activeElement, row = false) {
  if (!items.length) return false
  const at = items.indexOf(current), last = items.length - 1
  const next = event.key === 'ArrowDown' || (row && event.key === 'ArrowRight') ? (at >= last ? 0 : at + 1)
    : event.key === 'ArrowUp' || (row && event.key === 'ArrowLeft') ? (at <= 0 ? last : at - 1)
      : event.key === 'Home' ? 0 : event.key === 'End' ? last : -1
  if (next < 0) return false
  event.preventDefault()
  items[next].focus()
  return true
}
