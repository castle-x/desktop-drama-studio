import { useLayoutEffect, useRef, useState } from 'react'

// Light running round a border (2026-11-17): one SVG outline of the parent's
// rounded box, drawn from its measured size and corner radius, with a feathered arc of dashes running
// along it. The arc moves at one speed along the line itself, so it never crawls on a long side and
// whips round a short end the way a turning conic gradient does on a wide capsule. Parent positioned;
// CSS (`.orbit`, ui.css) sets colour (--orbit-color / --orbit-hot / --orbit-track), one lap's time
// (--orbit-dur) and whether it runs (--orbit-play).
// Each dash is [length, how far behind the head it ends, part, opacity], in percent of the outline but
// capped in pixels: twelve stacked tail dashes fade the arc out behind the head, and the hot core is five
// stacked dashes centred just behind the tip, bright in the middle and feathered at both ends. (2026-11-19:
// an uncapped single-dash core was a 117px solid white bar with hard ends on a tall panel.)
const ORBIT_TAIL = { share: 36, max: 280 }
const ORBIT_HEAD = { share: 6, max: 36 }
function orbitArc(perimeter) {
  const unit = perimeter > 0 ? 100 / perimeter : 0
  const tail = Math.min(ORBIT_TAIL.share, ORBIT_TAIL.max * unit)
  const head = Math.min(ORBIT_HEAD.share, ORBIT_HEAD.max * unit)
  // The core's centre sits three quarters of its length behind the tip; the tail's dash ends stagger over it.
  const at = head * .75
  return [
    ...Array.from({ length: 12 }, (_, index) => [tail * (1 - index / 12), at * index / 18, 'orbit-tail', .16]),
    ...[1, .8, .6, .4, .2].map(scale => [head * scale, at - head * scale / 2, 'orbit-head', .3]),
  ]
}
function OrbitLight({ className = '', width = 1.5, ...props }) {
  const ref = useRef(null)
  const [box, setBox] = useState(null)
  useLayoutEffect(() => {
    const frame = ref.current
    if (!frame || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      const radius = parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0
      setBox(old => old && old.w === w && old.h === h && old.radius === radius ? old : { w, h, radius })
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])
  const inset = width / 2
  const rect = box && box.w > width && box.h > width ? { x: inset, y: inset, width: box.w - width, height: box.h - width, rx: Math.max(0, Math.min(box.radius - inset, (box.w - width) / 2, (box.h - width) / 2)) } : null
  return <span ref={ref} className={`orbit ${className}`} aria-hidden="true" {...props}><svg>
    {rect && <>
      <rect className="orbit-track" {...rect} ry={rect.rx} strokeWidth={width} />
      {orbitArc(2 * (rect.width + rect.height) - (8 - 2 * Math.PI) * rect.rx).map(([length, back, part, alpha], index) => <rect key={part + index} className={`orbit-run ${part}`} {...rect} ry={rect.rx} pathLength="100" strokeWidth={width}
        strokeDasharray={`${length} ${100 - length}`} style={{ '--from': length + back, strokeOpacity: alpha }} />)}
    </>}
  </svg></span>
}

// The light that laps a floating bar's border while the bar is hovered, holds keyboard focus or is
// `active` (an open menu, say): the successor of the dotted outline. CSS `.light-lap` (ui.css);
// the parent must be positioned. Bars only, never buttons or cards.
export function LightLap({ active }) {
  return <OrbitLight className="light-lap" data-on={active || undefined} />
}
