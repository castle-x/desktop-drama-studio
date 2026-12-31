// 后期：整集连成一条时间线。最下面是剧本，缩放和音效挂在句子上，句子挪到哪里就跟到哪里。
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { effectOf, effects as library, usual } from '../src/effects.js'
import { camera, sourceMap, total } from '../src/motion.js'
import { get, media } from './api'
import { useLang } from './lang'
import { noted, NoteTool, useNotes } from './notes'
import { early, mmss, useColumns } from './script'
import { Mixer } from './mix'
import { hush, load, playEffect } from './sound'
import { ArrowClockwise, CaretLeft, CaretRight, Crosshair, HighlightGroup, LightLap, MagicWand, MoreMenu, Pause, PencilSimple, Play, Plus, Redo, Reorder, Segments, SelectMenu, SpeakerHigh, Stop, SwitchTrack, Trash, Undo, useDragControls, ZoomIn, ZoomOut } from './kit'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = x => x * x * x * (10 + x * (-15 + 6 * x))
let made = 0
const uid = () => 'x' + Date.now().toString(36) + made++
/** 这一句的样子。改过就对不上，量过的时长作废 */
export const mark = ({ id: _, ...l }) => { let n = 5381; for (const c of JSON.stringify(l)) n = (n * 33 ^ c.charCodeAt(0)) >>> 0; return n.toString(36) }
/** 这一场用的手动录制。照剧本演的场没有 */
export const handOf = s => s.takes.find(t => t.id === (s.manual ?? (s.lines.length ? null : s.pick))) ?? null

/** 整集排成一条线，单位是秒 */
export function useLine(episode) {
  const { seconds, missing } = useLang(), { scenes: all, took } = episode
  return useMemo(() => {
    let t = 0
    const lines = [], scenes = [], by = {}, own = { shots: [], effects: [] }
    for (const s of all) {
      const from = t, hand = handOf(s)
      for (const l of hand ? [{ id: 'm-' + s.id, do: 'manual', sec: total(hand.clips) / 30, take: hand }] : s.lines) {
        const long = l.do === 'sfx' ? 0 : l.sec ?? (!missing(l) && took?.[l.id]?.[1] === mark(l) ? took[l.id][0] : seconds(l)), one = { s, l, a: t, b: t += long }
        lines.push(one); by[l.id] = one
        // 剧本里写的特写和音效：后期里看得到，位置跟着剧本
        if (l.do === 'zoom') own.shots.push({ id: l.id, line: l.id, off: 0, sec: l.sec, z: l.z, ramp: 11, follow: false, on: l.on, own: one })
        if (l.do === 'sfx' && effectOf(l.fx)) own.effects.push({ id: l.id, line: l.id, off: 0, fx: l.fx, volume: l.vol, own: one })
      }
      scenes.push({ s, a: from, b: t })
    }
    const at = x => lines.findLast(o => o.a <= x && o.b > o.a) ?? lines[0]
    return { lines, scenes, by, at, own, all: t }
  }, [all, took, seconds, missing])
}
/** 挂在句子上的东西，换算成整集里的位置。句子没了，它也没了 */
export const placed = (line, list) => list.flatMap(o => { const host = line.by[o.line]; return host ? [{ ...o, a: host.a + o.off, b: host.a + o.off + (o.sec ?? effectOf(o.fx).seconds) }] : [] }).sort((x, y) => x.a - y.a)
/** 全部缩放，自己加的让开剧本里的特写 */
export const shotsOf = (line, post) => {
  const own = placed(line, line.own.shots)
  return [...placed(line, post.shots).flatMap(o => { const hit = own.find(m => o.a < m.b && o.b > m.a); return !hit ? [o] : hit.a - o.a >= .8 ? [{ ...o, b: hit.a, sec: hit.a - o.a }] : [] }), ...own].sort((x, y) => x.a - y.a)
    // 前面的句子变短后，两段可能叠上，前一段先收
    .map((o, i, all) => { const next = all[i + 1]; return next && next.a < o.b ? { ...o, b: next.a, sec: next.a - o.a } : o }).filter(o => o.b - o.a > .1)
}
export const soundsOf = (line, post) => placed(line, [...post.effects, ...line.own.effects])
const hang = (line, x) => { const host = line.at(clamp(x, 0, line.all - .01)); return { line: host.l.id, off: Math.max(0, x - host.a) } }

// 会动鼠标去点的句子，自动缩放就推到它们那里
const CLICKS = ['open', 'song', 'volume', 'accept', 'receive', 'unzip', 'file', 'look', 'watch', 'upload', 'publish', 'trash', 'drop', 'shutdown']
export function autoZoom(line) {
  const out = []
  for (const { s, l, a, b } of line.lines) {
    if (!CLICKS.includes(l.do)) continue
    const last = out.at(-1)
    if (last && last.s === s.id && a - last.b < .7) { last.sec = b - last.a; last.b = b } else out.push({ id: uid(), line: l.id, off: 0, sec: b - a, z: 1.65, ramp: 11, follow: true, s: s.id, a, b })
  }
  return out.map(({ s, a, b, ...o }) => o)
}

/** 缩放刚开始时对着哪里：一句的开头对着它要点的地方，别处对着指针。导出时也这么算 */
export const aimOf = (shot, spot, [mx, my], w, h) => !shot.follow ? [shot.x ?? w / 2, shot.y ?? h / 2] : shot.off <= .3 && spot ? spot : mx >= 0 ? [mx, my] : [w / 2, h / 2]

/** 实时镜头：直接推舞台那一块画面。手动录的场放它的录像，和导出用同一台 camera */
export function useCamera(props) {
  const { on, ready, frame, film, at: address, size: [w, h] } = props, now = useRef({}), t = useRef(0), ring = useRef(null), arrow = useRef(null)
  Object.assign(now.current, props)
  useEffect(() => {
    const el = frame.current, video = film.current
    if (!on || !ready || !el) return undefined
    const lens = camera(w, h), tapes = {}, root = el.contentDocument.getElementById('root')
    let raf, heard = 0, was = false, downAt = -1e9, last = 0, cur = null, opened = null, clicked = false, seen = -1
    const launch = ({ detail: win }) => { if (win.offsetWidth) opened = [win.offsetLeft + win.offsetWidth / 2, win.offsetTop + win.offsetHeight / 2, win.offsetWidth, win.offsetHeight] }
    root.addEventListener('app-open', launch)
    /** 手动录的那条：指针走到哪、点在哪 */
    const tape = take => tapes[take.id] ??= (get(`takes/${address}/${take.id}`).then(full => { tapes[take.id] = { ...full, map: sourceMap(take.clips) } }, () => { delete tapes[take.id] }), {})
    const tick = time => {
      raf = requestAnimationFrame(tick)
      const { run, spot, ghost, line, shots, sounds, pulse, pick, framing, sound, onTime, spots, touch } = now.current, live = run && run.at >= 0
      if (!line.lines.length) return
      const real = spot(), want = ghost()
      if (real !== null) t.current = real; else if (want !== null) t.current = want
      const at = t.current, here = line.at(clamp(want ?? at, 0, line.all - .01))
      if (here) t.keep = { id: here.l.id, off: Math.max(0, (want ?? at) - here.a) }
      onTime(want ?? at)
      const rolling = live && run.since !== undefined && !run.paused && want === null
      if (rolling && sound && at > heard && at - heard < .6) for (const e of sounds) if (e.a > heard && e.a <= at) playEffect(e.fx, e.volume).catch(() => {})
      heard = at
      const hand = el.contentDocument?.getElementById('actor'), put = hand && /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(hand.style.transform)
      let mx = put && !hand.hidden ? +put[1] : -40, my = put && !hand.hidden ? +put[2] : -40, down = Boolean(hand && 'down' in hand.dataset)
      // 手动录的场：盖上录像，跟着时间线走
      const host = line.at(clamp(at, 0, line.all - .01)), take = host.l.do === 'manual' ? host.l.take : null
      video.style.visibility = take?.state === 'ready' ? 'visible' : 'hidden'
      if (take?.state === 'ready') {
        const src = media(address, take), track = tape(take), i = clamp(Math.floor((at - host.a) * 30), 0, Math.round((host.b - host.a) * 30) - 1), f = track.map?.[i] ?? i
        if (video.src !== new URL(src, location.href).href) video.src = src
        video.muted = !sound
        const go = (f + .1) / 30
        if (rolling) { if (video.paused) video.play().catch(() => {}); if (Math.abs(video.currentTime - go) > .15) video.currentTime = go } else { if (!video.paused) video.pause(); if (Math.abs(video.currentTime - go) > .03 && !video.seeking) video.currentTime = go }
        const p = track.path?.findLast(o => o[0] <= f); [mx, my] = p ? [p[1], p[2]] : [-40, -40]
        const hits = seen < f ? track.clicks?.filter(c => c[0] > seen && c[0] <= f) : []
        down = Boolean(rolling && hits?.length)
        if (rolling) opened = track.launches?.find(c => c[0] > seen && c[0] <= f)?.slice(1) ?? opened
        seen = f
      } else { seen = -1; if (!video.paused) video.pause() }
      if (down && !was) { downAt = time; clicked = true }
      was = down
      // 选中一段缩放又停着：直接看推近后的样子
      const still = !rolling && pick?.kind === 'shot' && shots.find(o => o.id === pick.id && at >= o.a - .05 && at <= o.b), shot = framing ? null : still || shots.find(o => at >= o.a && at < o.b), i = at * 30
      if (!shot) { cur = null; lens.step(i, null, [-40, -40]); opened = null; clicked = false } else {
        if (cur?.id !== shot.id) {
          let aim = null
          if (shot.on) try { const o = el.contentWindow.stage.aim(shot); aim = [o.x, o.y] } catch { /* 屏幕上现在没有要特写的地方 */ }
          let to = spots[shot.line]
          if (!to && shot.off <= .3) try { const o = el.contentWindow.stage.spot(line.by[shot.line].l); to = o && [o.x + o.w / 2, o.y + o.h / 2] } catch { /* 这一句没有要点的地方 */ }
          cur = { id: shot.id, aim: aim ?? aimOf(shot, to, [mx, my], w, h) }; last = Math.floor(i) - 1
        }
        const [x, y] = shot.follow || shot.on ? cur.aim : [shot.x, shot.y], one = { ...shot, a: shot.a * 30, b: shot.b * 30, x, y }
        if (Math.abs(i - last) > 45) last = Math.floor(i) - 1
        if (!rolling && last >= Math.floor(i)) lens.step(i, { ...one, follow: shot.follow }, [-40, -40])
        for (; last < Math.floor(i); last++) { lens.step(last + 1, one, live ? [mx, my] : [-40, -40], { clicked, opened }); clicked = false; opened = null }
        cur.one = one
      }
      const [z, x, y] = shot ? lens.view(i, cur.one, Boolean(still)) : [1, 0, 0]
      video.style.transform = el.style.transform = z > 1 ? `scale(${z}) translate(${-x}px, ${-y}px)` : ''
      if (hand?.firstChild) hand.firstChild.style.scale = z > 1 ? (1 + .4 * (z - 1)) / z : ''
      const left = pulse && live && !(touch && !take) ? Math.max(0, 1 - (time - downAt) / 367) : 0, dot = ring.current, big = (1 + .4 * (z - 1)) * (1 - .16 * left ** 3)
      if (dot) { dot.setAttribute('cx', (mx - x) * z); dot.setAttribute('cy', (my - y) * z); dot.setAttribute('r', touch ? 17 : 8 + 20 * (1 - left)); dot.setAttribute('opacity', mx < 0 ? 0 : touch ? left * .45 : left) }
      if (arrow.current) { arrow.current.style.visibility = take && !touch && mx >= 0 ? 'visible' : 'hidden'; arrow.current.setAttribute('transform', `translate(${(mx - x) * z} ${(my - y) * z}) scale(${big})`) }
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); root.removeEventListener('app-open', launch); video.pause(); video.style.visibility = 'hidden'; el.style.transform = ''; const tip = el.contentDocument?.getElementById('actor')?.firstChild; if (tip) tip.style.scale = '' }
  }, [on, ready, w, h, address])
  return [t, ring, arrow]
}

function SceneBlock({ one: { s, a, b }, i, scenes, k, on, ep, onSeek, onPlay, onGrab }) {
  const grab = useDragControls(), moved = useRef(false), clock = s.world?.clock?.slice(11, 16), back = early(scenes, i) && Math.round((new Date(scenes.slice(0, i).findLast(o => o.world?.clock).world.clock) - new Date(s.world.clock)) / 60000)
  // 换顺序才滑过去；放大缩小、拖长短时立刻到位
  const order = scenes.map(o => o.id).join(), last = useRef(order), moving = last.current !== order
  useEffect(() => { last.current = order }, [order])
  return <Reorder.Item transition={{ layout: moving ? { type: 'spring', stiffness: 500, damping: 42 } : { duration: 0 } }} as="div" value={s} dragListener={false} dragControls={grab} className="pt-scene" data-late={back || undefined} style={{ width: (b - a) * k }} onDragStart={() => { moved.current = true }}>
    <button type="button" className="sd-cel" data-on={on || undefined} data-hint={back ? `比上一场早 ${back} 分钟` : undefined} data-no-tip={back ? undefined : ''} {...noted({ kind: 'scene', ep, scene: s.id })} onPointerDown={event => { moved.current = false; onGrab(); grab.start(event) }} onClick={event => { if (moved.current) return; if (event.detail > 1) { if (event.detail === 2) onPlay(s) } else onSeek(s) }}>
      <span><em className="tabular-nums">{i + 1}</em>{s.name}{clock && (b - a) * k > 130 && <small className="tabular-nums">{back ? `时间倒回 ${back} 分钟` : clock}</small>}</span></button>
  </Reorder.Item>
}

export function Timeline({ episode, line, shots, sounds, time, run, ready, pick, setPick, here, room, put, undo, redo, can, onSeek, onScrub, onPlay, onToggle, onOrder, onWait, bind, say, touch }) {
  const { kind } = useLang(), { main, who } = useColumns(), { list: notes } = useNotes(), marked = new Set(notes.map(n => n.at.line))
  const [scale, setScale] = useState(40), [trying, setTrying] = useState(''), tried = useRef(''), box = useRef(null), clockEl = useRef(null), stay = useRef(null), pulling = useRef(false), was = useRef(0)
  // scale 是一秒画多宽。最小正好放下整集
  const least = (room - 2) / (line.all || 1), k = Math.max(least, scale), wide = line.all * k, whole = k <= least * 1.001
  useEffect(() => { for (const e of library) load(e.id).catch(() => {}) }, [])
  const follow = useRef(false), sorted = useRef(false) // 一次拖动只记一步撤销
  follow.current = Boolean(run) && !run?.paused
  // 每一帧由镜头那边报时间过来，只挪播放头，不重画
  bind.current = t => {
    const el = box.current
    if (!el) return
    el.style.setProperty('--x', t * k + 'px')
    const text = mmss(t) + '.' + Math.floor(t * 10 % 10); if (clockEl.current.textContent !== text) clockEl.current.textContent = text
    const x = t * k - el.scrollLeft, gone = x < 0 || x > el.clientWidth - 8
    if (follow.current && !pulling.current) { if (x > el.clientWidth * .82 || x < 0) el.scrollTo({ left: t * k - el.clientWidth * .2, behavior: 'smooth' }) }
    else if (gone && !pulling.current && Math.abs(t - was.current) > .001) el.scrollTo({ left: Math.max(0, t * k - el.clientWidth * .3), behavior: 'smooth' })
    was.current = t
  }
  /** 放大缩小。x 是不动的那一点离左边多远：滚轮对着指针，按钮对着播放头 */
  const zoom = (next, x) => {
    const el = box.current, head = time.current * k - el.scrollLeft, fix = x ?? (head >= 0 && head <= el.clientWidth ? head : el.clientWidth / 2)
    const old = stay.current ?? { t: (el.scrollLeft + fix) / k, x: fix }
    stay.current = x === undefined || Math.abs(old.x - fix) < 1 ? old : { t: (el.scrollLeft + fix) / k, x: fix }
    setScale(old => clamp(typeof next === 'function' ? next(Math.max(least, old)) : next, least, 240))
  }
  useLayoutEffect(() => { const o = stay.current; stay.current = null; if (o) box.current.scrollLeft = o.t * k - o.x }, [k])
  const zoomer = useRef(null)
  zoomer.current = zoom
  // 触控板双指捏合到了浏览器里就是按着 Ctrl 的滚轮
  useEffect(() => { const el = box.current, on = event => { if (!event.ctrlKey && !event.metaKey) return; event.preventDefault(); zoomer.current(old => old * Math.exp(-clamp(event.deltaY, -40, 40) * .012), event.clientX - el.getBoundingClientRect().left) }; el.addEventListener('wheel', on, { passive: false }); return () => el.removeEventListener('wheel', on) }, [])
  const tick = [.5, 1, 2, 5, 10, 20, 30, 60].find(n => n * k >= 56) ?? 120
  const trial = id => { tried.current = id; setTrying(id) }
  const audition = id => { onToggle(false); hush(); if (tried.current === id) return trial(''); trial(id); return playEffect(id, usual(id), 0, () => { if (tried.current === id) trial('') }).catch(error => { trial(''); say(error.message) }) }
  const where = event => (event.clientX - box.current.getBoundingClientRect().left + box.current.scrollLeft) / k
  /** 拖播放头：在标尺、空白处按下，或者直接抓住竖线。拖到两头时间线自己往那边走 */
  const pullHead = event => {
    if (event.button) return
    event.preventDefault(); event.stopPropagation()
    const el = box.current, node = event.currentTarget, grab = node.classList.contains('pt-head') ? event.clientX - (el.getBoundingClientRect().left + time.current * k - el.scrollLeft) : 0
    let last = event.clientX, raf
    const at = () => clamp((last - grab - el.getBoundingClientRect().left + el.scrollLeft) / k, 0, line.all)
    node.setPointerCapture(event.pointerId); pulling.current = true; onScrub(at(), 'start')
    const edge = () => { const r = el.getBoundingClientRect(), by = last < r.left + 28 ? last - r.left - 28 : last > r.right - 28 ? last - r.right + 28 : 0, old = el.scrollLeft; if (by) { el.scrollLeft += clamp(by * .4, -24, 24); if (el.scrollLeft !== old) onScrub(at(), 'move') } raf = requestAnimationFrame(edge) }
    const move = next => { last = next.clientX; onScrub(at(), 'move') }
    const end = () => { cancelAnimationFrame(raf); node.removeEventListener('pointermove', move); node.removeEventListener('lostpointercapture', end); pulling.current = false; onScrub(at(), 'end') }
    raf = requestAnimationFrame(edge); node.addEventListener('pointermove', move); node.addEventListener('lostpointercapture', end)
  }
  const add = x => {
    const i = shots.filter(o => o.a <= x).length, lo = shots[i - 1]?.b ?? 0, hi = shots[i]?.a ?? line.all
    if (lo > x || hi - x < .4) return say('这里已有缩放，换到空白处再加')
    const one = { id: uid(), ...hang(line, x), sec: Math.min(2, hi - x), z: 1.65, ramp: 11, follow: true }
    put(p => ({ ...p, shots: [...p.shots, one] })); return setPick({ kind: 'shot', id: one.id })
  }
  const insert = fx => { const one = { id: uid(), fx, volume: usual(fx), ...hang(line, time.current) }; put(p => ({ ...p, effects: [...p.effects, one] })); setPick({ kind: 'effect', id: one.id }); trial(''); hush(); playEffect(fx, usual(fx)).catch(error => say(error.message)) }
  /** 拖一样东西：move 收到拖了几秒，第一下动之前先记一步撤销 */
  const drag = (event, tap, move) => {
    if (event.button) return
    event.stopPropagation()
    const from = event.clientX, node = event.currentTarget; let moved = false
    node.setPointerCapture(event.pointerId)
    node.onpointermove = next => { if (!node.hasPointerCapture(next.pointerId)) return; const d = (next.clientX - from) / k; if (!moved && Math.abs(next.clientX - from) < 3) return; if (!moved) tap(true); move(d, moved); moved = true }
    node.onpointerup = () => { node.onpointerup = null; if (!moved) tap(false) }
  }
  const pull = (event, o) => {
    if (o.own) { event.stopPropagation(); return setPick({ kind: 'shot', id: o.id }) }
    const edge = event.target.dataset.edge, i = shots.indexOf(o), lo = shots[i - 1]?.b ?? 0, hi = shots[i + 1]?.a ?? line.all
    return drag(event, held => setPick({ kind: 'shot', id: o.id }, held), (d, keep) => {
      const a = edge === 'a' ? clamp(o.a + d, lo, o.b - .2) : edge ? o.a : clamp(o.a + d, lo, hi - o.sec), sec = edge === 'a' ? o.b - a : edge === 'b' ? clamp(o.sec + d, .2, hi - o.a) : o.sec
      const next = { ...hang(line, a), sec, ...(edge === 'ramp' && { ramp: clamp(Math.round(o.ramp + d * 30), 0, Math.floor(o.sec * 15)) }) }
      put(p => ({ ...p, shots: p.shots.map(old => old.id === o.id ? { ...old, ...next } : old) }), keep)
    })
  }
  const slide = (event, o) => o.own ? (event.stopPropagation(), setPick({ kind: 'effect', id: o.id })) : drag(event, held => setPick({ kind: 'effect', id: o.id }, held), (d, keep) => { const next = hang(line, clamp(o.a + d, 0, line.all - .05)); put(p => ({ ...p, effects: p.effects.map(old => old.id === o.id ? { ...old, ...next } : old) }), keep) })
  const stretch = (event, o) => drag(event, held => { if (!held) onSeek(o.s, o.l, where(event)) }, (d, keep) => onWait(o, clamp(Math.round((o.l.sec + d) * 10) / 10, .2, 30), keep))
  const rows = [], spots = sounds.map(e => { const b = Math.min(line.all, e.b); let row = rows.findIndex(end => end <= e.a); if (row < 0) row = rows.length; rows[row] = b; return { ...e, b, row } })
  const step = by => { const list = line.lines.filter(o => o.b > o.a), t = time.current, o = by > 0 ? list.find(o => o.a > t + .05) : list.findLast(o => o.a < t - .3) ?? list[0]; if (o) onSeek(o.s, o.l) }
  const held = [...shots, ...sounds].find(o => o.id === pick?.id)?.line
  Timeline.actions = { step, zoom: by => zoom(old => old * by), whole: () => zoom(least), add: () => add(time.current) }
  const tool = (label, icon, act, off, key) => <button type="button" className="canvas-panel-icon" aria-label={label} data-shortcut={key} disabled={off} onClick={act}>{icon}</button>
  const box_ = (a, b) => ({ left: a * k, width: Math.max(4, (b - a) * k), ...((b - a) * k < 22 && { padding: 0 }) })
  const busy = Boolean(run) && !run.paused
  return <section className="canvas-panel sd-deck pt-deck" role="group" aria-label="时间线">
    <LightLap active={busy} />
    <div className="sd-deck-bar">
      <div className="sd-deck-set">{tool('上一句', <CaretLeft size={16} />, () => step(-1), false, '←')}{tool(busy ? '暂停' : '播放', busy ? <Pause size={18} /> : <Play size={18} weight="fill" />, () => onToggle(), !ready, '空格')}{tool('下一句', <CaretRight size={16} />, () => step(1), false, '→')}
        <output className="tabular-nums sd-clock"><b ref={clockEl}>0:00.0</b><span> / {mmss(line.all)}</span></output></div>
      <div className="sd-deck-set">{tool('撤销', <Undo size={16} />, undo, !can.undo, '⌘Z')}{tool('重做', <Redo size={16} />, redo, !can.redo, '⇧⌘Z')}<span className="sd-bar-line" />
        <button type="button" className="toolbar-button" data-hint="在播放头这里加一段缩放" onClick={() => add(time.current)}><Plus size={16} />缩放</button>
        <MoreMenu label="音效" text="音效" icon={SpeakerHigh} size={16} className="toolbar-button" hint="在播放头这里插一个音效" placement="up" onClose={() => { if (tried.current) { hush(); trial('') } }} items={library.map(e => ({ label: e.name, icon: Plus, note: `${e.seconds.toFixed(1)} 秒`, side: { label: trying === e.id ? '停止' : '试听', icon: trying === e.id ? Stop : Play, run: () => audition(e.id) }, run: () => insert(e.id) }))} />
        <button type="button" className="toolbar-button" data-hint="按点击的地方重新生成全部缩放" onClick={() => { put(p => ({ ...p, shots: touch ? [] : autoZoom(line) })); setPick(null) }}><MagicWand size={16} />自动缩放</button>
        <button type="button" className="toolbar-button" data-hint="去掉后期里加的缩放和音效" disabled={!shots.some(o => !o.own) && !sounds.some(o => !o.own)} onClick={() => { put(p => ({ ...p, shots: [], effects: [] })); setPick(null) }}><ArrowClockwise size={16} />清空</button><span className="sd-bar-line" />
        {tool('缩小时间线', <ZoomOut size={16} />, () => zoom(old => old / 1.5), whole, '－')}{tool('放大时间线', <ZoomIn size={16} />, () => zoom(old => old * 1.5), k >= 240, '＋')}<button type="button" className="toolbar-button" data-hint="缩到正好看见整集" data-shortcut="0" disabled={whole} onClick={() => zoom(least)}>整集</button><span className="sd-bar-line" /><NoteTool /></div>
    </div>
    <div className="pt-body">
      <div className="pt-names" aria-hidden="true"><span /><span>场次</span><span>缩放</span><span>音效</span><span>剧本</span></div>
      <div className="pt-scroll" ref={box}><div className="sd-tracks pt-tracks" style={{ width: wide }}>
        <div className="sd-ruler" onPointerDown={pullHead}><div>{Array.from({ length: Math.ceil(line.all / tick) }, (_, i) => <span key={i} className="tabular-nums" style={{ left: i * tick * k }}>{tick < 1 && i % 2 ? '·' : mmss(i * tick)}</span>)}</div></div>
        <Reorder.Group as="div" axis="x" className="pt-scenes" values={episode.scenes} onReorder={next => { onOrder(next, sorted.current); sorted.current = true }}>{line.scenes.map((o, i) => <SceneBlock key={o.s.id} one={o} i={i} k={k} scenes={episode.scenes} ep={episode.id} on={here === o.s.id} onSeek={onSeek} onPlay={onPlay} onGrab={() => { sorted.current = false }} />)}</Reorder.Group>
        <div className="sd-lane" onPointerDown={event => { if (event.target === event.currentTarget) pullHead(event) }} onDoubleClick={event => { if (event.target === event.currentTarget) add(where(event)) }}>{shots.map(o => { const ramp = Math.min(o.ramp / 30, o.sec / 2) / o.sec * 100; return <div key={o.id} role="button" tabIndex={-1} data-shot="" className="sd-cel sd-shot" aria-label={`缩放 ${o.z} 倍`} data-on={pick?.id === o.id || undefined} style={{ ...box_(o.a, o.b), '--ramp': ramp + '%' }} onPointerDown={event => pull(event, o)}>
          <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 10L${ramp} 0H${100 - ramp}L100 10Z`} /></svg>{!o.own && <><i data-edge="a" /><em data-edge="ramp" /></>}{o.sec * k > 48 && <span>{o.z}×</span>}{!o.own && <i data-edge="b" />}</div> })}</div>
        <div className="sd-lane" style={{ '--rows': Math.max(1, rows.length) }} onPointerDown={event => { if (event.target === event.currentTarget) pullHead(event) }}>{spots.map(e => <button key={e.id} type="button" className="sd-cel sd-effect" aria-label={`音效 ${effectOf(e.fx).name}`} data-no-tip="" data-on={pick?.id === e.id || undefined} style={{ ...box_(e.a, e.b), '--row': e.row }} onPointerDown={event => slide(event, e)}>{(e.b - e.a) * k > 34 && <span>{effectOf(e.fx).name}</span>}</button>)}</div>
        <div className="sd-lane pt-script">{line.lines.filter(o => o.b > o.a).map(o => { const { s, l, a, b } = o, wait = l.do === 'wait', long = b - a, text = l.do === 'manual' ? '手动录的画面' : wait ? `${long.toFixed(1)}s` : main(l).split('\n')[0]
          return <button key={l.id} type="button" className="sd-cel" data-seg={l.id} data-kind={wait ? 'wait' : undefined} data-host={held === l.id || undefined} data-marked={marked.has(l.id) || undefined} data-on={(pick?.kind === 'line' && pick.id === l.id) || undefined} data-live={run?.line === l.id || undefined} data-hint={`${wait ? '停顿' : `${who(l)}　${text}`}，${long.toFixed(1)} 秒`} {...noted({ kind: 'line', ep: episode.id, scene: s.id, line: l.id })} aria-label={wait ? `停顿 ${long.toFixed(1)} 秒` : `${who(l)} ${text}`} style={box_(a, b)} onClick={event => { if (event.detail === 2) onPlay(s, l); else if (event.detail < 2) onSeek(s, l, event.detail ? where(event) : undefined) }}>
            <span data-tight={(wait ? long * k < 40 : long * k < 34) || undefined}>{text}</span>{wait && long * k > 14 && <i data-edge="b" aria-hidden="true" onPointerDown={event => stretch(event, o)} />}</button> })}</div>
        <i className="pt-head" role="slider" aria-label="播放头" aria-valuemin={0} aria-valuemax={Math.round(line.all)} aria-valuenow={Math.round(time.current)} data-no-tip="" onPointerDown={pullHead} />
      </div></div>
    </div>
  </section>
}

const Row = ({ name, children }) => <div className="sd-set"><span>{name}</span>{children}</div>
const Flip = ({ name, on, run }) => <button type="button" role="switch" aria-checked={on} className="sd-set sd-flip" data-highlight-row="" onClick={run}><span>{name}</span><SwitchTrack on={on} /></button>
export function Side({ post, line, pick, setPick, put, drop, onFrame, onWait, onScript, onToggle, onLine, sound }) {
  const { main, who } = useColumns(), shot = pick?.kind === 'shot' && [...post.shots, ...line.own.shots].find(o => o.id === pick.id), effect = pick?.kind === 'effect' && [...post.effects, ...line.own.effects].find(o => o.id === pick.id), host = line.by[pick?.kind === 'line' ? pick.id : ''], wait = host?.l.do === 'wait'
  const own = (shot || effect)?.own, set = patch => own ? onLine(own, patch) : put(p => ({ ...p, shots: p.shots.map(o => o.id === shot.id ? { ...o, ...patch } : o) }))
  const hear = e => { onToggle(false); hush(); playEffect(e.fx, e.volume).catch(() => {}) }
  const tune = patch => { const next = { ...effect, ...patch }; if (own) onLine(own, { fx: next.fx, vol: next.volume }); else put(p => ({ ...p, effects: p.effects.map(o => o.id === effect.id ? next : o) })); hear(next) }
  const light = <Flip name="点击光圈" on={post.pulse} run={() => put(p => ({ ...p, pulse: !p.pulse }))} />
  const near = (list, v) => list.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a)
  return <aside className="canvas-panel sd-side pt-side" aria-label="设置">
    {!(shot || effect || host) ? <Mixer {...sound} post={post} line={line} put={put}>{light}</Mixer> : <><div className="canvas-panel-head"><h2>{shot ? '缩放' : effect ? '音效' : wait ? '停顿' : '这一句'}</h2>{(shot || effect) && <button type="button" className="canvas-panel-icon" aria-label={shot ? '删除缩放' : '删除音效'} data-shortcut="X" onClick={drop}><Trash size={16} /></button>}</div>
    <HighlightGroup className="sd-sets" key={(pick?.kind ?? '') + (pick?.id ?? '')}>
      {shot ? <>
        <Row name="倍率"><Segments fold label="倍率" value={shot.z} onChange={z => set({ z })} options={[1.2, 1.4, 1.65, 2, 2.5, 3].map(value => ({ value, label: value + '×' }))} /></Row>
        {!own && <><Row name="推拉"><Segments fold label="推拉" value={near([0, 5, 11, 20], shot.ramp)} onChange={ramp => set({ ramp })} options={[[0, '硬切'], [5, '快速'], [11, '自然'], [20, '舒缓']].map(([value, label]) => ({ value, label }))} /></Row>
        <Flip name="跟随鼠标" on={shot.follow} run={() => { if (shot.follow) onFrame(shot, true); else set({ follow: true }) }} />
        <button type="button" className="sd-set sd-flip" data-highlight-row="" onClick={() => onFrame(shot)}><span>手动取景</span><Crosshair size={16} /></button></>}
      </> : effect ? <>
        <Row name="声音"><SelectMenu label="声音" value={effect.fx} options={library.map(e => ({ value: e.id, label: e.name }))} onChange={fx => tune({ fx })} /></Row>
        <Row name="音量"><Segments fold label="音量" value={near([.35, .7, 1], effect.volume)} onChange={volume => tune({ volume })} options={[[.35, '轻'], [.7, '中'], [1, '响']].map(([value, label]) => ({ value, label }))} /></Row>
        <button type="button" className="sd-set sd-flip" data-highlight-row="" onClick={() => hear(effect)}><span>试听</span><Play size={16} /></button>
      </> : <>
        {wait ? <Row name={`时长，现在 ${host.l.sec} 秒`}><Segments fold label="时长" value={host.l.sec} onChange={sec => onWait(host, sec)} options={[.4, .8, 1.2, 2, 3].map(value => ({ value, label: String(value) }))} /></Row>
          : <div className="sd-set pt-words"><span>{host.l.do === 'manual' ? host.s.name : who(host.l)}</span><p>{host.l.do === 'manual' ? '手动录的画面' : main(host.l)}</p></div>}
      </>}
      {(own || host?.l.do !== 'manual') && (own || host) && <button type="button" className="sd-set sd-flip" data-highlight-row="" onClick={() => onScript(own || host)}><span>去剧本里改</span><PencilSimple size={16} /></button>}
      <h3 className="sd-group">整集</h3>
      <button type="button" className="sd-set sd-flip" data-highlight-row="" onClick={() => setPick(null)}><span>声音</span><SpeakerHigh size={16} /></button>
      {light}
    </HighlightGroup></>}
  </aside>
}
