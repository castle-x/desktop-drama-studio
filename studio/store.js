// 项目的数据：先改界面，再排队写进文件。写入一件一件来，顺序不会乱。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { client, get, post } from './api'

export const uid = letter => letter + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
export const newLine = line => ({ id: uid('l'), ...line })
export const newScene = (name = '未命名', world) => ({ id: uid('s'), name, open: [], ...(world && { world }), lines: [], takes: [], pick: null })
export const newEpisode = () => ({ id: uid('e'), name: '未命名', about: '', rev: 0, scenes: [] })
/** 引导用的那份示例只在这个页面里改，不写回去 */
export const GUIDE = 'guide'
const withTake = (episode, take) => ({ ...episode, scenes: episode.scenes.map(s => {
  if (s.id !== take.scene) return s
  const known = s.takes.some(t => t.id === take.id), takes = known ? s.takes.map(t => t.id === take.id ? { ...t, ...take } : t) : [take, ...s.takes]
  return { ...s, takes, pick: take.of && !known ? take.id : s.pick ?? take.id }
}) })
const lineIds = e => new Set(e?.scenes.flatMap(s => s.lines.map(l => l.id)))

/** hear 收到服务发来的每一件事；fresh 收到别处新写进来的句子 */
export function useProjects(say, hear, fresh) {
  const [list, show] = useState(null), now = useRef(null), ears = useRef({}), busy = useRef(Promise.resolve()), timer = useRef(0)
  const dirty = useRef({ projects: new Set(), episodes: new Set(), cuts: new Map(), notes: new Map(), order: false })
  ears.current = { hear, fresh }
  const put = useCallback(next => { now.current = next(now.current); show(now.current) }, [])
  const project = useCallback((pid, next) => put(all => all.map(p => p.id === pid ? { ...p, ...next(p) } : p)), [put])
  const episode = useCallback((key, next) => { const [pid, id] = key.split('/'); project(pid, p => ({ episodes: p.episodes.map(e => e.id === id ? next(e) : e) })) }, [project])
  const at = key => { const [pid, id] = key.split('/'), p = now.current?.find(o => o.id === pid); return id ? p?.episodes.find(e => e.id === id) : p }
  const pending = () => { const d = dirty.current; return d.projects.size + d.episodes.size + d.cuts.size + d.notes.size + (d.order ? 1 : 0) }
  const load = useCallback(async () => { const { projects } = await get('projects'); if (!pending()) put(old => [...(old?.filter(p => p.id === GUIDE) ?? []), ...projects]) }, [put])

  const write = useCallback(async () => {
    const d = dirty.current
    for (const pid of [...d.projects]) {
      const p = at(pid)
      d.projects.delete(pid)
      if (!p) continue
      const { name, year, system, ratio, quality, apps, story, rules, characters } = p
      // 新的分集要先有文件夹，再写进顺序里
      try { const { rev } = await post('projects/' + pid, { base: p.rev, project: { name, year, system, ratio, quality, apps, story, rules, characters, episodes: p.episodes.map(e => e.id) } }); project(pid, () => ({ rev })) }
      catch (error) {
        if (error.status === 409) { const now = await get('projects/' + pid); project(pid, () => now); say('别处刚改过这个项目，已换成最新内容'); continue }
        d.projects.add(pid); throw error
      }
    }
    for (const key of [...d.episodes]) {
      const e = at(key)
      d.episodes.delete(key)
      if (!e) continue
      try { const { rev } = await post('episodes/' + key, { episode: { name: e.name, about: e.about, post: e.post, took: e.took, scenes: e.scenes.map(({ takes: _, ...s }) => s) }, base: e.rev }); episode(key, x => ({ ...x, rev })) }
      catch (error) {
        if (error.status === 409) { const now = await get('episodes/' + key); d.episodes.delete(key); episode(key, () => now); say('别处刚改过这一集，已换成最新内容'); continue }
        d.episodes.add(key); throw error
      }
    }
    // 前一条还在写的时候后面的可能又改了，轮到它再取，写的是最新的
    const each = async (map, send) => { for (const key of [...map.keys()]) { const value = map.get(key); map.delete(key); try { await send(key, value) } catch (error) { if (error.status === 404) continue; if (!map.has(key)) map.set(key, value); throw error } } }
    await each(d.cuts, (key, cut) => post(`takes/${key}/edit`, cut))
    await each(d.notes, (key, note) => post('notes/' + key, { note }))
    if (d.order) { d.order = false; try { await post('projects', { order: now.current.filter(p => p.id !== GUIDE).map(p => p.id) }) } catch (error) { d.order = true; throw error } }
  }, [say, project, episode])
  /** 把还没写的都写完 */
  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const run = busy.current.then(write)
    busy.current = run.catch(() => {})
    return run
  }, [write])
  const soon = useCallback((ms = 400) => { clearTimeout(timer.current); timer.current = setTimeout(() => flush().catch(error => { say(error.message); if (error.offline) soon(3000) }), ms) }, [flush, say])
  const mark = useCallback((kind, key, value) => { if (key.split('/')[0] === GUIDE) return; const d = dirty.current[kind]; if (d instanceof Map) d.set(key, value); else d.add(key); soon() }, [soon])

  useEffect(() => {
    load().catch(error => say(error.message))
    const events = new EventSource('/api/events?client=' + client)
    let first = true
    events.onopen = () => { if (!first && !pending()) load().catch(() => {}); first = false }
    events.onmessage = ({ data }) => {
      const event = JSON.parse(data), key = event.project + '/' + event.episode, d = dirty.current
      ears.current.hear?.(event)
      if (!now.current) return
      if (event.type === 'take') episode(key, e => withTake(e, event.take))
      if (event.type === 'episode' && !d.episodes.has(key)) get('episodes/' + key).then(next => {
        if (d.episodes.has(key)) return
        const old = at(key), had = lineIds(old), made = [...lineIds(next)].filter(id => !had.has(id))
        if (old) episode(key, () => next); else project(event.project, p => ({ episodes: [...p.episodes, next] }))
        if (made.length) ears.current.fresh?.(event.episode, made)
      }).catch(() => {})
      if (event.type === 'project' && !d.projects.has(event.project)) get('projects/' + event.project).then(next => { if (d.projects.has(event.project) || d.episodes.size) return; if (at(event.project)) project(event.project, () => next); else put(all => [next, ...all]) }).catch(() => {})
      if (event.type === 'notes' && !d.notes.size) project(event.project, () => ({ notes: event.notes }))
      if (event.type === 'projects') load().catch(() => {})
    }
    const here = () => post('here').catch(() => {}), guard = event => { if (pending()) { flush().catch(() => {}); event.preventDefault() } }
    addEventListener('focus', here); addEventListener('beforeunload', guard)
    return () => { events.close(); removeEventListener('focus', here); removeEventListener('beforeunload', guard) }
  }, [load, episode, project, put, say, flush])

  const home = useMemo(() => ({
    now, flush,
    add(p) { put(all => [p, ...all]); mark('projects', p.id) },
    rename(pid, name) { project(pid, () => ({ name })); mark('projects', pid) },
    async remove(p) {
      await flush()
      await post(`projects/${p.id}/delete`)
      const i = now.current.indexOf(at(p.id))
      put(all => all.filter(o => o.id !== p.id))
      return () => { put(all => all.toSpliced(i, 0, p)); mark('projects', p.id); dirty.current.order = true }
    },
    /** 引导开始时放进示例，结束时拿走 */
    guide(p) { put(all => [...(p ? [p] : []), ...all.filter(o => o.id !== GUIDE)]) },
  }), [put, project, mark, flush])
  /** 打开着的那个项目能做的事 */
  const toolsOf = useCallback(pid => {
    const key = id => pid + '/' + id
    const set = patch => { project(pid, p => typeof patch === 'function' ? patch(p) : patch); mark('projects', pid) }
    const swap = (id, next) => episode(key(id), next)
    const insert = (e, i) => { set(p => ({ episodes: p.episodes.toSpliced(i ?? p.episodes.length, 0, e) })); mark('episodes', key(e.id)) }
    return {
      now, flush, set, swap, insert,
      order: next => set(p => ({ episodes: next(p.episodes) })),
      change(id, next) { swap(id, next); mark('episodes', key(id)) },
      cut(id, take, edit) { swap(id, e => ({ ...withTake(e, { ...take, ...edit }), out: undefined })); mark('cuts', key(id) + '/' + take.id, edit) },
      /** 批注一条一条写，Agent 同时在改也不会互相盖掉 */
      notes(next) {
        const old = at(pid).notes ?? [], made = next(old)
        project(pid, () => ({ notes: made }))
        for (const n of made) if (!old.includes(n)) mark('notes', key(n.id), n)
        for (const n of old) if (!made.some(o => o.id === n.id)) mark('notes', key(n.id), null)
      },
      async remove(id) {
        await flush()
        const i = at(pid).episodes.findIndex(e => e.id === id), old = at(key(id))
        if (pid !== GUIDE) await post(`episodes/${key(id)}/delete`)
        set(p => ({ episodes: p.episodes.filter(e => e.id !== id) }))
        return () => insert(old, i)
      },
      redo: (id, take) => post(`takes/${key(id)}/${take}/render`),
      async dropTake(id, take) {
        await flush()
        await post(`takes/${key(id)}/${take.id}/delete`)
        const again = async () => { const next = await get('episodes/' + key(id)); swap(id, () => next) }
        await again()
        return async () => { await post(`takes/${key(id)}/${take.id}/restore`); await again() }
      },
    }
  }, [project, episode, mark, flush])
  return [list, home, toolsOf]
}
