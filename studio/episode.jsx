// 一集的工作台：剧本写发生什么，后期加缩放和音效。照剧本和 AI 都是一句一句交给舞台去演，场也可以手动录。
import { useCallback, useEffect, useRef, useState } from 'react'
import { chosen, QUALITY, scaleOf, sizeOf, systems } from '../src/systems/index.js'
import { seat } from './agent'
import { effectOf } from '../src/effects.js'
import { total } from '../src/motion.js'
import { media } from './api'
import { GUIDE, newLine, newScene } from './store'
import { upload } from './take'
import { useLang } from './lang'
import { Desk } from './desk'
import { FrameBar, Framer } from './film'
import { CopyNotes, Marks, NoteBar, NoteTool, prompts, useNotes } from './notes'
import { Field, Tools } from './parts'
import { remote } from './remote'
import { autoZoom, handOf, mark as shape, shotsOf, Side, soundsOf, Timeline, useCamera, useLine } from './post'
import { Agent, ArrowClockwise, CaretLeft, Copy, Desktop, DownloadSimple, Expand, FilterToolbar, FolderSimple, LightLap, MoreMenu, Pause, Play, Plus, Segments, SelectMenu, SpeakerHigh, SpeakerSlash, Stop, X } from './kit'
import { Clock, Cues, Script, Strip } from './script'
import { hold as holdSound, hush, playEffect, setSound as setMix } from './sound'

const AI = 'AI', NONE = { id: '', name: '', open: [], lines: [], takes: [], pick: null }
const GAP = 1.5 // 演不了的句子停几秒，和进度条上算的一样
const played = l => !['sfx', 'zoom'].includes(l.do), after = (lines, at) => lines.slice(at + 1).find(l => !['sfx', 'zoom'].includes(l.do))
const RAMP = 11 / 30 // 特写推近、拉回各用多久，和成片里的镜头一样
const walks = l => l.who === 'me' && l.do !== 'close'

// 走位：悬停一句，桌面暗下来，亮出它落在哪里、指针怎么过去
function Blocking({ stage, line, before, touch, size: [w, h] }) {
  const target = stage?.spot(line)
  if (!target) return null
  const last = before.findLast(walks), old = last && stage.spot(last)
  const x = target.x - 6, y = target.y - 6, bw = target.w + 12, bh = target.h + 12, to = [target.x + target.w / 2, target.y + target.h / 2]
  const from = old && (old.x !== target.x || old.y !== target.y) ? [old.x + old.w / 2, old.y + old.h / 2] : target.from ?? [w * .484, h * .458]
  const bow = Math.min(46, Math.hypot(to[0] - from[0], to[1] - from[1]) * .09) * 2
  return <svg className="sd-blocking" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
    <defs><mask id="hole"><rect width={w} height={h} fill="#fff" /><rect x={x} y={y} width={bw} height={bh} rx="8" fill="#000" /></mask></defs>
    <rect width={w} height={h} className="sd-dim" mask="url(#hole)" />
    <rect x={x} y={y} width={bw} height={bh} rx="8" className="sd-ring" />
    {!touch && walks(line) && <><circle cx={from[0]} cy={from[1]} r="5" className="sd-from" />
      <path key={line.id} className="sd-walk" pathLength="1" d={`M${from}Q${(from[0] + to[0]) / 2} ${(from[1] + to[1]) / 2 - bow} ${to}`} />
      <path key={line.id + 'p'} className="sd-tip" transform={`translate(${to}) scale(1.6)`} d="M1 1v16l4-4 4 8 3-1.5-4-8h6z" /></>}
  </svg>
}

export function Episode({ episode, project, tools, open: go2, add, say, theme, help, settings, setPlace, exporting, film: film_ }) {
  const words = useLang(), { missing, read, short, write } = words, system = systems[project.system], address = project.id + '/' + episode.id
  const { id } = episode, series = project.episodes, open = next => go2(project.id, next), back = () => go2(project.id)
  const notes = useNotes(), { fresh, setFresh } = notes, [over, setOver] = useState('')
  const [land] = useState(() => remote.land), [mode, setMode] = useState(land ? 'post' : 'script'), [sceneId, setSceneId] = useState(() => land?.scene ?? (episode.scenes.find(s => project.id === GUIDE ? !s.world.off : s.lines.length) ?? episode.scenes[0])?.id ?? '')
  const [hover, onHover] = useState(null), [picked, setPicked] = useState(null), [editing, setEditing] = useState(''), [lens, setLens] = useState(null), [run, setRun] = useState(null), [side, setSide] = useState('desk')
  const [rec, setRec] = useState(null), [time, setTime] = useState(0), [saving, setSaving] = useState(false), [stuck, setStuck] = useState(null)
  const [opened, setOpened] = useState(() => new Set([sceneId])), [q, setQ] = useState('')
  const [pure, setPure] = useState(false), [raw, setRaw] = useState(false), [sound, setSound] = useState(true), [ready, setReady] = useState(false), [win, setWin] = useState([innerWidth, innerHeight]), [guest, setGuest] = useState(null)
  const [settled, setSettled] = useState(0), last = useRef(null), frame = useRef(null), order = useRef(0), chain = useRef(null), past = useRef([])
  const scene = episode.scenes.find(s => s.id === sceneId) ?? episode.scenes[0] ?? NONE, sized = useRef(null)
  // 录到一半不换画面
  if (!rec) sized.current = sizeOf(project.system, project.ratio)
  const { w, h, name: ratio } = sized.current
  const take = scene.takes.find(t => t.id === scene.pick) ?? scene.takes[0]
  // 演和录是异步的，随时要拿到最新的一份
  const live = useRef({}), tape = useRef(null), settling = useRef(0)
  Object.assign(live.current, { episode, mode, guest, run, sound, picked, hover })
  if (!chain.current) live.current.scene = scene
  const stage = () => frame.current?.contentWindow?.stage
  const setScene = s => { live.current.scene = s; setSceneId(s.id) }

  const future = useRef([]), [, stir] = useState(0)
  const snap = () => ({ scenes: live.current.episode.scenes, post: live.current.episode.post })
  /** 改剧本和改后期共用一条撤销记录。keep：同一次拖动里接着改，不另记一步 */
  const change = useCallback((next, keep) => { if (!keep) { past.current = [...past.current.slice(-60), snap()]; future.current = [] } setFresh(null); tools.change(id, next); stir(n => n + 1) }, [id, tools, setFresh])
  const step = useCallback((from, to) => { const old = from.current.pop(); if (!old) return; to.current.push(snap()); tools.change(id, e => ({ ...e, ...old, scenes: old.scenes.map(s => { const same = e.scenes.find(o => o.id === s.id); return same ? { ...s, takes: same.takes, pick: same.pick } : s }) })); stir(n => n + 1) }, [id, tools])
  const undo = useCallback(() => step(past, future), [step]), redo = useCallback(() => step(future, past), [step])
  const removed = text => say({ text, action: '撤销', onAction: undo, duration: 6000 })

  // 后期
  const line = useLine(episode), first = useRef(null)
  // 手机画面本来就近，不自动缩放
  if (mode === 'post') first.current ??= { shots: system.touch ? [] : autoZoom(line), effects: [], pulse: true }
  const none = useRef({ shots: [], effects: [], pulse: true })
  const post = episode.post ?? first.current ?? none.current, put = useCallback((next, keep) => change(e => ({ ...e, post: next(e.post ?? first.current) }), keep), [change])
  const shots = shotsOf(line, post), sounds = soundsOf(line, post)
  const [sel, choose] = useState(null), [framing, setFraming] = useState(null), showRun = useRef(null), passed = useRef(null), show = useRef(null)
  // 走到哪一刻：后期里设备一直是「演着、停住」的，往后走就接着演，往前走从头快进回来
  const beat = useRef(null), stopped = useRef(false), goal = useRef(null), work = useRef(null), dragX = useRef(null), lay = useRef(null), veil = useRef(null), slow = useRef(0), anchor = useRef(null), moved = useRef(0)
  lay.current = line
  const spot = () => { const c = beat.current, o = c && lay.current.by[c.line]; return o ? o.a + Math.min(o.b - o.a, Math.max(0, stage().now() - c.since) / 1000) : null }
  const ghost = () => dragX.current ?? goal.current?.x ?? null
  const film = useRef(null), spots = useRef({})
  const [time_, ring, arrow] = useCamera({ film, at: address, spots: spots.current, touch: Boolean(system.touch), on: mode === 'post', ready, frame, run, spot, ghost, line, shots, sounds, pulse: post.pulse, pick: sel, framing, size: [w, h], sound, onTime: t => show.current?.(t) })
  // 每一句实际演了多久，演一遍记一遍。快进时量得粗，只补还没有的。攒着，停下来再写盘
  const heard = useRef({}), unsaved = useRef(false)
  const learn = (l, sec, rough) => {
    if (l.sec !== undefined || !played(l) || missing(l)) return
    const old = live.current.episode.took?.[l.id], same = old?.[1] === shape(l)
    if (same && (rough || Math.abs(old[0] - sec) < .15)) return
    heard.current[l.id] = [Math.round(sec * 100) / 100, shape(l)]
    if (!goal.current && dragX.current === null) settle()
  }
  const settle = () => { const list = heard.current; if (!Object.keys(list).length) return; heard.current = {}; unsaved.current = true; tools.swap(id, e => ({ ...e, took: { ...e.took, ...list } })) }
  const jot = () => { settle(); if (unsaved.current) { unsaved.current = false; tools.change(id, e => e) } }
  const measure = useRef({}); measure.current = { learn, jot }
  const resume = on => { stage().pause(!on); holdSound(!on); stopped.current = !on; setRun(old => old && { ...old, paused: !on }) }
  /** 倒回去重演的那一两秒，先盖着原来这一帧，不让人看见快进 */
  const cover = on => {
    const el = veil.current, inner = frame.current
    if (!el || !inner) return
    if (!on) { el.style.visibility = 'hidden'; return }
    if (el.style.visibility === 'visible') return
    const from = inner.contentDocument, to = el.contentDocument, shot = inner.contentWindow.stage.photo()
    const styles = [...from.querySelectorAll('link[rel=stylesheet], style')].map(o => o.outerHTML).join('')
    if (el.styles !== styles) { el.styles = styles; to.head.innerHTML = `<base href="${from.baseURI}">${styles}<style>*{animation:none!important;transition:none!important}</style>` }
    for (const a of from.documentElement.attributes) to.documentElement.setAttribute(a.name, a.value)
    to.body.innerHTML = shot.root + shot.hand
    to.body.firstElementChild.innerHTML = shot.html
    for (const o of to.querySelectorAll('[data-scroll]')) [o.scrollLeft, o.scrollTop] = o.dataset.scroll.split(',').map(Number)
    el.style.transform = inner.style.transform; el.style.visibility = 'visible'
  }
  const begin = host => new Promise((ok, no) => {
    halt()
    const list = live.current.episode.scenes, s = list.find(o => o.id === host.s.id), i = handOf(s) ? 0 : Math.max(0, s.lines.findIndex(l => l.id === host.l.id))
    roll(list.slice(list.indexOf(s)).filter(o => o.lines.length || handOf(o)), { at: i, held: () => ok(true) }).then(() => ok(false), no)
  })
  /** 快进路过的句子不亮，只亮要去的那一句 */
  showRun.current = now => { const want = goal.current; passed.current = null; if (want && lay.current.at(want.x).l.id !== now.line) passed.current = now; else setRun(now) }
  const arrive = () => { if (passed.current) setRun({ ...passed.current, paused: stopped.current }); passed.current = null }
  /** 去到整集的第 x 秒。go：到了以后接着播。不写就保持原来是播是停 */
  const cue = (x, go) => {
    clearTimeout(slow.current)
    const old = goal.current
    goal.current = { x: Math.max(0, Math.min(lay.current.all - .06, x)), go: go ?? old?.go ?? Boolean(beat.current && !stopped.current) }
    if (work.current) { if (goal.current.x < work.current.from) halt() } else travel()
  }
  const travel = async () => {
    const job = work.current = { from: 0 }
    try {
      while (goal.current) {
        const want = goal.current, here = spot()
        if (here !== null && want.x > here - .03) {
          if (!stopped.current) resume(false)
          job.from = here
          if (dragX.current !== null) cover(false); else if (want.x - here > 2.5) cover(true)
          if (beat.current) beat.current.rough = true
          await stage().advance(() => { const now = spot(); return now === null || now >= want.x - .02 || goal.current !== want })
          if (goal.current !== want) continue
          goal.current = null; arrive(); settle()
          if (want.go && spot() !== null) resume(true)
        } else {
          cover(true); job.from = lay.current.at(want.x).a
          if (!await begin(lay.current.at(want.x)) && goal.current === want) goal.current = null
        }
      }
    } catch (error) { goal.current = null; tell(error) } finally { work.current = null; requestAnimationFrame(() => requestAnimationFrame(() => { if (!work.current) cover(false) })) }
  }
  /** 拖播放头：往后拖画面跟着走；往前拖要重演，手停一下再去 */
  const scrub = (x, phase) => {
    if (phase === 'start') { dragX.current = x; scrub.go = Boolean(beat.current && !stopped.current) || Boolean(goal.current?.go); choose(null); setFraming(null) }
    dragX.current = phase === 'end' ? null : x
    clearTimeout(slow.current)
    const here = spot()
    if (phase === 'end') return cue(x, scrub.go)
    if (here !== null && !work.current && x >= here - .03) return cue(x, false)
    if (work.current && goal.current && x >= work.current.from) return cue(x, false)
    slow.current = setTimeout(() => cue(dragX.current ?? x, false), 140)
    return undefined
  }
  const leave = () => { clearTimeout(slow.current); goal.current = null; dragX.current = null; halt(); cover(false) }
  // 进后期：停在剧本里正看着的那一句
  useEffect(() => { if (mode !== 'post' || !ready) return undefined; const at = line.by[picked]?.a ?? line.scenes.find(o => o.s.id === scene.id)?.a ?? 0; setPicked(null); if (!line.all) return undefined; moved.current = 0; cue(at, false); return leave }, [mode, ready])
  // 句子变了，设备里的已经不对：停下，回到同一句的同一处
  const known = useRef(episode.scenes)
  useEffect(() => {
    if (known.current === episode.scenes) return undefined
    // 只是录制有变化，剧本没动，画面不用重来
    const old = known.current, same = old.length === episode.scenes.length && episode.scenes.every((s, i) => ['id', 'lines', 'world', 'open', 'manual'].every(k => s[k] === old[i][k]))
    known.current = episode.scenes
    if (same || mode !== 'post') return undefined
    const at = anchor.current ??= time_.keep; goal.current = null; if (beat.current) halt()
    const wait = setTimeout(() => { const o = lay.current.by[at?.id]; anchor.current = null; cue(o ? o.a + Math.min(at.off, o.b - o.a) : time_.current, false) }, 300)
    return () => clearTimeout(wait)
  }, [episode.scenes, mode])
  /** 点一句：选中它，竖线落在点的地方 */
  const seek = (s, l, x) => { const o = l ? line.by[l.id] : line.scenes.find(q => q.s.id === s.id); setFraming(null); choose(l ? { kind: 'line', id: l.id } : null); cue(x ?? o.a) }
  const choosePost = (next, still) => { choose(next); setFraming(null); if (still) return; const it = [...shots, ...sounds].find(o => o.id === next?.id), at = ghost() ?? time_.current; if (it && !(it.own && it.b <= it.a) && (at < it.a - .02 || at > it.b)) cue(it.z ? it.a + Math.min(it.ramp / 30, it.sec / 2) : it.a, false) }
  const toggle = on => {
    const busy = goal.current ? goal.current.go : Boolean(beat.current && !stopped.current)
    if (on === false && !busy) return
    if (goal.current) { goal.current = { ...goal.current, go: !busy }; return }
    if (beat.current) { if (stopped.current) { choose(null); setFraming(null) } resume(stopped.current); return }
    choose(null); setFraming(null)
    cue(time_.current >= line.all - .1 ? 0 : time_.current, true)
  }
  const stretch = (o, sec, keep) => { change(e => ({ ...e, scenes: e.scenes.map(s => s.id !== o.s.id ? s : { ...s, lines: s.lines.map(l => l.id === o.l.id ? { ...l, sec } : l) }) }), keep) }
  const retouch = (o, patch) => change(e => ({ ...e, scenes: e.scenes.map(s => s.id !== o.s.id ? s : { ...s, lines: patch ? s.lines.map(l => l.id === o.l.id ? { ...l, ...patch } : l) : s.lines.filter(l => l.id !== o.l.id) }) }))
  const dropPost = () => { const it = sel; if (!it || it.kind === 'line') return; hush(); const own = [...line.own.shots, ...line.own.effects].find(o => o.id === it.id)?.own; if (own) retouch(own); else put(p => ({ ...p, shots: p.shots.filter(o => o.id !== it.id), effects: p.effects.filter(o => o.id !== it.id) })); choose(null) }
  const frameUp = (shot) => { if (beat.current && !stopped.current) resume(false); const kw = w / 2 / shot.z, kh = h / 2 / shot.z, host = line.by[shot.line]?.l; let aim = null; if (shot.follow || shot.x === undefined) try { aim = stage().spot(host) } catch { /* 没有要点的地方就从中间开始 */ } const x = aim ? aim.x + aim.w / 2 : shot.x ?? w / 2, y = aim ? aim.y + aim.h / 2 : shot.y ?? h / 2; setFraming({ x: Math.max(kw, Math.min(w - kw, x)), y: Math.max(kh, Math.min(h - kh, y)), z: shot.z }) }
  const frameKeep = () => { put(p => ({ ...p, shots: p.shots.map(o => o.id === sel.id ? { ...o, x: framing.x, y: framing.y, follow: false } : o) })); setFraming(null) }

  useEffect(() => { remote.land = null }, [])
  useEffect(() => { document.title = `${episode.name} - ${project.name}` }, [episode.name, project.name])
  useEffect(() => { setPlace(mode) }, [mode, setPlace])
  useEffect(() => { const fit = () => setWin([innerWidth, innerHeight]); addEventListener('resize', fit); return () => removeEventListener('resize', fit) }, [])
  // 舞台换了系统或应用会重新打开，装好这个项目的设备才算好
  const kitted = useRef(), device = project.system + chosen(project.system, project.apps)
  kitted.current = { apps: project.apps, people: project.characters, sound: post.mix }
  useEffect(() => {
    setReady(false)
    const on = async () => { const it = stage(); try { await it.load(kitted.current); it.size(sized.current.w, sized.current.h); it.mute(!sound); if (stage() === it) setReady(true) } catch (error) { say('这台设备没打开：' + error.message) } }
    if (stage()?.system === system.id) on()
    addEventListener('stage-ready', on); return () => removeEventListener('stage-ready', on)
  }, [device])
  useEffect(() => { if (ready) stage().cast(project.characters) }, [ready, project.characters])
  useEffect(() => { setMix(post.mix); if (ready) stage().sound(post.mix) }, [ready, post.mix])
  useEffect(() => { if (ready) stage().size(w, h) }, [ready, w, h])
  useEffect(() => { if (ready) stage().theme(theme) }, [ready, theme])
  // 交还给人的时候把焦点也拿回来，不然按键会打进设备里
  const human = useCallback(() => { stage()?.actor(null); if (document.activeElement === frame.current) frame.current.blur() }, [])
  const set = useCallback(s => { last.current = null; stage()?.reset(s); human() }, [human])
  useEffect(() => { if (ready && live.current.mode !== 'post' && !chain.current && !tape.current) set(live.current.scene) }, [ready, sceneId, set])
  useEffect(() => { if (!rec) return undefined; const timer = setInterval(() => setTime(rec.session.seconds()), 100); return () => clearInterval(timer) }, [rec])
  useEffect(() => { if (!rec && !saving) return undefined; const guard = event => event.preventDefault(); addEventListener('beforeunload', guard); return () => removeEventListener('beforeunload', guard) }, [rec, saving])

  // 画面看着像录像。第一次来的人告诉他能直接用，真的点过一次就不再说
  const [used, setUsed] = useState(() => project.id === GUIDE || localStorage.getItem('studio-used') === '1')
  useEffect(() => {
    const inner = ready && !used && frame.current?.contentDocument
    if (!inner) return undefined
    const on = event => { if (!event.isTrusted) return; localStorage.setItem('studio-used', '1'); setUsed(true); if (live.current.mode === 'script') say({ text: '随便用，弄乱了点「回到开场」', duration: 5000 }) }
    inner.addEventListener('pointerdown', on, true); return () => inner.removeEventListener('pointerdown', on, true)
  }, [ready, used, say])

  const halt = useCallback(() => { measure.current.jot?.(); order.current++; beat.current = null; stopped.current = false; chain.current = null; stage()?.pause(false); stage()?.stop(); hush(); human(); setRun(null); setLens(null) }, [human])
  useEffect(() => halt, [halt])
  /** 从中间开始：前面的句子快进补一遍。被别的操作打断返回 false */
  const catchUp = async (it, lines, to, mine) => {
    const going = () => mine === order.current
    if (!to) return true
    await it.skip(true)
    try {
      for (let at = 0; at < to; at++) {
        if (!going()) return false
        try { if (played(lines[at]) && !missing(lines[at])) { const t = it.now(); if (!await it.perform(lines[at], after(lines, at))) return false; measure.current.learn(lines[at], (it.now() - t) / 1000, true) } } catch (error) { throw Object.assign(error, { line: lines[at] }) }
      }
      return going()
    } finally { if (going()) await it.skip(false) }
  }
  /** 后期里整集是连着的：前面几场快进走一遍，窗口开着没开着都和连播时一样 */
  const lead = async (it, s, mine) => {
    const before = live.current.episode.scenes; let from = before[0]
    if (from.id === s.id) { it.reset(s); return true }
    it.reset(from); it.actor(''); await it.skip(true)
    try {
      for (const next of before.slice(1, before.indexOf(s) + 1)) {
        for (const [k, l] of (handOf(from) ? [] : from.lines).entries()) { if (mine !== order.current) return false; if (played(l) && !missing(l)) { const t = it.now(); if (!await it.perform(l, after(from.lines, k))) return false; measure.current.learn(l, (it.now() - t) / 1000, true) } }
        if (mine !== order.current) return false
        it.enter(next); from = next
      }
      return true
    } finally { if (mine === order.current) await it.skip(false) }
  }
  /** 一句一句演，从第 at 句到第 to 句之前。返回 true 演完，false 被停下；遇到演不了的句子报错。 */
  const play = useCallback(async (lines, { who = '', keep = false, scene: s = live.current.scene, at: first = 0, to = lines.length, held } = {}) => {
    const mine = ++order.current, it = stage()
    if (!it) return false
    let at = first
    const mark = l => ({ scene: s.id, line: l.id, at: keep ? -1 : at, who, step: at + 1, of: lines.length, text: short(l) })
    setPicked(null); onHover(null)
    try {
      if (!keep) {
        if (chain.current > 1) it.enter(s); else if (live.current.mode === 'post') { if (!await lead(it, live.current.episode.scenes.find(o => o.id === s.id) ?? s, mine)) return false } else it.reset(s)
        if (first) { setRun(mark(lines[first])); it.actor(who); if (!await catchUp(it, lines, first, mine)) return false }
      }
      if (held) { it.actor(who); it.pause(true); holdSound(true); stopped.current = true }
      for (at = first; at < to; at++) {
        const l = lines[at]
        if (mine !== order.current) return false
        // 音效不占时间，响着就往下演。后期里由时间线来放
        if (l.do === 'sfx') { if (effectOf(l.fx) && live.current.sound && live.current.mode !== 'post') playEffect(l.fx, l.vol).catch(() => {}); continue }
        it.actor(who)
        showRun.current({ ...mark(l), since: it.now(), paused: stopped.current || undefined }); const now = beat.current = { line: l.id, since: it.now() }; if (live.current.mode === 'post') try { const o = it.spot(l); spots.current[l.id] = o && [o.x + o.w / 2, o.y + o.h / 2] } catch { /* 没有要点的地方 */ }
        held?.(); held = null
        // 特写：设备不动，镜头推过去再拉回来。后期里的镜头自己会推
        if (l.do === 'zoom' && live.current.mode !== 'post') {
          const at = it.aim(l)
          setLens({ ...at, z: l.z })
          if (!await it.perform({ do: 'wait', sec: l.sec - RAMP })) return false
          setLens(null)
          if (!await it.perform({ do: 'wait', sec: RAMP })) return false
          continue
        }
        // 演不了的不等人，也不报错：停一下，让人看见这里还缺，接着往下
        if (!await (missing(l) ? it.perform({ do: 'wait', sec: GAP }) : it.perform(l, after(lines, at)))) return false
        measure.current.learn(l, (it.now() - now.since) / 1000, now.rough)
      }
    } catch (error) {
      if (mine === order.current) { chain.current = null; setRun(null); human() }
      throw Error(`「${short(error.line ?? lines[at])}」演不了：${error.message}`)
    }
    if (mine !== order.current) return false
    setRun(null); human()
    return true
  }, [human, missing, short])
  const tell = error => say(error.message)

  const roll = async (scenes, options, fresh) => {
    // 演整集时，下一场每次都从最新的顺序里取：边演边拖，接下来就按新的顺序演
    const whole = scenes.length > 1, seen = new Set()
    for (let i = 0, s = scenes[0]; s; i++) {
      chain.current = whole ? i + 1 : null
      setScene(s)
      // 开录前已经回到开场了，不再来一遍
      const ok = await play(live.current.mode === 'post' && handOf(s) ? [{ id: 'm-' + s.id, do: 'wait', sec: total(handOf(s).clips) / 30 }] : s.lines, { ...options, scene: s, keep: fresh && !i, ...(i && { at: 0, to: undefined, held: undefined }) })
      if (ok !== true) return ok
      seen.add(s.id)
      const now = live.current.episode.scenes
      s = whole ? now.slice(now.findIndex(o => o.id === s.id) + 1).find(o => (o.lines.length || (live.current.mode === 'post' && handOf(o))) && !seen.has(o.id)) : null
    }
    chain.current = null; beat.current = null
    if (stopped.current) { stopped.current = false; stage().pause(false) }
    measure.current.jot()
    return true
  }
  const start = async by => {
    const session = await stage().record(why => finish().then(made => made && say(why + '，已自动停止'), tell))
    tape.current = { session, by, scene: live.current.scene.id }
    setTime(0); setRec(tape.current)
  }
  // 停下来，这一场就改用刚录的画面
  const finish = async () => {
    const now = tape.current
    if (!now) return null
    tape.current = null
    const pack = stage().stopRecord()
    halt(); setRec(null); setSaving(true); setGuest(old => old && { ...old, taken: false })
    try {
      const film = await pack
      if (!film) { say('没有录到内容'); return null }
      const made = await keep(now.scene, now.by, film)
      change(e => ({ ...withPick(e, made), scenes: withPick(e, made).scenes.map(s => s.id === now.scene ? { ...s, manual: made.id } : s) }))
      setSceneId(now.scene); setMode('post'); say({ text: '这一场改用刚录的画面', action: '撤销', onAction: undo, duration: 6000 })
      return made
    } finally { setSaving(false) }
  }
  // 没存进去的录制留在手里，录制按钮变成「重试保存」
  const keep = async (sceneId, by, film) => {
    for (;;) {
      try { await tools.flush(); return await upload(project.id, id, sceneId, by, film) } catch (error) {
        say({ text: `录制还没存进项目：${error.message}`, duration: 8000 })
        await new Promise(again => setStuck(() => again)); setStuck(null)
      }
    }
  }
  const record = async () => {
    if (rec) return finish().catch(tell)
    if (saving || !ready) return undefined
    halt()
    if (project.id === GUIDE) return say('示例里不能录，新建一个项目再试')
    return start('手动').catch(tell)
  }
  const hold = () => { rec.session.pause(); holdSound(rec.session.paused); setRec({ ...rec }) }
  // 没录完、没存好的时候不离开这一集
  const held = () => { if (rec) say('先停止录制'); else if (saving) say('录制还没存好'); return rec || saving }
  const go = next => { if (rec) return say('先停止录制'); if (run) { setSceneId(live.current.scene.id) } halt(); if (next === 'script') { set(live.current.scene) } choose(null); setFraming(null); setMode(next); return undefined }
  const hand = s => { halt(); setSceneId(s.id); setPicked(null); setSide('desk'); setMode('shoot') }

  useEffect(() => { remote.episode = { busy: Boolean(rec || saving), go: next => { halt(); setPure(false); setPicked(null); setMode(next) }, side: setSide } })
  useEffect(() => () => { remote.episode = null }, [])

  // AI 能对这一集做的事
  const idle = useRef(0), told = useRef([])
  const visit = () => {
    if (live.current.guest?.taken) throw Error('用户接管了操作，先停下来问问')
    if (tape.current && tape.current.by !== AI) throw Error('用户正在录制，等录完再来')
    setMode('shoot'); setPure(false); setGuest(old => old ?? {})
    clearTimeout(idle.current)
    const rest = () => { if (tape.current) idle.current = setTimeout(rest, 20000); else setGuest(null) }
    idle.current = setTimeout(rest, 20000)
  }
  const find = want => {
    const list = live.current.episode.scenes, s = want ? list.find(o => o.id === want) : live.current.scene
    if (!s) throw Error('没有这一场')
    return s
  }
  const lack = (scenes, from = 0) => { const cannot_play = scenes.flatMap(s => s.lines.slice(from).filter(missing).map(write)); return cannot_play.length ? { cannot_play } : {} }
  const can = {
    screen: () => ({ scene: live.current.scene.name, recording: Boolean(tape.current), desktop: stage().describe(), still: stage().still() }),
    open({ scene: want }) {
      visit()
      if (tape.current) throw Error('正在录制，先停止')
      const s = find(want)
      halt(); setScene(s); set(s); told.current = []
      stage().actor(AI)
      return { scene: s.name, lines: s.lines.map(write) }
    },
    async perform({ lines, write: save }) {
      visit()
      const s = live.current.scene, made = []
      for (const text of lines) { const l = read(text, [...s.lines, ...told.current, ...made]); if (missing(l)) throw Error(l.do === 'free' ? `认不出「${text}」，换成登记过的写法` : `「${text}」要用的应用这个项目没有选用`); made.push(newLine(l)) }
      if (save) change(e => ({ ...e, scenes: e.scenes.map(o => o.id === s.id ? { ...o, lines: [...o.lines, ...made] } : o) }))
      told.current.push(...made)
      const ok = await play(made, { who: AI, keep: true })
      if (!ok) throw Error('用户停下了这次操作')
      return { done: made.length, desktop: stage().describe() }
    },
    async play({ scene: want, from = 0 }) {
      visit()
      const scenes = want === 'all' ? live.current.episode.scenes.filter(s => s.lines.length) : [find(want)]
      if (!scenes.length || !scenes[0].lines.length) throw Error('还没有剧本')
      if (from) {
        const ok = await play(scenes[0].lines, { who: AI, keep: true, at: from })
        if (ok === false) throw Error('用户停下了这次操作')
        return { done: true, ...lack(scenes, from) }
      }
      if (tape.current) throw Error('正在录制，先停止')
      halt(); chain.current = scenes.length > 1 ? 1 : null
      setScene(scenes[0]); set(scenes[0]); stage().actor(AI)
      const ok = await roll(scenes, { who: AI }, true)
      if (ok === false) throw Error('用户停下了这次操作')
      return { done: true, ...lack(scenes) }
    },
    async start() { visit(); if (tape.current) throw Error('已经在录了'); stage().actor(AI); await start(AI); return { recording: true } },
    async stop() { visit(); if (!tape.current) throw Error('没有在录'); const t = await finish(); if (!t) throw Error('没有录到内容'); return { take: t.id, scene: t.scene, seconds: t.frames / 30 } },
    async export({ scene: want, quality }) { if (tape.current) throw Error('正在录制，先停止'); const { saved, loud } = await send(!want, true, want ? find(want) : undefined, quality ?? undefined); return { file: saved, ...loud } },
  }
  const abilities = useRef(can)
  abilities.current = can
  const standing = useRef(false)
  standing.current = ready
  useEffect(() => seat({ key: address, ready: () => standing.current, busy: () => Boolean(tape.current), can: new Proxy({}, { get: (_, op) => abilities.current[op], getOwnPropertyDescriptor: (_, op) => Object.getOwnPropertyDescriptor(abilities.current, op) }) }), [address])
  const takeOver = () => { const at = chain.current; halt(); chain.current = at; clearTimeout(idle.current); setGuest({ taken: true }); say(rec ? '录制还在继续，现在由你操作' : '现在由你操作') }
  // 新的一场接着上一场的外部条件；第一场从故事那一年开始
  const blank = () => { const last = live.current.episode.scenes.at(-1); return { ...newScene('未命名', last?.world ? { ...last.world, pages: {} } : { clock: `${project.year}-07-18T20:00` }), open: last?.open ?? system.open.filter(a => words.apps.includes(a)) } }

  // 试演：从任意一场、任意一句开始，能停住再接着演
  const rehearse = (s, line, { only = false, alone = only } = {}) => {
    if (!ready || !s.lines.length) return
    const list = live.current.episode.scenes, at = line ? Math.max(0, s.lines.findIndex(l => l.id === line.id)) : 0
    halt(); setQ('')
    roll(alone ? [s] : list.slice(list.indexOf(s)).filter(o => o.lines.length), { at, ...(only && { to: at + 1 }) }).then(ok => { if (ok) setOpened(old => new Set(old).add(live.current.scene.id)) }, tell)
  }
  const pause = on => {
    const { run: now } = live.current
    if (!now || now.since === undefined || tape.current) return
    const next = typeof on === 'boolean' ? on : !now.paused
    if (next === Boolean(now.paused)) return
    stage().pause(next); holdSound(next); stopped.current = next; setRun(old => old && { ...old, paused: next })
  }
  const quit = () => { setOpened(old => new Set(old).add(live.current.scene.id)); halt(); set(live.current.scene) }
  /** 删掉一句。演到一半删的就停下，画面留在原来那句；删的正是这句，就到下一句 */
  const drop = (s, l) => {
    const { run: now, picked: on } = live.current, at = s.lines.findIndex(o => o.id === l.id), here = now ? now.line : on, next = s.lines[at + 1] ?? s.lines[at - 1]
    if (now) quit()
    change(e => ({ ...e, scenes: e.scenes.map(o => o.id === s.id ? { ...o, lines: o.lines.filter(x => x.id !== l.id) } : o) }))
    onHover(null); setPicked(here === l.id ? next?.id ?? null : here ?? null); removed('已删除这一句')
  }
  /** 开始改一句：正在演就停住，正在快进就不走了，免得打字时焦点被带进设备里 */
  const edit = lineId => { const { run: now } = live.current; if (lineId) { if (now && now.since === undefined) quit(); else if (now) pause(true); else if (settling.current) { settling.current = 0; halt() } } setEditing(lineId) }
  /** 改好一句。演到一半改的，停在这一句开演之前 */
  const revise = (s, next) => {
    const busy = Boolean(live.current.run)
    if (busy) quit()
    change(e => ({ ...e, scenes: e.scenes.map(o => o.id === s.id ? { ...o, lines: o.lines.map(l => l.id === next.id ? next : l) } : o) }))
    if (busy) { setSceneId(s.id); setPicked(next.id) }
  }
  /** 选中一句。reveal 时翻到它那里 */
  const pick = (s, l, reveal) => {
    if (live.current.run) return
    setSceneId(s.id); setPicked(old => l && (reveal || old !== l.id) ? l.id : null)
    if (!reveal) return
    setQ(''); setOpened(old => new Set(old).add(s.id))
    setTimeout(() => document.querySelector(`[data-line="${l.id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60)
  }
  // 选中一句，画面走到它开演之前
  useEffect(() => {
    if (!ready || editing || (mode === 'script' ? !picked : true)) return undefined
    const wait = setTimeout(async () => {
      const { scene: s, run: now } = live.current, at = s.lines.findIndex(l => l.id === picked), it = stage()
      if (now || at < 0 || !it) return
      const mine = ++order.current, inside = document.activeElement === frame.current
      settling.current = mine
      it.reset(s); it.actor('')
      try { await catchUp(it, s.lines, at, mine) } catch { /* 前面有演不了的，停在那里 */ }
      if (settling.current === mine) settling.current = 0
      // 快进时的打字会把焦点带进设备里，还回来，快捷键才接着能用
      if (!inside && document.activeElement === frame.current) frame.current.blur()
      if (mine === order.current) { human(); setSettled(n => n + 1) }
    }, 260)
    return () => clearTimeout(wait)
  }, [picked, ready, mode, Boolean(editing)])
  // 批注直接写在正在演的、指着的、选中的那一句上
  notes.aim.current = !['script', 'post'].includes(mode) || pure ? null : () => {
    const { run: now, hover: over, picked: on, episode: e } = live.current, line = now?.line ?? over?.id ?? on, s = e.scenes.find(o => o.lines.some(l => l.id === line))
    if (!s) return null
    pause(true)
    const el = document.querySelector(`[data-line="${line}"] .sc-body`) ?? document.querySelector(`[data-seg="${line}"]`)
    return el && { at: { kind: 'line', ep: id, scene: s.id, line }, rect: el.getBoundingClientRect() }
  }
  useEffect(() => () => { notes.aim.current = null }, [])
  useEffect(() => { if (notes.on) pause(true) }, [notes.on])

  // 从批注列表点过来：换到那一场、那一条录制
  useEffect(() => {
    const n = notes.list.find(o => o.id === notes.focus)
    if (n?.at.ep !== id || !n.at.scene || tape.current) return
    halt(); setSceneId(n.at.scene); setQ(''); setOpened(old => new Set(old).add(n.at.scene)); setMode(n.at.take ? 'post' : 'script')
  }, [notes.focus])
  const keys = useRef({}), tabbed = useRef(false)
  keys.current = { mode, pure, undo, redo, pause, toggle, drop: dropPost, busy: Boolean(run), start: () => { const { picked: on, scene: s } = live.current, l = s.lines.find(o => o.id === on); rehearse(s, l, { alone: !l }) } }
  useEffect(() => {
    const full = event => { if (event.key === 'F8') { event.preventDefault(); setPure(on => !on) } if (event.key === 'Escape' && keys.current.pure && event.isTrusted) setPure(false) }
    const key = event => {
      full(event)
      if (event.key === 'Tab') tabbed.current = true
      const now = keys.current, mod = event.metaKey || event.ctrlKey
      if (event.target.closest?.('input, textarea, [contenteditable], [role="menu"], [role="listbox"]') || document.querySelector('.modal, .hp-layer, .nt-edit')) return
      if (mod) { if (event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) now.redo(); else now.undo() } return }
      if (event.altKey) return
      if (now.mode === 'post' && !(tabbed.current && event.target !== document.body)) {
        const act = { Space: () => !event.repeat && now.toggle(), ArrowLeft: () => Timeline.actions.step(-1), KeyA: () => Timeline.actions.step(-1), ArrowRight: () => Timeline.actions.step(1), KeyD: () => Timeline.actions.step(1), KeyX: now.drop, Backspace: now.drop, Delete: now.drop, Minus: () => Timeline.actions.zoom(1 / 1.5), Equal: () => Timeline.actions.zoom(1.5), Digit0: () => Timeline.actions.whole() }[event.code]
        if (act) { event.preventDefault(); document.activeElement?.blur?.(); act(); return }
      }
      if (event.code === 'KeyF') { event.preventDefault(); setPure(on => !on) }
      // 用鼠标点过按钮以后，空格仍归播放；用 Tab 走到的按钮保留自己的空格
      if (event.code === 'Space' && now.mode === 'script' && !(tabbed.current && event.target !== document.body)) { event.preventDefault(); document.activeElement?.blur?.(); if (event.repeat) return; if (now.busy) now.pause(); else if (!live.current.run) now.start() }
    }
    const point = () => { tabbed.current = false }
    // 照剧本演的时候焦点可能跟着打字进了设备里，按键仍然归工作台
    const passed = event => {
      if (!event.isTrusted) return
      full(event)
      if (!(keys.current.busy || settling.current) || event.key === 'F8') return
      event.preventDefault(); event.stopImmediatePropagation()
      const { key, code, metaKey, ctrlKey, altKey, shiftKey, repeat } = event
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, metaKey, ctrlKey, altKey, shiftKey, repeat, bubbles: true, cancelable: true }))
    }
    const inner = frame.current?.contentWindow
    addEventListener('keydown', key); addEventListener('pointerdown', point, true); inner?.addEventListener('keydown', passed, true)
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', point, true); inner?.removeEventListener('keydown', passed, true) }
  }, [ready])

  // 舞台只挂一次，换模式时把它挪到新的空位里
  const [W, H] = win, sheet = Math.max(520, W * .42), free = pure ? [0, 0, W, H] : mode === 'script' ? [sheet + 20, 72, W - 24, H - 186] : mode === 'shoot' ? [340, 72, W - 24, H - 84] : [24, 68, W - 316, H - 272]
  const fit = (cw, ch, whole) => {
    const space = [free[2] - free[0], free[3] - free[1]], k = whole ? 1 : Math.min(space[0] / cw, space[1] / ch)
    return { width: cw, height: ch, transform: `translate(${free[0] + Math.max(0, space[0] - cw * k) / 2}px, ${free[1] + (mode === 'script' && !pure ? 0 : Math.max(0, space[1] - ch * k) / 2)}px) scale(${k})`, '--k': k }
  }
  const near = lens ? `scale(${lens.z}) translate(${-Math.max(0, Math.min(w - w / lens.z, lens.x - w / lens.z / 2))}px, ${-Math.max(0, Math.min(h - h / lens.z, lens.y - h / lens.z / 2))}px)` : undefined
  const box = fit(w, h, raw && mode === 'shoot' && !pure), wide = free[2] - free[0]
  const below = { left: free[0], width: wide, top: mode === 'script' ? free[1] + h * box['--k'] + 20 : undefined }
  const shown = !run && !notes.on && mode === 'script' && scene.lines.find(l => l.id === (hover?.id ?? picked) && played(l))
  const pickScene = sid => { if (rec) return say('先停止录制'); halt(); setSceneId(sid); setPicked(null); return undefined }
  const clock = () => stage()?.now() ?? 0, here = episode.scenes.indexOf(scene)
  const addScene = () => { const s = blank(); change(e => ({ ...e, scenes: [...e.scenes, s] })); setPicked(null); setSceneId(s.id); return s }
  const poster = take && media(address, take, 'cover.jpg')
  if (run?.line) last.current = run.line
  // 导出：剧本变过就先在后台照着录一遍，再把缩放和音效铺上去
  const send = async (whole, save, s = scene, quality = project.quality) => {
    if (project.id === GUIDE) return say('示例里不能导出，新建一个项目再试')
    if (exporting) throw Error('正在导出，等它做完')
    const now = live.current.episode
    return film_({ project, episode: now, line, scene: whole ? undefined : s.id, quality, save, name: whole ? now.name : `${now.name} ${s.name}`, flush: tools.flush,
      post: now.post ?? { shots: system.touch ? [] : autoZoom(line), effects: [], pulse: true } })
  }
  const out = (whole, save) => send(whole, save).catch(tell), empty = line.all ? '' : '还没有剧本', blank_ = scene.lines.length || handOf(scene) ? '' : '这一场还没有剧本'
  const waiting = mode === 'post' && handOf(scene) && handOf(scene).state !== 'ready' ? handOf(scene) : null

  return <div className="sd-studio" data-mode={mode} data-pure={pure || undefined} data-rec={rec ? '' : undefined}>
    <div className="project-bar">
      <div className="bar-group">
        <button type="button" className="bar-item bar-icon" aria-label={`返回 ${project.name}`} onClick={() => { if (held()) return undefined; return back() }}><CaretLeft size={18} /></button>
        <SelectMenu label="分集" variant="crumb" value={id} options={series.map((e, i) => ({ value: e.id, label: e.name, marker: <em className="tabular-nums sd-nth">{i + 1}</em> }))} onChange={next => { if (held()) return undefined; return open(next) }} onRename={(eid, name) => tools.change(eid, e => ({ ...e, name }))} renameLabel="重命名" renameFieldLabel="分集名" saveLabel="保存" actions={[{ label: '新建分集', icon: Plus, onSelect: () => { if (held()) return undefined; return add() } }]} />
      </div>
      {mode === 'shoot' ? <div className="bar-group sd-modes pt-hand" role="status"><span>手动录第 {here + 1} 场　<b>{scene.name}</b></span><button type="button" className="bar-item bar-icon" aria-label="不录了，回剧本" onClick={() => go('script')}><X size={18} /></button></div>
        : <div className="bar-group sd-modes"><Segments label="工作" value={mode} onChange={go} options={[{ value: 'script', label: '剧本' }, { value: 'post', label: '后期' }]} /></div>}
      {notes.on ? <NoteBar className="bar-group sd-right" /> : <div className="bar-group sd-right">
        {!rec && <CopyNotes />}
        {<button type="button" className="bar-item bar-icon" aria-label={sound ? '关掉声音' : '打开声音'} onClick={() => { stage()?.mute(sound); setSound(on => !on) }}>{sound ? <SpeakerHigh size={18} /> : <SpeakerSlash size={18} />}</button>}
        <button type="button" className="bar-item bar-icon" aria-label="只看画面" data-shortcut="F" onClick={() => setPure(true)}><Expand size={18} /></button>
        <Tools help={() => { if (rec) return say('先停止录制'); halt(); return help() }} settings={settings} className="bar-item bar-icon" />
        {mode === 'post' && (exporting ? <button type="button" className="sd-primary sd-export tabular-nums" aria-label={exporting.stop ? '停止导出' : undefined} data-hint={exporting.stop ? '点一下停止导出' : undefined} disabled={!exporting.stop} onClick={exporting.stop}>{exporting.text}</button>
          : <span data-help="export"><MoreMenu label="导出" text="导出" icon={DownloadSimple} className="sd-primary sd-export" items={[{ label: '下载整集', icon: DownloadSimple, off: empty, run: () => out(true, false) }, { label: '下载这一场', icon: DownloadSimple, off: blank_, run: () => out(false, false) }, '-', { label: '整集存到项目', icon: FolderSimple, off: empty, run: () => out(true, true) }, { label: '这一场存到项目', icon: FolderSimple, off: blank_, run: () => out(false, true) }, '-', { heading: '清晰度' }, ...Object.entries(QUALITY).map(([q, label]) => { const z = scaleOf(sized.current, q); return { label, note: `${Math.round(w * z)}×${Math.round(h * z)}`, on: (project.quality ?? 'high') === q, run: () => tools.set({ quality: q }) } })]} /></span>)}
      </div>}
    </div>

    <div className="sd-stage" style={box}>
      <iframe key={device} ref={frame} title={system.name} src={`/stage.html?system=${system.id}`} allow="autoplay" style={{ pointerEvents: run ? 'none' : undefined, transform: mode === 'post' ? undefined : near }} />
      <iframe ref={veil} className="pt-veil" title="" aria-hidden="true" tabIndex={-1} />
      <video ref={film} className="pt-film" width={w} height={h} playsInline preload="auto" aria-hidden="true" />
      {mode === 'post' && <svg className="sd-point" width={w} height={h} aria-hidden="true"><circle ref={ring} data-touch={system.touch ? '' : undefined} opacity="0" /><path ref={arrow} style={{ visibility: 'hidden' }} d="M0 0V17L4.5 13 8.5 21 12 19 8 11H14z" /></svg>}
      {waiting && <p className="pt-wait" role="status">{waiting.state === 'failed' ? `这条没有合成好：${waiting.error}` : '正在合成刚录的画面'}</p>}
      {mode === 'post' && framing && <Framer cut={{ framing, setFraming, source: { width: w, height: h } }} />}
      {shown && <Blocking key={settled} stage={stage()} line={shown} before={scene.lines.slice(0, scene.lines.indexOf(shown))} touch={system.touch} size={[w, h]} />}
      {!ready && <span className="sd-boot" style={poster && { background: `center / cover url("${poster}")` }}>{!poster && `正在启动${system.name}`}</span>}
      {ready && !framing && <Marks at={{ kind: 'desk', ep: id, scene: scene.id, line: run?.line ?? picked ?? last.current }} size={[w, h]} frame={frame.current} direct={Boolean(run?.paused)} onStart={() => { if (mode !== 'shoot') pause(true); else halt() }} />}
    </div>
    {mode === 'post' && !pure && <>
      <Side sound={{ project, episode, stage: ready ? stage() : null, idle: ready && !exporting && !(run && !run.paused), moving: Boolean(run && !run.paused), say }} post={post} line={line} pick={sel} setPick={choose} put={put} drop={dropPost} onFrame={frameUp} onWait={stretch} onLine={retouch} onToggle={toggle} onScript={o => { leave(); live.current.run = null; choose(null); setMode('script'); pick(o.s, o.l, true) }} />
      {framing && <div className="sd-under" style={{ left: free[0], width: wide, top: free[3] - 52 }}><FrameBar cut={{ framing, setFraming, keep: frameKeep }} /></div>}
      <Timeline episode={episode} line={line} shots={shots} sounds={sounds} time={time_} run={run} ready={ready} pick={sel} setPick={choosePost} here={goal.current ? line.at(goal.current.x).s.id : run?.scene ?? scene.id} room={W - 24 - 26 - 44} put={put} undo={undo} redo={redo} can={{ undo: past.current.length > 0, redo: future.current.length > 0 }} onSeek={seek} onScrub={scrub} onPlay={(s, l) => { choose(null); cue(l ? line.by[l.id].a : line.scenes.find(o => o.s.id === s.id).a, true) }} onToggle={toggle} onOrder={(next, keep) => { change(e => ({ ...e, scenes: next.map(s => e.scenes.find(o => o.id === s.id)) }), keep) }} onWait={stretch} bind={show} say={say} touch={Boolean(system.touch)} />
    </>}

    {mode === 'script' && ready && !used && !run && !shown && !notes.on && <p className="st-live" style={{ left: free[0] + wide / 2, top: free[1] + h * box['--k'] * .7 }}>这台{system.touch ? '手机' : '电脑'}能直接操作，点点看</p>}
    {mode === 'script' && <>{episode.scenes.length > 0 ? <div className="sd-sheet sc-sheet" style={{ width: sheet }}><Script year={project.year} episode={episode} scene={scene} run={run} picked={picked} hover={hover} fresh={fresh} over={over} opened={opened} setOpened={setOpened} q={q} setQ={next => { if (next && run) halt(); setQ(next) }} onScene={pickScene} onPick={pick} onHover={onHover} onPlay={(s, l, only) => rehearse(s, l, { only })} onPause={() => pause()} onDrop={drop} editing={editing} onEdit={edit} onSave={revise} change={change} removed={removed} onAddScene={addScene} onHand={hand} onUnhand={(s, take) => change(e => ({ ...e, scenes: e.scenes.map(o => o.id === s.id ? { ...o, manual: take } : o) }))} /></div>
        : <div className="sd-sheet st-first" style={{ width: sheet }}><h2>这一集讲什么</h2><Field value={episode.about ?? ''} label="这一集讲什么" placeholder="朋友深夜发来一个链接" onSave={about => tools.change(id, e => ({ ...e, about }))} />
          <div><button type="button" className="sd-primary" data-hint="让 Agent 按大纲写出场次" onClick={() => { const now = live.current.episode; notes.give(prompts.scenes(project, now)) }}><Copy size={16} />复制提示词</button><button type="button" className="toolbar-button sd-add-scene" onClick={() => { const s = blank(); change(e => ({ ...e, scenes: [s] })); setSceneId(s.id); setOpened(new Set([s.id])) }}><Plus size={16} />自己写</button></div></div>}
      {episode.scenes.length > 0 && <div className="sd-under st-under" style={{ ...below, top: free[1] + h * box['--k'] + 14 }}><div style={{ width: Math.min(wide, Math.max(560, w * box['--k'])) }}><Strip episode={episode} scene={scene} run={run} picked={picked} hover={hover} clock={clock} change={change} onOver={setOver} onHover={onHover} onNote={notes.write} onPlay={(s, l) => rehearse(s, l)}
        onScene={sid => { const s = episode.scenes.find(o => o.id === sid); if (run) return rehearse(s); setQ(''); setOpened(old => new Set(old).add(sid)); return pickScene(sid) }} onLine={(s, l) => run ? rehearse(s, l) : pick(s, l, true)} /></div></div>}
      {episode.scenes.length > 0 && <div className="sd-under" style={{ ...below, top: free[1] + h * box['--k'] + 104 }}><FilterToolbar label="播放"><span className="st-play" data-help="play">
        {run ? <>
          <button type="button" className="toolbar-button" data-highlight-row="" data-shortcut="空格" data-hint={run.paused ? '继续' : '暂停'} onClick={() => pause()}>{run.paused ? <Play size={16} weight="fill" /> : <Pause size={16} />}{run.paused ? '继续' : '暂停'}</button>
          <button type="button" className="toolbar-button" data-highlight-row="" onClick={quit}><Stop size={16} weight="fill" />停止</button>
          <Clock run={run} scenes={episode.scenes} clock={clock} />
        </> : <>
          <button type="button" className="toolbar-button" data-highlight-row="" disabled={!scene.lines.length || !ready} onClick={() => rehearse(scene, null, { alone: true })}><Play size={16} weight="fill" />播放这一场</button>
          {here < episode.scenes.length - 1 && <button type="button" className="toolbar-button" data-highlight-row="" disabled={!ready || !scene.lines.length} onClick={() => rehearse(scene)}><Play size={16} weight="fill" />{here ? '从这场播到最后' : '播放整集'}</button>}
        <button type="button" className="toolbar-button" data-highlight-row="" onClick={() => { order.current++; setPicked(null); set(scene) }}><ArrowClockwise size={16} />回到开场</button>
        </>}</span>
      </FilterToolbar></div>}</>}

    {mode === 'shoot' && <><aside className="canvas-panel sd-left" aria-label="手动录">
      <div className="sd-left-head" data-help="side"><Segments fold label="面板" value={side} onChange={setSide} options={[{ value: 'script', label: '剧本' }, { value: 'desk', label: '场控' }]} /></div>
      <div className="sd-scroll">{side === 'script' ? <Cues episode={episode} scene={scene} run={run} onScene={pickScene} onRun={l => { if (l.do === 'sfx') { hush(); playEffect(l.fx, l.vol).catch(tell) } else play([l], { keep: true }).catch(tell) }} /> : <Desk stage={ready ? stage() : null} say={say} settings={settings} />}</div></aside>
      <div className="sd-under sd-recbar" style={below}><FilterToolbar label="录制">
        {<button type="button" className="toolbar-button sd-rec" data-help="rec" data-highlight-row="" data-live={rec ? '' : undefined} disabled={(saving && !stuck) || !ready} aria-label={rec ? '停止录制' : undefined} onClick={stuck ?? record}><i aria-hidden="true" />{rec ? <span className="tabular-nums">{String(Math.floor(time / 60)).padStart(2, '0')}:{String(Math.floor(time % 60)).padStart(2, '0')}</span> : stuck ? '重试保存' : saving ? '保存中' : '录制'}</button>}
        {rec && <button type="button" className="toolbar-button" data-highlight-row="" onClick={hold}>{rec.session.paused ? <Play size={16} weight="fill" /> : <Pause size={16} />}{rec.session.paused ? '继续' : '暂停'}</button>}
        {!rec && <span data-help="size"><MoreMenu label="画面" text="画面" icon={Desktop} size={16} className="toolbar-button" placement="up" items={[{ label: raw ? '适应窗口' : '原始大小', icon: Expand, run: () => setRaw(on => !on) }, { label: '回到开场', icon: ArrowClockwise, run: () => { halt(); set(scene) } }, { label: '关机或开机', icon: Desktop, run: () => stage()?.power() }]} /></span>}
        {!rec && <NoteTool />}
      </FilterToolbar></div>
      {guest && <div className="agent-capsule sd-capsule" style={{ left: free[0] + wide / 2 }}><LightLap active={!guest.taken} /><div className="agent-capsule-row"><span className="agent-capsule-head"><span className="agent-capsule-mark" data-breath={guest.taken ? undefined : ''}><Agent size={14} /></span><span className="agent-capsule-say" role="status"><span className="agent-capsule-name">AI</span>{guest.taken ? <span className="agent-capsule-words"><span className="agent-capsule-line">已停下，由你操作</span></span> : <span className="sheen agent-capsule-words"><span className="agent-capsule-line">{run?.text ?? '在想下一步'}</span></span>}</span>{run && <span className="agent-capsule-step tabular-nums">{run.step}/{run.of}</span>}</span>
        <button type="button" className="agent-capsule-place focus-ring" onClick={guest.taken ? () => setGuest(rec ? {} : null) : takeOver}>{guest.taken ? '交还' : '接管'}</button></div></div>}
    </>}

  </div>
}
const withPick = (e, info) => ({ ...e, out: undefined, scenes: e.scenes.map(s => s.id !== info.scene ? s : { ...s, pick: s.pick ?? info.id, takes: s.takes.some(t => t.id === info.id) ? s.takes : [info, ...s.takes] }) })
