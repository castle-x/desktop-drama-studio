// 界面用到的组件都从这里引入。ui/ 里是共用组件，这里只加一个「更多」菜单。
import './ui/ui.css'

import './ui/tabGuard.js'
import './studio.css'
import { useEffect, useRef, useState } from 'react'
import HighlightGroup from './ui/HighlightGroup'
import { Pop, PopLayer } from './ui/Pop'
import { within } from './ui/popFloat'
import { Check, DotsThree } from './ui/icons'
import { FullScreenIcon, NextIcon, PreviousIcon, SearchAddIcon, SearchMinusIcon, UserGroupIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
export { MotionConfig, Reorder, useDragControls } from 'framer-motion'
export { useTooltips } from './ui/tooltip'
export { useButtonGlow } from './ui/glow'
export { default as SelectMenu } from './ui/SelectMenu'
export { default as Segments } from './ui/Segments'
export { default as SwitchTrack } from './ui/Switch'
export { default as RenameField } from './ui/RenameField'
export { default as Toast } from './ui/Toast'
export { FilterToolbar, ToolbarSearch } from './ui/FilterToolbar'
export { LightLap } from './ui/LightLap'
export { Keys } from './ui/Keys'
export * from './ui/icons'
export { HighlightGroup, Pop, PopLayer, within }
const more = icon => ({ size = 20, ...rest }) => <HugeiconsIcon icon={icon} size={size} strokeWidth={1.5} {...rest} />
export const Users = more(UserGroupIcon), Next = more(NextIcon), Previous = more(PreviousIcon), FullScreen = more(FullScreenIcon), ZoomIn = more(SearchAddIcon), ZoomOut = more(SearchMinusIcon)

/** 条目可以带 note（行尾的小字）和 side（行尾的小按钮，点了菜单不收起） */
export function MoreMenu({ label, items, icon: Icon = DotsThree, text, size = text ? 18 : 16, hint, className = 'canvas-panel-icon', placement, onClose }) {
  const [open, setOpen] = useState(false), root = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const away = event => { if (event.type === 'keydown' ? event.key === 'Escape' : !within(root.current, event.target)) setOpen(false) }
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', away)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', away) }
  }, [open])
  useEffect(() => { if (open) return onClose; return undefined }, [open])
  return <span className="sd-more" ref={root} onClick={event => event.stopPropagation()}>
    <button type="button" className={className} aria-label={text ? undefined : label} aria-haspopup="menu" aria-expanded={open} data-hint={open ? undefined : hint} onClick={() => setOpen(on => !on)}>{Icon && <Icon size={size} aria-hidden="true" />}{text && <span>{text}</span>}</button>
    <Pop>{open && <PopLayer float as={HighlightGroup} role="menu" aria-label={label} className="menu-panel sd-menu" data-placement={placement}>
      {items.filter(Boolean).map((item, i) => {
        if (item === '-') return <span key={i} className="menu-divider" aria-hidden="true" />
        if (item.heading) return <p key={i} className="menu-heading" aria-hidden="true">{item.heading}</p>
        // 选一档：点了只换选择，菜单不关
        if ('on' in item) return <button key={item.label} type="button" role="menuitemradio" aria-checked={item.on} className="menu-item" onClick={item.run}>
          <span className="menu-item-label">{item.label}</span><span className="tabular-nums sd-fill">{item.note}</span><Check size={14} aria-hidden="true" className={`menu-item-check ${item.on ? '' : 'invisible'}`} /></button>
        const row = <button key={item.label} type="button" role="menuitem" className={`menu-item${item.danger ? ' library-menu-danger' : ''}`} aria-disabled={item.off ? true : undefined} data-hint={item.off || undefined} onClick={() => { if (item.off) return; setOpen(false); item.run() }}>
          <item.icon size={16} aria-hidden="true" className="menu-item-icon" /><span className="menu-item-label">{item.label}</span>{item.note && <span className="tabular-nums sd-fill">{item.note}</span>}</button>
        return item.side ? <div key={item.label} className="menu-row sd-side-row">{row}<span className="menu-row-acts"><button type="button" className="menu-row-action" aria-label={item.side.label} onClick={item.side.run}><item.side.icon size={14} weight="fill" aria-hidden="true" /></button></span></div> : row
      })}
    </PopLayer>}</Pop>
  </span>
}
