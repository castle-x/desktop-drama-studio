// 批注：看到哪里不对就点哪里写一句，最后复制成一整段提示词发给 Agent。
// 做法和逐帧审片一样：提示词里带上编号、原文和位置，Agent 不用猜说的是哪里。
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { systems } from '../src/systems/index.js'
import { lang } from './lang'
import { CaretDown, Check, Copy, HighlightGroup, Keys, Note, Pop, PopLayer, Trash, within, X } from './kit'
import { wait } from './api'
import { remote } from './remote'
import { GUIDE, newLine, uid } from './store'

const Ctx = createContext(null)
export const useNotes = () => useContext(Ctx)
const keyOf = at => [at.kind, at.field ?? at.line ?? at.who ?? at.scene ?? at.ep].join(':')
/** 标在能批注的东西上 */
export const noted = at => ({ 'data-note': JSON.stringify(at) })
/** 从里面的一个元素找到能批注的那一块：{ at, rect } */
export const aimed = el => { const host = el?.closest('[data-note], .pj-who'), hit = host?.matches('[data-note]') ? host : host?.querySelector('[data-note]'); return hit ? { at: JSON.parse(hit.dataset.note), rect: hit.getBoundingClientRect() } : null }
const clock = f => `${Math.floor(f / 1800)}:${(f / 30 % 60).toFixed(1).padStart(4, '0')}`
const FIELDS = { story: '故事', rules: '设定' }

/** 说清一条批注落在哪里。编号按现在的顺序数，拖过场次也不会错 */
function locate(p, { at }) {
  const { write } = lang(p)
  if (at.kind === 'field') return { where: `大纲，${FIELDS[at.field]}`, rows: [`原文：${p[at.field] || '还没写'}`] }
  if (at.kind === 'who') { const c = p.characters.find(o => o.id === at.who); return c && { where: `角色，${c.name}`, rows: [`编号：${c.id}`, `原文：${c.line || '还没写'}`] } }
  const i = p.episodes.findIndex(e => e.id === at.ep), e = p.episodes[i]
  if (!e) return null
  const ep = `第 ${i + 1} 集「${e.name}」`
  if (at.kind === 'about') return { where: `${ep}讲什么`, near: `第 ${i + 1} 集讲什么`, rows: [`编号：${e.id}`, `原文：${e.about || '还没写'}`] }
  const j = e.scenes.findIndex(s => s.id === at.scene), s = e.scenes[j]
  if (!s) return null
  const sc = `第 ${j + 1} 场「${s.name}」`, k = s.lines.findIndex(l => l.id === at.line)
  const place = at.box ? `位置：左 ${at.box[0]}，上 ${at.box[1]}，宽 ${at.box[2]}，高 ${at.box[3]}（画面 ${at.size.join('×')}）` : '位置：整个画面'
  if (at.kind === 'line') return k < 0 ? null : { where: `${ep}，${sc}，第 ${k + 1} 句`, near: `第 ${j + 1} 场，第 ${k + 1} 句`, rows: [`编号：${e.id} / ${s.id} / ${at.line}`, `原文：${write(s.lines[k]).replace(/\n/g, '\n         ')}`] }
  if (at.kind === 'scene') return { where: `${ep}，${sc}`, near: `第 ${j + 1} 场`, rows: [`编号：${e.id} / ${s.id}`] }
  if (at.kind === 'desk') return { where: `${ep}，${sc}的画面${at.on ? '，' + at.on : ''}`, near: `第 ${j + 1} 场，${at.on || '画面'}`, rows: [`编号：${e.id} / ${s.id}`, ...(k >= 0 ? [`当时：第 ${k + 1} 句，${write(s.lines[k]).split('\n')[0]}`] : ['当时：开场']), place] }
  return { where: `${ep}，${sc}的录制，${clock(at.frame)} 处`, near: `第 ${j + 1} 场的录制，${clock(at.frame)}`, rows: [`编号：${e.id} / ${s.id} / ${at.take}`, place] }
}
const setup = '没有 studio 工具，就让我在工作台的「设置」里把你连上。'
export const prompts = {
  notes: (p, list) => [`用 studio 工具，按下面的批注改「${p.name}」（项目编号 ${p.id}）。没有提到的地方保持不变。`, setup, '', ...list.flatMap((n, i) => { const o = locate(p, n); return [`${i + 1}. ${o.where}`, `   批注编号：${n.id}`, ...o.rows.map(r => '   ' + r), `   要改：${n.text.replace(/\n/g, '\n         ')}`, ''] }), '改完一条，就用 finish_note 把那条批注标成已改。'].join('\n'),
  scenes: (p, e) => `用 studio 工具，写「${p.name}」（项目编号 ${p.id}）第 ${p.episodes.indexOf(e) + 1} 集「${e.name}」的场次。\n${setup}\n\n先读大纲和前几集。这一集讲的是：${e.about || '还没定，先问我'}\n一场一场写，写完告诉我分了几场、每场多长。`,
  outline: p => `用 studio 工具，把「${p.name}」（项目编号 ${p.id}）拆成几集。\n${setup}\n\n故事：${p.story}\n设定：${p.rules || '没有特别的限制'}\n每集写名字和一两句梗概，先不写场次。`,
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { const box = document.createElement('textarea'); box.value = text; document.body.append(box); box.select(); const ok = document.execCommand('copy'); box.remove(); return ok }
}

export function NotesProvider({ project, tools, say, route, open, fresh, setFresh, children }) {
  const [on, setOn] = useState(false), [edit, setEdit] = useState(null), [focus, setFocus] = useState('')
  // 打开着的那一页说现在指的是哪里：{ at, rect }。有就直接写，没有才进批注去点
  const aim = useRef(null)
  const list = useMemo(() => (project?.notes ?? []).filter(n => locate(project, n)), [project]), now = useRef({})
  Object.assign(now.current, { list, project, edit })
  const put = useCallback(next => tools.notes(next), [tools])
  const start = useCallback((at, rect, note) => setEdit({ at, rect, id: note?.id, text: note?.text ?? '' }), [])
  const finish = useCallback(text => {
    const e = now.current.edit
    setEdit(null)
    if (!e || text === null || !text.trim() || text === e.text) return
    put(old => e.id ? old.map(n => n.id === e.id ? { ...n, text: text.trim(), done: false } : n) : [...old, { id: uid('n'), at: e.at, text: text.trim() }])
  }, [put])
  const drop = useCallback(note => { const old = now.current.project.notes; setEdit(null); put(all => all.filter(n => n.id !== note.id)); say({ text: '已删除批注', action: '撤销', onAction: () => put(() => old), duration: 6000 }) }, [put, say])
  const give = useCallback(async text => { say(await copy(text) ? '已复制，发给 Agent' : '没复制成功，再点一次') }, [say])
  const left = list.filter(n => !n.done)
  const send = () => give(prompts.notes(project, left))
  const visit = n => { if (n.at.ep && n.at.kind !== 'about') { if (route[1] !== n.at.ep) open(project.id, n.at.ep) } else if (route[1]) open(project.id); setFocus(n.id) }
  const write = () => { const hit = aim.current?.(); if (hit) start(hit.at, hit.rect); else setOn(true) }
  now.current.write = write
  const value = { on, setOn, aim, write, list, left, edit, start, drop, send, give, visit, focus, setFocus, fresh, setFresh, project }

  // 引导拿示例演一遍 Agent 改批注：照批注加一句停顿，再打勾
  const act = async todo => {
    setOn(false)
    await wait(900)
    const { at } = todo[0], made = newLine({ do: 'wait', sec: 2 })
    if (now.current.project?.id !== GUIDE) return
    setFresh(new Set([made.id]))
    tools.swap(at.ep, e => ({ ...e, scenes: e.scenes.map(s => s.id === at.scene ? { ...s, lines: s.lines.toSpliced(s.lines.findIndex(l => l.id === at.line), 0, made) } : s) }))
    put(old => old.map(n => ({ ...n, done: true })))
  }
  useEffect(() => { remote.notes = { on: next => { setOn(next); setEdit(null) }, list: () => now.current.list, project: () => now.current.project, show: notes => { setEdit(null); setFresh(null); put(() => notes) }, write: (at, rect, text) => setEdit({ at, rect, text: '', draft: text }), act } })
  useEffect(() => { if (!project) { setOn(false); setEdit(null) } }, [project])
  useEffect(() => { document.documentElement.toggleAttribute('data-noting', on) }, [on])
  useEffect(() => {
    const key = event => {
      if (event.target.closest?.('input, textarea, [role="menu"], [role="listbox"]') || event.metaKey || event.ctrlKey || event.altKey || now.current.edit || document.querySelector('.modal, .hp-layer')) return
      if (event.code === 'KeyC' && (on || document.querySelector('.pj-outline, .sd-studio:not([data-rec])'))) { event.preventDefault(); if (on) setOn(false); else now.current.write() }
      if (event.key === 'Escape' && on && !now.current.edit) setOn(false)
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [on, project])
  return <Ctx value={value}>{children}{on && !edit && <Picker start={start} />}{edit && <Editor key={edit.id ?? JSON.stringify(edit.at)} edit={edit} finish={finish} drop={drop} list={list} project={project} />}</Ctx>
}

/** 批注时，指到哪里就框住哪里，点一下开始写 */
function Picker({ start }) {
  const [box, setBox] = useState(null)
  useEffect(() => {
    let el = null
    const fit = () => { const r = el?.isConnected ? el.getBoundingClientRect() : null; setBox(r && { left: r.left, top: r.top, width: r.width, height: r.height }) }
    const find = event => event.target.closest?.('.nt-pin, .sd-caret, .sd-more, .nt-bar') ? null : event.target.closest?.('[data-note]')
    const move = event => { const next = find(event); if (next !== el) { el = next; fit() } }
    const hold = event => { if (find(event)) { event.preventDefault(); event.stopPropagation() } }
    const click = event => { const hit = find(event); if (!hit) return; hold(event); start(JSON.parse(hit.dataset.note), hit.getBoundingClientRect()) }
    const block = ['pointerdown', 'mousedown', 'dblclick', 'dragstart']
    document.addEventListener('pointerover', move, true); document.addEventListener('scroll', fit, true); document.addEventListener('click', click, true)
    for (const type of block) document.addEventListener(type, hold, true)
    return () => { document.removeEventListener('pointerover', move, true); document.removeEventListener('scroll', fit, true); document.removeEventListener('click', click, true); for (const type of block) document.removeEventListener(type, hold, true) }
  }, [start])
  return box && createPortal(<div className="nt-ring" style={box} />, document.body)
}

function Editor({ edit, finish, drop, list, project }) {
  const [text, setText] = useState(edit.draft ?? edit.text), card = useRef(null), last = useRef(text), [pos, setPos] = useState(null)
  last.current = text
  useLayoutEffect(() => {
    const { rect: r } = edit, w = card.current.offsetWidth, h = card.current.offsetHeight, keep = (v, max) => Math.max(12, Math.min(v, max - 12))
    const right = r.right + 12 + w < innerWidth - 12, left = r.left - 12 - w > 12, below = r.bottom + 12 + h < innerHeight - 12
    setPos(right || left ? { left: right ? r.right + 12 : r.left - 12 - w, top: keep(r.top, innerHeight - h) } : { left: keep(r.left + 24, innerWidth - w), top: below ? r.bottom + 12 : keep(r.top - h - 12, innerHeight - h) })
  }, [edit])
  useEffect(() => { const away = event => { if (!card.current?.contains(event.target)) { event.preventDefault(); event.stopPropagation(); finish(last.current) } }; const t = setTimeout(() => document.addEventListener('pointerdown', away, true)); return () => { clearTimeout(t); document.removeEventListener('pointerdown', away, true) } }, [finish])
  const note = list.find(n => n.id === edit.id), o = locate(project, { at: edit.at }), r = edit.rect
  return createPortal(<><div className="nt-ring" style={{ left: r.left, top: r.top, width: r.width, height: r.height }} />
    <form ref={card} className="feature-tip nt-edit" style={pos ?? { left: -999, top: 0 }} aria-label="写批注" onSubmit={event => { event.preventDefault(); finish(text) }}>
      <textarea autoFocus rows={2} value={text} aria-label="批注" placeholder="这里要改成什么" onChange={event => setText(event.target.value)} onKeyDown={event => { event.stopPropagation(); if (event.nativeEvent.isComposing) return; if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); finish(text) } if (event.key === 'Escape') finish(null) }} />
      <footer><span>{o?.near ?? o?.where}</span>{note && <button type="button" className="canvas-panel-icon" aria-label="删除" onClick={() => drop(note)}><Trash size={16} /></button>}<button type="submit" className="sd-primary" disabled={!text.trim()}>保存</button></footer>
    </form></>, document.body)
}

const Badge = ({ note, no, ...rest }) => { const { start, focus, setFocus } = useNotes(), el = useRef(null)
  const go = useCallback(() => { const host = el.current.closest('[data-note], .nt-mark, .pj-who'); start(note.at, host.getBoundingClientRect(), note) }, [note, start])
  useEffect(() => { if (focus !== note.id) return undefined; const t = setTimeout(() => { el.current?.scrollIntoView({ block: 'center', behavior: 'instant' }); setFocus(''); go() }, 420); return () => clearTimeout(t) }, [focus, note.id, setFocus, go])
  return <button ref={el} type="button" className="nt-pin tabular-nums" data-done={note.done || undefined} data-hint={note.text} aria-label={`批注 ${no}`} onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); go() }} {...rest}>{note.done ? <Check size={12} aria-hidden="true" /> : no}</button> }
/** 落在这个东西上的批注，跟着它一起滚动 */
/** 写在画面上的，剧本里标在当时那一句上；开场时写的标在那一场上 */
const host = at => at.kind === 'desk' ? (at.line ? 'line:' + at.line : 'scene:' + at.scene) : at.kind === 'film' ? '' : keyOf(at)
export function Pins({ at }) {
  const { list } = useNotes(), key = keyOf(at), mine = list.filter(n => host(n.at) === key && (!at.scene || n.at.scene === at.scene))
  return mine.length > 0 && <span className="nt-pins">{mine.map(n => <Badge key={n.id} note={n} no={list.indexOf(n) + 1} />)}</span>
}

// 系统外壳给能单独说的部分起了名字，写在 data-part 上
const PARTS = '[data-part], [data-win]'
/** 桌面和影片上的批注：点一个窗口，或者拖一个框。坐标是画面自己的像素 */
/** direct：画面停住了，不用先进批注，点哪里就写哪里 */
export function Marks({ at, size: [w, h], frame, onStart, direct }) {
  const { on: noting, list, start, edit } = useNotes(), on = noting || direct, [tip, setTip] = useState(null), root = useRef(null), pen = useRef(null), [hot, setHot] = useState(null), [box, setBox] = useState(null)
  // 只在写的那一刻显示：画面上的跟着当时那一句，指着某个窗口写的，要等那个窗口在屏幕上
  const near = list.filter(n => n.at.kind === at.kind && n.at.scene === at.scene && (at.kind === 'desk' ? (n.at.line ?? null) === (at.line ?? null) : n.at.take === at.take && Math.abs(n.at.frame - at.frame) < 15))
  const named = [...new Set(near.map(n => n.at.on).filter(o => o && o !== '窗口'))].join('\n'), [seen, setSeen] = useState('')
  useEffect(() => {
    if (!named) return undefined
    const look = () => setSeen(named.split('\n').filter(o => [...frame?.contentDocument?.querySelectorAll('[data-part]') ?? []].some(el => el.dataset.part === o && el.offsetWidth && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))).join('\n'))
    look()
    const timer = setInterval(look, 120)
    return () => clearInterval(timer)
  }, [named, frame])
  const mine = near.filter(n => !n.at.on || n.at.on === '窗口' || seen.split('\n').includes(n.at.on))
  const xy = event => { const r = root.current.getBoundingClientRect(), k = w / r.width; return [Math.max(0, Math.min(w, (event.clientX - r.left) * k)), Math.max(0, Math.min(h, (event.clientY - r.top) * k))].map(Math.round) }
  const part = ([x, y]) => { const el = frame?.contentDocument?.elementFromPoint(x, y)?.closest(PARTS); if (!el) return null; const r = el.getBoundingClientRect(); return { on: el.dataset.part || '窗口', box: [r.left, r.top, r.width, r.height].map(Math.round) } }
  const begin = target => {
    const r = root.current.getBoundingClientRect(), k = r.width / w, b = target.box ?? [0, 0, w, h], left = r.left + b[0] * k, top = r.top + b[1] * k
    onStart?.(); setHot(null)
    start({ ...at, ...target, size: [w, h] }, { left, top, width: b[2] * k, height: b[3] * k, right: left + b[2] * k, bottom: top + b[3] * k })
  }
  const down = event => { if (event.button) return; event.preventDefault(); pen.current = { from: xy(event), x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId) }
  const move = event => { if (direct && !noting) { const r = root.current.getBoundingClientRect(); setTip({ left: event.clientX - r.left, top: event.clientY - r.top, zoom: r.width / w }) } const p = pen.current; if (!p) return setHot(part(xy(event))); if (!box && Math.hypot(event.clientX - p.x, event.clientY - p.y) < 5) return undefined; const q = xy(event), a = p.from; setHot(null); setBox([Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.abs(a[0] - q[0]), Math.abs(a[1] - q[1])]); return undefined }
  const up = event => { if (!pen.current) return; pen.current = null; setBox(null); setTip(null); if (box) { if (box[2] > 8 && box[3] > 8) begin({ box }) } else begin(part(xy(event)) ?? {}) }
  const style = b => ({ left: b[0], top: b[1], width: b[2], height: b[3] })
  if (!on && !mine.length) return null
  return <div ref={root} className="nt-marks" data-on={on || undefined} data-kind={at.kind} onPointerDown={on ? down : undefined} onPointerMove={on ? move : undefined} onPointerUp={on ? up : undefined} onPointerLeave={() => { setHot(null); setTip(null) }}>
    {hot && !edit && <div className="nt-mark" data-hot="" style={style(hot.box)} />}{box && <div className="nt-mark" data-hot="" style={style(box)} />}{tip && !box && !edit && <span className="nt-say" style={{ left: tip.left / tip.zoom, top: tip.top / tip.zoom }}>点一下写批注</span>}
    {mine.map(n => <div key={n.id} className="nt-mark" style={style(n.at.box ?? [0, 0, w, h])}><Badge note={n} no={list.indexOf(n) + 1} /></div>)}
  </div>
}

/** 写批注：名字和按键一直写在一起，不用悬停去找 */
export const NoteHere = ({ run }) => <button type="button" className="nt-here" data-no-tip="" onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); run(event) }}><Note size={14} aria-hidden="true" />批注<Keys label="C" /></button>
/** 后期和手动录的工具栏里用：点了再去点要改的地方 */
export function NoteTool() {
  const { on, setOn, write } = useNotes()
  return <button type="button" className="toolbar-button" data-highlight-row="" data-no-tip="" aria-pressed={on} onClick={() => on ? setOn(false) : write()}><Note size={16} aria-hidden="true" />批注<Keys label="C" /></button>
}

/** 有批注才出现：点一下复制还没改的，旁边的箭头里是全部批注 */
export function CopyNotes() {
  const { list, left, send } = useNotes()
  return list.length > 0 && <>{left.length > 0 && <button type="button" className="bar-item nt-copy" data-help="copy-notes" data-no-tip="" aria-label={`复制提示词，${left.length} 条批注`} onClick={send}><Copy size={16} aria-hidden="true" />复制提示词<em className="nt-count tabular-nums">{left.length}</em></button>}<AllNotes /></>
}
function AllNotes() {
  const { list, left, visit, drop, project } = useNotes(), [open, setOpen] = useState(false), root = useRef(null)
  useEffect(() => { if (!open) return undefined; const away = event => { if (!within(root.current, event.target)) setOpen(false) }; const key = event => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }; document.addEventListener('pointerdown', away); document.addEventListener('keydown', key, true); return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true) } }, [open])
  return <span className="sd-more" ref={root}><button type="button" className={left.length ? 'bar-item bar-icon' : 'bar-item tabular-nums'} aria-label={left.length ? '全部批注' : `全部批注，${list.length} 条已改`} data-no-tip={left.length && !open ? undefined : ''} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>{!left.length && `已改 ${list.length} 条`}<CaretDown size={14} aria-hidden="true" /></button>
    <Pop>{open && <PopLayer float as={HighlightGroup} rowSelector=".nt-row" className="menu-panel sd-menu nt-list" aria-label="全部批注">{list.map((n, i) => <div key={n.id} className="nt-row"><button type="button" data-no-tip="" onClick={() => { setOpen(false); visit(n) }}><i className="nt-no tabular-nums" data-done={n.done || undefined}>{n.done ? <Check size={12} aria-hidden="true" /> : i + 1}</i><span><b>{n.text}</b><small>{locate(project, n).near ?? locate(project, n).where}</small></span></button><button type="button" className="canvas-panel-icon" aria-label="删除" onClick={() => drop(n)}><Trash size={16} /></button></div>)}</PopLayer>}</Pop></span>
}
/** 正在点要改的地方时，顶栏右侧换成这一条 */
export function NoteBar({ hint = '点要改的地方，画面上可以拖框', className = '' }) {
  const { setOn } = useNotes()
  return <div className={'nt-bar ' + className} role="toolbar" aria-label="批注">
    <span className="nt-hint">{hint}</span><CopyNotes />
    <button type="button" className="bar-item bar-icon" aria-label="退出批注" data-shortcut="Esc" onClick={() => setOn(false)}><X size={18} /></button>
  </div>
}
