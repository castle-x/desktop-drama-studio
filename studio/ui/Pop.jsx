import { AnimatePresence, usePresence } from 'framer-motion'
import { Children, isValidElement, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ownPopLayer } from './popFloat'
import { usePopExit } from './usePopExit'

// Wraps the conditional that renders a pop-up (`<Pop>{open && <Menu />}</Pop>`), so closing plays the
// shrink back before the pop-up is removed. The pop-up itself calls usePopExit on its element, or is a
// PopLayer.
export function Pop({ children }) {
  // Inside another pop-up that is closing, this one stops rendering its own, so each plays its way out,
  // and holds the outer one until they have. (AnimatePresence's `propagate` is not used: it never lets
  // go of the outer pop-up while the inner one is empty, and renders the inner one twice while it is open.)
  const [hostPresent, release] = usePresence()
  const filled = Children.toArray(children).some(isValidElement)
  const busy = useRef(false), leaving = useRef(false)
  useEffect(() => { if (filled) busy.current = true }, [filled])
  useEffect(() => {
    leaving.current = !hostPresent
    if (!hostPresent && !busy.current) release?.()
  }, [hostPresent, release])
  return <AnimatePresence onExitComplete={() => { busy.current = false; if (leaving.current) release?.() }}>{hostPresent ? children : null}</AnimatePresence>
}

/*
 * Pop-ups that float free of their host (2026-12-10, unified 2026-12-19): a floating PopLayer is
 * portaled to document.body and fixed beside its trigger so glass hosts' `isolation: isolate` backdrop
 * roots, overflow clipping, and local z-index contexts never break backdrop-filter or clip the menu.
 * Direction is adaptive with lock-on-open: opens on its preferred side (`data-placement` up / down),
 * flips to the other side if it does not fit and the other side has more room, locks that side for the
 * lifetime of the open pop-up, caps height to available viewport room, and syncs `--pop-origin`.
 */
const GAP = 8, EDGE = 8
function place(layer, anchor, state) {
  const at = anchor.getBoundingClientRect()
  // a list menu is at least as wide as its trigger, as it is when it opens inside it
  if (layer.classList.contains('menu-panel')) layer.style.minWidth = `max(${Math.round(at.width)}px, 160px)`
  if (state.right == null) state.right = getComputedStyle(layer).getPropertyValue('--pop-origin').includes('right')
  const width = layer.offsetWidth, height = layer.offsetHeight
  const below = innerHeight - at.bottom - GAP - EDGE, above = at.top - GAP - EDGE
  if (state.up == null) {
    const asked = layer.dataset.asked === 'up' ? 'up' : 'down'
    let up = asked === 'up'
    if (up && height > above && below > above) up = false
    else if (!up && height > below && above > below) up = true
    state.up = up
  }
  const up = state.up
  const room = Math.max(120, Math.floor(up ? above : below))
  const needScroll = layer.scrollHeight > room + 1
  const right = state.right
  let left = right ? at.right - width : at.left
  left = Math.min(Math.max(left, EDGE), Math.max(EDGE, innerWidth - EDGE - width))
  const parentFloat = anchor.closest('[data-pop-float]')
  const z = parentFloat ? (Number(getComputedStyle(parentFloat).zIndex) || 90) + 1 : 90
  Object.assign(layer.style, {
    position: 'fixed',
    left: `${Math.round(left)}px`,
    right: 'auto',
    top: up ? 'auto' : `${Math.round(at.bottom + GAP)}px`,
    bottom: up ? `${Math.round(innerHeight - at.top + GAP)}px` : 'auto',
    maxHeight: needScroll ? `${room}px` : '',
    margin: '0',
    zIndex: String(z),
  })
  if (needScroll && getComputedStyle(layer).overflowY === 'visible') layer.style.overflowY = 'auto'
  layer.dataset.placement = up ? 'up' : 'down'
  layer.style.setProperty('--pop-origin', `${right ? 'right' : 'left'} ${up ? 'bottom' : 'top'}`)
}

function FloatLayer({ Tag, own, setRef, ...props }) {
  const marker = useRef(null)
  useLayoutEffect(() => {
    const layer = own.current, anchor = marker.current?.parentElement
    if (!layer || !anchor) return undefined
    ownPopLayer(layer, marker.current)
    const state = { up: null, right: null }
    const again = () => place(layer, anchor, state)
    again()
    const watch = new ResizeObserver(again)
    watch.observe(layer)
    addEventListener('scroll', again, true)
    addEventListener('resize', again)
    return () => { watch.disconnect(); removeEventListener('scroll', again, true); removeEventListener('resize', again) }
  }, [own])
  return <>
    <span ref={marker} hidden />
    {createPortal(<Tag {...props} ref={setRef} data-pop-float="" data-asked={props['data-placement'] === 'up' ? 'up' : 'down'} />, document.body)}
  </>
}

// A pop-up's own element where the component that opens it also renders it (`as` for another tag or component).
// `float`: portal to document.body with adaptive viewport placement.
export function PopLayer({ as: Tag = 'div', ref, float = false, ...props }) {
  const own = useRef(null)
  usePopExit(own)
  const setRef = node => { own.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node }
  if (float) return <FloatLayer Tag={Tag} own={own} setRef={setRef} {...props} />
  return <Tag {...props} ref={setRef} />
}
