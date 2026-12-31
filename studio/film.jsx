// 看成片时放一条录制，和后期里的手动取景
import { useCallback, useEffect, useRef } from 'react'
import { effectOf } from '../src/effects.js'
import { media } from './api'
import { hush, playEffect } from './sound'

const long = ([a, b, s]) => Math.max(1, Math.round((b - a) / s))
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function Film({ cut, at }) {
  const video = useRef(null), { source, map, plan, pos, n, playing, play, setPos, take, framing } = cut
  const now = useRef(pos), marks = useRef([])
  now.current = pos; marks.current = take.effects ?? []
  const speedAt = useCallback(f => { let end = 0; for (const c of take.clips) { end += long(c); if (f < end) return c[2] } return 1 }, [take.clips])
  useEffect(() => {
    const el = video.current
    if (!playing) { el.pause(); return undefined }
    let raf, ended = false, last = performance.now(), f = now.current >= n - 1 ? 0 : now.current, heard = Math.floor(f)
    const sound = (e, from) => playEffect(e.id, e.volume, from).catch(() => {})
    for (const e of marks.current) if (e.at <= heard && heard - e.at < effectOf(e.id).seconds * 30) sound(e, (f - e.at) / 30)
    el.currentTime = map[Math.floor(f)] / 30; el.play().catch(() => {})
    const tick = time => {
      f += (time - last) * .03; last = time
      if (f >= n - 1) { ended = true; setPos(n - 1); play(false); return }
      const i = Math.floor(f), want = map[i] / 30, rate = speedAt(i)
      if (el.playbackRate !== rate) el.playbackRate = rate
      if (Math.abs(el.currentTime - want) > .18) el.currentTime = want
      for (const e of marks.current) if (e.at > heard && e.at <= i) sound(e, (f - e.at) / 30)
      heard = i; setPos(i); raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    // 整集连着放时，上一场没响完的接着响；导出也是这样
    return () => { cancelAnimationFrame(raf); if (!(ended && cut.tail)) hush(ended ? .3 : .04) }
  }, [playing, map, n, play, setPos, speedAt, cut.jump])
  useEffect(() => { if (!playing && video.current) video.current.currentTime = (map[pos] + .1) / 30 }, [pos, playing, map])
  const row = plan?.[pos], [, z, left, top, mx, my, pulse] = framing || !row ? [0, 1, 0, 0, -40, -40, 0] : row
  const point = [(mx - left) * z, (my - top) * z], big = (1 + .4 * (z - 1)) * (1 - .16 * pulse ** 3), ring = 8 + 20 * (1 - pulse)
  return <>
    <video ref={video} className="sd-film" src={media(at, source)} playsInline preload="auto" style={{ width: source.width, height: source.height, transform: `scale(${z}) translate(${-left}px, ${-top}px)` }} onClick={() => { if (!framing) play(on => !on) }} />
    {/* 指针和光圈按 camera.py 的画法，看到的就是导出的 */}
    {mx >= 0 && <svg className="sd-point" width={source.width} height={source.height} aria-hidden="true">
      {pulse > 0 && (source.touch ? <circle data-touch="" cx={point[0]} cy={point[1]} r="17" opacity={pulse * .45} /> : <circle cx={point[0]} cy={point[1]} r={ring} opacity={pulse} />)}
      {!source.touch && <path transform={`translate(${point}) scale(${big})`} d="M0 0V17L4.5 13 8.5 21 12 19 8 11H14z" />}</svg>}
    {framing && <Framer cut={cut} />}
  </>
}

export function Framer({ cut }) {
  const { framing: { x, y, z }, setFraming, source: { width: W, height: H } } = cut, w = W / z, h = H / z, box = useRef(null)
  const drag = event => {
    const k = box.current.getBoundingClientRect().width / w, from = [event.clientX, event.clientY], node = event.currentTarget
    node.setPointerCapture(event.pointerId)
    node.onpointermove = move => { if (node.hasPointerCapture(move.pointerId)) setFraming({ z, x: clamp(x + (move.clientX - from[0]) / k, w / 2, W - w / 2), y: clamp(y + (move.clientY - from[1]) / k, h / 2, H - h / 2) }) }
  }
  return <div ref={box} className="sd-framer" style={{ left: x - w / 2, top: y - h / 2, width: w, height: h }} onPointerDown={drag} />
}
export function FrameBar({ cut }) {
  const { setFraming } = cut
  return <div className="bar-group sd-framebar"><button type="button" className="toolbar-button" onClick={() => setFraming(null)}>取消</button><button type="button" className="button-primary" onClick={cut.keep}>确认</button></div>
}
