// 看成片：从第一集第一场连着放到最后。放的就是每场选中的那条，剪辑、镜头和音效都带上，不用先导出
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motionPlan, sourceMap, total } from '../src/motion.js'
import { get, media } from './api'
import { Film } from './film'
import { FullScreen, Next, Pause, Play, Previous, Scissors, X } from './kit'

const picked = s => { const t = s.takes.find(o => o.id === s.pick); return t?.state === 'ready' ? t : null }
/** 能放的场，按播放顺序 */
export const reel = p => p.episodes.flatMap((e, ei) => e.scenes.flatMap((s, si) => { const take = picked(s); return take ? [{ e, ei, s, si, take, n: total(take.clips) }] : [] }))
const missing = p => {
  const none = p.episodes.filter(e => !e.scenes.some(picked)), some = p.episodes.filter(e => !none.includes(e)).flatMap(e => e.scenes.filter(s => !picked(s)))
  return [none.length && `${none.length} 集`, some.length && `${some.length} 场`].filter(Boolean).join('、')
}
const mmss = f => `${Math.floor(f / 1800)}:${String(Math.floor(f / 30) % 60).padStart(2, '0')}`

/** 一条录制。轮到它之前先挂上，换场不用等 */
function Piece({ at, take, on, room, say, ...rest }) {
  const [source, setSource] = useState(null), k = Math.min(room[0] / take.width, room[1] / take.height)
  useEffect(() => { let live = true; get(`takes/${at}/${take.id}`).then(full => { if (live) setSource({ ...full, clips: take.clips, motion: take.motion, effects: take.effects }) }, error => { if (live && on) say(error.message) }); return () => { live = false } }, [])
  return <div className="wt-stage" data-on={on || undefined} style={{ width: take.width, height: take.height, transform: `translate(${(room[0] - take.width * k) / 2}px, ${(room[1] - take.height * k) / 2}px) scale(${k})`, backgroundImage: `url("${media(at, take, 'cover.jpg')}")` }}>
    {source && <Reel at={at} source={source} on={on} {...rest} />}</div>
}
function Reel({ at, source, on, last, pos, jump, playing, setPos, play }) {
  const map = useMemo(() => sourceMap(source.clips), [source]), plan = useMemo(() => motionPlan(source)?.[2], [source]), n = map.length
  return <Film at={at} cut={{ source, take: source, map, plan, n, pos: on ? Math.min(pos, n - 1) : 0, jump, playing: on && playing, setPos, play, framing: null, tail: !last }} />
}

export function Watch({ project, from, onClose, onEdit, say }) {
  // 放的时候别处改了也不跳，关掉再开就是新的
  const [list] = useState(() => reel(project)), [gaps] = useState(() => missing(project)), starts = useMemo(() => { let sum = 0; return list.map(o => { const a = sum; sum += o.n; return a }) }, [list]), all = starts.at(-1) + list.at(-1).n
  const [at, setAt] = useState(() => ({ i: Math.max(0, list.findIndex(o => o.e.id === from)), pos: 0 })), [playing, setPlaying] = useState(true), [jump, setJump] = useState(0)
  const [room, setRoom] = useState([innerWidth, innerHeight]), [awake, setAwake] = useState(true), layer = useRef(null), rail = useRef(null), idle = useRef(0), now = useRef({})
  const one = list[at.i], f = starts[at.i] + at.pos, done = at.i === list.length - 1 && at.pos >= one.n - 1
  const wake = useCallback(() => { setAwake(true); clearTimeout(idle.current); idle.current = setTimeout(() => setAwake(false), 2400) }, [])
  const setPos = useCallback(pos => setAt(old => ({ ...old, pos })), [])
  const go = useCallback((i, pos = 0) => { setAt({ i, pos }); setJump(n => n + 1) }, [])
  const seek = to => { const x = Math.max(0, Math.min(all - 1, to)), i = starts.findLastIndex(a => a <= x); go(i, x - starts[i]) }
  // Film 放到头会说 false，点画面会给一个函数
  const play = useCallback(next => { const { at, done } = now.current
    if (next === false) { if (at.i < list.length - 1) setAt({ i: at.i + 1, pos: 0 }); else setPlaying(false); return }
    if (done) { go(0); setPlaying(true) } else setPlaying(on => !on) }, [list, go])
  const full = () => { if (document.fullscreenElement) document.exitFullscreen(); else layer.current.requestFullscreen().catch(() => say('浏览器没有允许全屏')) }
  now.current = { at, done, run: { Space: () => play(), Escape: onClose, ArrowLeft: () => seek(f - 150), ArrowRight: () => seek(f + 150), ArrowUp: () => go(Math.max(0, at.i - 1)), ArrowDown: () => { if (at.i < list.length - 1) go(at.i + 1) }, KeyF: full } }
  useEffect(() => { const old = document.activeElement; layer.current.focus(); return () => { clearTimeout(idle.current); if (document.fullscreenElement) document.exitFullscreen(); old?.focus?.() } }, [])
  useEffect(wake, [one.e.id, wake])
  useEffect(() => { const fit = () => setRoom([innerWidth, innerHeight]); addEventListener('resize', fit); return () => removeEventListener('resize', fit) }, [])
  useEffect(() => {
    const key = event => { if (event.metaKey || event.ctrlKey || event.altKey) return; wake(); const run = now.current.run[event.code]; if (!run) return; event.preventDefault(); event.stopPropagation(); run() }
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true)
  }, [wake])
  const scrub = event => {
    if (event.button) return
    const node = event.currentTarget, to = x => { const b = rail.current.getBoundingClientRect(); seek(Math.round((x - b.left) / b.width * all)) }
    node.setPointerCapture(event.pointerId); to(event.clientX)
    node.onpointermove = move => { if (node.hasPointerCapture(move.pointerId)) to(move.clientX) }
  }
  const tool = (label, icon, run, key, off) => <button type="button" className="wt-tool" aria-label={label} data-shortcut={key} disabled={off} onClick={run}>{icon}</button>
  return createPortal(<div ref={layer} className="wt" role="dialog" aria-modal="true" aria-label={`看成片：${project.name}`} tabIndex={-1} data-awake={awake || !playing || undefined} onPointerMove={wake} onPointerDown={wake}>
    {list.slice(at.i, at.i + 2).map((o, k) => <Piece key={o.take.id} at={project.id + '/' + o.e.id} take={o.take} on={!k} last={at.i + k === list.length - 1} room={room} pos={at.pos} jump={jump} playing={playing} setPos={setPos} play={play} say={say} />)}
    <header className="wt-head"><div><b>第 {one.ei + 1} 集 {one.e.name}</b><span>第 {one.si + 1} 场 {one.s.name}</span>{gaps && <span className="wt-gap">{gaps}还没导出过，已跳过</span>}</div>{tool('关闭', <X size={20} />, onClose, 'Esc')}</header>
    <footer className="wt-foot">
      <div ref={rail} className="wt-rail" role="slider" tabIndex={0} aria-label="进度" aria-valuemin={0} aria-valuemax={Math.round(all / 30)} aria-valuenow={Math.round(f / 30)} aria-valuetext={`第 ${one.ei + 1} 集第 ${one.si + 1} 场，${mmss(f)}`} onPointerDown={scrub}>
        {list.map((o, i) => <span key={o.take.id} data-first={(i > 0 && list[i - 1].ei !== o.ei) || undefined} style={{ flexGrow: o.n }}><i style={{ width: Math.max(0, Math.min(1, i === list.length - 1 && done ? 1 : (f - starts[i]) / o.n)) * 100 + '%' }} /><em>{`第 ${o.ei + 1} 集 ${o.s.name}`}</em></span>)}</div>
      <div className="wt-bar">{tool('上一场', <Previous size={20} />, () => go(Math.max(0, at.i - 1)), '↑', !at.i)}{tool(done ? '重新播放' : playing ? '暂停' : '播放', playing ? <Pause size={22} /> : <Play size={22} weight="fill" />, () => play(), '空格')}{tool('下一场', <Next size={20} />, () => go(at.i + 1), '↓', at.i === list.length - 1)}
        <output className="tabular-nums">{mmss(f)} / {mmss(all)}</output>
        <button type="button" className="wt-tool wt-text" data-hint="打开这一场的后期" onClick={() => onEdit(one)}><Scissors size={18} />改这一场</button>{tool('全屏', <FullScreen size={20} />, full, 'F')}</div>
    </footer>
  </div>, document.body)
}
