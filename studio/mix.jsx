// 后期的声音面板：片子里用到的每种声音各一条，边放边拖。
// 用到了哪些，是在后台把整集快进演一遍听出来的，所以剧本里没写的点击、打字和提示音也在。
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { effectOf } from '../src/effects.js'
import { about, BED, effectGain, FILM, gainOf, KINDS, RANGE } from '../src/loudness.js'
import { sizeOf, systems } from '../src/systems/index.js'
import { wait } from './api'
import { useLang } from './lang'
import { Play, Segments, Stop } from './kit'
import { hush, listen, playEffect, playSample, size } from './sound'

const known = new Map(), db = gain => 20 * Math.log10(gain), half = v => Math.round(v * 2) / 2
const [LEAST, MOST] = RANGE, order = Object.keys(KINDS), clip = v => Math.max(LEAST, Math.min(MOST, v))
const effectUrl = id => new URL(`../assets/effects/${id}.mp3`, document.baseURI).href

/** 后台那台设备，快进演完整集，记下响过什么 */
function Scan({ project, episode, onDone }) {
  const frame = useRef(null), { missing } = useLang(), system = systems[project.system], { w, h } = sizeOf(project.system, project.ratio)
  useEffect(() => {
    let live = true
    const stage = () => frame.current?.contentWindow?.stage, found = new Map()
    const run = async () => {
      while (!stage()) { await wait(80); if (!live) return }
      const it = stage(), all = episode.scenes
      await it.load({ apps: project.apps, people: project.characters }); it.size(w, h)
      let nth = 0
      it.listen((name, url, by) => {
        if (all[nth].takes.some(t => t.id === all[nth].manual)) return
        const one = found.get(name) ?? { name, by: 0, urls: new Set(), scenes: new Set() }
        one.by = Math.max(one.by, by); one.urls.add(url); one.scenes.add(nth + 1); found.set(name, one)
      })
      it.reset(all[0]); it.actor(''); await it.skip(true)
      for (; nth < all.length; nth++) {
        if (nth) it.enter(all[nth])
        for (const [k, l] of all[nth].lines.entries()) {
          if (!live) return
          if (l.do !== 'sfx' && l.do !== 'zoom' && !missing(l)) try { await it.perform(l, all[nth].lines.slice(k + 1).find(o => o.do !== 'sfx' && o.do !== 'zoom')) } catch { /* 演不了的句子不出声 */ }
        }
      }
      nth--
      // 量一遍文件，几个轮着放的按最响的算
      const list = await Promise.all([...found.values()].map(async o => {
        const sizes = await Promise.all([...o.urls].map(async url => [url, await size(o.name, url)])), top = sizes.reduce((a, b) => b[1].loud > a[1].loud ? b : a)
        return { key: o.name, by: o.by, url: top[0], size: top[1], scenes: [...o.scenes] }
      }))
      if (live) onDone(list)
    }
    run().catch(error => { console.warn('没听出用了哪些声音', error); if (live) onDone(null) })
    return () => { live = false; try { stage()?.stop() } catch { /* 已经关了 */ } }
  }, [])
  return createPortal(<iframe ref={frame} className="ex-stage" title="后台听声音" aria-hidden="true" tabIndex={-1} src={`/stage.html?system=${system.id}&backstage`} style={{ width: w, height: h }} />, document.body)
}

/** 片子里用到的声音，每种一行：现在多响、建议多响 */
function useRows({ project, episode, line, post, idle }) {
  const key = useMemo(() => JSON.stringify([project.id, project.system, project.apps, project.characters.map(c => c.id), episode.scenes.map(s => [s.id, s.manual, s.open, s.world, s.lines])]), [project, episode.scenes])
  const [, done] = useState(0), [settled, settle] = useState(key), [effects, measure] = useState({}), last = useRef(null)
  // 正在改剧本或拖时间线，等停下来再听
  useEffect(() => { const t = setTimeout(() => settle(key), 800); return () => clearTimeout(t) }, [key])
  const used = useMemo(() => {
    const out = {}
    for (const e of [...post.effects.filter(e => line.by[e.line]), ...line.own.effects]) { const o = out[e.fx] ??= { volume: 0, scenes: new Set() }; o.volume = Math.max(o.volume, e.volume); o.scenes.add(line.scenes.findIndex(s => s.s.id === (line.by[e.line].s.id)) + 1) }
    return out
  }, [post.effects, line])
  const ids = Object.keys(used).join()
  useEffect(() => { let live = true; Promise.all(ids.split(',').filter(Boolean).map(async id => [id, await size('fx-' + id, effectUrl(id))])).then(list => live && measure(Object.fromEntries(list)), () => {}); return () => { live = false } }, [ids])
  const heard = known.get(key) ?? last.current, scanning = !known.has(key)
  last.current = heard ?? null
  const mix = post.mix ?? {}
  const rows = [
    ...(heard ?? []).map(o => {
      const [kind, level, name] = about(o.key), at = v => o.size.loud + db(gainOf(o.key, o.size, { [o.key]: v }) * o.by), base = at(0)
      return { ...o, kind, name, at, best: o.key === 'video' ? clip(half(level - base)) : 0 }
    }),
    ...Object.entries(used).filter(([id]) => effects[id]).map(([id, { volume, scenes }]) => {
      const { name, sharp } = effectOf(id), at = v => effects[id].loud + db(effectGain({ ['fx-' + id]: v }, id, volume)), top = sharp ? BED.sharp : BED.normal
      return { key: 'fx-' + id, fx: id, volume, kind: 'effect', name, at, best: Math.min(0, clip(half(top - at(0)))), scenes: [...scenes] }
    }),
  ].map(o => ({ ...o, v: mix[o.key] ?? 0 })).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
  return { rows, heard, scan: scanning && idle && settled === key && line.lines.length > 0 && <Scan key={key} project={project} episode={episode} onDone={list => { known.set(key, list ?? []); done(n => n + 1) }} /> }
}

function Row({ row, on, playing, set, hear, flash }) {
  const spot = v => (v - LEAST) / (MOST - LEAST), level = row.v <= LEAST ? '静音' : Math.round(row.at(row.v)), best = Math.round(row.at(row.best)), same = row.v === row.best
  const all = row.scenes.length === row.total, where = all ? '每一场' : `第 ${row.scenes.join('、')} 场`
  return <div className="mx-row" ref={flash} data-highlight-row="">
    <button type="button" className="canvas-panel-icon" aria-label={on ? `停止${row.name}` : `试听${row.name}`} onClick={hear}>{on ? <Stop size={14} weight="fill" /> : <Play size={14} weight="fill" />}</button>
    <span className="mx-name"><b>{row.name}</b><small className="tabular-nums">{where}</small></span>
    <output className="tabular-nums">{level}</output>
    <div className="mx-slide" style={{ '--v': spot(row.v), '--best': spot(row.best) }}>
      <input type="range" min={LEAST} max={MOST} step={.5} value={row.v} aria-label={`${row.name}的响度`} aria-valuetext={row.v <= LEAST ? '静音' : `${level} LUFS，建议 ${best}`}
        onChange={event => { const v = +event.target.value; set(playing.current?.held && Math.abs(v - row.best) <= .5 ? row.best : v) }}
        onPointerDown={() => { playing.current = { held: true, first: true } }} onPointerUp={event => { playing.current = null; event.currentTarget.blur() }} />
    </div>
    <button type="button" className="mx-best tabular-nums" disabled={same} onClick={() => set(row.best)}>建议 {best}</button>
  </div>
}

/** 整集的声音。moving 是片子正在放，边拖边从片子里听；没在放就单独响一声 */
export function Mixer({ children, project, episode, line, post, put, stage, idle, moving, say }) {
  const { rows, heard, scan } = useRows({ project, episode, line, post, idle }), [on, turn] = useState(''), held = useRef(null), els = useRef({}), now = useRef('')
  const flash = name => { const el = els.current[name]; if (el) el.animate([{ '--lit': 1 }, { '--lit': 0 }], { duration: 500, easing: 'ease-out' }) }
  useEffect(() => { const off = listen(flash); stage?.listen((name, _, __, quiet) => { if (!quiet) flash(name) }); return () => { off(); stage?.listen(null) } }, [stage])
  useEffect(() => () => { if (now.current) hush() }, [])
  const ring = row => {
    now.current = row.key; turn(row.key)
    const end = () => { if (now.current === row.key) { now.current = ''; turn('') } }
    return (row.fx ? playEffect(row.fx, row.volume, 0, end) : playSample(row.key, row.url, end)).catch(error => { end(); say(error.message) })
  }
  const hear = row => { const same = now.current === row.key; if (now.current) hush(); now.current = ''; turn(''); if (!same) ring(row) }
  const set = (row, v) => {
    const keep = held.current && !held.current.first
    if (held.current) held.current.first = false
    put(p => { const { [row.key]: _, ...mix } = p.mix ?? {}; return { ...p, mix: v ? { ...mix, [row.key]: v } : mix } }, keep)
    if (!moving && now.current !== row.key) { if (now.current) hush(); requestAnimationFrame(() => { if (!now.current || now.current !== row.key) ring(row) }) }
  }
  const off = rows.filter(o => o.v !== o.best), hand = episode.scenes.some(s => s.manual)
  return <>
    <div className="canvas-panel-head"><h2>声音</h2>{off.length > 0 && <button type="button" className="toolbar-button" onClick={() => put(p => ({ ...p, mix: { ...p.mix, ...Object.fromEntries(rows.map(o => [o.key, o.best])) } }))}>全部用建议值</button>}</div>
    <div className="sd-sets mx-list">
      {order.map(kind => { const list = rows.filter(o => o.kind === kind); return list.length > 0 && <div key={kind} role="group" aria-label={KINDS[kind]}><h3 className="sd-group">{KINDS[kind]}</h3>
        {list.map(o => <Row key={o.key} row={{ ...o, total: episode.scenes.length }} on={on === o.key} playing={held} set={v => set(o, v)} hear={() => hear(o)} flash={el => { els.current[o.key] = el }} />)}</div> })}
      {!heard && line.lines.length > 0 && <p className="mx-note" role="status">{idle ? '正在找片子里用到的声音' : '停下来以后列出其他声音'}</p>}
      {hand && <p className="mx-note">手动录的场只能调音效</p>}
      <div className="sd-set"><span>成片响度，单位 LUFS</span><Segments fold label="成片响度" value={post.film ?? FILM} onChange={film => put(p => ({ ...p, film }))} options={[{ value: FILM, label: `建议 ${FILM}` }, { value: -14, label: '更响 -14' }, { value: 0, label: '不处理' }]} /></div>
      {children}
    </div>
    {scan}
  </>
}
