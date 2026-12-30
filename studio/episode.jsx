// 一集的工作台：写剧本、拍、剪。三种操作方式（手动、照剧本、AI）最后都一句一句交给舞台去演。
import { useCallback, useEffect, useRef, useState } from 'react'
import { chosen, systems } from '../src/systems/index.js'
import { seat } from './agent'
import { get, media } from './api'
import { GUIDE, newLine, newScene } from './store'
import { exportFilm, upload } from './take'
import { useLang } from './lang'
import { Desk } from './desk'
import { Deck, Film, FrameBar, Inspector, useCut } from './film'
import { Marks, NoteBar, NoteButton, prompts, useNotes } from './notes'
import { Field, Tools } from './parts'
import { remote } from './remote'
import { Agent, ArrowClockwise, CaretLeft, Check, CheckCircle, Copy, Desktop, DownloadSimple, Expand, FilterToolbar, FolderSimple, HighlightGroup, LightLap, MagicWand, MoreMenu, Pause, Play, Plus, Segments, SelectMenu, SpeakerHigh, SpeakerSlash, Stop, Trash } from './kit'
import { Script, Strip } from './script'

const DRIVERS = { manual: '手动', script: '照剧本', ai: 'AI' }, NONE = { id: '', name: '', open: [], lines: [], takes: [], pick: null }
const when = at => at.slice(5, 16).replace('T', ' ')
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

export function Episode({ episode, project, tools, open: go2, add, say, theme, help, settings, setPlace, exporting, setExporting }) {
  const words = useLang(), { read, short, write } = words, system = systems[project.system], SIZES = system.sizes, address = project.id + '/' + episode.id
  const { id } = episode, series = project.episodes, open = next => go2(project.id, next), back = () => go2(project.id)
  const notes = useNotes(), { fresh, setFresh } = notes, [over, setOver] = useState('')
  const [land] = useState(() => remote.land), [mode, setMode] = useState(land ? 'cut' : 'script'), [sceneId, setSceneId] = useState(() => land?.scene ?? (episode.scenes.find(s => project.id === GUIDE ? !s.world.off : !s.pick && s.lines.length) ?? episode.scenes[0])?.id ?? ''), [takeId, setTake] = useState(land?.take ?? null)
  const [hover, onHover] = useState(null), [picked, setPicked] = useState(null), [run, setRun] = useState(null), [side, setSide] = useState('script')
  const [driver, setDriver] = useState('manual'), [span, setSpan] = useState('scene'), [task, setTask] = useState(''), [rec, setRec] = useState(null), [time, setTime] = useState(0), [saving, setSaving] = useState(false), [stuck, setStuck] = useState(null)
  const [size, setSize] = useState(0), [pure, setPure] = useState(false), [raw, setRaw] = useState(false), [sound, setSound] = useState(true), [ready, setReady] = useState(false), [win, setWin] = useState([innerWidth, innerHeight]), [guest, setGuest] = useState(null)
  const last = useRef(null), frame = useRef(null), order = useRef(0), chain = useRef(null), resume = useRef(null), past = useRef([])
  const scene = episode.scenes.find(s => s.id === sceneId) ?? episode.scenes[0] ?? NONE, { w, h } = SIZES[size]
  const take = scene.takes.find(t => t.id === takeId) ?? scene.takes.find(t => t.id === scene.pick) ?? scene.takes[0]
  // 演和录是异步的，随时要拿到最新的一份
  const live = useRef({}), tape = useRef(null)
  Object.assign(live.current, { episode, mode, guest })
  if (!chain.current) live.current.scene = scene
  const stage = () => frame.current?.contentWindow?.stage
  const setScene = s => { live.current.scene = s; setSceneId(s.id) }

  const change = useCallback(next => { past.current = [...past.current.slice(-60), live.current.episode.scenes]; setFresh(null); tools.change(id, next) }, [id, tools, setFresh])
  const undo = useCallback(() => {
    const old = past.current.pop()
    if (old) tools.change(id, e => ({ ...e, scenes: old.map(s => { const same = e.scenes.find(o => o.id === s.id); return same ? { ...s, takes: same.takes, pick: same.pick } : s }) }))
  }, [id, tools])
  const removed = text => say({ text, action: '撤销', onAction: undo, duration: 6000 })

  useEffect(() => { remote.land = null }, [])
  useEffect(() => { document.title = `${episode.name} - ${project.name}` }, [episode.name, project.name])
  useEffect(() => { setPlace(mode) }, [mode, setPlace])
  useEffect(() => { const fit = () => setWin([innerWidth, innerHeight]); addEventListener('resize', fit); return () => removeEventListener('resize', fit) }, [])
  // 舞台换了系统或应用会重新打开，装好这个项目的设备才算好
  const kitted = useRef(), device = project.system + chosen(project.system, project.apps)
  kitted.current = { apps: project.apps, people: project.characters }
  useEffect(() => {
    setReady(false)
    const on = async () => { const it = stage(); try { await it.load(kitted.current); it.size(SIZES[size].w, SIZES[size].h); it.mute(!sound); if (stage() === it) setReady(true) } catch (error) { say('这台设备没打开：' + error.message) } }
    if (stage()?.system === system.id) on()
    addEventListener('stage-ready', on); return () => removeEventListener('stage-ready', on)
  }, [device])
  useEffect(() => { if (ready) stage().cast(project.characters) }, [ready, project.characters])
  useEffect(() => { if (ready) stage().theme(theme) }, [ready, theme])
  const human = useCallback(() => stage()?.actor(null), [])
  const set = useCallback(s => { stage()?.reset(s); human() }, [human])
  useEffect(() => { if (ready && !chain.current && !tape.current) set(live.current.scene) }, [ready, sceneId, set])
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

  const halt = useCallback(() => { order.current++; chain.current = null; resume.current?.(false); resume.current = null; stage()?.stop(); human(); setRun(null) }, [human])
  useEffect(() => halt, [halt])
  /** 一句一句演。返回 true 演完，false 被停下；遇到演不了的句子报错。 */
  const play = useCallback(async (lines, { who = '', keep = false, scene: s = live.current.scene, at: first = 0 } = {}) => {
    const mine = ++order.current, it = stage()
    if (!it) return false
    setPicked(null); onHover(null)
    if (!keep) { if (chain.current > 1) it.enter(s); else it.reset(s) }
    for (let at = first; at < lines.length; at++) {
      const l = lines[at]
      if (mine !== order.current) return false
      it.actor(who)
      setRun({ scene: s.id, line: l.id, at: keep ? -1 : at, who, step: at + 1, of: lines.length, text: short(l), yours: l.do === 'free' })
      tape.current?.lines.push({ at: Math.floor(tape.current.session.seconds() * 30), text: short(l) })
      if (l.do === 'free') {
        // 自由演没有固定动作：AI 自己接着做，照剧本时停下来等人演完
        if (who) { setRun(null); return at }
        human()
        if (!await new Promise(done => { resume.current = done })) return false
        continue
      }
      try { if (!await it.perform(l, lines[at + 1])) return false } catch (error) {
        if (mine === order.current) { chain.current = null; setRun(null); human() }
        throw Error(`「${short(l)}」演不了：${error.message}`)
      }
    }
    if (mine !== order.current) return false
    setRun(null); human()
    return true
  }, [human])
  const tell = error => say(error.message)

  // 录到的内容按场切开存。连拍和一场一场拍，剪辑里看到的是同一种录制
  const roll = async (scenes, options, fresh) => {
    // 演整集时，下一场每次都从最新的顺序里取：边演边拖，接下来就按新的顺序演
    const whole = scenes.length > 1, seen = new Set()
    for (let i = 0, s = scenes[0]; s; i++) {
      chain.current = whole ? i + 1 : null
      if (i && tape.current) cut()
      setScene(s)
      // 开录前已经回到开场了，不再来一遍
      const ok = await play(s.lines, { ...options, scene: s, keep: fresh && !i })
      if (ok !== true) return ok
      seen.add(s.id)
      const now = live.current.episode.scenes
      s = whole ? now.slice(now.findIndex(o => o.id === s.id) + 1).find(o => o.lines.length && !seen.has(o.id)) : null
    }
    chain.current = null
    return true
  }
  const cut = () => { const now = tape.current; now.parts.push({ scene: live.current.scene.id, lines: now.lines, pack: now.session.cut() }); now.lines = [] }
  const start = async by => {
    const session = await stage().record(() => finish().then(made => made?.length && say('录满 5 分钟，已自动停止'), tell))
    tape.current = { session, by, parts: [], lines: [] }
    setTime(0); setRec(tape.current)
  }
  const finish = async () => {
    const now = tape.current
    if (!now) return null
    tape.current = null
    now.parts.push({ scene: live.current.scene.id, lines: now.lines, pack: stage().stopRecord() })
    halt(); setRec(null); setSaving(true); setGuest(old => old && { ...old, taken: false })
    try {
      const made = []
      for (const part of now.parts) { const film = await part.pack; if (film) made.push(await keep(part.scene, now.by, film, part.lines)) }
      if (!made.length) { say('没有录到内容'); return made }
      const first = live.current.episode.scenes.find(s => s.id === made[0].scene)
      if (first) setScene(first)
      setTake(made[0].id); setMode('cut'); say(made.length > 1 ? `已录好，按场切成 ${made.length} 条` : '已录好，放进了这一场')
      return made
    } finally { setSaving(false) }
  }
  // 没存进去的录制留在手里，录制按钮变成「重试保存」
  const keep = async (sceneId, by, film, lines) => {
    for (;;) {
      try { await tools.flush(); const info = await upload(project.id, id, sceneId, by, film, lines); tools.swap(id, e => withPick(e, info)); return info } catch (error) {
        say({ text: `录制还没存进项目：${error.message}`, duration: 8000 })
        await new Promise(again => setStuck(() => again)); setStuck(null)
      }
    }
  }
  const rolling = span === 'all' ? episode.scenes : [scene], follow = episode.scenes[episode.scenes.indexOf(scene) + 1]
  const record = async () => {
    if (rec) return finish().catch(tell)
    if (saving || !ready) return undefined
    const scenes = rolling.filter(s => s.lines.length)
    if (driver === 'script' && !scenes.length) return say(span === 'all' ? '这一集还没有剧本' : '这一场还没有剧本')
    halt()
    try {
      const first = driver === 'script' ? scenes[0] : rolling[0]
      if (driver === 'script' || span === 'all') { chain.current = span === 'all' ? 1 : null; setScene(first); set(first) }
      if (driver === 'script') stage().actor('')
      await start(DRIVERS[driver])
      if (driver === 'script' && await roll(scenes, {}, true) === true) await finish()
    } catch (error) { if (tape.current) setDriver('manual'); tell(error) }
    return undefined
  }
  const nextScene = () => { cut(); chain.current = (chain.current ?? 1) + 1; setScene(follow); stage().enter(follow); human() }
  const hold = () => { rec.session.pause(); setRec({ ...rec }) }
  // 没录完、没存好的时候不离开这一集
  const held = () => { if (rec) say('先停止录制'); else if (saving) say('录制还没存好'); return rec || saving }
  const go = next => { if (rec) return say('先停止录制'); halt(); setMode(next); return undefined }

  useEffect(() => { remote.episode = { busy: Boolean(rec || saving), go: next => { halt(); setPure(false); setPicked(null); setMode(next) }, side: setSide } })
  useEffect(() => () => { remote.episode = null }, [])

  // AI 能对这一集做的事
  const idle = useRef(0), told = useRef([])
  const visit = () => {
    if (live.current.guest?.taken) throw Error('用户接管了操作，先停下来问问')
    if (tape.current && tape.current.by !== DRIVERS.ai) throw Error('用户正在录制，等录完再来')
    setMode('shoot'); setPure(false); setDriver('ai'); setGuest(old => old ?? {})
    clearTimeout(idle.current)
    const rest = () => { if (tape.current) idle.current = setTimeout(rest, 20000); else setGuest(null) }
    idle.current = setTimeout(rest, 20000)
  }
  const find = want => {
    const list = live.current.episode.scenes, s = want ? list.find(o => o.id === want) : live.current.scene
    if (!s) throw Error('没有这一场')
    return s
  }
  const can = {
    screen: () => ({ scene: live.current.scene.name, recording: Boolean(tape.current), desktop: stage().describe(), still: stage().still() }),
    open({ scene: want }) {
      visit()
      if (tape.current) throw Error('正在录制，先停止')
      const s = find(want)
      halt(); setScene(s); set(s); told.current = []
      stage().actor(DRIVERS.ai)
      return { scene: s.name, lines: s.lines.map(write) }
    },
    async perform({ lines, write: save }) {
      visit()
      const s = live.current.scene, made = []
      for (const text of lines) { const l = read(text, [...s.lines, ...told.current, ...made]); if (l.do === 'free') throw Error(`认不出「${text}」，换成登记过的写法`); made.push(newLine(l)) }
      if (save) change(e => ({ ...e, scenes: e.scenes.map(o => o.id === s.id ? { ...o, lines: [...o.lines, ...made] } : o) }))
      told.current.push(...made)
      const ok = await play(made, { who: DRIVERS.ai, keep: true })
      if (!ok) throw Error('用户停下了这次操作')
      return { done: made.length, desktop: stage().describe() }
    },
    async play({ scene: want, record: tapeIt, from = 0 }) {
      visit()
      const scenes = want === 'all' ? live.current.episode.scenes.filter(s => s.lines.length) : [find(want)]
      if (!scenes.length || !scenes[0].lines.length) throw Error('还没有剧本')
      if (from) {
        const ok = await play(scenes[0].lines, { who: DRIVERS.ai, keep: true, at: from })
        if (ok === false) throw Error('用户停下了这次操作')
        return ok === true ? { done: true } : { done: false, stopped_at: ok, free: scenes[0].lines[ok].text }
      }
      if (tape.current) throw Error('正在录制，先停止')
      if (want === 'all' && scenes.some(s => s.lines.some(l => l.do === 'free'))) throw Error('有自由演的句子，一场一场来')
      halt(); chain.current = scenes.length > 1 ? 1 : null
      setScene(scenes[0]); set(scenes[0]); stage().actor(DRIVERS.ai)
      if (tapeIt) await start(DRIVERS.ai)
      const ok = await roll(scenes, { who: DRIVERS.ai }, true)
      if (ok === false) throw Error('用户停下了这次操作')
      if (ok !== true) return { done: false, stopped_at: ok, free: live.current.scene.lines[ok].text }
      return { done: true, ...(tapeIt && { takes: (await finish()).map(t => ({ id: t.id, scene: t.scene, seconds: t.frames / 30 })) }) }
    },
    async start() { visit(); if (tape.current) throw Error('已经在录了'); stage().actor(DRIVERS.ai); await start(DRIVERS.ai); return { recording: true } },
    async stop() { visit(); if (!tape.current) throw Error('没有在录'); return { takes: (await finish()).map(t => ({ id: t.id, scene: t.scene, seconds: t.frames / 30 })) } },
  }
  const abilities = useRef(can)
  abilities.current = can
  const standing = useRef(false)
  standing.current = ready
  useEffect(() => seat({ key: address, ready: () => standing.current, busy: () => Boolean(tape.current), can: new Proxy({}, { get: (_, op) => abilities.current[op], getOwnPropertyDescriptor: (_, op) => Object.getOwnPropertyDescriptor(abilities.current, op) }) }), [address])
  const takeOver = () => { const at = chain.current; halt(); chain.current = at; clearTimeout(idle.current); setGuest({ taken: true }); setDriver('manual'); say(rec ? '录制还在继续，现在由你操作' : '现在由你操作') }
  // 拍摄也由 Agent 从它那边发起：复制要求过去，它经 MCP 来操作这台电脑
  const copyTask = () => {
    if (!rolling.some(s => s.lines.length) && !task.trim()) return say('先写剧本，或说说要演什么')
    return notes.give(prompts.shoot(project, episode, span === 'all' ? '整集' : `第 ${episode.scenes.indexOf(scene) + 1} 场「${scene.name}」`, task.trim()))
  }
  // 新的一场接着上一场的外部条件；第一场从故事那一年开始
  const blank = () => { const last = live.current.episode.scenes.at(-1); return { ...newScene('未命名', last?.world ? { ...last.world, pages: {} } : { clock: `${project.year}-07-18T20:00` }), open: last?.open ?? system.open.filter(a => words.apps.includes(a)) } }

  // 从批注列表点过来：换到那一场、那一条录制
  useEffect(() => {
    const n = notes.list.find(o => o.id === notes.focus)
    if (n?.at.ep !== id || !n.at.scene || tape.current) return
    halt(); setSceneId(n.at.scene); if (n.at.take) { setTake(n.at.take); setMode('cut') } else if (mode === 'cut') setMode('script')
  }, [notes.focus])
  const act8 = useRef({})
  act8.current = { mode, pure, undo }
  useEffect(() => {
    const f8 = event => { if (event.key === 'F8') { event.preventDefault(); setPure(on => !on) } if (event.key === 'Escape' && act8.current.pure && event.isTrusted) setPure(false) }
    const key = event => {
      f8(event)
      const now = act8.current, typing = event.target.closest?.('input, textarea, [contenteditable]')
      if (now.mode !== 'cut' && !typing && (event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z') { event.preventDefault(); now.undo() }
    }
    const inner = frame.current?.contentWindow
    addEventListener('keydown', key); inner?.addEventListener('keydown', f8)
    return () => { removeEventListener('keydown', key); inner?.removeEventListener('keydown', f8) }
  }, [ready])

  // 舞台只挂一次，换模式时把它挪到新的空位里
  const [W, H] = win, sheet = Math.max(520, W * .42), free = pure ? [0, 0, W, H] : mode === 'script' ? [sheet + 20, 72, W - 24, H - 148] : mode === 'shoot' ? [340, 72, W - 24, H - 84] : [276, 68, W - 304, H - 326]
  const fit = (cw, ch, whole) => {
    const space = [free[2] - free[0], free[3] - free[1]], k = whole ? 1 : Math.min(space[0] / cw, space[1] / ch)
    return { width: cw, height: ch, transform: `translate(${free[0] + Math.max(0, space[0] - cw * k) / 2}px, ${free[1] + (mode === 'script' && !pure ? 0 : Math.max(0, space[1] - ch * k) / 2)}px) scale(${k})`, '--k': k }
  }
  const box = fit(w, h, raw && mode === 'shoot' && !pure), wide = free[2] - free[0]
  const below = { left: free[0], width: wide, top: mode === 'script' ? free[1] + h * box['--k'] + 20 : undefined }
  const shown = !run && !notes.on && mode === 'script' && (hover ?? scene.lines.find(l => l.id === picked))
  const pickScene = sid => { if (rec) return say('先停止录制'); halt(); setSceneId(sid); setPicked(null); return undefined }
  const script = tight => <Script year={project.year} fresh={fresh} over={over} episode={episode} scene={scene} tight={tight} run={run} picked={picked} change={change} removed={removed} onScene={pickScene} onPick={l => { if (tight) play([l], { keep: true }).catch(tell); else setPicked(old => old === l.id ? null : l.id) }} onHover={onHover} onRun={l => play([l], { keep: true }).catch(tell)} onStop={halt} onAddScene={() => { const s = blank(); change(e => ({ ...e, scenes: [...e.scenes, s] })); setSceneId(s.id) }} />
  const poster = take && media(address, take, 'cover.jpg')
  if (run?.line) last.current = run.line
  const missing = episode.scenes.filter(s => !s.pick).length, scripted = run && !run.yours
  const send = async (whole, save) => {
    if (project.id === GUIDE) return
    setExporting({ step: 0, of: 1 })
    try { await tools.flush(); const now = live.current.episode, name = whole ? now.name : `${now.name} ${scene.name}`; setExporting({ step: 0, of: 1 }, await exportFilm(project.id, now, whole ? now.scenes : [{ pick: take.id }], { save, whole, name })) } catch (error) { setExporting(null); tell(error) }
  }
  const short_ = missing ? `还有 ${missing} 场没有录制` : ''

  return <div className="sd-studio" data-mode={mode} data-pure={pure || undefined} data-rec={rec ? '' : undefined}>
    <div className="project-bar">
      <div className="bar-group">
        <button type="button" className="bar-item bar-icon" aria-label={`返回 ${project.name}`} onClick={() => { if (held()) return undefined; return back() }}><CaretLeft size={18} /></button>
        <SelectMenu label="分集" variant="crumb" value={id} options={series.map((e, i) => ({ value: e.id, label: e.name, marker: <em className="tabular-nums sd-nth">{i + 1}</em> }))} onChange={next => { if (held()) return undefined; return open(next) }} onRename={(eid, name) => tools.change(eid, e => ({ ...e, name }))} renameLabel="重命名" renameFieldLabel="分集名" saveLabel="保存" actions={[{ label: '新建分集', icon: Plus, onSelect: () => { if (held()) return undefined; return add() } }]} />
      </div>
      <div className="bar-group sd-modes"><Segments label="工作" value={mode} onChange={go} options={[{ value: 'script', label: '剧本' }, { value: 'shoot', label: '拍摄' }, { value: 'cut', label: '剪辑' }]} /></div>
      {notes.on ? <NoteBar className="bar-group sd-right" /> : <div className="bar-group sd-right">
        {!rec && <NoteButton className="bar-item" />}
        {mode !== 'cut' && <button type="button" className="bar-item bar-icon" aria-label={sound ? '关掉声音，录制里也没有' : '打开声音'} onClick={() => { stage()?.mute(sound); setSound(on => !on) }}>{sound ? <SpeakerHigh size={18} /> : <SpeakerSlash size={18} />}</button>}
        <button type="button" className="bar-item bar-icon" aria-label="只看画面" data-shortcut="F8" onClick={() => setPure(true)}><Expand size={18} /></button>
        <Tools help={() => { if (rec) return say('先停止录制'); halt(); return help() }} settings={settings} className="bar-item bar-icon" />
        {mode === 'cut' && take && (exporting ? <span className="sd-primary sd-export tabular-nums" role="status" aria-disabled="true">{exporting.of > 1 ? `导出中 ${exporting.step}/${exporting.of}` : '导出中'}</span>
          : <span data-help="export"><MoreMenu label="导出" text="导出" icon={DownloadSimple} className="sd-primary sd-export" items={[{ label: '下载这一场', icon: DownloadSimple, off: take.state === 'ready' ? '' : '这条还没合成好', run: () => send(false, false) }, { label: '下载整集', icon: DownloadSimple, off: short_, run: () => send(true, false) }, '-', { label: '这一场存到项目', icon: FolderSimple, off: take.state === 'ready' ? '' : '这条还没合成好', run: () => send(false, true) }, { label: '整集存到项目', icon: FolderSimple, off: short_, run: () => send(true, true) }]} /></span>)}
      </div>}
    </div>

    <div className="sd-stage" style={{ ...box, visibility: mode === 'cut' ? 'hidden' : undefined }}>
      <iframe key={device} ref={frame} title={system.name} src={`/stage.html?system=${system.id}`} allow="autoplay" style={{ pointerEvents: scripted ? 'none' : undefined }} />
      {shown && <Blocking stage={stage()} line={shown} before={scene.lines.slice(0, scene.lines.indexOf(shown))} touch={system.touch} size={[w, h]} />}
      {!ready && <span className="sd-boot" style={poster && { background: `center / cover url("${poster}")` }}>{!poster && `正在启动${system.name}`}</span>}
      {ready && mode !== 'cut' && <Marks at={{ kind: 'desk', ep: id, scene: scene.id, line: run?.line ?? picked ?? last.current }} size={[w, h]} frame={frame.current} onStart={halt} />}
    </div>
    {mode === 'cut' && (take?.state === 'ready' ? <Cutting key={take.id + take.rendered} project={project.id} episode={id} take={take} tools={tools} fit={fit} free={free} say={say} pure={pure} />
      : <div className="empty-state sd-none" style={{ left: free[0], top: free[1], width: wide, height: free[3] - free[1] }}>{!take ? <><p>这一场还没有录制</p><button type="button" className="sd-primary" onClick={() => go('shoot')}>去拍摄</button></>
        : take.state === 'failed' ? <><p>合成失败：{take.error}</p><button type="button" className="sd-primary" onClick={() => tools.redo(id, take.id).catch(tell)}>重新合成</button></> : <p role="status">正在合成画面</p>}</div>)}

    {mode === 'script' && ready && !used && !run && !shown && !notes.on && <p className="st-live" style={{ left: free[0] + wide / 2, top: free[1] + h * box['--k'] * .7 }}>这台{system.touch ? '手机' : '电脑'}能直接操作，点点看</p>}
    {mode === 'script' && <>{episode.scenes.length > 0 ? <div className="sd-sheet" style={{ width: sheet }}>{script(false)}</div>
        : <div className="sd-sheet st-first" style={{ width: sheet }}><h2>这一集讲什么</h2><Field value={episode.about ?? ''} label="这一集讲什么" placeholder="朋友深夜发来一个链接" onSave={about => tools.change(id, e => ({ ...e, about }))} />
          <div><button type="button" className="sd-primary" data-help="notes" data-hint="让 Agent 按大纲写出场次" onClick={() => { const now = live.current.episode; notes.give(prompts.scenes(project, now)) }}><Copy size={16} />复制提示词</button><button type="button" className="toolbar-button sd-add-scene" onClick={() => { const s = blank(); change(e => ({ ...e, scenes: [s] })); setSceneId(s.id) }}><Plus size={16} />自己写</button></div></div>}
      {episode.scenes.length > 0 && <div className="sd-under st-under" style={{ ...below, top: free[1] + h * box['--k'] + 14 }}><div style={{ width: Math.min(wide, Math.max(560, w * box['--k'])) }}><Strip episode={episode} scene={scene} run={run} onScene={pickScene} onOver={setOver} change={change} /></div></div>}
      {episode.scenes.length > 0 && <div className="sd-under" style={{ ...below, top: free[1] + h * box['--k'] + 66 }}><FilterToolbar label="试演"><span className="st-play" data-help="play">
        {run ? <button type="button" className="toolbar-button" data-highlight-row="" onClick={() => { halt(); set(scene) }}><Stop size={16} weight="fill" />停止</button> : <button type="button" className="toolbar-button" data-highlight-row="" disabled={!scene.lines.length || !ready} onClick={() => { chain.current = null; roll([scene], {}).catch(tell) }}><Play size={16} weight="fill" />演这一场</button>}
        {run?.yours && <button type="button" className="toolbar-button" data-highlight-row="" onClick={() => resume.current?.(true)}><Check size={16} />演好了</button>}
        {!run && episode.scenes.length > 1 && <button type="button" className="toolbar-button" data-highlight-row="" disabled={!ready || !episode.scenes.some(s => s.lines.length)} onClick={() => roll(episode.scenes.filter(s => s.lines.length), {}).catch(tell)}><Play size={16} weight="fill" />演整集</button>}
        <button type="button" className="toolbar-button" data-highlight-row="" disabled={Boolean(run)} onClick={() => { setPicked(null); set(scene) }}><ArrowClockwise size={16} />回到开场</button></span>
      </FilterToolbar></div>}</>}

    {mode === 'shoot' && <><aside className="canvas-panel sd-left" aria-label="拍摄">
      <div className="sd-left-head" data-help="side"><Segments fold label="面板" value={side} onChange={setSide} options={[{ value: 'script', label: '剧本' }, { value: 'desk', label: '场控' }]} /></div>
      <div className="sd-scroll">{side === 'script' ? script(true) : <Desk stage={ready ? stage() : null} say={say} settings={settings} />}</div></aside>
      <div className="sd-under sd-recbar" style={below}><FilterToolbar label="录制">
        <span data-help="drivers"><Segments label="谁来操作" value={driver} onChange={next => { if (rec) return say('先停止录制'); return setDriver(next) }} options={[{ value: 'manual', label: '手动' }, { value: 'script', label: '照剧本' }, { value: 'ai', label: 'AI' }]} /></span>
        {driver === 'ai' && !rec && <input className="sd-task" value={task} aria-label="给 AI 的要求" placeholder={scene.lines.length ? '照剧本演，打字再慢一点' : '说说这一场要演什么'} onChange={event => setTask(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) copyTask() }} />}
        {episode.scenes.length > 1 && !rec && <SelectMenu label="拍哪些" placement="up" value={span} options={[{ value: 'scene', label: '这一场' }, { value: 'all', label: '整集' }]} onChange={setSpan} />}
        {run?.yours && <button type="button" className="toolbar-button" data-highlight-row="" onClick={() => resume.current?.(true)}><Check size={16} />演好了</button>}
        {rec && !run && span === 'all' && driver === 'manual' && follow && <button type="button" className="toolbar-button" data-highlight-row="" data-hint={follow.name} onClick={nextScene}>下一场</button>}
        {driver === 'ai' && !rec && !saving && <button type="button" className="toolbar-button" data-help="rec" data-highlight-row="" onClick={copyTask}><Copy size={16} />复制提示词</button>}
        {(driver !== 'ai' || rec || saving) && <button type="button" className="toolbar-button sd-rec" data-help="rec" data-highlight-row="" data-live={rec ? '' : undefined} disabled={(saving && !stuck) || !ready} aria-label={rec ? '停止录制' : undefined} onClick={stuck ?? record}><i aria-hidden="true" />{rec ? <span className="tabular-nums">{String(Math.floor(time / 60)).padStart(2, '0')}:{String(Math.floor(time % 60)).padStart(2, '0')}</span> : stuck ? '重试保存' : saving ? '保存中' : '录制'}</button>}
        {rec && <button type="button" className="toolbar-button" data-highlight-row="" onClick={hold}>{rec.session.paused ? <Play size={16} weight="fill" /> : <Pause size={16} />}{rec.session.paused ? '继续' : '暂停'}</button>}
        {!rec && <span data-help="size"><SelectMenu label="画面" placement="up" value={size} options={SIZES.map((s, value) => ({ value, label: `${s.name} ${s.w * (s.scale ?? 1)}×${s.h * (s.scale ?? 1)}` }))} onChange={next => { setSize(next); requestAnimationFrame(() => stage()?.size(SIZES[next].w, SIZES[next].h)) }} actions={[{ label: raw ? '适应窗口' : '原始大小', icon: Expand, onSelect: () => setRaw(on => !on) }, { label: '回到开场', icon: ArrowClockwise, onSelect: () => { halt(); set(scene) } }, { label: '关机或开机', icon: Desktop, onSelect: () => stage()?.power() }]} /></span>}
      </FilterToolbar></div>
      {guest && <div className="agent-capsule sd-capsule" style={{ left: free[0] + wide / 2 }}><LightLap active={!guest.taken} /><div className="agent-capsule-row"><span className="agent-capsule-head"><span className="agent-capsule-mark" data-breath={guest.taken ? undefined : ''}><Agent size={14} /></span><span className="agent-capsule-say" role="status"><span className="agent-capsule-name">AI</span>{guest.taken ? <span className="agent-capsule-words"><span className="agent-capsule-line">已停下，由你操作</span></span> : <span className="sheen agent-capsule-words"><span className="agent-capsule-line">{run?.text ?? '在想下一步'}</span></span>}</span>{run && <span className="agent-capsule-step tabular-nums">{run.step}/{run.of}</span>}</span>
        <button type="button" className="agent-capsule-place focus-ring" onClick={guest.taken ? () => setGuest(rec ? {} : null) : takeOver}>{guest.taken ? '交还' : '接管'}</button></div></div>}
    </>}

    {mode === 'cut' && <aside className="canvas-panel sd-left sd-takes" aria-label="录制">
      <div className="canvas-panel-head"><h2>录制</h2></div>
      <div className="sd-scroll">{episode.scenes.map((s, i) => <section key={s.id}><button type="button" className="sd-take-scene" data-on={(s.id === scene.id && !s.takes.length) || undefined} data-no-tip="" onClick={() => { setSceneId(s.id); setTake(null) }}>第 {i + 1} 场<b>{s.name}</b>{!s.takes.length && <span>未拍</span>}</button>
        {s.takes.length > 0 && <HighlightGroup className="history-list sd-take-list" rowSelector=".sd-take">{s.takes.map(t => <div key={t.id} className="sd-take" data-highlight-row="" data-on={(s.id === scene.id && t.id === take?.id) || undefined}>
          <button type="button" className="sd-take-main" data-no-tip="" onClick={() => { setSceneId(s.id); setTake(t.id) }}><span className="tabular-nums">{when(t.at)}</span><span>{t.by}</span></button>
          {t.state !== 'ready' ? <span className="history-pill">{t.state === 'failed' ? '合成失败' : '合成中'}</span> : <button type="button" className="sd-pick" aria-label={s.pick === t.id ? '成片用这条' : '改用这条'} aria-pressed={s.pick === t.id} onClick={() => tools.change(id, e => ({ ...e, out: undefined, scenes: e.scenes.map(o => o.id === s.id ? { ...o, pick: t.id } : o) }))}><CheckCircle size={16} /></button>}
          <MoreMenu label="更多" items={[{ label: '重新拍', icon: ArrowClockwise, run: () => { setSceneId(s.id); go('shoot') } }, { label: '重新合成', icon: MagicWand, off: t.state === 'rendering' ? '正在合成' : t.film ? '导入的成片没有原始记录' : '', run: () => tools.redo(id, t.id).catch(tell) }, '-', { label: '删除', icon: Trash, danger: true, off: t.state === 'rendering' ? '正在合成' : '', run: async () => { try { const again = await tools.dropTake(id, t); say({ text: '已删除录制', action: '撤销', onAction: () => again().catch(tell), duration: 6000 }) } catch (error) { tell(error) } } }]} />
        </div>)}</HighlightGroup>}</section>)}</div>
    </aside>}
  </div>
}
const withPick = (e, info) => ({ ...e, out: undefined, scenes: e.scenes.map(s => s.id !== info.scene ? s : { ...s, pick: s.pick ?? info.id, takes: s.takes.some(t => t.id === info.id) ? s.takes : [info, ...s.takes] }) })

/** 剪一条录制。换一条就重新挂载，撤销记录各是各的。 */
function Cutting({ project, episode, take, ...rest }) {
  const [full, setFull] = useState(null), { say } = rest
  useEffect(() => { let on = true; get(`takes/${project}/${episode}/${take.id}`).then(next => { if (on) setFull({ ...next, clips: take.clips ?? next.clips, motion: take.motion ?? next.motion, effects: take.effects ?? next.effects }) }, error => say(error.message)); return () => { on = false } }, [])
  return full && <CutRoom at={project + '/' + episode} episode={episode} source={full} {...rest} />
}
function CutRoom({ at, episode, source, tools, fit, free, say, pure }) {
  const save = useCallback(edit => tools.cut(episode, source, edit), [episode, source, tools]), cut = useCut(source, save), now = useRef(cut), tabbed = useRef(false)
  now.current = cut
  const { list, focus } = useNotes(), target = list.find(n => n.id === focus && n.at.take === source.id)?.at.frame
  useEffect(() => { if (target !== undefined) { cut.play(false); cut.setPos(target) } }, [target])
  useEffect(() => {
    const key = event => {
      if (event.isComposing || event.target.closest?.('input, textarea, [contenteditable]')) return
      const cut = now.current, mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) cut.redo(); else cut.undo(); return }
      // 用鼠标点过分段按钮以后，空格和方向键仍归时间轨；用 Tab 走到的控件保留自己的按键
      if (event.key === 'Tab') tabbed.current = true
      if (mod || event.target.closest?.('[role="menu"], [role="listbox"]') || (tabbed.current && event.target !== document.body)) return
      const run = { Space: () => cut.play(on => !on), ArrowLeft: () => cut.actions?.go(cut.pos - 1), KeyA: () => cut.actions?.go(cut.pos - 1), ArrowRight: () => cut.actions?.go(cut.pos + 1), KeyD: () => cut.actions?.go(cut.pos + 1), KeyS: () => cut.actions?.split(), Backspace: () => document.querySelector('.sd-side .canvas-panel-head .canvas-panel-icon')?.click() }
      run.Delete = run.Backspace
      if (!run[event.code]) return
      event.preventDefault(); event.stopPropagation(); document.activeElement?.blur?.(); run[event.code]()
    }
    const point = () => { tabbed.current = false }
    addEventListener('keydown', key, true); addEventListener('pointerdown', point, true)
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', point, true) }
  }, [])
  return <>
    <div className="sd-stage" style={fit(source.width, source.height)}><Film cut={cut} at={at} /><Marks at={{ kind: 'film', ep: episode, scene: source.scene, take: source.id, frame: cut.pos }} size={[source.width, source.height]} onStart={() => cut.play(false)} /></div>
    {!pure && <><Inspector cut={cut} />{cut.framing && <div className="sd-under" style={{ left: free[0], width: free[2] - free[0], top: free[3] - 52 }}><FrameBar cut={cut} /></div>}<Deck cut={cut} at={at} say={say} /></>}
  </>
}
