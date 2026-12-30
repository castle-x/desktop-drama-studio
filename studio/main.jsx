import './kit'
import './ui/dialog.css'
import './design.css'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig, Toast, useButtonGlow, useTooltips } from './kit'
import { ask } from './agent'
import { Lang, lang } from './lang'
import { newEpisode, uid, useProjects } from './store'
import { Episode } from './episode'
import { Help } from './help'
import { Home } from './home'
import { NotesProvider } from './notes'
import { Dots } from './parts'
import { Project } from './project'
import { NewProject, Settings } from './settings'
import { remote } from './remote'
import { PageGuide, Tour, forget, unseen } from './tour'
import { travel } from './travel'
import { Watch } from './watch'

const here = () => location.hash.slice(1).split('/')
function useTheme() {
  const [theme, set] = useState(() => localStorage.getItem('studio-theme') ?? 'dark')
  useLayoutEffect(() => { const root = document.documentElement; root.classList.add('theme-switching'); root.dataset.theme = theme; root.style.colorScheme = theme; requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching'))) }, [theme])
  return [theme, next => { localStorage.setItem('studio-theme', next); set(next) }]
}
const NOWHERE = { notes() {}, now: { current: [] } }

function App() {
  const [message, say] = useState(''), [at, setAt] = useState(here), [mode, setMode] = useTheme(), [setting, setSetting] = useState(''), [making, setMaking] = useState(false), [helping, setHelping] = useState(false), [tour, setTour] = useState(''), [guided, setGuided] = useState(''), [place, setPlace] = useState('home'), [watching, setWatching] = useState(null)
  const [fresh, setFresh] = useState(null), [agents, setAgents] = useState(0), [exporting, setExporting] = useState(null), job = useRef('')
  // 导出在后台进行，做完了不管人在哪一页都告诉一声
  const hear = event => {
    if (event.type === 'ask') ask(event)
    if (event.type === 'agents') setAgents(n => n + 1)
    if (event.type !== 'export' || (job.current && event.job !== job.current) || (!job.current && !exporting)) return undefined
    if (event.state === 'running') return setExporting({ step: event.step, of: event.of })
    setExporting(null); job.current = ''
    if (event.state === 'failed') return say(event.error)
    if (event.saved) return say({ text: `已存到 ${event.saved}`, duration: 6000 })
    const link = document.createElement('a')
    link.href = event.url; link.download = event.name; link.click()
    return say('已下载 ' + event.name)
  }
  const [list, home, toolsOf] = useProjects(say, hear, (_, made) => setFresh(new Set(made)))
  useTooltips(); useButtonGlow()
  useEffect(() => { let old = at
    // 换了页，上一页的「撤销」就不再留着
    const on = () => { const next = here(), from = old; if (next.join() === from.join()) return; old = next; travel(() => { say(''); setFresh(null); setAt(next) }, from, next) }
    on(); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on) }, [])
  const open = useCallback((...path) => { location.hash = path.filter(Boolean).join('/') }, [])
  const project = list?.find(p => p.id === at[0]), episode = project?.episodes.find(e => e.id === at[1]), pid = project?.id
  const tools = useMemo(() => pid ? toolsOf(pid) : NOWHERE, [pid, toolsOf])
  useEffect(() => { if (!project) setPlace('home') }, [project])
  useEffect(() => { if (!episode) document.title = project?.name ?? '桌面短剧工作台' }, [project?.name, episode])
  // ? 打开帮助，和按钮一样
  useEffect(() => { const key = event => { if (event.key === '?' && !event.target.closest?.('input, textarea') && !setting && !making && !tour && !watching && !remote.episode?.busy) setHelping(true) }; addEventListener('keydown', key); return () => removeEventListener('keydown', key) }, [setting, making, tour, watching])
  // 第一次进某一页，页面站稳了再讲这一页。有弹窗开着就先不讲
  const ready = Boolean(list), covered = Boolean(setting || making || helping || tour || watching)
  useEffect(() => { if (!ready || covered || !unseen(place)) return undefined; const wait = setTimeout(() => setGuided(place), 500); return () => clearTimeout(wait) }, [ready, covered, place])
  useEffect(() => () => setGuided(''), [covered, place])
  const guidedEnd = useCallback(() => setGuided(''), [])
  remote.settings = setSetting
  if (!list) return <Toast message={message} onDone={() => say('')} />
  const guide = id => { setHelping(false); setSetting(''); setTour(id) }
  const shared = { project, tools, open, say, setPlace, watch: (p, from) => setWatching({ project: p, from }), theme: mode, exporting, setExporting: (state, id) => { setExporting(state); job.current = id ?? '' }, settings: part => setSetting(part ?? (project ? 'system' : 'look')), help: () => setHelping(true) }
  const add = () => { const e = newEpisode(); tools.insert(e); open(pid, e.id) }
  const make = data => { const p = { ...data, id: uid('p'), rev: 0, story: '', rules: '', characters: [{ id: 'me', name: '主角', line: '' }], episodes: [], notes: [] }; home.add(p); setMaking(false); open(p.id) }
  return <NotesProvider project={project} tools={tools} say={say} route={at} open={open} fresh={fresh} setFresh={setFresh}><Lang value={project ? lang(project) : null}>
    {!episode && <Dots theme={mode} />}
    {episode ? <Episode key={project.id + '/' + episode.id} episode={episode} add={add} {...shared} /> : project ? <Project key={project.id} add={add} {...shared} /> : <Home list={list.filter(p => p.id !== list[0]?.shows)} home={home} make={() => setMaking(true)} {...shared} />}
    {watching && <Watch {...watching} say={say} onClose={() => setWatching(null)} onEdit={({ e, s, take }) => { remote.land = { scene: s.id, take: take.id }; setWatching(null); open(watching.project.id, e.id) }} />}
    {setting && <Settings part={setting} go={setSetting} project={project} tools={tools} mode={mode} setMode={setMode} say={say} replay={() => { forget(); setSetting('') }} agents={agents} onClose={() => setSetting('')} />}
    {making && <NewProject onClose={() => setMaking(false)} onMake={make} />}
    {helping && <Help place={setting || place} tour={guide} onClose={() => setHelping(false)} />}
    {tour && <Tour from={tour} route={at} home={home} open={open} setSetting={setSetting} say={say} onClose={() => setTour('')} />}
    {guided && <PageGuide key={guided} page={guided} say={say} onClose={guidedEnd} />}
    <Toast message={message} onDone={() => say('')} />
  </Lang></NotesProvider>
}
createRoot(document.getElementById('app')).render(<MotionConfig reducedMotion="user"><App /></MotionConfig>)
