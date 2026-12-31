// 首页的大字：和背景同一套点阵，字的笔画落在哪里，哪里的点就大。指针经过时点往外让开。
import { useEffect, useRef } from 'react'
const ROWS = 28, REACH = 90, FACE = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'

/** 把字缩成一格一格的小图，每格有多满就是那个点有多大 */
function read(text) {
  const c = document.createElement('canvas'), pen = c.getContext('2d', { willReadFrequently: true }), font = `600 ${ROWS}px ${FACE}`, step = ROWS + 2
  c.width = text.length * step; c.height = ROWS + 4
  pen.font = font; pen.textBaseline = 'middle'; pen.textAlign = 'center'; pen.fillStyle = '#fff'
  ;[...text].forEach((ch, i) => pen.fillText(ch, (i + .5) * step, c.height / 2 + 1))
  const { data } = pen.getImageData(0, 0, c.width, c.height), dots = []
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const a = data[(y * c.width + x) * 4 + 3] / 255; if (a > .12) dots.push([x, y, a]) }
  return { dots, w: c.width, h: c.height }
}

export function Headline({ text, theme, fresh }) {
  const box = useRef(null), canvas = useRef(null)
  useEffect(() => {
    const el = canvas.current, pen = el.getContext('2d'), { dots, w, h } = read(text), still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const began = performance.now(), ink = getComputedStyle(box.current).color, push = new Float32Array(dots.length)
    let raf = 0, at = null, gap = 0, last = 0
    const draw = now => {
      const t = fresh && !still ? (now - began) / 1000 : 9, step = 1 - Math.exp(-Math.min(50, now - last) / 90), rect = at && el.getBoundingClientRect()
      last = now; raf = 0
      let moving = t < 1.3
      pen.clearRect(0, 0, el.width, el.height); pen.fillStyle = ink; pen.beginPath()
      const mx = at ? at.x - rect.left : 0, my = at ? at.y - rect.top : 0
      dots.forEach(([x, y, a], i) => {
        const cx = (x + .5) * gap, cy = (y + .5) * gap, dx = cx - mx, dy = cy - my, far = Math.hypot(dx, dy) || 1
        const to = at && !still ? Math.max(0, 1 - far / REACH) ** 2 : 0
        push[i] += (to - push[i]) * step
        if (Math.abs(to - push[i]) > .004) moving = true; else push[i] = to
        const born = Math.min(1, Math.max(0, (t - Math.abs(x / w - .5) * .7 - (1 - y / h) * .12) / .45)), k = 1 - (1 - born) ** 3
        if (!k) return
        const r = gap * .56 * Math.sqrt(a) * k * (1 - push[i] * .45), px = cx + dx / far * push[i] * 14, py = cy + dy / far * push[i] * 14
        pen.moveTo(px + r, py); pen.arc(px, py, r, 0, Math.PI * 2)
      })
      pen.fill()
      if (moving) raf = requestAnimationFrame(draw)
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw) } }
    const size = () => { const scale = devicePixelRatio || 1; gap = box.current.clientWidth / w; el.width = w * gap * scale; el.height = h * gap * scale; el.style.height = h * gap + 'px'; pen.setTransform(scale, 0, 0, scale, 0, 0); wake() }
    const move = event => { if (event.pointerType === 'touch') return; const r = el.getBoundingClientRect(), near = event.clientX > r.left - REACH && event.clientX < r.right + REACH && event.clientY > r.top - REACH && event.clientY < r.bottom + REACH; if (near || at) { at = near ? { x: event.clientX, y: event.clientY } : null; wake() } }
    const leave = () => { at = null; wake() }
    const watch = new ResizeObserver(size); watch.observe(box.current)
    addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave)
    return () => { cancelAnimationFrame(raf); watch.disconnect(); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave) }
  }, [text, theme, fresh])
  return <h1 ref={box} className="hw-title" aria-label={text}><canvas ref={canvas} aria-hidden="true" /></h1>
}
