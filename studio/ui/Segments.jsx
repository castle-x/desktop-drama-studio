import { useCallback, useLayoutEffect, useRef } from 'react'
import { direction } from './directionKeys'

/*
 * 几选一（主题、语言、倍率、数量）：一条浅底，选中的选项下面垫一块。
 * 换选项时，底块朝前的那条边先到，后面的边晚一步跟上，看着像拉长又收回（时间差写在样式里）。底块也能按住拖，松手落在最近的选项，甩一下多走一点。
 * 是一组单选：Tab 进到选中的那个，方向键（和 WASD）、Home、End 移动并选中。
 */
// 选项可以带 `disabled`（变灰，不能选）和 `hint`（说明为什么）。`iconOnly` 只显示图标，名字给提示和读屏。
// `fold`（表单里用）：撑满一行，每格一样宽，一行最多 8 个，多了就折成个数相同的几行（11 → 6 + 5）。
const ROW = 8, SLIP = 4, GLIDE = 90
const sleeping = option => !option || option.getAttribute('aria-disabled') === 'true'

export default function Segments({ label, value, options, onChange, className = '', iconOnly = false, fold = false }) {
  const root = useRef(null), thumb = useRef(null), shown = useRef(-1), hold = useRef(null), dragged = useRef(false)
  const index = options.findIndex(option => option.value === value)
  const radios = () => [...root.current.querySelectorAll('[role="radio"]')]

  const edges = (left, right, top, bottom) => Object.assign(thumb.current.style, { left: `${left}px`, right: `${root.current.clientWidth - right}px`, top: `${top}px`, bottom: `${root.current.clientHeight - bottom}px` })
  // way：往后走 next、往前走 prev、换行 row；不给就直接到位
  const place = useCallback((at, way = '') => {
    const to = radios()[at], el = thumb.current
    el.hidden = !to
    if (!to) return
    el.dataset.way = way
    edges(to.offsetLeft, to.offsetLeft + to.offsetWidth, to.offsetTop, to.offsetTop + to.offsetHeight)
  }, [])
  useLayoutEffect(() => {
    // 拖过来的已经在路上了
    if (shown.current === index) return
    const from = radios()[shown.current], to = radios()[index]
    place(index, !from || !to || from === to ? '' : from.offsetTop !== to.offsetTop ? 'row' : from.offsetLeft < to.offsetLeft ? 'next' : 'prev')
    shown.current = index
  }, [index, place])
  // 用 layout effect：离开页面时要和引用一起拆，晚一帧会去量已经不在的东西
  useLayoutEffect(() => {
    let first = true
    const watch = new ResizeObserver(() => { if (first) { first = false; return } if (!hold.current) place(shown.current) })
    watch.observe(root.current)
    return () => watch.disconnect()
  }, [place])

  const pick = at => { if (at !== index && !options[at].disabled) onChange(options[at].value) }
  function key(event, at) {
    const end = options.length - 1, name = direction(event) || event.key
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 1, End: -1 }[name]
    if (!step) return
    event.preventDefault()
    let to = name === 'Home' ? 0 : name === 'End' ? end : at + step
    // 灰掉的跳过去，到头了从另一头接着找
    for (let left = options.length; left; left -= 1, to += step) {
      to = (to + options.length) % options.length
      if (options[to].disabled) continue
      pick(to)
      radios()[to].focus()
      return
    }
  }

  function down(event) {
    dragged.current = false
    const on = event.target.closest('[aria-checked="true"]')
    if (event.button || !on || options.length < 2) return
    hold.current = { x: event.clientX, left: on.offsetLeft, on, trail: [[event.timeStamp, event.clientX]] }
  }
  function move(event) {
    const h = hold.current
    if (!h) return
    if (!event.buttons) { hold.current = null; return }
    const by = event.clientX - h.x
    if (!dragged.current) {
      if (Math.abs(by) < SLIP) return
      dragged.current = true
      root.current.setPointerCapture(event.pointerId)
      root.current.dataset.held = ''
      thumb.current.dataset.way = ''
    }
    h.trail = [...h.trail.filter(([time]) => event.timeStamp - time < 80), [event.timeStamp, event.clientX]]
    const row = radios().filter(option => option.offsetTop === h.on.offsetTop), first = row[0].offsetLeft, last = row.at(-1).offsetLeft + row.at(-1).offsetWidth - h.on.offsetWidth
    const want = h.left + by, inside = Math.min(last, Math.max(first, want)), over = want - inside
    // 拖过两头时越拖越紧，底块贴着边被压扁一点
    const press = Math.sign(over) * 10 * (1 - Math.exp(-Math.abs(over) / 60))
    h.now = inside
    edges(inside + Math.max(0, press), inside + h.on.offsetWidth + Math.min(0, press), h.on.offsetTop, h.on.offsetTop + h.on.offsetHeight)
  }
  function up(event) {
    const h = hold.current
    hold.current = null
    if (!h || !dragged.current) return
    // 松手后那一下点击不算选，之后的照常
    setTimeout(() => { dragged.current = false })
    delete root.current.dataset.held
    const [time, x] = h.trail[0], passed = event.timeStamp - time, all = radios()
    const middle = h.now + h.on.offsetWidth / 2 + (passed > 0 && event.type === 'pointerup' ? (event.clientX - x) / passed * GLIDE : 0)
    const off = option => Math.abs(option.offsetLeft + option.offsetWidth / 2 - middle)
    const to = all.filter(option => option.offsetTop === h.on.offsetTop && !sleeping(option)).sort((a, b) => off(a) - off(b))[0]
    const at = event.type === 'pointerup' && to ? all.indexOf(to) : index
    // 先按没换来收回；真换了，选中的变化会接着把它带过去
    place(at, 'row')
    if (at === index) return
    shown.current = at
    pick(at)
    // 调用方可能不答应（比如正在录），那就回到原来的位置
    requestAnimationFrame(() => { if (root.current && radios()[at]?.getAttribute('aria-checked') !== 'true') { shown.current = radios().findIndex(option => option.getAttribute('aria-checked') === 'true'); place(shown.current, 'row') } })
  }

  const columns = fold ? Math.ceil(options.length / Math.ceil(options.length / ROW)) : 0
  return <div ref={root} className={`segments ${className}`} role="radiogroup" aria-label={label} data-fold={fold || undefined} style={fold ? { '--segments-columns': columns } : undefined}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={event => { if (dragged.current) event.stopPropagation() }}>
    <span ref={thumb} className="segments-thumb" aria-hidden="true" />
    {options.map((option, at) => {
      const on = at === index, Icon = option.icon
      return <button key={option.value} type="button" role="radio" aria-checked={on} aria-disabled={option.disabled || undefined} data-hint={option.hint || undefined} tabIndex={on ? 0 : -1} className="focus-ring" lang={option.lang} aria-label={iconOnly ? option.label : undefined}
        onClick={() => pick(at)} onKeyDown={event => key(event, at)}>{Icon && <Icon size={16} aria-hidden="true" />}{!iconOnly && option.label}</button>
    })}
  </div>
}
