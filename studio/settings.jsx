import { useEffect, useRef, useState } from 'react'
import { get, post } from './api'
import { Mark } from './brand'
import { HighlightGroup, Moon, Segments, SelectMenu, Sun } from './kit'
import { lang } from './lang'
import { prompts, useNotes } from './notes'
import { Modal } from './parts'
import { AppRows, Preview, ratios, SystemRows, usual } from './systems'
import { sizeOf, systems } from '../src/systems/index.js'

const AGENTS = [['claudeCode', 'Claude Code'], ['codex', 'Codex'], ['cursor', 'Cursor'], ['vscode', 'VS Code'], ['agent', '其他 Agent']]
const ago = at => { const s = Date.now() / 1000 - at; return s < 90 ? '刚刚' : s < 3600 ? `${Math.round(s / 60)} 分钟前` : new Date(at * 1000).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }
/** 每个应用一行，按「连接」就把接入的话交给它自己去做。每次连接是一把新钥匙，断开后旧地址失效 */
function Agents({ say, changed }) {
  const { give } = useNotes(), [linked, setLinked] = useState(null)
  useEffect(() => { get('agents').then(({ agents }) => setLinked(agents), error => say(error.message)) }, [changed, say])
  const toggle = async (id, name) => {
    try {
      if (id in linked) { await post('agents', { app: id, drop: true }); setLinked(({ [id]: _, ...rest }) => rest); return say(`已断开 ${name}`) }
      const { url } = await post('agents', { app: id }); setLinked(old => ({ ...old, [id]: 0 })); return give(prompts.connect(url))
    } catch (error) { return say(error.message) }
  }
  return <><div className="set-title"><h3>通过 MCP 连接</h3></div><p className="set-note">连接后，Agent 能写剧本、改批注、操作模拟的电脑和手机、录制。</p>
    <div className="set-agents">{linked && AGENTS.map(([id, name]) => <div key={id} className="set-line"><Mark client={id} size={22} /><div><b>{name}</b>{id in linked && <small className="set-state" data-wait={!linked[id] || undefined}>{linked[id] ? `上次使用 ${ago(linked[id])}` : '等它第一次用'}</small>}</div>
      <button type="button" className="set-action" onClick={() => toggle(id, name)}>{id in linked ? '断开' : '连接'}</button></div>)}</div></>
}

/** 一个项目用哪个系统、哪些应用。写过剧本以后系统就不换了，动作会对不上 */
function Device({ project, tools }) {
  const { missing } = lang(project), system = systems[project.system], lines = project.episodes.flatMap(e => e.scenes.flatMap(s => s.lines)), picked = project.apps ?? Object.keys(system.apps)
  const lost = lines.filter(missing).length, [show, setShow] = useState('')
  const size = sizeOf(project.system, project.ratio), other = project.episodes.flatMap(e => e.scenes.map(s => s.takes.find(t => t.id === s.pick))).filter(t => t && t.width * size.h !== t.height * size.w).length
  return <>
    <div className="set-title"><h3>系统</h3></div>
    <div className="set-line"><img src={'../' + system.icon} alt="" width="28" height="28" /><div><b>{system.version}</b><small>{system.note}</small></div>
      <SelectMenu label="系统" value={project.system} options={Object.values(systems).map(s => ({ value: s.id, label: s.name }))} disabled={lines.length > 0} hint={lines.length ? '已经写了剧本，换系统动作会对不上' : undefined} onChange={id => tools.set({ system: id, apps: Object.keys(systems[id].apps) })} /></div>
    <div className="set-line"><div><b>画面比例</b><small>{other ? `有 ${other} 场录的是别的比例，重录后才会变` : '录制和导出都用它'}</small></div><SelectMenu label="画面比例" value={size.name} options={ratios(project.system)} onChange={ratio => tools.set({ ratio })} /></div>
    <div className="set-line"><div><b>故事发生在哪一年</b><small>新的场次从这一年开始</small></div><YearInput value={project.year} onChange={year => { if (year !== project.year) tools.set({ year }) }} /></div>
    <div className="set-title"><h3>应用</h3></div>
    {lost > 0 && <p className="set-late">剧本里有 {lost} 句用到没选的应用，演不了</p>}
    <AppRows system={system} picked={picked} onChange={apps => tools.set({ apps })} onShow={setShow} />
    <Preview system={project.system} ratio={project.ratio} year={project.year} apps={picked} show={show} />
  </>
}
export function Settings({ part, go, project, tools, mode, setMode, say, replay, agents, onClose }) {
  const nav = (id, label) => <button type="button" className="set-tab" data-highlight-row="" data-on={part === id || undefined} aria-current={part === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>
  return <Modal title="设置" width={880} className="set" onClose={onClose}>
    <div className="set-body">
      <HighlightGroup as="nav" className="set-nav" rowSelector=".set-tab">{project && <><h3>{project.name}</h3>{nav('system', '系统和应用')}</>}<h3>工作台</h3>{nav('look', '通用')}{nav('agent', 'Agent')}</HighlightGroup>
      <div className="set-main">
        {part === 'system' && project && <Device project={project} tools={tools} />}
        {part === 'look' && <><div className="set-title"><h3>通用</h3></div><div>
          <div className="set-line"><div><b>主题</b></div><Segments label="主题" value={mode} onChange={setMode} options={[{ value: 'dark', label: '深色', icon: Moon }, { value: 'light', label: '浅色', icon: Sun }]} /></div>
          <div className="set-line"><div><b>新手引导</b><small>每一页第一次打开时讲一次</small></div><button type="button" className="set-action" onClick={replay}>重新显示</button></div>
        </div></>}
        {part === 'agent' && <Agents say={say} changed={agents} />}
      </div>
    </div>
  </Modal>
}

/** 新建项目：名字和年份、系统、应用，一步一屏。右边一直是选中的那台设备 */
const STEPS = ['名字和年份', '系统', '应用']
export function NewProject({ onClose, onMake }) {
  const [at, setAt] = useState(0), [name, setName] = useState(''), [year, setYear] = useState(2008), [system, setSystem] = useState(''), [apps, setApps] = useState([]), [show, setShow] = useState(''), field = useRef(null)
  const ok = [Boolean(name.trim()) && year >= 1980 && year <= 2100, Boolean(system), true], choose = id => { setSystem(id); setApps(Object.keys(systems[id].apps)); setShow('') }
  const next = event => {
    event.preventDefault()
    if (!ok[at]) return field.current?.focus()
    if (!at && !system) choose(usual(year))
    if (at < 2) return setAt(at + 1)
    return onMake({ name: name.trim(), year, system, apps })
  }
  return <Modal title="新建项目" width={880} className="set mk" onClose={onClose}><form className="mk-body" onSubmit={next}>
    <ol className="mk-steps">{STEPS.map((label, i) => <li key={label}><button type="button" data-on={i === at || undefined} aria-current={i === at ? 'step' : undefined} disabled={i > at && !ok.slice(0, i).every(Boolean)} onClick={() => { if (i && !system) choose(usual(year)); setAt(i) }}><i className="tabular-nums">{i + 1}</i>{label}</button></li>)}</ol>
    <div className="mk-main" key={at} data-step={at}>
      {at === 0 && <><label className="mk-name"><span>项目名称</span><input ref={field} autoFocus value={name} maxLength={30} placeholder="给它起个名字" onChange={event => setName(event.target.value)} /></label>
        <div className="mk-name"><span>故事发生在哪一年</span><Year value={year} onChange={next => { setYear(next); if (system && !at) setSystem('') }} /></div></>}
      {at === 1 && <div className="mk-pair"><SystemRows value={system} year={year} onChange={choose} /><Preview system={system} year={year} apps={null} /></div>}
      {at === 2 && <div className="mk-pair"><AppRows system={systems[system]} picked={apps} onChange={setApps} onShow={setShow} /><Preview system={system} year={year} apps={apps} show={show} /></div>}
    </div>
    <footer className="mk-foot">{at > 0 && <button type="button" className="set-action" onClick={() => setAt(at - 1)}>上一步</button>}<button type="submit" className="sd-primary" disabled={!ok[at]}>{at < 2 ? '下一步' : '创建'}</button></footer>
  </form></Modal>
}

function YearInput({ value, onChange }) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  return <input inputMode="numeric" className="tabular-nums" aria-label="年份" value={text} maxLength={4} onChange={event => { const next = event.target.value.replace(/\D/g, ''); setText(next); if (next.length === 4) onChange(+next) }} onBlur={() => { const y = Math.max(1980, Math.min(2100, +text || value)); setText(String(y)); onChange(y) }} />
}
/** 年份：直接打，或者在下面的尺子上拖 */
const FROM = 1996, TO = 2030
function Year({ value, onChange }) {
  const rail = useRef(null), pct = y => (Math.max(FROM, Math.min(TO, y)) - FROM) / (TO - FROM) * 100 + '%'
  const at = event => { const b = rail.current.getBoundingClientRect(); onChange(Math.round(FROM + Math.max(0, Math.min(1, (event.clientX - b.left) / b.width)) * (TO - FROM))) }
  return <div className="yr">
    <YearInput value={value} onChange={onChange} />
    <div className="yr-rail" role="slider" tabIndex={0} aria-label="故事发生在哪一年" aria-valuemin={FROM} aria-valuemax={TO} aria-valuenow={value} onKeyDown={event => { const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (step) { event.preventDefault(); onChange(value + step) } }} onPointerDown={event => { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); at(event) }} onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) at(event) }}>
      <div ref={rail}>{Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i).map(y => <i key={y} data-long={y % 5 === 0 || undefined} style={{ left: pct(y) }}>{y % 5 === 0 && <span className="tabular-nums">{y}</span>}</i>)}<b style={{ left: pct(value) }} /></div></div>
  </div>
}
