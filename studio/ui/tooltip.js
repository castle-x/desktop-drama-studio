import { useEffect } from 'react'
import { keycapsNode } from './keycaps.js'

/*
 * 全页共用一个提示：没有文字的控件，指针停上去或键盘走到时说出名字，快捷键画成键帽。
 * - 名字取 `data-hint`、`aria-label`，或者 `title`（会收走，免得浏览器自己再弹一个）。有文字的控件只有写了 `data-hint` 才提示。
 * - `data-shortcut` 是快捷键，也可以写在名字最后（「关闭全屏 · Esc」）。`data-tip-side="below"` 固定放下面，`data-no-tip` 不提示。
 * - 第一次要停一下才出来，刚看过一个再看旁边的就不用等，提示直接滑过去。
 */
const CONTROL = 'button, a[href], [role="button"], [role="radio"], [role="tab"], [role="img"][data-hint]'
const WAIT = 150, WARM = 500, LINGER = 80, NEAR = 240
const AWAY = 8, EDGE = 8, CORNER = 10

// 写在名字最后的快捷键。前面有「 · 」时单个字母和数字也算，没有就只认组合键和 Esc、F1、方向键这类
const CHORD = '(?:[⌘⇧⌥⌃]+(?:[A-Z0-9]|↵|⌫|Esc|Tab|F\\d{1,2})|Esc|F\\d{1,2}|[←→↑↓](?: [A-Z])?)'
const TAILS = [new RegExp(`\\s+·\\s+(${CHORD}|[A-Z0-9])$`, 'u'), new RegExp(`\\s+(${CHORD})$`, 'u')]
function split(text, shortcut) {
  const tail = !shortcut && TAILS.map(pattern => text.match(pattern)).find(match => match?.index)
  return tail ? [text.slice(0, tail.index), tail[1]] : [text, shortcut]
}
function nameOf(control) {
  if (control.title) { control.dataset.tipTitle = control.title; control.removeAttribute('title') }
  const { hint, tipTitle, noTip } = control.dataset
  if (noTip !== undefined || !(hint || tipTitle || !control.innerText?.trim())) return ''
  return hint || control.getAttribute('aria-label') || tipTitle || ''
}
const make = (tag, className, parent) => { const el = document.createElement(tag); el.className = className; parent?.append(el); return el }

export function useTooltips() {
  useEffect(() => {
    const tip = make('div', 'tip', document.body), box = make('div', 'tip-box', tip), arrow = make('i', 'tip-arrow', box)
    tip.setAttribute('aria-hidden', 'true')
    let owner = null, spot = null, muted = null, timer = 0, closed = -Infinity
    const renamed = new MutationObserver(() => owner && show(owner))

    function show(control) {
      const name = control.isConnected && nameOf(control)
      if (!name) return hide()
      const [text, shortcut] = split(name, control.dataset.shortcut ?? '')
      const words = document.createElement('span')
      words.className = 'tip-words'
      words.append(text)
      if (shortcut) words.append(keycapsNode(shortcut))
      const before = spot && [box.offsetWidth, box.offsetHeight]
      box.querySelector('.tip-words')?.remove()
      box.append(words)
      box.style.width = box.style.height = ''
      const width = Math.ceil(box.offsetWidth), height = box.offsetHeight, on = control.getBoundingClientRect(), middle = on.left + on.width / 2
      const side = control.dataset.tipSide === 'below' || on.top - AWAY - height < EDGE ? 'below' : 'above'
      const x = Math.round(Math.max(EDGE, Math.min(middle - width / 2, innerWidth - EDGE - width))), y = Math.round(side === 'below' ? on.bottom + AWAY : on.top - AWAY - height)
      const next = { side, middle, y }
      const slide = before && spot.side === side && Math.hypot(middle - spot.middle, y - spot.y) < NEAR
      // 滑过去时要从现在的大小变到新的大小，所以先钉住旧的宽高
      tip.toggleAttribute('data-slide', false)
      if (slide) { box.style.width = `${before[0]}px`; box.style.height = `${before[1]}px`; box.offsetWidth }
      tip.toggleAttribute('data-slide', Boolean(slide))
      if (slide && owner !== control) words.style.setProperty('--from', middle > spot.middle ? '8px' : '-8px')
      box.style.width = `${width}px`; box.style.height = `${height}px`
      tip.style.translate = `${x}px ${y}px`
      tip.dataset.side = side
      arrow.style.left = `${Math.max(CORNER, Math.min(middle - x, width - CORNER))}px`
      tip.dataset.on = ''
      spot = next
      if (owner !== control) { owner = control; renamed.disconnect(); renamed.observe(control, { attributes: true, attributeFilter: ['aria-label', 'data-hint', 'data-shortcut'] }) }
    }
    function hide() {
      clearTimeout(timer)
      renamed.disconnect()
      if (owner) closed = performance.now()
      owner = spot = null
      delete tip.dataset.on
    }
    function ask(control, wait) {
      clearTimeout(timer)
      if (control === owner) return
      timer = setTimeout(() => show(control), owner || performance.now() - closed < WARM ? 0 : wait)
    }
    const over = event => {
      if (event.pointerType === 'touch') return
      const control = event.target.closest?.(CONTROL)
      if (control !== muted) muted = null
      if (control && !muted && nameOf(control)) ask(control, WAIT)
      else { clearTimeout(timer); if (owner) timer = setTimeout(hide, LINGER) }
    }
    const focus = event => { const control = event.target.closest?.(CONTROL); if (control && event.target.matches(':focus-visible') && nameOf(control)) ask(control, 0) }
    // 按下去就收起，指针离开这个控件之前不再出来
    const press = event => { muted = event.target.closest?.(CONTROL) ?? null; hide() }
    const leave = event => { if (!event.relatedTarget) { clearTimeout(timer); timer = setTimeout(hide, LINGER) } }
    const escape = event => { if (event.key === 'Escape') hide() }
    const bind = [['pointerover', over], ['pointerout', leave], ['focusin', focus], ['focusout', hide], ['pointerdown', press, true], ['keydown', escape], ['scroll', hide, true]]
    for (const [type, run, capture] of bind) document.addEventListener(type, run, capture)
    addEventListener('blur', hide)
    return () => { hide(); for (const [type, run, capture] of bind) document.removeEventListener(type, run, capture); removeEventListener('blur', hide); tip.remove() }
  }, [])
}
