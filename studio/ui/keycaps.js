import { ArrowUp01Icon, ArrowUpBigIcon, CommandIcon, OptionIcon } from '@hugeicons/core-free-icons'

/*
 * Keycaps (2026-11-26): a shortcut is shown as one small rounded cap per key. Modifiers are drawn as
 * icons (⇧ ⌘ ⌥ ⌃), every other key is its glyph or capital letter. The menu rows, the rail, the cheat sheet,
 * the settings page (Keys.jsx) and the shared tooltip (useTooltips, through `keycapsNode`) all build their
 * caps from here, so a key looks the same wherever it is written.
 */

// The modifier glyphs drawn as icons, with the name a screen reader says for them.
export const MODIFIERS = {
  '⇧': { icon: ArrowUpBigIcon, name: 'Shift' },
  '⌘': { icon: CommandIcon, name: 'Command' },
  '⌥': { icon: OptionIcon, name: 'Option' },
  '⌃': { icon: ArrowUp01Icon, name: 'Control' },
}
const GLYPHS = Object.keys(MODIFIERS).join('')

/*
 * One label ('⇧⌘G', 'Ctrl+Shift+G', '← A', 'Esc', '⌘+') into its caps. '+' joins keys on other platforms
 * (a trailing '+' is the key itself), spaces separate alternative keys, and Mac modifier glyphs written
 * together each get their own cap. A label without any of those ('Esc', 'Space', 'F5') stays one cap.
 */
export function splitKeys(label) {
  const text = String(label || '').trim()
  if (!text) return []
  const out = []
  for (const word of text.split(/\s+/)) {
    for (const token of word.split(/\+(?!$)/)) {
      let rest = token
      while (rest.length > 1 && GLYPHS.includes(rest[0])) { out.push(rest[0]); rest = rest.slice(1) }
      if (rest) out.push(/^[a-z]$/.test(rest) ? rest.toUpperCase() : rest)
    }
  }
  return out
}

const SVG = 'http://www.w3.org/2000/svg'
// The same caps as Keys.jsx, built as DOM for the tooltip (which lives outside React).
export function keycapsNode(label, doc = document) {
  const wrap = doc.createElement('span')
  wrap.className = 'keys'
  for (const cap of splitKeys(label)) {
    // "← / A": either key, so the slash is a word between two caps, not a cap of its own
    if (cap === '/') { const or = doc.createElement('span'); or.className = 'keys-or'; or.textContent = '/'; wrap.append(or); continue }
    const kbd = doc.createElement('kbd')
    kbd.className = 'key'
    const modifier = MODIFIERS[cap]
    if (modifier) {
      kbd.setAttribute('aria-label', modifier.name)
      const svg = doc.createElementNS(SVG, 'svg')
      svg.setAttribute('viewBox', '0 0 24 24')
      svg.setAttribute('fill', 'none')
      svg.setAttribute('aria-hidden', 'true')
      for (const [tag, attrs] of modifier.icon) {
        const node = doc.createElementNS(SVG, tag)
        for (const [name, value] of Object.entries(attrs)) {
          if (name === 'key') continue
          node.setAttribute(name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()), value)
        }
        svg.append(node)
      }
      kbd.append(svg)
    } else kbd.textContent = cap
    wrap.append(kbd)
  }
  return wrap
}
