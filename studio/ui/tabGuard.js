/*
 * Tab does not walk the interface: the browser's default would step focus
 * through every button on the page. The one thing Tab still does is jump between text fields of the
 * same form or dialog, so a form can be filled without the mouse.
 */

const FIELDS = 'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not(:disabled):not([readonly]), textarea:not(:disabled):not([readonly]), [contenteditable]:not([contenteditable="false"])'
const SCOPES = 'form, [role="dialog"], [aria-modal="true"]'

const shown = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'

function nextField(from, backwards) {
  if (!(from instanceof Element) || !from.matches(FIELDS)) return null
  const fields = [...(from.closest(SCOPES) || document).querySelectorAll(FIELDS)].filter(shown)
  if (fields.length < 2) return null
  const at = fields.indexOf(from)
  return at < 0 ? null : fields[(at + (backwards ? -1 : 1) + fields.length) % fields.length]
}

function guard(event) {
  if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
  event.preventDefault()
  // Nothing else gets to act on Tab either: the old focus traps would wrap focus onto a button.
  event.stopImmediatePropagation()
  const field = nextField(document.activeElement, event.shiftKey)
  if (!field) return
  field.focus()
  if (field instanceof HTMLInputElement) field.select?.()
}

if (typeof window !== 'undefined') window.addEventListener('keydown', guard, true)
