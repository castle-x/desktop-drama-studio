import { useEffect } from 'react'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const REDUCE = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/*
 * Card hover for one group of cards. The card under the pointer tilts toward it
 * and lights the stretch of its border that faces the pointer, brighter nearer the edge; the other
 * cards in the group dim and light the edge that faces the lit one. Every value eases towards its
 * target each frame, so the light slides round the border instead of jumping. Cards marked
 * `.is-still` never light up, but they still dim. Cards are looked up on every event, so a list
 * that grows or re-renders is followed. Everything is written as CSS custom properties; the look
 * lives in ui.css (`.dl-win`, `.project-card`).
 */
function cardGlow(group, selector = '.dl-win') {
  if (!group) return { destroy() {} }
  const states = new WeakMap()
  let cards = [], hot = null, raf = 0
  const stateOf = el => {
    if (!states.has(el)) states.set(el, { x: 0, y: 0, tx: 0, ty: 0, bx: 0, by: 0, k: 0, kt: 0, d: 0, dt: 0, da: 0, dang: 0 })
    return states.get(el)
  }
  const centre = box => [box.left + box.width / 2, box.top + box.height / 2]
  function pick(el) {
    if (el === hot) return
    hot = el
    cards = [...group.querySelectorAll(selector)]
    const from = el ? centre(el.getBoundingClientRect()) : null
    for (const card of cards) {
      const s = stateOf(card)
      s.kt = card === el ? 1 : 0
      if (!el || card === el) s.dt = 0
      else {
        const [x1, y1] = centre(card.getBoundingClientRect())
        const dx = x1 - from[0], dy = y1 - from[1]
        s.dt = 1
        s.da = Math.atan2(dx, -dy) * 180 / Math.PI
        s.dang = Math.atan2(-dy, -dx) * 180 / Math.PI + 90
      }
      if (card !== el) { s.tx = 0; s.ty = 0 }
    }
    wake()
  }

  function frame() {
    raf = 0
    let moving = false
    for (const el of cards) {
      if (!el.isConnected) continue
      const s = stateOf(el), snap = REDUCE ? 1 : 0
      s.x += (s.tx - s.x) * (snap || 0.14)
      s.y += (s.ty - s.y) * (snap || 0.14)
      s.bx += (clamp(s.x, -1, 1) - s.bx) * (snap || 0.16)
      s.by += (clamp(s.y, -1, 1) - s.by) * (snap || 0.16)
      s.k += (s.kt - s.k) * (snap || 0.11)
      s.d += (s.dt - s.d) * (snap || 0.09)
      const rest = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.x - s.bx) + Math.abs(s.y - s.by) + Math.abs(s.kt - s.k) + Math.abs(s.dt - s.d)
      const css = el.style
      // settled and unlit: drop the variables, so a resting card carries no transform or filter
      if (rest <= 0.002 && !s.kt && !s.dt) { for (const name of VARS) css.removeProperty(name); continue }
      if (rest > 0.002) moving = true
      const w = el.offsetWidth, h = el.offsetHeight
      const x = clamp(s.x, -1, 1), y = clamp(s.y, -1, 1)
      // the border lights up as the pointer nears an edge, not while it sits in the middle
      const edge = clamp((Math.max(Math.abs(x), Math.abs(y)) - 0.15) / 0.6, 0, 1)
      const lit = s.k * edge * edge * (3 - 2 * edge)
      const own = s.k >= s.d
      css.setProperty('--rx', REDUCE ? 0 : s.bx.toFixed(4))
      css.setProperty('--ry', REDUCE ? 0 : s.by.toFixed(4))
      css.setProperty('--k', s.k.toFixed(4))
      css.setProperty('--d', s.d.toFixed(4))
      css.setProperty('--px', ((x + 1) * 50).toFixed(2) + '%')
      css.setProperty('--py', ((y + 1) * 50).toFixed(2) + '%')
      css.setProperty('--da', s.da.toFixed(1) + 'deg')
      css.setProperty('--ang', (own ? Math.atan2(y * h, x * w) * 180 / Math.PI + 90 : s.dang).toFixed(2) + 'deg')
      css.setProperty('--p', Math.max(lit, s.d * 0.8).toFixed(4))
    }
    if (moving) raf = requestAnimationFrame(frame)
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame) }

  const cardOf = event => {
    const el = event.target.closest?.(selector)
    return el && group.contains(el) && !el.classList.contains('is-still') ? el : null
  }
  const move = event => {
    if (event.pointerType === 'touch') return
    const el = cardOf(event)
    if (el) {
      const box = el.getBoundingClientRect(), s = stateOf(el)
      s.tx = clamp((event.clientX - box.left) / box.width * 2 - 1, -1, 1)
      s.ty = clamp((event.clientY - box.top) / box.height * 2 - 1, -1, 1)
      // entering from outside: start the tilt from the side the pointer came in on
      if (el !== hot && s.k < 0.08) { s.x = s.tx * 1.9; s.y = s.ty * 1.9 }
    }
    pick(el)
    wake()
  }
  const rest = () => { cards.forEach(el => { const s = stateOf(el); s.tx = 0; s.ty = 0 }) }
  const leave = () => { pick(null); rest(); wake() }

  group.addEventListener('pointermove', move)
  group.addEventListener('pointerleave', leave)
  return {
    destroy() {
      group.removeEventListener('pointermove', move)
      group.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(raf)
    },
  }
}
const VARS = ['--rx', '--ry', '--k', '--d', '--px', '--py', '--da', '--ang', '--p']

// Runs cardGlow on the element in `ref` for as long as the component is mounted.
export function useCardGlow(ref, selector) {
  useEffect(() => {
    const glow = cardGlow(ref.current, selector)
    return () => glow.destroy()
  }, [ref, selector])
}

/*
 * Pointer-following border light for every button, capsule, bar and container listed below.
 * One unified implementation: only the 1px border near the pointer lights up
 * via a local radial-gradient, with no surface spot. Its reach scales with the element's own size
 * (`--glow-rx` / `--glow-ry`: half of the short side, a quarter of the long one, capped at 130px),
 * so thin bars and wide buttons never light both long edges at once and large boxes never light half
 * their border or glow while the pointer rests in the middle.
 */
const GLOW_HOSTS = '.button-primary, .filter-toolbar, .bar-group'
export function useButtonGlow() {
  useEffect(() => {
    const states = new WeakMap()
    const draw = (el, s) => {
      el.style.setProperty('--mx', s.x.toFixed(1) + 'px')
      el.style.setProperty('--my', s.y.toFixed(1) + 'px')
    }
    const tick = el => {
      const s = states.get(el)
      s.raf = 0
      s.x += (s.tx - s.x) * 0.2; s.y += (s.ty - s.y) * 0.2
      draw(el, s)
      if (s.on && Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.3) s.raf = requestAnimationFrame(() => tick(el))
    }
    let lit = null
    const off = el => {
      const s = states.get(el)
      if (!s) return
      s.on = false; s.left = performance.now()
      el.style.setProperty('--glow', '0')
    }
    const move = event => {
      const el = event.pointerType === 'touch' || !(event.target instanceof Element) ? null : event.target.closest(GLOW_HOSTS)
      const target = el && !el.disabled && el.getAttribute('aria-disabled') !== 'true' ? el : null
      if (lit && lit !== target) off(lit)
      lit = target
      if (!target) return
      let s = states.get(target)
      if (!s) states.set(target, s = { on: false, x: 0, y: 0, tx: 0, ty: 0, raf: 0, left: 0 })
      const box = target.getBoundingClientRect()
      s.tx = event.clientX - box.left; s.ty = event.clientY - box.top
      if (!s.on) {
        // half of the short side, a quarter of the long one, neither past 130px
        const wide = box.width >= box.height
        target.style.setProperty('--glow-rx', Math.min(130, box.width * (wide ? .25 : .5)).toFixed(1) + 'px')
        target.style.setProperty('--glow-ry', Math.min(130, box.height * (wide ? .5 : .25)).toFixed(1) + 'px')
      }
      if ((!s.on && performance.now() - s.left > 260) || REDUCE) { s.x = s.tx; s.y = s.ty; draw(target, s) }
      s.on = true
      target.style.setProperty('--glow', '1')
      if (!REDUCE && !s.raf) s.raf = requestAnimationFrame(() => tick(target))
    }
    const leave = () => { if (lit) off(lit); lit = null }
    // An iframe (the stage) takes the pointer's moves from here on, so going into one counts as leaving.
    const into = event => { if (event.target instanceof HTMLIFrameElement) leave() }
    document.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', into, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerover', into); document.documentElement.removeEventListener('pointerleave', leave); leave() }
  }, [])
}
