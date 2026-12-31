import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { effectOf, effects as library, VOLUME } from '../src/effects.js'
import { autoShots, motionPlan, retime, retimeEffects, sourceMap } from '../src/motion.js'
import { media } from './api'
import { NoteTool } from './notes'
import { hush, load, playEffect } from './sound'
import { unpack } from './take'
import { ArrowClockwise, CaretLeft, CaretRight, Crosshair, HighlightGroup, LightLap, MagicWand, MoreMenu, Pause, Play, Plus, Redo, Scissors, Segments, SelectMenu, SpeakerHigh, Stop, SwitchTrack, Trash, Undo } from './kit'

const long = ([a, b, s]) => Math.max(1, Math.round((b - a) / s))
export const clock = f => `${String(Math.floor(f / 1800)).padStart(2, '0')}:${String(Math.floor(f / 30) % 60).padStart(2, '0')}.${String(Math.floor((f % 30) * 100 / 30)).padStart(2, '0')}`
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
// 超过 2 秒没有操作的地方，中段调到 4 倍。最多分 60 段，再多本机不收
function tight({ marks = [], frames }) {
  const clips = []; let prev = 0
  for (const mark of [...marks, frames]) { if (mark - prev > 60 && clips.length < 58) clips.push([clips.at(-1)?.[1] || 0, prev + 16, 1], [prev + 16, mark - 10, 4]); prev = mark }
  clips.push([clips.at(-1)?.[1] || 0, frames, 1])
  return clips
}

/** 一条录制的剪辑状态。改完立刻能看，不重新渲染：时间和镜头由 motion.js 算，画面在浏览器里变换。 */
export function useCut(source, save) {
  const [take, setTake] = useState(() => ({ clips: source.clips, motion: source.motion, effects: source.effects ?? [] }))
  const [past, setPast] = useState([]), [next, setNext] = useState([]), [pos, setPos] = useState(0), [playing, play] = useState(false), [pick, setPick] = useState({ kind: 'shot', i: 0 }), [framing, setFraming] = useState(null)
  const full = useMemo(() => ({ ...source, ...take }), [source, take]), map = useMemo(() => sourceMap(take.clips), [take.clips]), plan = useMemo(() => motionPlan(full)?.[2], [full]), n = map.length
  const at = Math.min(pos, n - 1), saved = useRef(take)
  useEffect(() => { if (saved.current === take) return; saved.current = take; save(take) }, [take, save])
  useEffect(() => { if (framing && !(pick.kind === 'shot' && take.motion.shots[pick.i])) setFraming(null) }, [framing, pick, take])
  const change = useCallback((patch, keep) => { setTake(old => { if (!keep) { setPast(list => [...list, old]); setNext([]) } const clips = patch.clips ?? old.clips, motion = patch.motion ?? (patch.clips ? { ...old.motion, shots: retime(old.motion.shots, old.clips, clips) } : old.motion), effects = patch.effects ?? (patch.clips ? retimeEffects(old.effects, old.clips, clips) : old.effects); return { clips, motion, effects } }) }, [])
  const step = (from, to, put) => { if (!from.length) return; put(list => [...list, take]); setTake(from.at(-1)); to(list => list.slice(0, -1)) }
  return { source, take, full, map, plan, n, pos: at, setPos, playing, play, pick, setPick, change, framing, setFraming, mark: () => { setPast(list => [...list, take]); setNext([]) }, past, next, undo: () => step(past, setPast, setNext), redo: () => step(next, setNext, setPast) }
}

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

function Framer({ cut }) {
  const { framing: { x, y, z }, setFraming, source: { width: W, height: H } } = cut, w = W / z, h = H / z, box = useRef(null)
  const drag = event => {
    const k = box.current.getBoundingClientRect().width / w, from = [event.clientX, event.clientY], node = event.currentTarget
    node.setPointerCapture(event.pointerId)
    node.onpointermove = move => { if (node.hasPointerCapture(move.pointerId)) setFraming({ z, x: clamp(x + (move.clientX - from[0]) / k, w / 2, W - w / 2), y: clamp(y + (move.clientY - from[1]) / k, h / 2, H - h / 2) }) }
  }
  return <div ref={box} className="sd-framer" style={{ left: x - w / 2, top: y - h / 2, width: w, height: h }} onPointerDown={drag} />
}
export function FrameBar({ cut }) {
  const { framing, setFraming, pick, take, change } = cut
  const keep = () => { change({ motion: { ...take.motion, shots: take.motion.shots.map((s, i) => i === pick.i ? { ...s, x: framing.x, y: framing.y, follow: false } : s) } }); setFraming(null) }
  return <div className="bar-group sd-framebar"><button type="button" className="toolbar-button" onClick={() => setFraming(null)}>取消</button><button type="button" className="button-primary" onClick={keep}>确认</button></div>
}

const lasts = e => Math.round(effectOf(e.id).seconds * 30)
/** 时间轨：剧本、镜头、音效、片段、声音上下对齐，点哪里画面就到哪里。 */
export function Deck({ cut, at: from, say }) {
  const { source, take, map, n, pos, setPos, playing, play, pick, setPick, change } = cut, rail = useRef(null), clips = take.clips, shots = take.motion.shots, { effects } = take, [trying, setTrying] = useState(''), tried = useRef('')
  const trial = id => { tried.current = id; setTrying(id) }
  useEffect(() => { for (const e of library) load(e.id).catch(() => {}) }, [])
  const pct = f => (f / n) * 100 + '%', where = x => { const b = rail.current.getBoundingClientRect(); return clamp(Math.floor((x - b.left) / b.width * n), 0, n - 1) }
  const go = f => { play(false); setPos(clamp(f, 0, n - 1)) }
  const tick = [60, 150, 300, 600].find(t => n / t <= 24) ?? 1800
  let sum = 0
  const spans = clips.map(c => { const a = sum; sum += long(c); return [a, sum] })
  const clipAt = spans.findIndex(([a, b]) => pos >= a && pos < b)
  const split = () => { const [a] = spans[clipAt], [from, to, s] = clips[clipAt], mid = clamp(from + Math.round((pos - a) * s), from + 1, to - 1); if (pos <= a) return say('这里已经是分割点'); change({ clips: clips.toSpliced(clipAt, 1, [from, mid, s], [mid, to, s]) }); setPick({ kind: 'clip', i: clipAt + 1 }) }
  const gap = at => { const i = shots.filter(s => s.a <= at).length, lo = shots[i - 1]?.b ?? 0, hi = shots[i]?.a ?? n; return lo > at || hi - lo < 3 ? null : { i, lo, hi } }
  const add = at => {
    const room = gap(at)
    if (!room) return say('这里已有镜头，换到空白处再加')
    const a = clamp(at - 15, room.lo, Math.max(room.lo, room.hi - 60)), pt = source.path?.findLast(p => p[0] <= map[at] && p[1] >= 0) ?? [0, source.width / 2, source.height / 2]
    change({ motion: { ...take.motion, shots: shots.toSpliced(room.i, 0, { a, b: Math.min(a + 60, room.hi), z: 1.65, x: pt[1], y: pt[2], ramp: 11, follow: false }) } }); setPick({ kind: 'shot', i: room.i })
  }
  // 试听：再点一次停下，换一个就换过去
  const audition = id => { play(false); hush(); if (tried.current === id) return trial(''); trial(id); return playEffect(id, VOLUME, 0, () => { if (tried.current === id) trial('') }).catch(error => { trial(''); say(error.message) }) }
  const insert = id => { change({ effects: [...effects, { id, at: pos, volume: VOLUME }] }); setPick({ kind: 'effect', i: effects.length }); trial(''); if (!playing) hush(); playEffect(id, VOLUME).catch(error => say(error.message)) }
  // 同时在响的往下排一行，谁也不盖住谁
  const rows = [], spots = effects.map((e, i) => ({ ...e, i, b: Math.min(n, e.at + lasts(e)) })).sort((a, b) => a.at - b.at).map(e => { let row = rows.findIndex(end => end <= e.at); if (row < 0) row = rows.length; rows[row] = e.b; return { ...e, row } })
  const slide = (event, i) => {
    if (event.button) return
    event.stopPropagation(); setPick({ kind: 'effect', i }); go(effects[i].at)
    const e = effects[i], from = where(event.clientX), node = event.currentTarget
    let moved = false
    node.setPointerCapture(event.pointerId)
    node.onpointermove = move => {
      if (!node.hasPointerCapture(move.pointerId)) return
      const at = clamp(e.at + where(move.clientX) - from, 0, n - 1)
      if (at === e.at && !moved) return
      if (!moved) { cut.mark(); moved = true }
      change({ effects: effects.map((old, k) => k === i ? { ...e, at } : old) }, true); setPos(at)
    }
  }
  const scrub = event => { if (event.button || event.target.closest('[data-shot]')) return; const node = event.currentTarget; const clip = event.target.closest('.sd-clip'); if (clip) setPick({ kind: 'clip', i: [...clip.parentNode.children].indexOf(clip) }); node.setPointerCapture(event.pointerId); go(where(event.clientX)); node.onpointermove = move => { if (node.hasPointerCapture(move.pointerId)) go(where(move.clientX)) } }
  const pull = (event, i) => {
    if (event.button) return
    event.stopPropagation(); play(false); setPick({ kind: 'shot', i }); setPos(Math.floor((shots[i].a + shots[i].b) / 2))
    const s = shots[i], edge = event.target.dataset.edge, from = where(event.clientX), lo = shots[i - 1]?.b ?? 0, hi = shots[i + 1]?.a ?? n, node = event.currentTarget
    let moved = false
    node.setPointerCapture(event.pointerId)
    node.onpointermove = move => {
      if (!node.hasPointerCapture(move.pointerId)) return
      const d = where(move.clientX) - from
      if (!d && !moved) return
      if (!moved) { cut.mark(); moved = true }
      const to = edge === 'a' ? { a: clamp(s.a + d, lo, s.b - 6) } : edge === 'b' ? { b: clamp(s.b + d, s.a + 6, hi) } : edge === 'ramp' ? { ramp: clamp(s.ramp + d, 0, Math.floor((s.b - s.a - 1) / 2)) } : (() => { const m = clamp(d, lo - s.a, hi - s.b); return { a: s.a + m, b: s.b + m } })()
      change({ motion: { ...take.motion, shots: shots.map((old, k) => k === i ? { ...s, ...to } : old) } }, true)
    }
  }
  const tool = (label, icon, run, off, key) => <button type="button" className="canvas-panel-icon" aria-label={label} data-shortcut={key} disabled={off} onClick={run}>{icon}</button>
  const actions = { split, add: () => add(pos), go }
  useEffect(() => { cut.actions = actions })
  const out = f => { let end = 0; for (const c of clips) { if (f >= c[0] && f < c[1]) return end + Math.floor((f - c[0]) / c[2]); end += long(c) } return -1 }
  const words = (source.lines ?? []).map((l, i) => ({ text: l.text, i, a: out(l.at) })).filter(w => w.a >= 0).map((w, k, all) => ({ ...w, b: all[k + 1]?.a ?? n })).filter(w => w.b > w.a)
  const canvas = useRef(null), sound = useMemo(() => unpack(source.peaks), [source.peaks])
  useLayoutEffect(() => {
    const el = canvas.current, w = el.width = el.clientWidth * 2, h = el.height = 68, ctx = el.getContext('2d')
    ctx.fillStyle = getComputedStyle(el).color
    for (let x = 0; x < w; x += 6) { const f = map[Math.min(n - 1, Math.floor(x / w * n))], tall = 2 + (sound[f] ?? 0) / 255 * (h - 6); ctx.fillRect(x, (h - tall) / 2, 3, tall) }
  })
  return <section className="canvas-panel sd-deck" role="group" aria-label="时间轨">
    <LightLap active={playing} />
    <div className="sd-deck-bar">
      <div className="sd-deck-set">{tool('上一帧', <CaretLeft size={16} />, () => go(pos - 1), false, '←')}{tool(playing ? '暂停' : '播放', playing ? <Pause size={18} /> : <Play size={18} weight="fill" />, () => play(on => !on), false, '空格')}{tool('下一帧', <CaretRight size={16} />, () => go(pos + 1), false, '→')}
        <output className="tabular-nums sd-clock">{clock(pos)}<span> / {clock(n)}</span></output></div>
      <div className="sd-deck-set">{tool('撤销', <Undo size={16} />, cut.undo, !cut.past.length, '⌘Z')}{tool('重做', <Redo size={16} />, cut.redo, !cut.next.length, '⇧⌘Z')}<span className="sd-bar-line" />
        <button type="button" className="toolbar-button" data-shortcut="S" onClick={split}><Scissors size={16} />分割</button>
        <button type="button" className="toolbar-button" data-hint="超过 2 秒没有操作的地方加速到 4 倍" disabled={clips.length > 1} onClick={() => { const next = tight(source); if (next.length > 1) change({ clips: next }); else say('没有超过 2 秒的停顿') }}>压缩停顿</button><span className="sd-bar-line" />
        <button type="button" className="toolbar-button" data-hint="在播放头这里加一个镜头" onClick={() => add(pos)}><Plus size={16} />镜头</button>
        <MoreMenu label="音效" text="音效" icon={SpeakerHigh} size={16} className="toolbar-button" hint="在播放头这里插一个音效" placement="up" onClose={() => { if (tried.current) { hush(); trial('') } }} items={library.map(e => ({ label: e.name, icon: Plus, note: `${e.seconds.toFixed(1)} 秒`, side: { label: trying === e.id ? '停止' : '试听', icon: trying === e.id ? Stop : Play, run: () => audition(e.id) }, run: () => insert(e.id) }))} />
        <button type="button" className="toolbar-button" data-hint="按点击位置重新生成全部镜头" onClick={() => { change({ motion: { ...take.motion, shots: autoShots({ ...source, clips }) } }); setPick({ kind: 'shot', i: 0 }) }}><MagicWand size={16} />自动运镜</button><span className="sd-bar-line" />
        <button type="button" className="toolbar-button" onClick={() => { change({ clips: [[0, source.frames, 1]], motion: { smooth: 0, pulse: false, shots: [] }, effects: [] }); setPick({ kind: 'clip', i: 0 }) }}><ArrowClockwise size={16} />恢复原片</button><span className="sd-bar-line" /><NoteTool /></div>
    </div>
    <div className="sd-tracks" onPointerDown={scrub} onDoubleClick={event => { if (document.elementFromPoint(event.clientX, event.clientY)?.matches('[data-shots]')) add(where(event.clientX)) }} style={{ '--at': pos / n }}>
      <div className="sd-track sd-ruler"><span /><div ref={rail}>{Array.from({ length: Math.ceil(n / tick) }, (_, i) => <span key={i} className="tabular-nums" style={{ left: pct(i * tick) }}>{i * tick / 30}s</span>)}</div></div>
      {words.length > 0 && <div className="sd-track"><span>剧本</span><div className="sd-lane">{words.map(({ text, i, a, b }) => <button key={i} type="button" className="sd-cel" data-on={(pos >= a && pos < b) || undefined} data-no-tip="" style={{ left: pct(a), width: pct(b - a) }} onClick={() => go(a)}><span>{text}</span></button>)}</div></div>}
      <div className="sd-track"><span>镜头</span><div className="sd-lane" data-shots="">{shots.map((s, i) => <div key={i} data-shot="" role="button" className="sd-cel sd-shot" data-on={(pick.kind === 'shot' && pick.i === i) || undefined} style={{ left: pct(s.a), width: pct(s.b - s.a), '--ramp': Math.min(s.ramp, (s.b - s.a) / 2) / (s.b - s.a) * 100 + '%' }} onPointerDown={event => pull(event, i)}>
        <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 10L${Math.min(s.ramp, (s.b - s.a) / 2) / (s.b - s.a) * 100} 0H${100 - Math.min(s.ramp, (s.b - s.a) / 2) / (s.b - s.a) * 100}L100 10Z`} /></svg><i data-edge="a" /><em data-edge="ramp" /><span>{s.z}×</span><i data-edge="b" /></div>)}</div></div>
      <div className="sd-track"><span>音效</span><div className="sd-lane" style={{ '--rows': Math.max(1, rows.length) }}>{spots.map(e => <button key={e.i} type="button" className="sd-cel sd-effect" aria-label={`音效 ${effectOf(e.id).name}`} data-no-tip="" data-on={(pick.kind === 'effect' && pick.i === e.i) || undefined} style={{ left: pct(e.at), width: pct(e.b - e.at), '--row': e.row }} onPointerDown={event => slide(event, e.i)}><span>{effectOf(e.id).name}</span></button>)}</div></div>
      <div className="sd-track"><span>片段</span><div className="sd-clips">{clips.map((c, i) => <button key={i} type="button" className="sd-clip" data-no-tip="" data-on={(pick.kind === 'clip' && pick.i === i) || undefined} style={{ width: pct(long(c)) }} onClick={() => setPick({ kind: 'clip', i })}>
        {Array.from({ length: Math.max(1, Math.round(long(c) / n * 14)) }, (_, k, count = Math.max(1, Math.round(long(c) / n * 14))) => <i key={k} style={{ backgroundImage: `url("${media(from, source, 'strip.jpg')}")`, backgroundPosition: `${Math.min(23, Math.floor((c[0] + (k + .5) / count * (c[1] - c[0])) / Math.max(1, Math.floor(source.frames / 24)))) / 23 * 100}% 0` }} />)}{c[2] !== 1 && <b className="tabular-nums">{c[2]}×</b>}</button>)}</div></div>
      <div className="sd-track sd-sound"><span>声音</span><div><canvas ref={canvas} /></div></div>
      <div className="sd-track sd-head" aria-hidden="true"><span /><div><i /></div></div>
    </div>
  </section>
}

const Row = ({ name, children }) => <div className="sd-set"><span>{name}</span>{children}</div>
const Flip = ({ name, on, run }) => <button type="button" role="switch" aria-checked={on} className="sd-set sd-flip" data-highlight-row="" onClick={run}><span>{name}</span><SwitchTrack on={on} /></button>
export function Inspector({ cut }) {
  const { source, take, pick, change, setPick, setFraming } = cut, { motion, clips } = take, shot = pick.kind === 'shot' && motion.shots[pick.i], effect = pick.kind === 'effect' && take.effects[pick.i], clip = !shot && !effect && clips[Math.min(pick.i, clips.length - 1)], i = shot || effect ? pick.i : Math.min(pick.i, clips.length - 1), what = shot ? '镜头' : effect ? '音效' : '片段'
  const set = patch => change({ motion: { ...motion, shots: motion.shots.map((s, k) => k === i ? { ...s, ...patch } : s) } }), whole = patch => change({ motion: { ...motion, ...patch } })
  const hear = e => { cut.play(false); hush(); playEffect(e.id, e.volume).catch(() => {}) }
  const tune = patch => { const next = { ...effect, ...patch }; change({ effects: take.effects.map((e, k) => k === i ? next : e) }); hear(next) }
  return <aside className="canvas-panel sd-side" aria-label="设置">
    <div className="canvas-panel-head"><h2>{what}{!effect && ' ' + (i + 1)}</h2><button type="button" className="canvas-panel-icon" aria-label={'删除' + what} data-shortcut="X" disabled={Boolean(clip) && clips.length === 1} onClick={() => { if (effect) { hush(); change({ effects: take.effects.toSpliced(i, 1) }) } else if (shot) change({ motion: { ...motion, shots: motion.shots.toSpliced(i, 1) } }); else change({ clips: clips.toSpliced(i, 1) }); setPick({ kind: clip ? 'clip' : pick.kind, i: Math.max(0, i - 1) }) }}><Trash size={16} /></button></div>
    <HighlightGroup className="sd-sets" key={pick.kind}>
      {shot ? <>
        <Row name="倍率"><Segments fold label="倍率" value={shot.z} onChange={z => set({ z })} options={[1.2, 1.4, 1.65, 2, 2.5, 3].map(value => ({ value, label: value + '×' }))} /></Row>
        <Row name="推拉"><Segments fold label="推拉" value={[0, 5, 11, 20].reduce((a, b) => Math.abs(b - shot.ramp) < Math.abs(a - shot.ramp) ? b : a)} onChange={ramp => set({ ramp })} options={[[0, '硬切'], [5, '快速'], [11, '自然'], [20, '舒缓']].map(([value, label]) => ({ value, label }))} /></Row>
        <Flip name="跟随鼠标" on={shot.follow} run={() => set({ follow: !shot.follow })} />
        <button type="button" className="sd-set sd-flip" data-highlight-row="" onClick={() => { cut.play(false); const w = source.width / 2 / shot.z, h = source.height / 2 / shot.z; setFraming({ x: clamp(shot.x, w, source.width - w), y: clamp(shot.y, h, source.height - h), z: shot.z }) }}><span>手动取景</span><Crosshair size={16} /></button>
      </> : effect ? <>
        <Row name="声音"><SelectMenu label="声音" value={effect.id} options={library.map(e => ({ value: e.id, label: e.name }))} onChange={id => tune({ id })} /></Row>
        <Row name="音量"><Segments fold label="音量" value={[.35, .7, 1].reduce((a, b) => Math.abs(b - effect.volume) < Math.abs(a - effect.volume) ? b : a)} onChange={volume => tune({ volume })} options={[[.35, '轻'], [.7, '中'], [1, '响']].map(([value, label]) => ({ value, label }))} /></Row>
        <button type="button" className="sd-set sd-flip" data-highlight-row="" onClick={() => hear(effect)}><span>试听</span><Play size={16} /></button>
      </> : <Row name="速度倍数"><Segments fold label="速度倍数" value={clip[2]} onChange={s => change({ clips: clips.map((c, k) => k === i ? [c[0], c[1], s] : c) })} options={[.5, .75, 1, 1.25, 1.5, 2, 3, 4].map(value => ({ value, label: String(value) }))} /></Row>}
      {source.path && <><h3 className="sd-group">整条录制</h3>
      <Row name="鼠标轨迹"><Segments fold label="鼠标轨迹" value={motion.smooth} onChange={smooth => whole({ smooth })} options={[[0, '原始'], [3, '平滑'], [6, '强平滑']].map(([value, label]) => ({ value, label }))} /></Row>
      <Flip name="点击光圈" on={motion.pulse} run={() => whole({ pulse: !motion.pulse })} /></>}
    </HighlightGroup>
  </aside>
}
