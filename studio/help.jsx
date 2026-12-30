// 帮助：和设置同一个外壳。左边选讲哪一块，右边一条一条看；想看它在界面上的哪里，就让引导带着走
import { useState } from 'react'
import { HighlightGroup, Play } from './kit'
import { CHAPTERS, KEYS } from './chapters'
import { Draw } from './draw'
import { Modal } from './parts'

const NEAR = { home: 'project', episodes: 'project', system: 'project', look: 'project' }
export function Help({ place, onClose, tour }) {
  const [part, setPart] = useState(() => NEAR[place] ?? place), [at, setAt] = useState(0), chapter = CHAPTERS.find(c => c.id === part)
  const go = id => { setPart(id); setAt(0) }
  const nav = (id, label) => <button key={id} type="button" className="set-tab" data-highlight-row="" data-on={part === id || undefined} aria-current={part === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>
  const step = chapter?.steps[at]
  return <Modal title="帮助" width={880} className="set" onClose={onClose}>
    <div className="set-body">
      <HighlightGroup as="nav" className="set-nav" rowSelector=".set-tab">{CHAPTERS.map(c => nav(c.id, c.name))}{nav('keys', '快捷键')}</HighlightGroup>
      {chapter ? <div className="set-main" key={part}>
        <div className="set-title"><h3>{chapter.name}</h3><button type="button" className="set-action" onClick={() => tour(chapter.id)}><Play size={14} weight="fill" aria-hidden="true" />在界面上看</button></div>
        <div className="hp-stage" aria-hidden="true"><Draw kind={step.draw} /></div>
        <HighlightGroup className="hp-list" rowSelector=".hp-item">{chapter.steps.map((s, i) => <button key={s.title} type="button" className="hp-item" data-no-tip="" data-highlight-row="" data-on={i === at || undefined} aria-pressed={i === at} onClick={() => setAt(i)}><b>{s.title}</b><span>{s.body}</span></button>)}</HighlightGroup>
      </div> : <div className="set-main" key="keys">{KEYS.map(([where, list]) => <section key={where}><div className="set-title"><h3>{where}</h3></div>{list.map(([name, key]) => <div key={name} className="set-line"><div><b>{name}</b></div><span className="hp-keys">{key.split(' ').map(k => <kbd key={k}>{k}</kbd>)}</span></div>)}</section>)}</div>}
    </div>
  </Modal>
}

