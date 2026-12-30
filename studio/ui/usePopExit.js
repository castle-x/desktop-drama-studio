import { usePresence } from 'framer-motion'
import { useEffect } from 'react'

/*
 * The closing half of the pop motion (2026-11-22). A pop-up rendered under <Pop> is kept mounted, in
 * its own place in the tree, after its caller stops rendering it: this hook marks its element
 * `data-closing`, the shared rule in ui.css plays the shrink back toward --pop-origin, and when
 * that animation ends the element is let go. Nothing is copied or measured, so its layout, scroll
 * position and inherited styles stay exactly what they were. Reopened mid-way, the mark comes off and
 * it pops in again. Outside a <Pop> the hook does nothing. Returns whether the pop-up is still open.
 */
const LONGEST = 400

export function usePopExit(ref) {
  const [present, safeToRemove] = usePresence()
  useEffect(() => {
    if (present) return undefined
    const element = ref.current
    if (!element) { safeToRemove(); return undefined }
    let done = false, timer = 0
    const finish = () => { if (!done) { done = true; safeToRemove() } }
    // The element's own animation or transition, not one bubbling up from inside it.
    const ended = event => { if (event.target === element) finish() }
    element.setAttribute('data-closing', '')
    element.addEventListener('animationend', ended)
    element.addEventListener('transitionend', ended)
    // A hidden element never fires either.
    timer = setTimeout(finish, LONGEST)
    return () => {
      clearTimeout(timer)
      element.removeEventListener('animationend', ended); element.removeEventListener('transitionend', ended)
      element.removeAttribute('data-closing')
    }
  }, [present, safeToRemove, ref])
  return present
}
