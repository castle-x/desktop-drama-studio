// 场控：手动拍的时候，打开应用、让别人说话、来电、弹通知、放歌
import { useState } from 'react'
import { useLang } from './lang'
import { ArrowUp, HighlightGroup, MusicNote, SelectMenu, SwitchTrack } from './kit'

export function Desk({ stage: s, say, settings }) {
  const words = useLang(), { apps, appName, actions, chatApps, chatGroups, others, groups, system } = words
  const from = [...others.map(p => ({ value: p.id, label: p.name, who: p.id })), ...(chatGroups ? groups.flatMap(g => others.map(p => ({ value: g.id + ' ' + p.id, label: `${p.name}（${g.name}）`, who: p.id, to: g.id }))) : [])]
  const [text, setText] = useState(''), [pick, setPick] = useState(''), [app, setApp] = useState(''), [note, setNote] = useState(['', '']), [, look] = useState(0)
  if (!s) return null
  const one = from.find(o => o.value === pick) ?? from[0], { music } = s, can = act => actions.some(a => a.do === act)
  const cue = line => { try { if (s.phase() !== 'on') throw Error('设备没有开机'); Promise.resolve(s.cue(line)).catch(error => say(error.message)); return true } catch (error) { say(error.message); return false } }
  const send = event => { event.preventDefault(); if (text.trim() && cue({ do: 'say', who: one.who, ...(one.to && { to: one.to }), ...(app && { in: app }), text: text.trim() })) setText('') }
  const notify = event => { event.preventDefault(); if (note[1].trim() && cue({ do: 'notify', from: note[0].trim() || '提醒', text: note[1].trim() })) setNote([note[0], '']) }
  const turn = key => { music.set(key, !music[key]); look(n => n + 1) }
  const cues = one && !one.to ? [['online', '上线'], ['shake', '窗口抖动'], ['call', '来电'], ['recall', '撤回一条']].filter(([act]) => can(act)) : []
  return <div className="sd-desk">
    <section><h3 className="ds-head">应用<button type="button" className="toolbar-button" data-hint="选这个项目用哪些应用" onClick={() => settings('system')}>{system.version}</button></h3><HighlightGroup className="sd-apps">{apps.map(id => <button key={id} type="button" className="sd-app" data-highlight-row="" onClick={() => s.phase() === 'on' ? s.launch(id) : say('设备没有开机')}><img src={s.icon(id)} alt="" />{appName(id)}</button>)}</HighlightGroup></section>
    {can('say') && <section><h3>消息</h3>
      {one ? <><SelectMenu label="发信人" value={one.value} options={from} onChange={setPick} />
        {chatApps.length > 1 && <SelectMenu label="发到哪个应用" value={app || chatApps[0]} options={chatApps.map(value => ({ value, label: appName(value) }))} onChange={setApp} />}
        <form className="sd-say" onSubmit={send}><input value={text} aria-label="来信内容" placeholder="来信内容" onChange={event => setText(event.target.value)} /><button type="submit" className="canvas-panel-icon" aria-label="发送" data-shortcut="回车"><ArrowUp size={16} /></button></form>
        {cues.length > 0 && <div className="sd-cues">{cues.map(([act, label]) => <button key={act} type="button" className="toolbar-button" onClick={() => cue({ do: act, who: one.who, ...(app && act === 'recall' && { in: app }) })}>{label}</button>)}</div>}</>
        : <p className="ds-none">先在大纲里添加角色</p>}</section>}
    {can('notify') && <section><h3>通知</h3><form className="sd-say" onSubmit={notify}><input className="ds-from" value={note[0]} aria-label="谁发的通知" placeholder="日历" onChange={event => setNote([event.target.value, note[1]])} /><input value={note[1]} aria-label="通知内容" placeholder="通知内容" onChange={event => setNote([note[0], event.target.value])} /><button type="submit" className="canvas-panel-icon" aria-label="弹出通知" data-shortcut="回车"><ArrowUp size={16} /></button></form></section>}
    {music && <section><h3>音乐</h3>
      <SelectMenu label="歌曲" value={music.playing() ?? ''} emptyLabel="不放歌" options={music.list().map(name => ({ value: name, label: name }))} onChange={name => { Promise.resolve(music.play(name)).then(() => look(n => n + 1), () => say('这首歌还没有音频，先到歌单里添加')) }} />
      <button type="button" className="sd-set sd-flip" onClick={() => music.open()}><span>歌单和选段</span><MusicNote size={16} /></button>
      <button type="button" role="switch" aria-checked={music.mix} className="sd-set sd-flip" onClick={() => turn('mix')}><span>录进成片</span><SwitchTrack on={music.mix} /></button>
      <button type="button" role="switch" aria-checked={music.cue} className="sd-set sd-flip" onClick={() => turn('cue')}><span>开录时从头放</span><SwitchTrack on={music.cue} /></button></section>}
  </div>
}
