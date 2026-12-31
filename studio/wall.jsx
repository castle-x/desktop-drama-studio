// 首页的屏幕墙：每个项目一块屏幕，排在一段弧上，放着它自己的录像。左右拖、横着滚或按方向键转，点哪块进哪块。
import { useEffect, useMemo, useRef, useState } from 'react'
import { sizeOf, systems } from '../src/systems/index.js'
import { media } from './api'
import { Headline } from './headline'
import { CaretLeft, CaretRight } from './kit'
import { reel } from './watch'

const R = 830, GAP = 52, NEAR = 700, COLS = 12, ROWS = 9, TILES = 1.35
const asset = path => new URL('../assets/' + path, document.baseURI).href
const WALLS = { windows: 'xp/bliss-hd.jpg', macos: 'macos/wallpaper.webp', ios: 'ios/wallpaper.webp', android: 'android/wallpaper.jpg' }
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
// 从中间那场放起：开头多半是开机和锁屏，看不出在讲什么
const middle = films => { const n = films.length > 2 ? films.length >> 1 : 0; return [...films.slice(n), ...films.slice(0, n)] }
// 打开网页只演一次开场；从项目里回来，正中还是刚才那一块
const past = { shown: false, id: '' }

/** 一块屏幕里放的：录好的几场接着放，没录过就是那台设备的桌面 */
function Face({ project, films, play, onReady }) {
  const [n, setN] = useState(0), [on, setOn] = useState(false), [ready, setReady] = useState(false), film = films[n % films.length]
  const back = films[0]?.cover ?? asset(project.episodes[0]?.scenes[0]?.world?.wall === 'vora' ? 'xp/vora.webp' : WALLS[project.system])
  useEffect(() => { if (!play) setOn(false) }, [play])
  const done = () => { setReady(true); onReady() }
  return <span className="wk-cover hw-face" data-ready={ready || undefined}><img src={back} alt="" draggable={false} ref={el => { if (el?.complete && !ready) done() }} onLoad={done} onError={done} />
    {play && film && <video key={film.src} src={film.src} autoPlay muted playsInline loop={films.length === 1} aria-hidden="true" data-on={on || undefined} onPlaying={() => setOn(true)} onEnded={() => setN(n + 1)} />}</span>
}

export function Wall({ list, theme, open }) {
  const items = useMemo(() => { let s = 0; const out = list.map(p => {
    const size = sizeOf(p.system, p.ratio), tall = Boolean(systems[p.system].touch), h = tall ? 300 : 286, w = h * size.w / size.h
    const one = { p, w, h, tall, s: s + w / 2, films: middle(reel(p).map(({ e, take }) => ({ src: media(p.id + '/' + e.id, take), cover: media(p.id + '/' + e.id, take, 'cover.jpg') }))) }
    s += w + GAP; return one }); out.long = s; out.loops = s > 1700; return out }, [list])
  const first = Math.max(0, items.findIndex(o => o.p.id === past.id))
  const [cur, setCur] = useState(first), [hot, setHot] = useState(-1), [near, setNear] = useState([]), [awake, setAwake] = useState(true), [stage, setStage] = useState(past.shown || still() ? 'done' : 'wait')
  const root = useRef(null), ring = useRef(null), loaded = useRef(new Set()), go = useRef({}), live = useRef({ hot: -1 })
  live.current.hot = hot
  const shown = items[hot] ?? items[cur] ?? items[0]
  const opening = useRef(stage === 'wait').current
  // 封面都到了再开场，最多等一秒多
  const count = useRef(() => {}); count.current = id => { loaded.current.add(id); if (loaded.current.size >= items.length) setStage(old => old === 'wait' ? 'play' : old) }
  useEffect(() => {
    if (stage === 'wait') { const t = setTimeout(() => setStage('play'), 1400); return () => clearTimeout(t) }
    past.shown = true
    if (stage === 'play') { const t = setTimeout(() => setStage('done'), TILES * 1000 + 700); return () => clearTimeout(t) }
    return undefined
  }, [stage])
  useEffect(() => {
    const el = root.current, { long, loops } = items, cells = [...ring.current.querySelectorAll('.hw-cell')], glows = [...ring.current.querySelectorAll('.hw-glow')], lift = items.map(() => 0), bend = items.map(() => [0, 0]), light = items.map(() => [0, 0])
    let raf = 0, last = 0, to = items[first]?.s ?? 0, at = to, turn = stage === 'done' ? 0 : -.62, m = [0, 0], eye = [0, 0], mouse = null, drag = null, dragged = false, rest = 0, seen = '', mid = -1
    const calm = still()
    const from = (s, x) => { const d = s - x; return loops ? ((d + long / 2) % long + long) % long - long / 2 : d }
    const closest = x => items.reduce((best, o, i) => Math.abs(from(o.s, x)) < Math.abs(from(items[best].s, x)) ? i : best, 0)
    const settle = () => { to += from(items[closest(to)].s, to); wake() }
    const limit = x => loops ? x : clamp(x, items[0].s - 60, items.at(-1).s + 60)
    const draw = now => {
      const dt = Math.min(50, now - last), ease = ms => calm ? 1 : 1 - Math.exp(-dt / ms); last = now; raf = 0
      const hot = live.current.hot
      at += (to - at) * ease(drag ? 40 : 150)
      if (live.current.stage !== 'wait') turn += -turn * ease(420)
      eye = eye.map((v, i) => v + (m[i] - v) * ease(180))
      const w = el.clientWidth, h = el.clientHeight, k = clamp(Math.min(w / 1160, h / 640), .5, 1.7)
      el.style.setProperty('--k', k)
      // 每块各算各的透视，不放进同一个立体空间：浏览器会把相交的面切开
      const room = `perspective(1150px) translateZ(${R - 70 + turn * 500}px) rotateX(${eye[1] * -5}deg) rotateY(${turn - eye[0] * .13}rad) translateZ(${-R}px) `
      let moving = Math.abs(to - at) > .2 || Math.abs(turn) > .001 || eye.some((v, i) => Math.abs(m[i] - v) > .002)
      const visible = []
      items.forEach((o, i) => {
        const s = from(o.s, at), a = s / R, cell = cells[i], gone = Math.abs(a) > 1.5, front = clamp(1 - Math.abs(s) / 330, 0, 1)
        cell.style.visibility = glows[i].style.visibility = gone ? 'hidden' : ''
        if (Math.abs(s) < NEAR) visible.push(i)
        const want = i === hot ? 1 : 0
        lift[i] += (want - lift[i]) * ease(130)
        const tilt = want && mouse?.in === i ? [mouse.x - .5, mouse.y - .5] : [0, 0]
        bend[i] = bend[i].map((v, j) => v + (tilt[j] - v) * ease(130))
        if (want && mouse?.in === i) light[i] = lift[i] < .06 ? [mouse.x, mouse.y] : light[i].map((v, j) => v + ([mouse.x, mouse.y][j] - v) * ease(110))
        if (Math.abs(want - lift[i]) > .003 || bend[i].some((v, j) => Math.abs(tilt[j] - v) > .003)) moving = true
        if (gone) return
        cell.style.transform = glows[i].style.transform = room + `translate3d(${R * Math.sin(a)}px, 0, ${R * (1 - Math.cos(a)) + front * 40 + lift[i] * 34}px) rotateY(${-a}rad) rotateY(${bend[i][0] * 13}deg) rotateX(${bend[i][1] * -13}deg)`
        cell.style.setProperty('--lit', lift[i]); cell.style.setProperty('--x', light[i][0] * 100 + '%'); cell.style.setProperty('--y', light[i][1] * 100 + '%')
      })
      const c = closest(to); if (c !== mid) { mid = c; past.id = items[c].p.id; setCur(c) }
      const key = visible.join(); if (key !== seen) { seen = key; setNear(visible) }
      if (moving || drag) raf = requestAnimationFrame(draw)
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw) } }
    const unit = () => Number(el.style.getPropertyValue('--k')) || 1
    const down = event => { if (event.button || event.target.closest('.hw-now')) return; drag = { x: event.clientX, to, at: [[performance.now(), event.clientX]] }; dragged = false }
    const move = event => {
      if (event.pointerType !== 'touch') m = [event.clientX / innerWidth - .5, clamp(event.clientY / innerHeight - .5, -.5, .5)]
      const cell = event.target.closest?.('.hw-cell'), i = cell ? cells.indexOf(cell) : -1
      mouse = i < 0 || event.target.classList.contains('hw-cell') ? null : { in: i, x: clamp(event.offsetX / items[i].w, 0, 1), y: clamp(event.offsetY / items[i].h, 0, 1) }
      if (drag) {
        const d = event.clientX - drag.x
        if (!dragged && Math.abs(d) > 6) { dragged = true; el.dataset.drag = ''; setHot(-1); el.setPointerCapture(event.pointerId) }
        if (dragged) { to = limit(drag.to - d / unit()); drag.at.push([performance.now(), event.clientX]); if (drag.at.length > 6) drag.at.shift() }
      }
      wake()
    }
    const up = () => { if (!drag) return; setTimeout(() => { dragged = false }); const [t0, x0] = drag.at[0], [t1, x1] = drag.at.at(-1); drag = null; delete el.dataset.drag; if (dragged) { if (performance.now() - t1 < 80 && t1 > t0) to = limit(to - (x1 - x0) / (t1 - t0) * 160 / unit()); settle() } }
    const click = event => { if (dragged) { event.preventDefault(); event.stopPropagation(); dragged = false } }
    const wheel = event => { if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return; event.preventDefault(); to = limit(to + event.deltaX / unit()); clearTimeout(rest); rest = setTimeout(settle, 140); wake() }
    const step = by => { const i = closest(to), j = loops ? (i + by + items.length) % items.length : clamp(i + by, 0, items.length - 1); to += from(items[j].s, to); wake() }
    go.current = { wake, step, show: i => { to += from(items[i].s, to); wake() } }
    const size = new ResizeObserver(wake); size.observe(el)
    const eyeSight = new IntersectionObserver(([e]) => setAwake(e.intersectionRatio > .25 && !document.hidden), { threshold: [0, .25, .5] }); eyeSight.observe(el)
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    el.addEventListener('click', click, true); el.addEventListener('wheel', wheel, { passive: false })
    wake()
    return () => { cancelAnimationFrame(raf); clearTimeout(rest); size.disconnect(); eyeSight.disconnect(); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.removeEventListener('click', click, true); el.removeEventListener('wheel', wheel) }
  }, [items])
  live.current.stage = stage
  useEffect(() => { go.current.wake?.() }, [hot, stage])
  const key = event => { const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (by) { event.preventDefault(); go.current.step(by) } }
  const cover = o => o.films[0]?.cover, more = items.length > 1
  return <section ref={root} className="hw" data-stage={stage} data-hot={hot >= 0 || undefined} onKeyDown={key} aria-label="全部项目">
    <div className="hw-room">
      <Headline text="桌面短剧工作台" theme={theme} fresh={opening} />
      <div ref={ring} className="hw-ring">{items.map(o => <i key={o.p.id} className="hw-glow" style={{ '--w': o.w + 'px', '--h': o.h + 'px', '--cover': cover(o) && `url("${cover(o)}")` }} />)}{items.map((o, i) => { const born = opening && i === first && cover(o)
        return <div key={o.p.id} className="hw-cell" data-on={i === hot || undefined} data-tall={o.tall || undefined} style={{ '--w': o.w + 'px', '--h': o.h + 'px', '--i': Math.abs(i - first), '--cover': cover(o) && `url("${cover(o)}")` }}>
          <button type="button" className="hw-screen" data-card={o.p.id} data-no-tip="" data-born={born && stage !== 'done' || undefined} aria-label={`打开 ${o.p.name}`} onClick={() => { past.id = o.p.id; open(o.p.id) }} onPointerEnter={event => { if (event.pointerType !== 'touch' && !event.buttons) setHot(i) }} onPointerLeave={() => setHot(old => old === i ? -1 : old)} onFocus={event => { if (event.target.matches(':focus-visible')) go.current.show(i) }}>
            <Face project={o.p} films={o.films} play={awake && stage === 'done' && near.includes(i) && !still()} onReady={() => count.current(o.p.id)} /></button>
          {born && stage === 'play' && <span className="hw-tiles" aria-hidden="true">{Array.from({ length: COLS * ROWS }, (_, n) => { const c = n % COLS, r = n / COLS | 0, dx = c - (COLS - 1) / 2, dy = r - (ROWS - 1) / 2
            return <i key={n} style={{ left: c * 100 / COLS + '%', top: r * 100 / ROWS + '%', backgroundPosition: `${c * 100 / (COLS - 1)}% ${r * 100 / (ROWS - 1)}%`, animationDelay: `${Math.round(350 + Math.hypot(dx, dy * 1.2) * 50 + rnd(n) * 120)}ms`, '--from': `translate3d(${dx * 34 + (rnd(n + 50) - .5) * 120}px, ${280 - dy * 12}px, ${rnd(n + 90) * 520 + 80}px) rotateX(${(rnd(n + 7) - .5) * 260}deg) rotateY(${(rnd(n + 21) - .5) * 260}deg) scale(.5)` }} /> })}</span>}
        </div> })}</div>
      <div className="hw-now">
        {more && <button type="button" className="sd-round" aria-label="上一个" onClick={() => go.current.step(-1)}><CaretLeft size={18} /></button>}
        <span className="hw-name" key={shown.p.id}><b>{shown.p.name}</b><span>{shown.p.year} 年，{systems[shown.p.system].name}{shown.p.example && <i className="history-pill">示例</i>}</span></span>
        {more && <button type="button" className="sd-round" aria-label="下一个" onClick={() => go.current.step(1)}><CaretRight size={18} /></button>}
      </div>
    </div>
  </section>
}
