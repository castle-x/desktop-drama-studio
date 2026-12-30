// Every arrow-key switch also answers to WASD (W up, A left, S down, D right): pictures, pages,
// tabs, segments, reordering. Letters are read by physical key (`code`), so they work on any layout
// and with Alt (where macOS turns the letter into another character). A letter is never a direction
// while text is being typed, during IME composition, or with ⌘ / Ctrl / Shift held (those are other
// shortcuts, such as ⇧A for tidy on the canvas).
const WASD = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' }
const TEXT = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]'

export function direction(event) {
  if (typeof event.key === 'string' && event.key.startsWith('Arrow')) return event.key
  const arrow = WASD[event.code]
  if (!arrow || event.isComposing || event.metaKey || event.ctrlKey || event.shiftKey) return null
  const target = event.target
  if (target && typeof target.closest === 'function' && target.closest(TEXT)) return null
  return arrow
}
