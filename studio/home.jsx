// 首页：第一屏是屏幕墙，往下是全部项目的列表。一个项目讲一个完整的故事。
import { useEffect, useRef, useState } from 'react'
import { useCardGlow } from './ui/glow'
import { FilterToolbar, MagnifyingGlass, MoreMenu, PencilSimple, Play, Plus, RenameField, ToolbarSearch, Trash } from './kit'
import { media } from './api'
import { systems } from '../src/systems/index.js'
import { Moving, Tools } from './parts'
import { reel } from './watch'
import { Wall } from './wall'

const first = p => { for (const e of p.episodes) for (const s of e.scenes) { const take = s.takes.find(t => t.id === s.pick); if (take) return [p.id + '/' + e.id, take] } return null }
export const cover = p => first(p) && media(...first(p), 'cover.jpg')
export function Home({ list, home, open, say, make, setPlace, help, settings, watch, theme }) {
  const [query, setQuery] = useState(''), [naming, setNaming] = useState('')
  useEffect(() => setPlace('home'), [setPlace])
  const grid = useRef(null)
  useCardGlow(grid, '.wk-card')
  const found = list.filter(p => !query || (p.name + p.story).includes(query))
  const remove = async p => { try { const again = await home.remove(p); say({ text: `已删除「${p.name}」`, action: '撤销', onAction: again, duration: 6000 }) } catch (error) { say(error.message) } }
  return <div className="sd-home">
    <header className="shell-top"><span className="sd-word">项目</span>
      <div className="shell-top-tools"><FilterToolbar label="筛选"><ToolbarSearch value={query} onChange={setQuery} label="搜索项目" clearLabel="清除" /></FilterToolbar><Tools help={help} settings={settings} className="sd-round" />
        <button type="button" className="sd-primary" data-help="new-project" onClick={make}><Plus size={16} aria-hidden="true" />新建项目</button></div>
    </header>
    {!query && list.length > 0 && <Wall list={list} theme={theme} open={open} />}
    <main className="sd-main ls" ref={grid}>{found.length ? <div className="ls-rows">{found.map(p => <Moving as="article" key={p.id} className="wk-card pj-card" data-card={p.id} data-help="project" clip={first(p) && media(...first(p))}>{film => <>
      <div className="wk-cover" data-loaded="" data-tall={systems[p.system].touch || undefined}>{film}{cover(p) ? <img src={cover(p)} alt="" draggable={false} /> : <span className="sd-page"><PencilSimple size={24} aria-hidden="true" /></span>}<button type="button" className="wk-open" data-no-tip="" aria-label={`打开 ${p.name}`} onClick={() => open(p.id)} /></div>
      <div className="wk-info">
        {naming === p.id ? <span className="sd-naming"><RenameField value={p.name} label="项目名" saveLabel="保存" maxLength={30} onSave={name => home.rename(p.id, name)} onClose={() => setNaming('')} /></span>
          : <span className="wk-text" onClick={() => open(p.id)}><b>{p.name}{p.example && <span className="history-pill">示例</span>}</b>{p.story && <span className="ls-about">{p.story}</span>}<span className="sd-meta"><span className="tabular-nums">{p.year} 年</span><span>{systems[p.system].name}</span><span>{p.episodes.length ? `${p.episodes.length} 集` : '还没有分集'}</span>{p.ai && <span>剧本由 AI 生成</span>}</span></span>}
        <MoreMenu label="更多" items={[{ label: '看成片', icon: Play, off: reel(p).length ? '' : '还没有导出过', run: () => watch(p) }, { label: '重命名', icon: PencilSimple, run: () => setNaming(p.id) }, '-', { label: '删除项目', icon: Trash, danger: true, run: () => remove(p) }]} />
      </div></>}</Moving>)}</div> : <div className="empty-state"><MagnifyingGlass size={28} aria-hidden="true" /><p>{query ? '没有找到项目' : '还没有项目'}</p></div>}</main>
  </div>
}
