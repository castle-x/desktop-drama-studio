// 一个项目：分集在一页，整部的大纲（故事、设定、每集讲什么、角色）在另一页
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useCardGlow } from './ui/glow'
import { total } from '../src/motion.js'
import { systems } from '../src/systems/index.js'
import { newEpisode, uid } from './store'
import { lang } from './lang'
import { ArrowDown, ArrowUp, CaretDown, CaretLeft, CommandLine, Copy, CopyPlus, FilterToolbar, HighlightGroup, MagnifyingGlass, MoreMenu, PencilSimple, Play, Plus, RenameField, SelectMenu, ToolbarSearch, Trash, UserCircle, Users } from './kit'
import { secs } from './script'
import { media } from './api'
import { cover } from './home'
import { aimed, CopyNotes, noted, NoteBar, NoteHere, Pins, prompts, useNotes } from './notes'
import { handOf } from './post'
import { remote } from './remote'
import { Field, Moving, Tools } from './parts'
import { reel } from './watch'

const status = e => e.out ? '已成片' : e.scenes.some(s => s.lines.length || s.pick) ? '待导出' : '待写'
// 演过的句子按实际演了多久，没演过的估
const length = (e, { seconds }) => e.scenes.reduce((sum, s) => { const hand = handOf(s); return sum + (hand ? total(hand.clips) / 30 : s.lines.reduce((n, l) => n + (l.do === 'sfx' ? 0 : l.sec ?? e.took?.[l.id]?.[0] ?? seconds(l)), 0)) }, 0)
const shown = e => e.scenes.map(s => s.takes.find(t => t.id === s.pick)).find(Boolean)
function Cover({ e, project }) {
  const { name, short } = lang(project)
  const take = shown(e)
  if (take) return <img src={media(project.id + '/' + e.id, take, 'cover.jpg')} alt="" draggable={false} />
  const lines = e.scenes.flatMap(s => s.lines).slice(0, 3)
  return <span className="sd-page">{lines.length ? lines.map(l => <span key={l.id}><i>{name(l.who)}</i>{short(l)}</span>) : <PencilSimple size={24} aria-hidden="true" />}</span>
}
export function Project({ project, tools, open, add, say, setPlace, help, settings, watch }) {
  const notes = useNotes(), grid = useRef(null), words = lang(project), { short } = words
  useCardGlow(grid, '.wk-card')
  const fresh = !project.episodes.length && !project.story
  const [tab, setTab] = useState(fresh ? 'outline' : 'episodes'), [query, setQuery] = useState(''), [naming, setNaming] = useState(''), [drag, setDrag] = useState('')
  useEffect(() => setPlace(tab), [tab, setPlace])
  useEffect(() => { if (notes.focus) setTab('outline') }, [notes.focus])
  useEffect(() => { remote.tab = setTab; return () => { remote.tab = null } }, [])
  const list = project.episodes, slide = (id, to) => tools.order(old => { const from = old.findIndex(e => e.id === id); if (to < 0 || to >= old.length || from === to) return old; const out = old.toSpliced(from, 1); out.splice(to, 0, old[from]); return out })
  const remove = async e => { try { const again = await tools.remove(e.id); say({ text: `已删除「${e.name}」`, action: '撤销', onAction: again, duration: 6000 }) } catch (error) { say(error.message) } }
  const found = list.map((e, i) => ({ e, i })).filter(({ e }) => !query || (e.name + (e.about ?? '') + e.scenes.map(s => s.name + s.lines.map(l => l.text ?? short(l)).join('')).join('')).includes(query))
  const ready = reel(project).length > 0
  return <div className="sd-home pj-home">
    <aside className="pj-side">
      <div className="pj-side-head"><button type="button" className="shell-icon-button" aria-label="返回项目" onClick={() => open()}><CaretLeft size={20} /></button>
        {naming === 'title' ? <span className="sd-naming pj-title"><RenameField value={project.name} label="项目名" saveLabel="保存" maxLength={30} onSave={name => tools.set({ name })} onClose={() => setNaming('')} /></span>
          : <SelectMenu label="项目" variant="crumb" className="sd-series" value={project.id} options={tools.now.current.map(p => ({ value: p.id, label: p.name, marker: <span className="pj-thumb">{cover(p) && <img src={cover(p)} alt="" />}</span>, badge: <span className="sd-fill tabular-nums">{p.year} 年</span> }))} onChange={id => open(id)} actions={[{ label: '重命名', icon: PencilSimple, onSelect: () => setNaming('title') }]} />}</div>
      <HighlightGroup as="nav" className="set-nav pj-nav" rowSelector=".set-tab" aria-label="内容">{[['episodes', '分集', list.length], ['outline', '大纲']].map(([id, label, count]) => <button key={id} type="button" className="set-tab" data-highlight-row="" data-help={'tab-' + id} aria-current={tab === id ? 'page' : undefined} data-on={tab === id || undefined} onClick={() => setTab(id)}>{label}{count > 0 && <em className="tabular-nums">{count}</em>}</button>)}</HighlightGroup>
      {project.ai && <p className="pj-ai">剧本由 AI 生成，没有人类干预</p>}
    </aside>
    <header className="shell-top pj-top">
      {notes.on && tab === 'outline' ? <div className="shell-top-tools"><NoteBar hint="点要改的地方" className="bar-group" /></div> : <div className="shell-top-tools">{tab === 'outline' && notes.list.length > 0 && <div className="bar-group nt-bar"><CopyNotes /></div>}{tab === 'episodes' && list.length > 0 && <FilterToolbar label="筛选"><ToolbarSearch value={query} onChange={setQuery} label="搜索剧本" clearLabel="清除" /></FilterToolbar>}<Tools help={help} settings={settings} className="sd-round" />
        {list.length > 0 && <button type="button" className="sd-round pj-watch" data-help="watch" aria-disabled={!ready || undefined} data-hint={ready ? '从第一集连着放到最后' : '还没有导出过'} onClick={() => { if (ready) watch(project) }}><Play size={16} weight="fill" aria-hidden="true" />看成片</button>}
        <button type="button" className="sd-primary" data-help="new-episode" onClick={add}><Plus size={16} aria-hidden="true" />新建分集</button></div>}
    </header>
    {tab === 'outline' ? <Outline project={project} tools={tools} say={say} open={open} /> : <main className="sd-main ls ep" ref={grid}>
      {found.length ? <div className="ls-rows">{found.map(({ e, i }) => <motion.article layout="position" transition={{ duration: .24, ease: [.16, 1, .3, 1] }} key={e.id} className="pj-cell" data-help="episode" data-drag={drag === e.id || undefined}>
        <Moving className="wk-card sd-card" data-card={e.id} clip={shown(e) && media(project.id + '/' + e.id, shown(e))} draggable={naming !== e.id && !query} onDragStart={event => { event.dataTransfer.effectAllowed = 'move'; setDrag(e.id) }} onDragEnter={() => { if (drag && drag !== e.id) slide(drag, i) }} onDragOver={event => event.preventDefault()} onDragEnd={() => setDrag('')}>{film => <>
          <div className="wk-cover" data-loaded="" data-tall={systems[project.system].touch || undefined}>{film}<Cover e={e} project={project} /><button type="button" className="wk-open" data-no-tip="" aria-label={`打开第 ${i + 1} 集 ${e.name}`} onClick={() => open(project.id, e.id)} /></div>
          <div className="wk-info">
            {naming === e.id ? <span className="sd-naming"><RenameField value={e.name} label="分集名" saveLabel="保存" maxLength={30} onSave={name => tools.change(e.id, o => ({ ...o, name }))} onClose={() => setNaming('')} /></span>
              : <span className="wk-text" onClick={() => open(project.id, e.id)}><b><em className="tabular-nums">{i + 1}</em>{e.name}</b>{e.about && <span className="ls-about">{e.about}</span>}<span className="sd-meta">{length(e, words) > 0 && <span className="tabular-nums">{`约 ${secs(length(e, words))}`}</span>}<span className="history-pill" data-done={e.out ? '' : undefined}>{status(e)}</span></span></span>}
            <MoreMenu label="更多" items={[{ label: '从这一集看', icon: Play, off: e.scenes.some(s => s.takes.some(t => t.id === s.pick && t.state === 'ready')) ? '' : '这一集还没有导出过', run: () => watch(project, e.id) }, { label: '重命名', icon: PencilSimple, run: () => setNaming(e.id) }, { label: '创建副本', icon: CopyPlus, run: () => tools.insert({ ...e, id: uid('e'), rev: 0, name: e.name + ' 副本', out: undefined, scenes: e.scenes.map(s => ({ ...s, takes: [], pick: null })) }, i + 1) }, { label: '上移', icon: ArrowUp, run: () => slide(e.id, i - 1) }, { label: '下移', icon: ArrowDown, run: () => slide(e.id, i + 1) }, '-', { label: '删除分集', icon: Trash, danger: true, run: () => remove(e) }]} />
          </div>
        </>}</Moving>
      </motion.article>)}</div> : query ? <div className="empty-state"><MagnifyingGlass size={28} aria-hidden="true" /><p>没有找到分集</p></div> : <div className="empty-state"><p>还没有分集</p><button type="button" className="sd-primary" onClick={() => setTab('outline')}>写大纲</button></div>}
    </main>}
  </div>
}

function Outline({ project, tools, say, open }) {
  const { episodes } = project, notes = useNotes(), { aim, start } = notes
  const here = <NoteHere run={event => { const hit = aimed(event.currentTarget); start(hit.at, hit.rect) }} />
  // 按 C 直接写给指着的那一块
  useEffect(() => { const mine = aim.current = () => aimed([...document.querySelectorAll(':is([data-note], .pj-who):hover')].at(-1)); return () => { if (aim.current === mine) aim.current = null } }, [aim])
  return <main className="sd-main pj-outline">
    <div className="pj-doc">
      <section data-help="story" {...noted({ kind: 'field', field: 'story' })}><Pins at={{ kind: 'field', field: 'story' }} /><div className="pj-head"><h2>故事</h2>{here}</div><Field value={project.story} label="故事" placeholder="这部讲什么" onSave={story => tools.set({ story })} className="pj-prose" /></section>
      <section data-help="rules" {...noted({ kind: 'field', field: 'rules' })}><Pins at={{ kind: 'field', field: 'rules' }} /><div className="pj-head"><h2>设定</h2>{here}</div><Field value={project.rules} label="设定" placeholder="这个世界里什么能发生，什么不能" onSave={rules => tools.set({ rules })} className="pj-prose" /></section>
      <section data-help="abouts"><h2>每集讲什么</h2>
        <HighlightGroup rowSelector=".pj-row" className="pj-rows">{episodes.map((e, i) => <div key={e.id} className="pj-row" {...noted({ kind: 'about', ep: e.id })}><Pins at={{ kind: 'about', ep: e.id }} /><em className="tabular-nums">{i + 1}</em><div><Field one value={e.name} label={`第 ${i + 1} 集的名字`} onSave={name => name && tools.change(e.id, o => ({ ...o, name }))} className="pj-name" /><Field value={e.about ?? ''} label={`第 ${i + 1} 集讲什么`} placeholder="这一集讲什么" onSave={about => tools.change(e.id, o => ({ ...o, about }))} /></div><span className="pj-acts">{here}<button type="button" className="toolbar-button" onClick={() => open(project.id, e.id)}>打开</button></span></div>)}</HighlightGroup>
        <button type="button" className="toolbar-button sd-add-scene" onClick={() => tools.insert(newEpisode())}><Plus size={16} />添加一集</button>
        <button type="button" className="toolbar-button sd-add-scene" aria-disabled={!project.story || undefined} data-hint={project.story ? '让 Agent 按故事拆成几集' : '先写故事，Agent 才知道怎么拆'} onClick={() => { if (project.story) notes.give(prompts.outline(project)) }}><Copy size={16} />复制拆集提示词</button></section>
      <Cast project={project} tools={tools} say={say} here={here} />
    </div>
  </main>
}

// 头像存进项目里，缩到用得着的大小
async function portrait(file) {
  const image = await createImageBitmap(file), side = Math.min(image.width, image.height), box = Object.assign(document.createElement('canvas'), { width: 128, height: 128 })
  box.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 128, 128)
  return box.toDataURL('image/jpeg', .86)
}
const NEW = { person: { name: '新角色', line: '' }, group: { name: '新群聊', kind: 'group' }, screen: { name: '新程序', screen: true, line: '' } }
function Face({ p, onPick, say }) {
  const file = useRef(null)
  return <span className="pj-face"><button type="button" className="pj-avatar" aria-label={p.avatar ? '换头像' : '添加头像'} onClick={() => file.current.click()}>{p.avatar ? <img src={p.avatar} alt="" /> : [...p.name].at(-1)}</button>
    {p.avatar && <button type="button" className="toolbar-button" onClick={() => onPick('')}>移除</button>}
    <input ref={file} type="file" accept="image/*" hidden onChange={async event => { const picked = event.target.files[0]; event.target.value = ''; if (picked) try { onPick(await portrait(picked)) } catch { say('这张图打不开，换一张 JPG 或 PNG') } }} /></span>
}

function Cast({ project, tools, say, here }) {
  const [on, setOn] = useState(''), { characters, episodes } = project, words = lang(project)
  const set = (id, patch) => tools.set(p => ({ characters: p.characters.map(c => c.id === id ? { ...c, ...patch } : c) }))
  const drop = p => { const at = characters.indexOf(p); tools.set(o => ({ characters: o.characters.filter(c => c.id !== p.id) })); say({ text: `已删除「${p.name}」`, action: '撤销', onAction: () => tools.set(o => ({ characters: o.characters.toSpliced(at, 0, p) })), duration: 6000 }) }
  const add = kind => { const id = uid('c'); tools.set(p => ({ characters: [...p.characters, { id, ...NEW[kind] }] })); setOn(id) }
  const kinds = [['person', '人物'], words.chatGroups && ['group', '群聊'], words.prints && ['screen', '命令行里的程序']].filter(Boolean)
  return <section data-help="cast"><h2>角色</h2><HighlightGroup className="sd-cast" rowSelector=".sd-person">{characters.filter(p => !p.extra).map(p => {
    const seen = episodes.flatMap((e, i) => { const count = e.scenes.flatMap(s => s.lines).filter(l => [l.who, l.to, l.with].includes(p.id)).length; return count ? [{ e, i, count }] : [] }), open = on === p.id, person = !p.kind && !p.screen
    const hint = p.id === 'me' ? '主角不能删，可以改名' : seen.length ? '剧本里还有这个角色的句子' : undefined
    return <div key={p.id} className="pj-who"><Pins at={{ kind: 'who', who: p.id }} />
      <button type="button" className="sd-person" {...noted({ kind: 'who', who: p.id })} aria-expanded={open} data-no-tip="" onClick={() => setOn(open ? '' : p.id)}><b>{p.name}</b><span>{p.line || (p.kind ? '群聊' : p.screen ? '命令行里的程序' : p.id === 'me' ? '主角' : '')}</span><span className="tabular-nums">{seen.length ? `${seen.length} 集` : '未出场'}</span><CaretDown size={14} aria-hidden="true" /></button>{here}
      <div className="sd-fold" data-open={open || undefined} inert={!open}><div><dl className="sd-facts pj-facts">
        <dt>名字</dt><dd><Field one value={p.name} label="名字" onSave={name => name && set(p.id, { name })} /></dd>
        {person && <><dt>头像</dt><dd><Face p={p} say={say} onPick={avatar => set(p.id, { avatar: avatar || undefined })} /></dd></>}
        <dt>{person ? '这个人' : '说明'}</dt><dd><Field value={p.line ?? ''} label="说明" placeholder={person ? '是谁，怎么说话' : '在故事里是什么'} onSave={line => set(p.id, { line })} /></dd>
        {p.kind === 'group' && <><dt>成员</dt><dd className="pj-in">{characters.filter(c => c.id !== 'me' && !c.kind && !c.screen && !c.extra === !p.extra).map(c => { const out = p.without?.includes(c.id); return <button key={c.id} type="button" aria-pressed={!out} onClick={() => set(p.id, { without: out ? p.without.filter(o => o !== c.id) : [...p.without ?? [], c.id] })}>{c.name}</button> })}</dd></>}
        {person && <><dt>签名</dt><dd><Field one value={p.say ?? ''} label="签名" placeholder="没有签名" onSave={text => set(p.id, { say: text })} /></dd></>}
        {p.id === 'me' && words.apps.includes('ooPanel') && <><dt>OO 号码</dt><dd><Field one value={p.number ?? ''} label="OO 号码" placeholder="登录窗口里记住的号码" onSave={text => set(p.id, { number: text.replace(/\D/g, '').slice(0, 12) || undefined })} /></dd></>}
        {seen.length > 0 && <><dt>出场</dt><dd className="pj-seen">{seen.map(({ e, i, count }) => <span key={e.id}>第 {i + 1} 集「{e.name}」{count} 句</span>)}</dd></>}
        <dt /><dd><button type="button" className="toolbar-button pj-drop" aria-disabled={Boolean(hint) || undefined} data-hint={hint} onClick={() => { if (!hint) drop(p) }}><Trash size={16} />删除</button></dd>
      </dl></div></div></div>
  })}</HighlightGroup>
  {kinds.length > 1 ? <MoreMenu label="添加角色" text="添加角色" icon={Plus} className="toolbar-button sd-add-scene" items={kinds.map(([kind, label]) => ({ label, icon: { person: UserCircle, group: Users, screen: CommandLine }[kind], run: () => add(kind) }))} />
    : <button type="button" className="toolbar-button sd-add-scene" onClick={() => add('person')}><Plus size={16} />添加角色</button>}</section>
}
