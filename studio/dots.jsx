// 首页和项目页背后的点阵：点排在 28px 的格子上，指针附近的变大变亮，离开后半秒内暗下去。
// 不动的点是一张重复的背景图，画布上只画亮着的那几个，都暗下去就停笔。
import { useEffect, useRef } from 'react'
const GAP = 28, REACH = 110, SMALL = 1.5, LARGE = 3.5, FADE = 500
const INK = { dark: [52, 255], light: [212, 17] }

export function DotField({ theme }) {
  const canvas = useRef(null), [rest, lit] = INK[theme]
  useEffect(() => {
    const el = canvas.current, pen = el.getContext('2d'), glow = new Map()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let at = null, raf = 0, last = 0
    const size = () => {
      const scale = devicePixelRatio || 1
      el.width = innerWidth * scale; el.height = innerHeight * scale
      pen.setTransform(scale, 0, 0, scale, 0, 0)
      wake()
    }
    // 指针能照到的点各该多亮，近的亮，远的暗
    const light = () => {
      const near = new Map()
      if (!at) return near
      for (let x = Math.ceil((at.x - REACH) / GAP) * GAP; x <= at.x + REACH; x += GAP) for (let y = Math.ceil((at.y - REACH) / GAP) * GAP; y <= at.y + REACH; y += GAP) {
        const k = 1 - Math.hypot(x - at.x, y - at.y) / REACH
        if (k > 0) near.set(`${x},${y}`, k * k * (3 - 2 * k))
      }
      return near
    }
    const draw = now => {
      const step = Math.min(50, now - last), near = light()
      last = now; raf = 0
      let moving = false
      for (const [key, to] of near) if (to > (glow.get(key) ?? 0)) glow.set(key, to)
      pen.clearRect(0, 0, innerWidth, innerHeight)
      for (const [key, old] of glow) {
        const to = near.get(key) ?? 0, k = still ? to : Math.max(to, old - step / FADE)
        if (k > to) moving = true
        if (k <= 0) { glow.delete(key); continue }
        glow.set(key, k)
        const [x, y] = key.split(',').map(Number), ink = Math.round(rest + (lit - rest) * k)
        pen.fillStyle = `rgb(${ink} ${ink} ${ink})`
        pen.beginPath(); pen.arc(x, y, SMALL + (LARGE - SMALL) * k, 0, Math.PI * 2); pen.fill()
      }
      if (moving) raf = requestAnimationFrame(draw)
    }
    function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw) } }
    const move = event => { if (event.pointerType === 'touch') return; at = { x: event.clientX, y: event.clientY }; wake() }
    const leave = () => { at = null; wake() }
    size()
    addEventListener('resize', size)
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave) }
  }, [rest, lit])
  return <div className="pj-dots" aria-hidden="true" style={{ '--dot': `rgb(${rest} ${rest} ${rest})` }}><canvas ref={canvas} /></div>
}
