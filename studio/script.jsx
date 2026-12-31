import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { effectOf, effects, levelOf, LEVELS, usual } from '../src/effects.js'
import { newLine } from './store'
import { useLang } from './lang'
import { aimed, noted, NoteHere, Pins, useNotes } from './notes'
import { hush, playEffect } from './sound'
import { ArrowDown, ArrowUp, CaretDown, CopyPlus, Cursor, DotsSixVertical, FilterToolbar, HighlightGroup, History, Keys, MoreMenu, Note, Pause, PencilSimple, Play, Plus, RenameField, Reorder, Pop, PopLayer, Segments, SpeakerHigh, Stop, ToolbarSearch, Trash, useDragControls, within } from './kit'

export const secs = s => s < 60 ? Math.round(s) + ' 秒' : `${Math.floor(s / 60)} 分 ${String(Math.round(s % 60)).padStart(2, '0')} 秒`
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const tryOut = (id, volume, end) => { hush(); playEffect(id, volume, 0, end).catch(() => end?.()) }

/** 一句分成三列：谁或什么动作、内容、怎么做。没有人名的句子把动作名写在第一列，不留空 */
export function useColumns() {
  const { act, kind, name, write } = useLang()
  return useMemo(() => {
    const who = l => name(l.who) || (l.do === 'out' ? '屏幕' : kind(l).label)
    const main = l => { if (l.text) return l.text; const text = act(l), label = kind(l).label; return !name(l.who) && text.startsWith(label) ? text.slice(label.length).trim() : text }
    const how = l => { const text = l.do === 'sfx' ? '音量' + (/%/.test(levelOf(l.vol)) ? ' ' : '') + levelOf(l.vol) : l.text ? kind(l).lead?.(l) || '' : ''; return text === who(l) ? '' : text }
    return { who, main, how, whole: l => write(l) + '\n' + main(l) }
  }, [act, kind, name, write])
}
/** 改一句时框里放什么、改完怎么认回去。台词只改台词；停顿、音效这些放第一列后面的内容，没有可改的返回 null */
function useDraft() {
  const { kind, name, read, write } = useLang()
  return useCallback((l, before) => {
    const keep = next => next && { ...next, id: l.id }, label = kind(l).label
    if (l.text && !['change', 'ahead'].includes(l.do)) return { text: l.text, make: text => keep({ ...l, text }) }
    const whole = write(l), lead = whole.startsWith(label) && (!name(l.who) || l.do === 'ahead') ? label : '', text = whole.slice(lead.length).trim()
    if (!text || whole === label) return null
    return { text, eg: lead && text, make: typed => { const next = read((lead && !typed.startsWith(lead) ? lead + ' ' : '') + typed, before); return next.do === l.do ? keep(next) : l.do === 'ahead' ? keep({ ...l, text: typed }) : null } }
  }, [kind, name, read, write])
}
/** 以前录好、还能用的一条 */
const spare = s => s.takes.find(t => t.id === s.pick && !t.of) ?? s.takes.find(t => !t.of)
const code = (l, kind) => (l.text?.includes('\n') || (kind(l).mono && !(l.do === 'out' && l.who))) || undefined
const Mark = ({ text, q }) => { if (!q) return text; const out = [], low = text.toLowerCase(), want = q.toLowerCase(); let from = 0, i; while ((i = low.indexOf(want, from)) >= 0) { out.push(text.slice(from, i), <mark key={i}>{text.slice(i, i + q.length)}</mark>); from = i + q.length } return [...out, text.slice(from)] }
/** 放到这一句会停一下就过去。没有这个动作，或者没选用会做它的应用 */
function Cannot({ l }) {
  const { missing } = useLang()
  return missing(l) ? <em className="history-pill" data-hint={l.do === 'free' ? '还没有这个动作，播放时跳过' : '没有选用会做这件事的应用，播放时跳过。在设置里打开'}>演不了</em> : null
}
/** 第一列放得下最长的那个名字，太长的才省略。size 是字号 */
const roomFor = (names, size, min, max) => Math.min(max, Math.max(min, Math.ceil(Math.max(0, ...names.map(t => [...t].reduce((n, c) => n + (c > '\u2e7f' ? 1 : .62), 0))) * size) + 12)) + 'px'
/** 单击要收起或挪走这一行的，等一下看是不是双击；其余的马上有反应 */
function useTwice() {
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (once, twice, hold) => event => { clearTimeout(timer.current); if (event.detail > 1) { if (event.detail === 2) twice(); return } if (hold) timer.current = setTimeout(once, 240); else once() }
}
const PlayHere = ({ live, paused, label, onPlay, onPause }) => live ? <button type="button" className="canvas-panel-icon" aria-label={paused ? '继续' : '暂停'} data-shortcut="空格" onClick={onPause}>{paused ? <Play size={14} weight="fill" /> : <Pause size={14} />}</button>
  : <button type="button" className="canvas-panel-icon" aria-label={label} data-shortcut="双击" onClick={() => onPlay()}><Play size={14} weight="fill" /></button>

/** 选音效：先听再加，点一下名字就加上 */
function Tones({ anchor, onPick }) {
  const [on, setOn] = useState(''), box = useRef(null), [at, setAt] = useState(null)
  useLayoutEffect(() => { const r = anchor.getBoundingClientRect(), m = anchor.closest('.menu-panel').getBoundingClientRect(), { offsetHeight: h, offsetWidth: w } = box.current; setAt({ left: m.right + 6 + w < innerWidth ? m.right + 6 : m.left - 6 - w, top: Math.max(8, Math.min(r.top - 4, innerHeight - h - 8)) }) }, [anchor])
  useEffect(() => () => hush(), [])
  return createPortal(<HighlightGroup ref={box} role="menu" aria-label="音效" className="menu-panel sd-menu sc-tones" style={at ?? { visibility: 'hidden' }}>
    {effects.map(e => <div key={e.id} className="menu-row sd-side-row"><button type="button" role="menuitem" className="menu-item" onClick={() => onPick(e.id)}><SpeakerHigh size={16} className="menu-item-icon" aria-hidden="true" /><span className="menu-item-label">{e.name}</span><span className="tabular-nums sd-fill">{e.seconds.toFixed(1)} 秒</span></button>
      <span className="menu-row-acts"><button type="button" className="menu-row-action" aria-label={on === e.id ? '停止' : '试听'} onClick={() => { if (on === e.id) { hush(); setOn('') } else { tryOut(e.id, usual(e.id), () => setOn(old => old === e.id ? '' : old)); setOn(e.id) } }}>{on === e.id ? <Stop size={14} weight="fill" /> : <Play size={14} weight="fill" />}</button></span></div>)}
    <span className="menu-divider" aria-hidden="true" /><p>后期里也能听到，声音和音量还能再调</p>
  </HighlightGroup>, document.body)
}

/** 点了「添加动作」才出现，一出来就把能写的动作列好，直接打字也行 */
function Composer({ lines, onAdd, onClose }) {
  const { actions, kind, read } = useLang()
  const [text, setText] = useState(''), [open, setOpen] = useState(true), [at, setAt] = useState(0), [sub, setSub] = useState(null), field = useRef(null), root = useRef(null), now = useRef({})
  now.current = { text, onClose }
  // 常用的排在前面，音效和停顿不用往下翻
  const all = useMemo(() => { const last = a => ['wait', 'sfx'].includes(a.do); return [...actions.slice(0, 2), ...actions.filter(last), ...actions.slice(2).filter(a => !last(a))] }, [actions])
  const typed = text.startsWith('/') ? text.slice(1).trim() : '', list = open || text.startsWith('/') ? all.filter(a => !typed || a.label.includes(typed)) : [], line = text.trim() && !text.startsWith('/') ? read(text, lines) : null
  useEffect(() => {
    field.current.focus({ preventScroll: true }); root.current.scrollIntoView({ block: 'nearest' })
    const away = event => { if (within(root.current, event.target) || event.target.closest?.('.sc-tones')) return; setOpen(false); setSub(null); if (!now.current.text.trim()) now.current.onClose() }
    document.addEventListener('pointerdown', away); return () => document.removeEventListener('pointerdown', away)
  }, [])
  const pick = (a, node) => {
    if (a.do === 'sfx') return setSub(node ?? root.current.querySelector('[data-sfx]'))
    setText(a.fill); setOpen(false); setSub(null); setAt(0)
    return requestAnimationFrame(() => { field.current?.focus(); field.current?.setSelectionRange(a.fill.length, a.fill.length) })
  }
  const add = () => { if (!line) return field.current.focus(); onAdd(newLine(line)); setText(''); return undefined }
  const key = event => {
    if (event.nativeEvent.isComposing) return
    if (list.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); setSub(null); setAt(i => (i + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length) }
    else if (event.key === 'Escape') { event.stopPropagation(); if (text) { setOpen(false); setText('') } else onClose() }
    else if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); if (list.length) pick(list[Math.min(at, list.length - 1)]); else add() }
  }
  return <div className="sc-compose"><form className="sd-compose" ref={root} onSubmit={event => { event.preventDefault(); add() }}>
    <button type="button" className="canvas-panel-icon" aria-label="动作" data-shortcut="/" aria-expanded={list.length > 0} onClick={() => { setText(''); setSub(null); setOpen(on => !on); field.current.focus() }}><Plus size={16} /></button>
    <textarea ref={field} rows={1} value={text} aria-label="写一句台词或动作" placeholder="写一句台词或动作" onChange={event => { setText(event.target.value); setAt(0); setSub(null); setOpen(false) }} onKeyDown={key} />
    {line && <button type="submit" className="history-pill sd-as" aria-label={'添加' + kind(line).label} data-shortcut="回车">{kind(line).label}</button>}
    <Pop>{list.length > 0 && <PopLayer float as={HighlightGroup} role="menu" aria-label="动作" className="menu-panel sd-menu sd-actions" data-placement="up">
      {list.map((a, i) => { const sfx = a.do === 'sfx'; return <button key={a.label} type="button" role="menuitem" className="menu-item" data-at={(i === at && !sub) || undefined} data-sfx={sfx ? '' : undefined} aria-expanded={sfx ? Boolean(sub) : undefined} onPointerEnter={event => setSub(sfx ? event.currentTarget : null)} onClick={event => pick(a, event.currentTarget)}><span className="menu-item-label">{a.label}</span>{sfx ? <span className="sd-fill">{effects.slice(0, 3).map(e => e.name).join('、')}</span> : a.fill.trim() !== a.label && <span className="sd-fill">{a.fill}</span>}{sfx && <CaretDown size={14} className="sc-more" aria-hidden="true" />}</button> })}
    </PopLayer>}</Pop>
    {sub && list.length > 0 && <Tones anchor={sub} onPick={id => { setSub(null); setOpen(false); onAdd(newLine({ do: 'sfx', fx: id, vol: usual(id) })) }} />}
  </form></div>
}

function Line({ l, before, at, on, live, done, fresh, q, still, paused, edit, onEdit, onPlay, onPause, onPick, onHover, onBelow, onSave, onMove, onCopy, onDrop }) {
  const { kind } = useLang(), { who, main, how } = useColumns(), notes = useNotes(), grab = useDragControls(), press = useTwice()
  const draft = useDraft()(l, before), [bad, setBad] = useState(false), field = useRef(null), closing = useRef(false), body = useRef(null), sfx = l.do === 'sfx'
  useEffect(() => { if (edit) { closing.current = false; setBad(false); field.current.focus(); field.current.select() } }, [edit])
  // 认不出来的写法留在框里说明；直接点到别处就当没改
  const save = stay => {
    if (closing.current) return
    const text = field.current.value.trim(), next = text && text !== draft.text ? draft.make(text) : l
    if (!next && stay === true) { setBad(true); return }
    closing.current = true; onEdit(''); if (next && next !== l) { onSave(next); if (sfx) tryOut(next.fx, next.vol) }
  }
  return <Reorder.Item as="div" value={l} dragListener={false} dragControls={grab} className="sc-line" data-line={l.id} data-on={on || undefined} data-live={live || undefined} data-done={done || undefined} data-fresh={fresh || undefined} onPointerEnter={() => onHover(l)} onPointerLeave={() => onHover(null)}>
    <span className="sc-gut">{!still && <><button type="button" className="canvas-panel-icon" aria-label="在下方添加" data-shortcut="A" onClick={onBelow}><Plus size={16} /></button><span className="sd-grip" aria-label="拖动排序" onPointerDown={event => grab.start(event)}><DotsSixVertical size={16} aria-hidden="true" /></span></>}</span>
    <div className="sc-body" ref={body} {...noted(at)} onClick={edit ? undefined : press(onPick, () => onPlay(), Boolean(q))}>
      <span className="sd-who">{who(l)}</span>
      {edit ? <span className="sd-words"><textarea ref={field} rows={1} className="sd-edit" defaultValue={draft.text} aria-label="这一句" aria-invalid={bad || undefined} onChange={() => setBad(false)} onBlur={save} onKeyDown={event => { if (event.nativeEvent.isComposing) return; if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); save(true) } if (event.key === 'Escape') { event.stopPropagation(); closing.current = true; onEdit('') } }} />{bad && <em className="sc-bad" role="alert">{draft.eg ? `照「${draft.eg}」这样写` : '认不出这种写法'}</em>}</span>
        : <span className="sd-words" data-soft={(!l.text && !sfx) || undefined}><span data-code={code(l, kind)}><Mark text={main(l)} q={q} /></span>
          <Cannot l={l} />
          {sfx && on && !q && <span className="sc-vol" onClick={event => event.stopPropagation()}><Segments fold label="音量" value={LEVELS.reduce((a, b) => Math.abs(b[0] - l.vol) < Math.abs(a[0] - l.vol) ? b : a)[0]} onChange={vol => { onSave({ ...l, vol }); tryOut(l.fx, vol) }} options={LEVELS.map(([value, label]) => ({ value, label }))} /></span>}
          <Pins at={at} /></span>}
      {!edit && <span className="sc-how">{how(l)}</span>}
      {!edit && <span className="sc-do" onClick={event => event.stopPropagation()}>
        <PlayHere live={live} paused={paused} label="从这句开始播放" onPlay={onPlay} onPause={onPause} />
        <NoteHere run={() => notes.start(at, body.current.getBoundingClientRect())} />
        {draft && <button type="button" className="canvas-panel-icon" aria-label="修改" data-shortcut="E" onClick={() => onEdit(l.id)}><PencilSimple size={16} /></button>}
        <button type="button" className="canvas-panel-icon" aria-label="删除" data-shortcut="X" onClick={onDrop}><Trash size={16} /></button>
        {!still && <MoreMenu label="更多" items={[sfx ? { label: '试听', icon: SpeakerHigh, run: () => tryOut(l.fx, l.vol) } : { label: '只播放这句', icon: Play, run: () => onPlay(true) }, draft && { label: '修改', icon: PencilSimple, run: () => onEdit(l.id) }, { label: '上移', icon: ArrowUp, run: () => onMove(-1) }, { label: '下移', icon: ArrowDown, run: () => onMove(1) }, { label: '创建副本', icon: CopyPlus, run: onCopy }, '-', { label: '删除', icon: Trash, danger: true, run: onDrop }]} />}</span>}
    </div>
  </Reorder.Item>
}

const clock = s => s.world?.clock?.slice(11, 16)
export const early = (list, i) => { const now = list[i].world?.clock, last = list.slice(0, i).findLast(s => s.world?.clock)?.world.clock; return Boolean(now && last && now < last) }
/** 点一整行展开或收起，双击从这场开始演。拖的时候别的场都收起来，看得到要放到哪里。 */
function Scene({ s, i, at, on, open, over, late, still, hold, onHold, q, naming, timing, fields, onTime, live, paused, onFold, onPlay, onPause, menu, children }) {
  const { total } = useLang(), grab = useDragControls(), press = useTwice(), stop = event => event.stopPropagation()
  return <Reorder.Item as="section" layout="position" value={s} dragListener={false} dragControls={grab} className="sc-scene" data-on={on || undefined} data-hold={hold === s.id || undefined}>
    <header className="sc-head"><span className="sc-gut">{!still && <span className="sd-grip" aria-label="拖动排序" onPointerDown={event => { onHold(s.id, event.currentTarget); grab.start(event) }}><DotsSixVertical size={16} aria-hidden="true" /></span>}</span>
      <div className="sc-title" data-over={over || undefined} {...noted(at)} onClick={naming || timing ? undefined : press(onFold, () => onPlay(), open)}>
        <CaretDown size={14} aria-hidden="true" className="sc-fold" data-open={open || undefined} /><span className="sc-nth tabular-nums">第 {i + 1} 场</span>
        {naming ? <span className="sd-naming" onClick={stop}>{fields.name}</span> : <button type="button" className="sc-name" aria-expanded={open} data-no-tip=""><span><Mark text={s.name} q={q} /></span><Pins at={at} /></button>}
        {timing ? <span className="sd-naming sd-timing" onClick={stop}>{fields.time}</span> : clock(s) ? <button type="button" className="tabular-nums sd-clock-at" aria-label={`改时间，现在是 ${clock(s)}`} data-late={late || undefined} data-hint={late ? '比上一场早' : undefined} disabled={still} onClick={event => { event.stopPropagation(); onTime() }}>{clock(s)}</button> : <span />}
        <span className="sc-long tabular-nums">{s.manual ? '手动录' : s.lines.length ? secs(total(s)) : '空'}</span>
        <span className="sc-acts" onClick={stop}>{s.lines.length > 0 && <PlayHere live={live} paused={paused} label="从这场开始播放" onPlay={onPlay} onPause={onPause} />}<MoreMenu label="更多" items={menu} /></span>
      </div></header>
    {children}
  </Reorder.Item>
}

const typing = event => event.target.closest?.('input, textarea, [contenteditable], [role="menu"], [role="listbox"]') || document.querySelector('.modal, .hp-layer')
/** 剧本页左边：搜索、每一场、每一句 */
export function Script({ year, episode, scene, run, picked, hover, fresh, over, opened, setOpened, q, setQ, onScene, onPick, onHover, onPlay, onPause, onDrop, editing, onEdit, onSave, change, removed, onAddScene, onHand, onUnhand }) {
  const { whole, who } = useColumns(), notes = useNotes(), draft = useDraft()
  const [naming, setNaming] = useState(''), [timing, setTiming] = useState(''), [hold, setHold] = useState(''), [adding, setAdding] = useState(null), search = useRef(null), list = useRef(null), now = useRef({})
  const { scenes } = episode, want = q.trim(), still = Boolean(want) || Boolean(run)
  now.current = { scenes, scene, picked, hover, run, notes }
  useEffect(() => { if (!run?.line) return undefined; const timer = setTimeout(() => list.current?.querySelector('.sc-line[data-live]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 120); return () => clearTimeout(timer) }, [run?.line])
  useEffect(() => { if (run) setAdding(null) }, [Boolean(run)])
  useEffect(() => { if (want) setAdding(null) }, [want])
  const show = useCallback(id => setOpened(old => old.has(id) ? old : new Set(old).add(id)), [setOpened])
  const addTo = (s, after = null) => { setQ(''); onPick(s, null); show(s.id); setAdding({ scene: s.id, after }) }
  const act = useRef({})
  act.current = { addTo, onDrop, onEdit, draft }
  useEffect(() => {
    const key = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') { event.preventDefault(); search.current?.focus(); search.current?.select(); return }
      const { scenes, scene, picked, hover, run, notes } = now.current
      if (event.metaKey || event.ctrlKey || event.altKey || notes.on || notes.edit || typing(event)) return
      if (['KeyX', 'Backspace', 'Delete'].includes(event.code)) {
        const id = hover?.id ?? (run?.paused ? run.line : null) ?? picked, s = scenes.find(o => o.lines.some(l => l.id === id))
        if (s && !event.repeat) { event.preventDefault(); act.current.onDrop(s, s.lines.find(l => l.id === id)) }
        return
      }
      if (event.code === 'KeyE') {
        const id = hover?.id ?? run?.line ?? picked, s = scenes.find(o => o.lines.some(l => l.id === id)), at = s?.lines.findIndex(l => l.id === id)
        if (s && !event.repeat && act.current.draft(s.lines[at], s.lines.slice(0, at))) { event.preventDefault(); show(s.id); act.current.onEdit(id) }
        return
      }
      if (event.code !== 'KeyA' || run) return
      event.preventDefault()
      const id = hover?.id ?? picked, s = scenes.find(o => o.lines.some(l => l.id === id)) ?? scene
      act.current.addTo(s, s.lines.some(l => l.id === id) && s.lines.at(-1).id !== id ? id : null)
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [])
  // 收起别的场时，在上面补一段空白，手里这一场就还在指针下面
  const grip = (id, at) => {
    const box = list.current, top = at.getBoundingClientRect().top
    box.style.minHeight = box.offsetHeight + 'px'
    flushSync(() => setHold(id))
    box.style.paddingTop = Math.max(0, top - at.getBoundingClientRect().top) + 'px'
    addEventListener('pointerup', () => { box.style.paddingTop = box.style.minHeight = ''; setHold('') }, { once: true })
  }
  const one = (s, next) => change(e => ({ ...e, scenes: e.scenes.map(old => old.id === s.id ? next(old) : old) }))
  const lines = (s, next) => one(s, old => ({ ...old, lines: next(old.lines) }))
  const shift = (list, i, by) => { const to = i + by; if (to < 0 || to >= list.length) return list; const out = list.toSpliced(i, 1); out.splice(to, 0, list[i]); return out }
  const time = (s, text) => { const at = /^([01]?\d|2[0-3])[:：]([0-5]\d)$/.exec(text); if (at) one(s, old => ({ ...old, world: { ...old.world, clock: (old.world?.clock ?? `${year}-07-18T20:00`).slice(0, 11) + at[1].padStart(2, '0') + ':' + at[2] } })) }
  const copy = s => ({ ...s, id: newLine().id, name: s.name + ' 副本', takes: [], pick: null, manual: undefined, lines: s.lines.map(({ id: _, ...l }) => newLine(l)) })
  const fold = s => {
    if (want) { setQ(''); show(s.id); return onScene(s.id) }
    if (!opened.has(s.id)) { show(s.id); if (!run) onScene(s.id) } else setOpened(old => { const next = new Set(old); next.delete(s.id); return next })
    return setAdding(null)
  }
  const low = want.toLowerCase(), hits = want ? scenes.map((s, i) => ({ s, i, only: s.lines.filter(l => whole(l).toLowerCase().includes(low)) })).filter(o => o.only.length || o.s.name.toLowerCase().includes(low)) : null
  const all = scenes.every(s => opened.has(s.id)), first = hits?.find(o => o.only.length)
  const compose = (s, after) => <Composer lines={s.lines.slice(0, after ? s.lines.findIndex(l => l.id === after) + 1 : undefined)} onClose={() => setAdding(null)} onAdd={l => { lines(s, old => after ? old.toSpliced(old.findIndex(o => o.id === after) + 1, 0, l) : [...old, l]); if (l.do === 'sfx') { setAdding(null); onPick(s, l) } else if (after) setAdding({ scene: s.id, after: l.id }) }} />
  return <>
    <div className="sc-bar"><FilterToolbar label="搜索"><ToolbarSearch always value={q} onChange={setQ} inputRef={search} label="搜索剧本" clearLabel="清空" placeholder="搜索台词、动作、场名" onSubmit={() => { if (first) onPick(first.s, first.only[0], true) }} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setQ(''); event.currentTarget.blur() } }} /></FilterToolbar>
      {hits ? <span className="sc-hits tabular-nums" role="status">{hits.reduce((n, o) => n + o.only.length, 0)} 句</span> : <button type="button" className="toolbar-button" onClick={() => { setAdding(null); setOpened(all ? new Set() : new Set(scenes.map(s => s.id))) }}>{all ? '全部收起' : '全部展开'}</button>}</div>
    {hits && !hits.length && <p className="sc-none">没有找到「{want}」</p>}
    <Reorder.Group as="div" ref={list} axis="y" className="sc-script" style={{ '--who': roomFor(scenes.flatMap(s => s.lines.map(who)), 13, 60, 124) }} values={scenes} onReorder={next => { if (!hits) change(e => ({ ...e, scenes: next.map(s => e.scenes.find(o => o.id === s.id)) })) }}>
      {(hits ?? scenes.map((s, i) => ({ s, i }))).map(({ s, i, only }) => {
        const playing = run?.scene === s.id, open = only ? only.length > 0 : (opened.has(s.id) || playing) && !hold, at = { kind: 'scene', ep: episode.id, scene: s.id }
        return <Scene key={s.id} s={s} i={i} at={at} on={s.id === scene.id} open={open} over={over === s.id} late={early(scenes, i)} still={still} hold={hold} onHold={grip} q={want} naming={naming === s.id} timing={timing === s.id} onTime={() => setTiming(s.id)} live={playing} paused={run?.paused} onFold={() => fold(s)} onPlay={() => onPlay(s)} onPause={onPause}
          fields={{ name: <RenameField value={s.name} label="场名" saveLabel="保存" maxLength={20} onSave={name => one(s, old => ({ ...old, name }))} onClose={() => setNaming('')} />, time: <RenameField value={clock(s) ?? ''} label="这一场的时间" saveLabel="保存" maxLength={5} onSave={text => time(s, text)} onClose={() => setTiming('')} /> }}
          menu={[...(s.manual ? [{ label: '改回照剧本', icon: ArrowDown, run: () => onUnhand(s) }] : [{ label: '手动录这一场', icon: Cursor, run: () => onHand(s) }, ...(spare(s) ? [{ label: '改用已有录制', icon: History, run: () => onUnhand(s, spare(s).id) }] : [])]), '-', { label: '批注', icon: Note, run: () => { const hit = aimed(document.querySelector(`.sc-title[data-note*='"scene":"${s.id}"']`)); notes.start(hit.at, hit.rect) } }, { label: '重命名', icon: PencilSimple, run: () => setNaming(s.id) }, { label: '改时间', icon: History, run: () => setTiming(s.id) }, { label: '创建副本', icon: CopyPlus, run: () => change(e => ({ ...e, scenes: e.scenes.toSpliced(i + 1, 0, copy(s)) })) }, { label: '上移', icon: ArrowUp, run: () => change(e => ({ ...e, scenes: shift(e.scenes, i, -1) })) }, { label: '下移', icon: ArrowDown, run: () => change(e => ({ ...e, scenes: shift(e.scenes, i, 1) })) }, '-', { label: '删除', icon: Trash, danger: true, run: () => { if (s.id === scene.id && scenes.length > 1) onScene(scenes.find(o => o.id !== s.id).id); change(e => ({ ...e, scenes: e.scenes.filter(o => o.id !== s.id) })); removed(`已删除「${s.name}」`) } }]}>
          {open && <div className="sc-lines"><Reorder.Group as="div" axis="y" values={s.lines} onReorder={next => { if (!only) lines(s, () => next) }}>
            {(only ?? s.lines).flatMap(l => { const k = s.lines.indexOf(l); return [<Line key={l.id} l={l} before={s.lines.slice(0, k)} edit={editing === l.id} onEdit={onEdit} at={{ kind: 'line', ep: episode.id, scene: s.id, line: l.id }} q={want} still={still} fresh={fresh?.has(l.id)} on={picked === l.id} live={playing && run.line === l.id} done={playing && run.at > k} paused={run?.paused} onPause={onPause} onPlay={only => onPlay(s, l, only === true)} onHover={onHover} onPick={() => onPick(s, l, Boolean(want))} onBelow={() => addTo(s, l.id)}
              onSave={next => onSave(s, next)} onMove={by => lines(s, old => shift(old, old.findIndex(o => o.id === l.id), by))} onCopy={() => { const { id, ...more } = l; lines(s, old => old.toSpliced(old.findIndex(o => o.id === id) + 1, 0, newLine(more))) }} onDrop={() => onDrop(s, l)} />,
              adding?.scene === s.id && adding.after === l.id && !still && <div key="add">{compose(s, l.id)}</div>] })}</Reorder.Group>
            {!still && (adding?.scene === s.id && !s.lines.some(l => l.id === adding.after) ? compose(s, null) : <button type="button" className="sc-add" data-help={s.id === scene.id ? 'add-line' : undefined} onClick={() => addTo(s)}><Plus size={16} />添加动作{s.id === scene.id && <Keys label="A" />}</button>)}</div>}
        </Scene> })}
    </Reorder.Group>
    {!still && <div className="sc-last"><button type="button" className="sc-add" onClick={() => { const s = onAddScene(); show(s.id); setAdding({ scene: s.id, after: null }) }}><Plus size={16} />添加一场</button></div>}
  </>
}

/** 拍摄页左边的剧本：只看和点着演，不改 */
export function Cues({ episode, scene, run, onScene, onRun }) {
  const { kind, total } = useLang(), { who, main, how } = useColumns(), list = useRef(null)
  // 这里窄，没有第三列：不是说出来的话，前面写明在做什么，免得读成台词
  const lead = l => ['say', 'reply', 'sfx'].includes(l.do) ? '' : how(l)
  useEffect(() => { if (run?.line) list.current?.querySelector('.sd-line[data-live]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [run?.line])
  return <div className="sd-script" ref={list} style={{ '--who': roomFor(episode.scenes.flatMap(s => s.lines.map(who)), 12, 52, 88) }}>{episode.scenes.map((s, i) => { const on = s.id === scene.id, playing = run?.scene === s.id, at = { kind: 'scene', ep: episode.id, scene: s.id }
    return <section key={s.id} className="sd-scene" data-on={on || undefined}>
      <header className="sd-scene-head" {...noted(at)} onClick={() => onScene(s.id)}><CaretDown size={14} aria-hidden="true" className="sd-caret" /><button type="button" className="sd-scene-name" aria-expanded={on} data-no-tip="">第 {i + 1} 场<b>{s.name}</b></button>{clock(s) && <span className="tabular-nums sd-clock-at">{clock(s)}</span>}<Pins at={at} /><span className="tabular-nums sd-scene-time">{s.lines.length ? secs(total(s)) : '空'}</span></header>
      {on && <HighlightGroup className="sd-lines" rowSelector=".sd-line"><div>{s.lines.map((l, k) => { const at = { kind: 'line', ep: episode.id, scene: s.id, line: l.id }
        return <div key={l.id} className="sd-line" data-highlight-row="" {...noted(at)} data-live={(playing && run.line === l.id) || undefined} data-done={(playing && run.at > k) || undefined} onClick={() => onRun(l)}><span className="sd-who">{who(l)}</span><span className="sd-words" data-soft={(!l.text && l.do !== 'sfx') || undefined}>{lead(l) && <span className="sc-lead">{lead(l)}</span>}<span data-code={code(l, kind)}>{main(l)}</span><Cannot l={l} /></span><Pins at={at} /></div> })}</div></HighlightGroup>}
    </section> })}</div>
}

/** 演着的时候每一帧画一次。at 是这一场演到第几秒，按每句大约多长来算；clock 是设备里的时间，暂停时不走 */
export function useBeat(run, scenes, clock, draw) {
  const { seconds, total } = useLang(), now = useRef(null)
  now.current = { run, scenes, clock, draw }
  useEffect(() => {
    if (!run) return undefined
    let raf
    const tick = () => {
      const { run: r, scenes, clock, draw } = now.current, s = scenes.find(o => o.id === r?.scene)
      if (s && r.at >= 0) { const l = s.lines[r.at], gone = r.since === undefined || !l ? 0 : Math.min(1, (clock() - r.since) / 1000 / (seconds(l) || 1)); draw({ s, l, gone, at: total({ lines: s.lines.slice(0, r.at) }) + (l ? seconds(l) * gone : 0), all: total(s) }) }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [Boolean(run), seconds, total])
}

/** 进度条：一场一组，一小段是一句，越宽越长，下面的细线是音效从响到停。拖场名换顺序。 */
export function Strip({ episode, scene, run, picked, hover, clock, onScene, onLine, onPlay, onOver, onHover, onNote, change }) {
  const { seconds, total, write } = useLang(), { main, who } = useColumns(), { list } = useNotes(), { scenes } = episode
  const crowd = scenes.length > 8, box = useRef(null), follow = useRef(null), from = useRef(0), marked = new Set(list.map(n => n.at.line)), here = scenes.findIndex(s => s.id === run?.scene)
  // 从哪一场开始演的，前面没演的不算演过
  if (!run) from.current = -1; else if (from.current < 0 && here >= 0) from.current = here
  useEffect(() => { if (crowd) box.current.querySelector('.sc-cel[data-on]')?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }) }, [scene.id, crowd])
  useBeat(run, scenes, clock, ({ l, gone, at, all }) => {
    const root = box.current?.parentElement, needle = root?.querySelector('.sc-needle')
    if (!needle) return
    needle.style.left = Math.min(1, at / (all || 1)) * 100 + '%'
    root.querySelector(`[data-seg="${l?.id}"]`)?.style.setProperty('--gone', gone)
    if (!follow.current) return
    const r = root.getBoundingClientRect(), half = follow.current.offsetWidth / 2
    follow.current.style.left = Math.max(half, Math.min(r.width - half, needle.getBoundingClientRect().left + 1 - r.left)) + 'px'
  })
  return <>
    <Reorder.Group as="div" axis="x" ref={box} className="sc-strip" aria-label="播放顺序" values={scenes} onReorder={next => change(e => ({ ...e, scenes: next.map(s => e.scenes.find(o => o.id === s.id)) }))}>
      {scenes.map((s, i) => { let sum = 0; const spots = s.lines.map((l, k) => { const at = sum; sum += seconds(l); return { l, k, at, long: seconds(l) } })
        return <Cel key={s.id} s={s} i={i} at={{ kind: 'scene', ep: episode.id, scene: s.id }} on={s.id === scene.id} big={!crowd || s.id === scene.id} crowd={crowd} all={total(s)} onScene={onScene} onPlay={onPlay} onOver={onOver}>{(big, all) => { const past = here > i && i >= from.current, now = i === here && run.at >= 0
          return <><div className="sc-segs">{big ? spots.filter(o => o.long > 0).map(({ l, k, long }) => <button key={l.id} type="button" className="sc-seg" data-seg={l.id} data-kind={l.do === 'wait' ? 'wait' : l.text ? 'say' : undefined} data-over={hover?.id === l.id || undefined} data-pick={picked === l.id || undefined} data-noted={marked.has(l.id) || undefined} {...noted({ kind: 'line', ep: episode.id, scene: s.id, line: l.id })} data-hint={`${write(l).split('\n')[0]}，${long.toFixed(1)} 秒　批注`} data-shortcut="C" aria-label={`${who(l)} ${main(l).split('\n')[0]}`} style={{ flexGrow: long, '--gone': past || (now && run.at > k) ? 1 : 0 }} onPointerEnter={() => onHover(l)} onPointerLeave={() => onHover(null)} onClick={event => { if (event.detail > 1) { if (event.detail === 2) onPlay(s, l) } else onLine(s, l) }} />)
            : <button type="button" className="sc-seg" aria-label={s.name} style={{ '--gone': past ? 1 : 0 }} onClick={() => onScene(s.id)} />}</div>
            <div className="sc-marks">{big && spots.filter(o => o.l.do === 'sfx').map(({ l, at }) => { const e = effectOf(l.fx); return e && <button key={l.id} type="button" className="sc-tone" aria-label={`音效 ${e.name}`} data-hint={`音效 ${e.name}，${e.seconds.toFixed(1)} 秒`} style={{ left: at / (all || 1) * 100 + '%', width: Math.max(1, Math.min(e.seconds, all - at) / (all || 1) * 100) + '%' }} onClick={() => onLine(s, l)} /> })}</div>
            {now && big && <i className="sc-needle" />}</> }}</Cel> })}
    </Reorder.Group>
    {run && run.at >= 0 && <span ref={follow} className="sc-follow"><NoteHere run={onNote} /></span>}
  </>
}
function Cel({ s, i, at, on, big, crowd, all, onScene, onPlay, onOver, children }) {
  const grab = useDragControls(), moved = useRef(false)
  return <Reorder.Item as="div" value={s} dragListener={false} dragControls={grab} onDragStart={() => { moved.current = true }} className="sc-cel" data-on={on || undefined} style={crowd ? { flex: big ? '1 0 300px' : '0 0 30px' } : { flexGrow: Math.max(6, all) }} onPointerEnter={() => onOver(s.id)} onPointerLeave={() => onOver('')}>
    <button type="button" className="sc-tag" data-no-tip={big ? '' : undefined} data-hint={big ? undefined : s.name} aria-label={`第 ${i + 1} 场 ${s.name}，${all ? secs(all) : '空'}`} {...noted(at)} onPointerDown={event => { moved.current = false; grab.start(event) }} onClick={event => { if (moved.current) return; if (event.detail > 1) { if (event.detail === 2) onPlay(s) } else onScene(s.id) }}><em className="tabular-nums">{i + 1}</em>{big && s.name}</button>
    {children(big, all)}
  </Reorder.Item>
}

/** 演到这一场的几分几秒 */
export function Clock({ run, scenes, clock }) {
  const { total } = useLang(), el = useRef(null), i = scenes.findIndex(s => s.id === run.scene)
  useBeat(run, scenes, clock, ({ at }) => { const text = mmss(at); if (el.current && el.current.textContent !== text) el.current.textContent = text })
  return <span className="sc-time tabular-nums">第 {i + 1} 场 <b ref={el}>0:00</b> / {mmss(total(scenes[i] ?? { lines: [] }))}</span>
}
