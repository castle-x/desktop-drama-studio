// 几页共用的小件：就地编辑、右上角工具、会动的封面
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Gear, HelpCircle, X } from './kit'
import { DotField } from './dots'

/** 首页和项目页的背景。两页共用一个，切页时不重新出现 */
export const Dots = ({ theme }) => createPortal(<DotField theme={theme} />, document.body)

/** 就地编辑：读的样子就是改的样子 */
export function Field({ value, label, placeholder, onSave, className = '', one }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return <textarea rows={1} className={`pj-field ${className}`} value={text} aria-label={label} placeholder={placeholder} onChange={event => setText(one ? event.target.value.replace(/\n/g, '') : event.target.value)}
    onBlur={() => { if (text !== value) onSave(text.trim()) }} onKeyDown={event => { if (event.nativeEvent.isComposing) return; if (event.key === 'Escape') { setText(value); requestAnimationFrame(() => event.target.blur()) } if (event.key === 'Enter' && one) { event.preventDefault(); event.target.blur() } }} />
}
export const Tools = ({ help, settings, className }) => <>
  <button type="button" className={className} data-help="help" aria-label="帮助" data-shortcut="?" onClick={help}><HelpCircle size={18} /></button>
  <button type="button" className={className} data-help="settings" aria-label="设置" onClick={() => settings()}><Gear size={18} /></button>
</>

/** 鼠标停在卡片上，封面就放起来；移开退回封面 */
export function Moving({ as: Tag = 'div', clip, children, ...rest }) {
  const [on, setOn] = useState(false), [shown, setShown] = useState(false), timer = useRef(0)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const enter = event => { if (clip && !still && event.pointerType !== 'touch') timer.current = setTimeout(() => setOn(true), 180) }
  const leave = () => { clearTimeout(timer.current); setShown(false); timer.current = setTimeout(() => setOn(false), 260) }
  useEffect(() => () => clearTimeout(timer.current), [])
  return <Tag {...rest} onPointerEnter={enter} onPointerLeave={leave}>{children(on && <video key="film" className="pj-film" src={clip} data-on={shown || undefined} autoPlay muted loop playsInline aria-hidden="true" onPlaying={() => setShown(true)} />)}</Tag>
}

// 弹窗：点遮罩、Esc、右上角都能关闭
export function Modal({ title, onClose, width, className = '', children }) {
  const panel = useRef(null), end = useRef(onClose)
  end.current = onClose
  useEffect(() => { const old = document.activeElement; panel.current.querySelector('[autofocus], input, textarea')?.focus(); const key = event => { if (event.key === 'Escape' && !document.querySelector('.hp-layer')) { event.stopPropagation(); end.current() } }; document.addEventListener('keydown', key); return () => { document.removeEventListener('keydown', key); old?.focus?.() } }, [])
  return <div className="modal-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) onClose() }}><div ref={panel} className={'modal ' + className} role="dialog" aria-modal="true" aria-label={title} style={{ width: `min(${width}px, 100%)` }}>
    <header className="modal-head"><h2>{title}</h2><button type="button" className="shell-icon-button" aria-label="关闭" onClick={onClose}><X size={20} /></button></header>{children}</div></div>
}
