// 系统和应用的选法，新建项目和设置共用。内容都来自各系统的清单
import { useEffect, useRef, useState } from 'react'
import { chosen, sizeOf, systems } from '../src/systems/index.js'
import { HighlightGroup, SwitchTrack } from './kit'

const list = Object.values(systems)
/** 那一年最常见的那个系统 */
export const usual = year => (list.find(s => year >= s.years[0] && year <= s.years[1]) ?? systems.windows).id
const off = ({ years: [from, to] }, year) => year < from ? `这版 ${from} 年才有` : year > to ? `${to} 年以后少见` : ''

export const SystemRows = ({ value, year, onChange }) => <HighlightGroup className="pick" role="radiogroup" aria-label="系统" rowSelector=".pick-row">{list.map(s => <button key={s.id} type="button" role="radio" aria-checked={value === s.id} className="pick-row" data-highlight-row="" data-on={value === s.id || undefined} data-no-tip="" onClick={() => onChange(s.id)}>
  <img src={'../' + s.icon} alt="" /><span><b>{s.name}</b><small>{s.version}</small></span>{off(s, year) && <em>{off(s, year)}</em>}</button>)}</HighlightGroup>

export function AppRows({ system, picked, onChange, onShow }) {
  const all = Object.entries(system.apps)
  return <HighlightGroup className="pick" aria-label="应用" rowSelector=".pick-row">{all.map(([id, app]) => { const on = app.always || picked.includes(id)
    return <button key={id} type="button" role="switch" aria-checked={on} aria-disabled={app.always || undefined} data-hint={app.always ? '系统自带，去不掉' : undefined} data-no-tip={app.always ? undefined : ''} className="pick-row" data-highlight-row="" onClick={() => { if (app.always) return onShow?.(id); const next = all.map(([key]) => key).filter(key => key === id ? !on : picked.includes(key)); onChange(next); return onShow?.(on ? '' : id) }}>
      <img src={'../' + app.icon} alt="" /><span><b>{app.name}</b><small>{app.version}</small></span><SwitchTrack on={on} /></button> })}</HighlightGroup>
}

/** 能选的画面比例，写上导出来多大 */
export const ratios = system => systems[system].sizes.map(s => ({ value: s.name, label: `${s.name} ${s.w * (s.scale ?? 1)}×${s.h * (s.scale ?? 1)}` }))

/** 真的那台设备，缩小了看。show 是刚选上的应用，打开给人看一眼 */
export function Preview({ system, ratio, year, apps, show }) {
  const frame = useRef(null), box = useRef(null), [ready, setReady] = useState(null), [room, setRoom] = useState([1, 1]), { w, h } = sizeOf(system, ratio), key = system + chosen(system, apps)
  useEffect(() => { const el = box.current, watch = new ResizeObserver(() => setRoom([el.clientWidth, el.clientHeight])); watch.observe(el); return () => watch.disconnect() }, [])
  useEffect(() => {
    let live = true, timer
    const look = async () => {
      const s = frame.current?.contentWindow?.stage
      if (s?.system !== system) { timer = setTimeout(look, 60); return }
      await s.load({ apps, people: [{ id: 'me', name: '我' }] })
      if (!live) return
      s.size(w, h); s.mute(true); s.reset({ open: show ? [show] : systems[system].open, world: { clock: `${year}-07-18T10:09` } }); setReady(key)
    }
    look(); return () => { live = false; clearTimeout(timer) }
  }, [key])
  useEffect(() => { if (ready === key && show) frame.current.contentWindow.stage.launch(show) }, [show, ready, key])
  useEffect(() => { if (ready === key) frame.current.contentWindow.stage.size(w, h) }, [w, h, ready, key])
  const k = Math.min(room[0] / w, room[1] / h)
  return <div ref={box} className="pj-preview"><div style={{ width: w * k, height: h * k, opacity: ready === key ? 1 : 0 }}><iframe key={key} ref={frame} title="预览" inert src={`/stage.html?system=${system}`} style={{ width: w, height: h, transform: `scale(${k})` }} /></div></div>
}
