// 导出：在后台另开一台设备，照剧本从头演一遍录下来，再把缩放和音效铺上去交给本机合成。
// 剧本没变就用上次录的，只重新合成。手动录的场直接用那条录像。
import { useEffect, useRef } from 'react'
import { effectGain, recorded } from '../src/loudness.js'
import { motionPlan, sourceMap } from '../src/motion.js'
import { QUALITY, scaleOf, sizeOf, systems } from '../src/systems/index.js'
import { get, post as send, wait } from './api'
import { lang } from './lang'
import { aimOf, handOf, shotsOf, soundsOf } from './post'
import { mmss } from './script'
import { upload } from './take'

const GAP = 1.5
const hash = text => { let a = 5381, b = 52711; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0 } return a.toString(36) + b.toString(36) }
/** 每一场照哪一版录：前面的场改了，后面接着的画面也会变 */
function versions(project, scenes, size, mix) {
  let chain = hash(JSON.stringify([project.system, project.apps, project.characters, size.w, size.h, recorded(mix)]))
  return new Map(scenes.map(s => [s.id, chain = hash(chain + JSON.stringify([s.id, s.open, s.world, s.lines, handOf(s)?.id]))]))
}
const played = l => !['sfx', 'zoom'].includes(l.do), after = (lines, k) => lines.slice(k + 1).find(played)

/** job: { project, episode, line, post, scene: 只要这一场, quality, save, name, flush } */
export function Exporter({ job, onStep, onDone }) {
  const frame = useRef(null), { project, episode } = job, system = systems[project.system], size = sizeOf(project.system, project.ratio), scale = scaleOf(size, job.quality)
  useEffect(() => {
    let live = true, session = null
    const words = lang(project), address = project.id + '/' + episode.id, wanted = episode.scenes.filter(s => (!job.scene || s.id === job.scene) && (s.lines.length || handOf(s)))
    const alive = () => { if (!live) throw Error('stop') }, stage = () => frame.current?.contentWindow?.stage
    const watch = () => { const it = stage(); if (!session || !it) return; const off = document.hidden; if (off) { session.pause(true); it.pause(true) } else { it.pause(false); session.pause(false) } }
    /** 演一场的每一句。tape 有就记下每句从第几帧开始 */
    const act = async (it, s, tape) => {
      for (const [k, l] of s.lines.entries()) {
        alive()
        const at = tape && Math.floor(session.seconds() * 30)
        if (l.do === 'sfx') { tape?.push({ at, id: l.id, text: '' }); continue }
        if (tape) {
          const one = { at, id: l.id, text: words.short(l) }
          try { const o = it.spot(l); if (o) one.spot = [Math.round(o.x + o.w / 2), Math.round(o.y + o.h / 2)] } catch { /* 没有要点的地方 */ }
          if (l.do === 'zoom') try { const o = it.aim(l); one.aim = [o.x, o.y] } catch { /* 屏幕上没有要特写的地方 */ }
          tape.push(one)
        }
        if (l.do === 'zoom' && !tape) continue
        try { await (l.do === 'zoom' ? it.perform({ do: 'wait', sec: l.sec }) : words.missing(l) ? tape && it.perform({ do: 'wait', sec: GAP }) : it.perform(l, after(s.lines, k))) } catch (error) { throw Error(`「${words.short(l)}」演不了：${error.message}`) }
      }
    }
    const shoot = async (list, of) => {
      for (const end = performance.now() + 20000; !stage(); await wait(80)) { alive(); if (performance.now() > end) throw Error('后台的设备没打开，再试一次') }
      const it = stage(), all = episode.scenes, first = all.indexOf(list[0]), last = all.indexOf(list.at(-1)), parts = []
      await it.load({ apps: project.apps, people: project.characters, sound: job.post.mix }); it.size(size.w, size.h)
      it.reset(all[0]); it.actor('')
      if (first) {
        await it.skip(true)
        for (let i = 0; i < first; i++) { if (!handOf(all[i])) await act(it, all[i]); it.enter(all[i + 1]) }
        await it.skip(false)
      }
      const long = job.line.scenes.slice(first, last + 1).reduce((sum, o) => sum + o.b - o.a, 0), began = performance.now()
      let full = false
      session = await it.record(why => { full = why; it.stop() })
      if (document.hidden) watch()
      const clock = setInterval(() => onStep({ text: `录制中 ${mmss(Math.min(long, (performance.now() - began) / 1000))} / ${mmss(long)}` }), 500)
      try {
        for (let i = first; i <= last; i++) {
          const s = all[i], tape = []
          if (i > first) it.enter(s)
          if (!handOf(s)) await act(it, s, tape)
          if (full) throw Error(`「${s.name}」${full}，录不下，拆成两场再导出`)
          alive()
          const film = await (i === last ? it.stopRecord() : session.cut())
          if (list.includes(s) && film) parts.push({ s, film, lines: tape })
        }
      } finally { clearInterval(clock); session = null }
      // 都录完再存：合成很占机器，边录边合成会掉帧
      for (const { s, film, lines } of parts) { alive(); onStep({ text: '保存录制' }); await upload(project.id, episode.id, s.id, '导出', film, { lines, of: of.get(s.id), scale }) }
    }
    const run = async () => {
      if (!wanted.length) throw Error('还没有剧本')
      await job.flush()
      const of = versions(project, episode.scenes, size, job.post.mix), kept = (e, s) => e.scenes.find(o => o.id === s.id)?.takes.find(t => t.of === of.get(s.id) && t.state !== 'failed')
      let now = await get('episodes/' + address)
      const todo = wanted.filter(s => !handOf(s) && !kept(now, s))
      if (todo.length) await shoot(todo, of)
      const use = s => handOf(s) ? now.scenes.find(o => o.id === s.id)?.takes.find(t => t.id === handOf(s).id) : now.scenes.find(o => o.id === s.id)?.takes.find(t => t.of === of.get(s.id))
      const redone = new Set()
      for (;;) {
        alive(); now = await get('episodes/' + address)
        const list = wanted.map(use), bad = list.find(t => !t || t.state === 'failed'), done = list.filter(t => t?.state === 'ready').length
        if (bad) throw Error('有一场没有合成好：' + bad.error)
        if (list.includes(undefined)) throw Error('有一场的录制不在了，再导出一次')
        // 换了清晰度，录过的不用重录，照原来的记录再画一遍。只有成片、没有记录的（film）就直接放大
        const other = list.filter(t => t.state === 'ready' && !t.film && (t.scale ?? 1) !== scale)
        if (other.some(t => redone.has(t.id))) throw Error(`有一场换不成${QUALITY[job.quality ?? 'high']}，换一档再试`)
        if (other.length) { for (const t of other) { redone.add(t.id); await send(`takes/${address}/${t.id}/render`, { scale }) } continue }
        if (done === list.length) break
        onStep({ text: `合成画面 ${done + 1}/${list.length}` }); await wait(1000)
      }
      // 各场接成一条再算镜头，跨场的缩放才接得上
      const items = [], start = {}, path = [], clicks = [], launches = []
      let sum = 0
      for (const s of wanted) {
        const full = await get(`takes/${address}/${use(s).id}`), map = sourceMap(full.clips), from = sum, find = f => { const i = map.findIndex(o => o >= f); return i < 0 ? map.length - 1 : i }
        let p = 0, xy = [-40, -40]
        map.forEach((f, i) => { if (i && f < map[i - 1]) p = 0; while (full.path?.[p]?.[0] <= f) xy = full.path[p++].slice(1); path.push([from + i, ...xy]) })
        for (const [list, to] of [[full.clicks, clicks], [full.launches, launches]]) for (const [f, ...rest] of list ?? []) if (map.includes(f)) to.push([from + find(f), ...rest])
        if (handOf(s)) start['m-' + s.id] = { at: from }; else for (const l of full.lines ?? []) if (l.id) start[l.id] = { ...l, at: from + find(l.at) }
        items.push({ full, map, from, n: map.length }); sum += map.length
      }
      alive()
      const look = items.find(o => !handOf(wanted[items.indexOf(o)]))?.full ?? items[0].full, { width: w, height: h } = look, shots = []
      for (const o of shotsOf(job.line, job.post)) {
        const host = start[o.line]
        if (!host) continue
        const a = Math.max(host.at + Math.round(o.off * 30), shots.at(-1)?.b ?? 0), b = Math.min(sum, host.at + Math.round((o.off + o.sec) * 30))
        if (b - a < 3) continue
        const [x, y] = o.on ? host.aim ?? [w / 2, h / 2] : aimOf(o, host.spot, path[a]?.slice(1) ?? [-40, -40], w, h)
        shots.push({ a, b, x, y, z: o.on && !host.aim ? 1 : o.z, ramp: o.ramp, follow: Boolean(o.follow) })
      }
      const sounds = soundsOf(job.line, job.post).flatMap(o => start[o.line] ? [{ id: o.fx, volume: effectGain(job.post.mix, o.fx, o.volume), at: Math.min(sum - 1, start[o.line].at + Math.round(o.off * 30)) }] : [])
      const plan = motionPlan({ ...look, frames: sum, clips: [[0, sum, 1]], path, clicks, launches, motion: { smooth: 0, pulse: job.post.pulse, shots } })[2]
      const out = []
      for (const { full, map, from, n } of items) {
        const same = full.width === w && full.height === h, look = [{ scale, touch: Boolean(full.touch) }]
        const rows = plan.slice(from, from + n).map(([, z, x, y, mx, my, pulse], i) => same ? [map[i], z, x, y, mx, my, pulse] : [map[i], 1, 0, 0, mx, my, pulse])
        const effects = sounds.filter(e => e.at >= from && e.at < from + n).map(e => ({ ...e, at: e.at - from }))
        // 「看成片」放的就是这几条，把镜头和音效也记上
        const local = shots.filter(o => o.a < from + n && o.b > from).map(o => ({ ...o, a: Math.max(0, o.a - from), b: Math.min(n, o.b - from) }))
        await send(`takes/${address}/${full.id}/edit`, { clips: full.clips, motion: { smooth: 0, pulse: job.post.pulse, shots: local }, effects })
        out.push({ take: full.id, clips: full.clips, motion: [full.width, full.height, rows, ...look], effects })
      }
      alive()
      return (await send('export', { project: project.id, episode: episode.id, items: out, save: job.save, whole: !job.scene, name: job.name })).job
    }
    document.addEventListener('visibilitychange', watch)
    const guard = event => event.preventDefault()
    addEventListener('beforeunload', guard)
    run().then(id => live && onDone(null, id), error => live && onDone(error)).finally(() => removeEventListener('beforeunload', guard))
    return () => { live = false; document.removeEventListener('visibilitychange', watch); removeEventListener('beforeunload', guard); try { stage()?.stop() } catch { /* 已经关了 */ } }
  }, [])
  return <iframe ref={frame} className="ex-stage" title="后台录制" aria-hidden="true" tabIndex={-1} allow="autoplay" src={`/stage.html?system=${system.id}&backstage`} style={{ width: size.w, height: size.h }} />
}
