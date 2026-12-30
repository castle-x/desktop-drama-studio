import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { newLine } from './store'
import { useLang } from './lang'
import { noted, Pins, useNotes } from './notes'
import { ArrowDown, ArrowUp, CaretDown, CopyPlus, DotsSixVertical, HighlightGroup, History, MoreMenu, Note, PencilSimple, Play, Plus, RenameField, Reorder, Pop, PopLayer, Stop, Trash, useDragControls, within } from './kit'

export const secs = s => s < 60 ? Math.round(s) + ' 秒' : `${Math.floor(s / 60)} 分 ${String(Math.round(s % 60)).padStart(2, '0')} 秒`

/** 一句剧本：左边是谁，右边是说的话或做的事。说的话是正文，动作弱一级。 */
function Line({ l, at, on, live, done, fresh, tight, onPick, onHover, onRun, onStop, onSave, onMove, onCopy, onDrop }) {
  const { act, kind, missing, name } = useLang(), grab = useDragControls(), [edit, setEdit] = useState(false), field = useRef(null), closing = useRef(false)
  useEffect(() => { if (edit) { closing.current = false; field.current.focus(); field.current.select() } }, [edit])
  const notes = useNotes(), root = useRef(null)
  const save = () => { if (closing.current) return; closing.current = true; const text = field.current.value.trim(); if (text && text !== l.text) onSave(text); setEdit(false) }
  return <Reorder.Item as="div" ref={root} {...noted(at)} value={l} dragListener={false} dragControls={grab} className="sd-line" data-highlight-row="" data-on={on || undefined} data-live={live || undefined} data-done={done || undefined} data-fresh={fresh || undefined}
    onPointerEnter={() => onHover(l)} onPointerLeave={() => onHover(null)} onClick={() => onPick(l)} onDoubleClick={() => { if (l.text && !tight) setEdit(true) }}>
    {!tight && <span className="sd-grip" aria-label="拖动排序" onPointerDown={event => grab.start(event)}><DotsSixVertical size={16} aria-hidden="true" /></span>}
    <span className="sd-who">{name(l.who) || (l.do === 'out' ? '屏幕' : '')}</span>
    <span className="sd-words" data-kind={l.do}>{edit ? <textarea ref={field} rows={1} className="sd-edit" defaultValue={l.text} aria-label="这一句" onBlur={save} onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.nativeEvent.isComposing) return; if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); save() } if (event.key === 'Escape') { event.stopPropagation(); closing.current = true; setEdit(false) } }} />
      : <>{kind(l).lead && <i>{kind(l).lead(l)}</i>}{l.text ? <span data-code={(l.text.includes('\n') || (kind(l).mono && !(l.do === 'out' && l.who))) || undefined}>{l.text}</span> : <i>{act(l)}</i>}{l.do === 'free' && <em className="history-pill">自由演</em>}{missing(l) && <em className="history-pill" data-hint="这个项目没有选用会做这件事的应用，在设置里打开">演不了</em>}</>}</span>
    <Pins at={at} />
    {!edit && <span className="sd-acts" onClick={event => event.stopPropagation()}>
      {live && !tight ? <button type="button" className="canvas-panel-icon" aria-label="停止" onClick={onStop}><Stop size={14} weight="fill" /></button> : <button type="button" className="canvas-panel-icon" aria-label="只演这句" onClick={() => onRun(l)}><Play size={14} weight="fill" /></button>}
      {!tight && <button type="button" className="canvas-panel-icon" aria-label="批注" onClick={() => notes.start(at, root.current.getBoundingClientRect())}><Note size={16} /></button>}
      {!tight && <MoreMenu label="更多" items={[l.text && { label: '修改', icon: PencilSimple, run: () => setEdit(true) }, { label: '上移', icon: ArrowUp, run: () => onMove(l, -1) }, { label: '下移', icon: ArrowDown, run: () => onMove(l, 1) }, { label: '创建副本', icon: CopyPlus, run: () => onCopy(l) }, '-', { label: '删除', icon: Trash, danger: true, run: () => onDrop(l) }]} />}
    </span>}
  </Reorder.Item>
}

/** 场的末尾写下一句：照平时写剧本的样子写，右边说明它会被当成什么。想不起写法就按 / 找。 */
function Composer({ onAdd, lines }) {
  const { actions, kind, read } = useLang()
  const [text, setText] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0), field = useRef(null), root = useRef(null)
  const typed = text.startsWith('/') ? text.slice(1).trim() : '', list = open || text.startsWith('/') ? actions.filter(a => !typed || a.label.includes(typed)) : [], line = text.trim() && !text.startsWith('/') ? read(text, lines) : null
  useEffect(() => { if (!open) return undefined; const away = event => { if (!within(root.current, event.target)) setOpen(false) }; document.addEventListener('pointerdown', away); return () => document.removeEventListener('pointerdown', away) }, [open])
  const pick = a => { setText(a.fill); setOpen(false); setAt(0); requestAnimationFrame(() => { field.current.focus(); field.current.setSelectionRange(a.fill.length, a.fill.length) }) }
  const add = () => { if (!line) return field.current.focus(); onAdd(newLine(line)); setText(''); return undefined }
  const key = event => {
    if (event.nativeEvent.isComposing) return
    if (list.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); setAt(i => (i + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length) }
    else if (event.key === 'Escape' && list.length) { event.stopPropagation(); setOpen(false); setText('') }
    else if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); if (list.length) pick(list[Math.min(at, list.length - 1)]); else add() }
  }
  return <form className="sd-compose" data-help="add-line" ref={root} onSubmit={event => { event.preventDefault(); add() }}>
    <button type="button" className="canvas-panel-icon" aria-label="动作" data-shortcut="/" aria-expanded={list.length > 0} onClick={() => { setText(''); setOpen(on => !on); field.current.focus() }}><Plus size={16} /></button>
    <textarea ref={field} rows={1} value={text} aria-label="写下一句" placeholder={actions.find(a => a.do === 'say') ? actions.find(a => a.do === 'say').fill + '在吗' : actions.find(a => a.do === 'open').fill} onChange={event => { setText(event.target.value); setAt(0); setOpen(false) }} onKeyDown={key} />
    {line && <button type="submit" className="history-pill sd-as" aria-label={'添加' + kind(line).label} data-shortcut="回车">{kind(line).label}</button>}
    <Pop>{list.length > 0 && <PopLayer float as={HighlightGroup} role="menu" aria-label="动作" className="menu-panel sd-menu sd-actions" data-placement="up">
      {list.map((a, i) => <button key={a.label} type="button" role="menuitem" className="menu-item" data-at={i === at || undefined} onClick={() => pick(a)}><span className="menu-item-label">{a.label}</span><span className="sd-fill">{a.fill}</span></button>)}
    </PopLayer>}</Pop>
  </form>
}

const clock = s => s.world?.clock?.slice(11, 16)
export const early = (list, i) => { const now = list[i].world?.clock, last = list.slice(0, i).findLast(s => s.world?.clock)?.world.clock; return Boolean(now && last && now < last) }
/** 整场拖着走。拖的时候别的场都收起来，看得到要放到哪里。 */
function Scene({ s, on, tight, hold, onHold, children }) {
  const grab = useDragControls()
  return <Reorder.Item as="section" layout="position" value={s} dragListener={false} dragControls={grab} className="sd-scene" data-on={on || undefined} data-hold={hold === s.id || undefined}>{children(tight ? null : <span className="sd-grip" aria-label="拖动排序" onClick={event => event.stopPropagation()} onPointerDown={event => { onHold(s.id, event.currentTarget); grab.start(event) }}><DotsSixVertical size={16} aria-hidden="true" /></span>)}</Reorder.Item>
}

export function Script({ year, episode, scene, tight, run, picked, fresh, busy, over, onScene, onPick, onHover, onRun, onStop, change, removed, onAddScene }) {
  const { total } = useLang(), [naming, setNaming] = useState(''), [timing, setTiming] = useState(''), [hold, setHold] = useState('')
  useEffect(() => { if (run?.line) document.querySelector('.sd-line[data-live]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [run?.line])
  // 收起别的场时，在上面补一段空白，手里这一场就还在指针下面
  const list = useRef(null)
  const grip = (id, at) => {
    const box = list.current, top = at.getBoundingClientRect().top
    box.style.minHeight = box.offsetHeight + 'px'
    flushSync(() => setHold(id))
    box.style.paddingTop = Math.max(0, top - at.getBoundingClientRect().top) + 'px'
    addEventListener('pointerup', () => { box.style.paddingTop = box.style.minHeight = ''; setHold('') }, { once: true })
  }
  const one = (s, next) => change(e => ({ ...e, scenes: e.scenes.map(old => old.id === s.id ? next(old) : old) }))
  const lines = (s, next) => one(s, old => ({ ...old, lines: typeof next === 'function' ? next(old.lines) : next }))
  const shift = (list, l, by) => { const i = list.indexOf(l), to = i + by; if (to < 0 || to >= list.length) return list; const out = list.toSpliced(i, 1); out.splice(to, 0, l); return out }
  const time = (s, text) => { const at = /^([01]?\d|2[0-3])[:：]([0-5]\d)$/.exec(text); if (at) one(s, old => ({ ...old, world: { ...old.world, clock: (old.world?.clock ?? `${year}-07-18T20:00`).slice(0, 11) + at[1].padStart(2, '0') + ':' + at[2] } })) }
  const copy = s => ({ ...s, id: newLine().id, name: s.name + ' 副本', takes: [], pick: null, lines: s.lines.map(({ id: _, ...l }) => newLine(l)) })
  return <div className="sd-script" data-tight={tight || undefined}>
    <Reorder.Group as="div" ref={list} axis="y" values={episode.scenes} onReorder={next => change(e => ({ ...e, scenes: next.map(s => e.scenes.find(o => o.id === s.id)) }))}>
    {episode.scenes.map((s, i) => {
      const on = s.id === scene.id, playing = run?.scene === s.id, late = early(episode.scenes, i)
      return <Scene key={s.id} s={s} on={on} tight={tight} hold={hold} onHold={grip}>{grip => <>
        <header className="sd-scene-head" data-over={over === s.id || undefined} {...noted({ kind: 'scene', ep: episode.id, scene: s.id })} onClick={() => onScene(s.id)}>
          {grip}<CaretDown size={14} aria-hidden="true" className="sd-caret" />
          {naming === s.id ? <span className="sd-naming" onClick={event => event.stopPropagation()}><RenameField value={s.name} label="场名" saveLabel="保存" maxLength={20} onSave={name => one(s, old => ({ ...old, name }))} onClose={() => setNaming('')} /></span>
            : <button type="button" className="sd-scene-name" aria-expanded={on} data-no-tip="">第 {i + 1} 场<b>{s.name}</b></button>}
          {timing === s.id ? <span className="sd-naming sd-timing" onClick={event => event.stopPropagation()}><RenameField value={clock(s) ?? ''} label="这一场的时间" saveLabel="保存" maxLength={5} onSave={text => time(s, text)} onClose={() => setTiming('')} /></span>
            : clock(s) && naming !== s.id && (tight ? <span className="tabular-nums sd-clock-at">{clock(s)}</span> : <button type="button" className="tabular-nums sd-clock-at" aria-label={`改时间，现在是 ${clock(s)}`} data-late={late || undefined} data-hint={late ? '比上一场早' : undefined} onClick={event => { event.stopPropagation(); setTiming(s.id) }}>{clock(s)}</button>)}
          <Pins at={{ kind: 'scene', ep: episode.id, scene: s.id }} />
          <span className="tabular-nums sd-scene-time">{s.lines.length ? secs(total(s)) : '空'}</span>
          {!tight && <span className="sd-scene-acts"><MoreMenu label="更多" items={[{ label: '重命名', icon: PencilSimple, run: () => setNaming(s.id) }, { label: '改时间', icon: History, run: () => setTiming(s.id) }, { label: '创建副本', icon: CopyPlus, run: () => change(e => ({ ...e, scenes: e.scenes.toSpliced(i + 1, 0, copy(s)) })) }, { label: '上移', icon: ArrowUp, run: () => change(e => ({ ...e, scenes: shift(e.scenes, e.scenes[i], -1) })) }, { label: '下移', icon: ArrowDown, run: () => change(e => ({ ...e, scenes: shift(e.scenes, e.scenes[i], 1) })) }, '-', { label: '删除', icon: Trash, danger: true, run: () => { if (on && episode.scenes.length > 1) onScene(episode.scenes.find(o => o.id !== s.id).id); change(e => ({ ...e, scenes: e.scenes.filter(o => o.id !== s.id) })); removed(`已删除「${s.name}」`) } }]} /></span>}
        </header>
        {on && !hold && <>
          <HighlightGroup className="sd-lines" rowSelector=".sd-line"><Reorder.Group as="div" axis="y" values={s.lines} onReorder={next => lines(s, next)}>
            {s.lines.map((l, k) => <Line key={l.id} l={l} at={{ kind: 'line', ep: episode.id, scene: s.id, line: l.id }} tight={tight} fresh={fresh?.has(l.id)} on={picked === l.id} live={playing && run.line === l.id} done={playing && run.at > k} onPick={onPick} onHover={onHover} onRun={onRun} onStop={onStop}
              onSave={text => lines(s, list => list.map(o => o.id === l.id ? { ...o, text } : o))} onMove={(m, by) => lines(s, list => shift(list, m, by))} onCopy={({ id, ...m }) => lines(s, list => list.toSpliced(list.findIndex(o => o.id === id) + 1, 0, newLine(m)))} onDrop={m => { lines(s, list => list.filter(o => o !== m)); removed('已删除这一句') }} />)}
          </Reorder.Group></HighlightGroup>
          {!tight && !busy && <Composer lines={s.lines} onAdd={l => lines(s, list => [...list, l])} />}
        </>}
      </>}</Scene>
    })}
    </Reorder.Group>
    {!tight && !busy && <button type="button" className="toolbar-button sd-add-scene" onClick={onAddScene}><Plus size={16} />添加一场</button>}
  </div>
}

/** 场次条：一格是一场，越宽越长。左边调顺序它跟着动，拖它左边也跟着动。 */
export function Strip({ episode, scene, run, onScene, onOver, change }) {
  const { total } = useLang(), moved = useRef(false)
  return <Reorder.Group as="div" axis="x" className="st-strip" aria-label="播放顺序" values={episode.scenes} onReorder={next => { moved.current = true; change(e => ({ ...e, scenes: next.map(s => e.scenes.find(o => o.id === s.id)) })) }}>
    {episode.scenes.map((s, i) => { const all = total(s), playing = run?.scene === s.id && run.at >= 0, gone = playing ? total({ lines: s.lines.slice(0, run.at) }) / (all || 1) : 0
      return <Reorder.Item as="button" type="button" key={s.id} value={s} className="sd-cel st-cel" data-on={s.id === scene.id || undefined} data-empty={!s.lines.length || undefined} style={{ flexGrow: Math.max(6, all), '--gone': playing ? gone : 0 }} aria-label={`第 ${i + 1} 场 ${s.name}，${all ? secs(all) : '空'}`} data-hint={`${s.name}，${all ? secs(all) : '空'}`} {...noted({ kind: 'scene', ep: episode.id, scene: s.id })}
        onPointerEnter={() => onOver(s.id)} onPointerLeave={() => onOver('')} onPointerDown={() => { moved.current = false }} onClick={() => { if (!moved.current) onScene(s.id) }}><span><em className="tabular-nums">{i + 1}</em>{s.name}</span></Reorder.Item> })}
  </Reorder.Group>
}
