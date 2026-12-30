import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'

// Checkable rows count too: a folder checklist's rows are menuitemcheckbox and had no hover at all (2026-11-10).
const HIGHLIGHT_ROWS = '[data-highlight-row], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]'

function isDisabled(row) { return row.matches(':disabled, [aria-disabled="true"]') }

// The row's layout position inside the group, summed up its offsetParent chain. Layout offsets ignore
// transforms, so a row inside something that is scaling or sliding (a menu growing from its opener, a
// list row animating its layout) is placed where it will rest, not where one frame of the animation
// drew it. Null when the chain does not reach the group (a fixed or portalled row).
function offsetIn(row, group) {
  let x = 0, y = 0, node = row
  while (node && node !== group) {
    x += node.offsetLeft
    y += node.offsetTop
    const parent = node.offsetParent
    if (parent && parent !== group) { x += parent.clientLeft - parent.scrollLeft; y += parent.clientTop - parent.scrollTop }
    node = parent
  }
  return node === group ? { x, y } : null
}

// One hover surface shared by adjacent rows: it glides between rows under the pointer and
// jumps to keyboard focus. Rows of nested groups belong to their own group only.
const HighlightGroup = forwardRef(function HighlightGroup({ as: Tag = 'div', rowSelector = HIGHLIGHT_ROWS, className = '', children, onPointerOver, onPointerLeave, onFocus, onBlur, onKeyDown, ...props }, forwardedRef) {
  const root = useRef(null), highlight = useRef(null)
  const active = useRef(null), pointerRow = useRef(null), focusRow = useRef(null), keyboard = useRef(false)
  useImperativeHandle(forwardedRef, () => root.current)

  const findRow = useCallback(target => {
    const row = target instanceof Element ? target.closest(rowSelector) : null
    return row && row.closest('[data-highlight-group]') === root.current && !isDisabled(row) ? row : null
  }, [rowSelector])

  // The group and the active row are watched for size changes: a row that grows, shrinks or moves (a list
  // row opening, the list reflowing around it) takes the slider with it.
  const watched = useRef(null)
  const follow = useCallback(row => {
    const observer = watched.current
    if (active.current === row) return
    if (observer && active.current) observer.unobserve(active.current)
    if (observer && row) observer.observe(row)
    active.current = row
  }, [])

  const place = useCallback((row, source) => {
    const group = root.current, layer = highlight.current
    if (!group || !layer) return
    // A row that stopped being one (a list row that opened and handed its hover to the rows inside it)
    // or was removed hides the slider rather than leaving it on a stale box.
    if (!row || !row.isConnected || !row.matches(rowSelector) || isDisabled(row)) {
      follow(null)
      group.removeAttribute('data-highlight-active')
      return
    }
    const wasActive = group.hasAttribute('data-highlight-active')
    const offset = offsetIn(row, group)
    const box = offset ? null : group.getBoundingClientRect(), rect = offset ? null : row.getBoundingClientRect()
    const width = offset ? row.offsetWidth : rect.width, height = offset ? row.offsetHeight : rect.height
    const x = offset ? offset.x : rect.left - box.left + group.scrollLeft - group.clientLeft
    const y = offset ? offset.y : rect.top - box.top + group.scrollTop - group.clientTop
    follow(row)
    group.dataset.highlightSource = source
    // The first placement after hiding snaps into place; only moves between rows glide.
    if (!wasActive) group.removeAttribute('data-highlight-positioned')
    layer.style.width = `${width}px`
    layer.style.height = `${height}px`
    layer.style.transform = `translate3d(${x}px, ${y}px, 0)`
    if (!wasActive) { layer.getBoundingClientRect(); group.setAttribute('data-highlight-positioned', '') }
    group.setAttribute('data-highlight-active', '')
  }, [rowSelector, follow])

  const reposition = useCallback(() => {
    if (active.current) place(active.current, root.current?.dataset.highlightSource)
  }, [place])

  useEffect(() => {
    const group = root.current
    if (!group) return undefined
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reposition)
    watched.current = observer
    observer?.observe(group)
    if (active.current) observer?.observe(active.current)
    window.addEventListener('resize', reposition)
    return () => { observer?.disconnect(); watched.current = null; window.removeEventListener('resize', reposition) }
  }, [reposition])

  // After each render: the row under the slider may have stopped being a row or moved without resizing.
  useLayoutEffect(reposition)

  const visibleFocus = () => focusRow.current && (keyboard.current || focusRow.current.matches(':focus-visible')) ? focusRow.current : null

  return <Tag {...props} ref={root} className={`highlight-group ${className}`} data-highlight-group=""
    onPointerOver={event => {
      onPointerOver?.(event)
      if (event.pointerType === 'touch' || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return
      keyboard.current = false
      const row = findRow(event.target)
      if (!row) return
      pointerRow.current = row
      place(row, 'pointer')
    }}
    onPointerLeave={event => {
      onPointerLeave?.(event)
      pointerRow.current = null
      place(visibleFocus(), 'focus')
    }}
    onFocus={event => {
      onFocus?.(event)
      focusRow.current = findRow(event.target)
      const row = visibleFocus()
      place(row || pointerRow.current, row ? 'focus' : 'pointer')
    }}
    onBlur={event => {
      onBlur?.(event)
      focusRow.current = findRow(event.relatedTarget)
      const row = visibleFocus()
      place(row || pointerRow.current, row ? 'focus' : 'pointer')
    }}
    onKeyDown={event => {
      // Mark keyboard mode first: the caller's handler may move focus synchronously.
      keyboard.current = true
      onKeyDown?.(event)
    }}>
    <span ref={highlight} className="highlight-layer" aria-hidden="true" />
    {children}
  </Tag>
})

export default HighlightGroup
