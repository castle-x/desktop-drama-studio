// 引导：第一次进某一页，就在这一页上指着讲两三处，随时能跳过。
// 帮助里点「在界面上看」，会借示例把那一块讲细一点，看完还原。
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { get } from './api'
import { CHAPTERS, PAGES } from './chapters'
import { Draw } from './draw'
import { remote } from './remote'
import { GUIDE } from './store'

const KEY = 'studio-guides'
const seen = () => { try { const list = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(list) ? list : [] } catch { return [] } }
const keep = list => { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* 存不了就下次再讲 */ } }
/** 这一页还没讲过 */
export const unseen = page => Boolean(PAGES[page]) && !seen().includes(page)
export const forget = () => keep([])

const find = target => typeof target === 'function' ? target() : [...document.querySelectorAll(target)].find(e => e.getBoundingClientRect().width > 0)
const spot = el => { const r = el.getBoundingClientRect(), top = Math.max(8, r.top), left = Math.max(8, r.left); return { x: Math.round(left), y: Math.round(top), w: Math.round(Math.max(0, Math.min(innerWidth - 8, r.right) - left)), h: Math.round(Math.max(0, Math.min(innerHeight - 8, r.bottom) - top)) } }
const same = (a, b) => a && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
const reveal = el => { const r = el.getBoundingClientRect(); if (r.top < 72 || r.bottom > innerHeight - 16) el.scrollIntoView({ block: r.height > innerHeight - 440 ? 'start' : 'center', behavior: 'instant' }) }

/** 压暗四周、圈出一处，旁边放一张说明卡。through：圈里的东西可以直接操作 */
function Spot({ step, no, of, box, through, tap, onNext, onBack, onSkip }) {
  const [pos, setPos] = useState(null), card = useRef(null)
  // 说明卡放在旁边空位够的一侧，不挡被点亮的地方；四边都不够就压在它里面的右下角
  useLayoutEffect(() => {
    if (!box || !card.current) return
    const el = card.current, gap = 18, edge = 16, W = innerWidth, H = innerHeight, fit = (v, max) => Math.max(edge, Math.min(v, max))
    const place = () => {
      const w = el.offsetWidth, h = el.offsetHeight, x = fit(box.x + box.w / 2 - w / 2, W - w - edge), y = fit(box.y + box.h / 2 - h / 2, H - h - edge)
      if (H - edge - box.y - box.h > h + gap) return { x, y: box.y + box.h + gap }
      if (box.y > h + gap + edge) return { x, y: box.y - h - gap }
      if (W - box.x - box.w > w + gap + edge) return { x: box.x + box.w + gap, y }
      return box.x > w + gap + edge ? { x: box.x - w - gap, y } : null
    }
    // 窗口矮、四边都放不下时，先收起动画只留字
    el.removeAttribute('data-short')
    let spotted = place()
    if (!spotted) { el.setAttribute('data-short', ''); spotted = place() }
    setPos(spotted ?? { x: box.x + box.w - el.offsetWidth - 24, y: fit(box.y + box.h - el.offsetHeight - 24, H - el.offsetHeight - edge) })
  }, [box, step])
  useEffect(() => {
    const key = event => {
      if (event.target.closest?.('textarea, input') || event.isComposing) return
      event.stopPropagation()
      // 焦点在按钮上时，回车就是按那个按钮
      if (event.key === 'Enter' && event.target.closest?.('button, a')) return
      const run = { Escape: onSkip, ArrowRight: onNext, Enter: onNext, ArrowLeft: onBack }[event.key]
      if (run) { event.preventDefault(); if (!event.repeat) run() }
    }
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true)
  }, [onNext, onBack, onSkip])

  const pad = box?.w > 320 ? 12 : 6, x = box && Math.max(4, box.x - pad), y = box && Math.max(4, box.y - pad), r = box && { x, y, width: Math.min(innerWidth - 4, box.x + box.w + pad) - x, height: Math.min(innerHeight - 4, box.y + box.h + pad) - y }, ease = { duration: .36, ease: [.16, 1, .3, 1] }
  return createPortal(<div className="hp-layer" role="dialog" aria-label="引导" data-page={through === 'page' ? '' : undefined}>
    <div className="hp-block" style={through && r ? { clipPath: `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z M${r.x} ${r.y}h${r.width}v${r.height}h${-r.width}z")` } : undefined} />
    <svg className="hp-dim" aria-hidden="true"><defs><mask id="hp-hole"><rect width="100%" height="100%" fill="#fff" />{r && <motion.rect initial={false} animate={r} transition={ease} rx="14" fill="#000" />}</mask></defs><rect width="100%" height="100%" className="hp-shade" mask="url(#hp-hole)" />{r && <motion.rect initial={false} animate={r} transition={ease} rx="14" className="hp-ring" />}</svg>
    {tap && r && <button type="button" className="hp-tap" data-no-tip="" aria-label={step.title} tabIndex={-1} style={{ left: r.x, top: r.y, width: r.width, height: r.height }} onClick={onNext} />}
    {step && box && <motion.aside ref={card} className="feature-tip hp-card" initial={false} animate={{ x: pos?.x ?? 0, y: pos?.y ?? 0, opacity: pos ? 1 : 0 }} transition={ease} aria-live="polite">
      {step.paper ? <pre className="hp-paper">{step.paper()}</pre> : step.draw && !step.bare && <div className="feature-tip__media tidy-help-media"><Draw kind={step.draw} state={step.state} /></div>}
      <div className="feature-tip__text"><p className="feature-tip__title">{step.title}</p><p className="feature-tip__body">{step.body}</p></div>
      <footer><button type="button" className="set-action hp-skip" data-shortcut="Esc" onClick={onSkip}>跳过</button>{of > 1 && <span className="tabular-nums">{no}/{of}</span>}<button type="button" className="sd-primary" onClick={onNext}>{no === of ? '完成' : '下一步'}</button></footer>
    </motion.aside>}
  </div>, document.body)
}

/** 某一页的引导。等这一页第一处要讲的东西出现才开始，讲的就是用户眼前的内容 */
export function PageGuide({ page, say, onClose }) {
  const [steps, setSteps] = useState(null), [at, setAt] = useState(0), [box, setBox] = useState(null), step = steps?.[at]
  useEffect(() => {
    const look = setInterval(() => {
      // 正在录、AI 正在操作、手上正打着字，都先不打扰
      if (!find(PAGES[page][0].target) || remote.episode?.busy || performance.now() - (remote.asked ?? -Infinity) < 20000 || document.activeElement?.value) return
      clearInterval(look)
      keep([...new Set([...seen(), page])])
      setSteps(PAGES[page].filter(s => find(s.target)))
    }, 250)
    return () => clearInterval(look)
  }, [page])
  const next = useCallback(() => { if (at + 1 < steps.length) setAt(at + 1); else onClose() }, [at, steps, onClose])
  const back = useCallback(() => setAt(n => Math.max(0, n - 1)), [])
  const skip = useCallback(() => { onClose(); if (Object.keys(PAGES).some(unseen)) say({ text: '已跳过这一页的引导', action: '以后都不看', onAction: () => keep(Object.keys(PAGES)), duration: 5000 }) }, [onClose, say])
  useEffect(() => {
    if (!step) return undefined
    const first = find(step.target); if (first) reveal(first)
    let raf = 0, gone = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const el = find(step.target)
      if (!el) { if (++gone > 30) next(); return }
      gone = 0; const now = spot(el); setBox(old => same(old, now) ? old : now)
    }
    raf = requestAnimationFrame(tick)
    // 直接点了正在讲的那个按钮，就当这一步学会了
    const hit = event => { if (step.click && find(step.target)?.contains(event.target)) setTimeout(next) }
    addEventListener('click', hit, true)
    return () => { cancelAnimationFrame(raf); removeEventListener('click', hit, true) }
  }, [step, next])
  // AI 要操作这一页时让开
  useEffect(() => { remote.guide = onClose; return () => { remote.guide = null } }, [onClose])
  return step && box ? <Spot step={step} no={at + 1} of={steps.length} box={box} through="page" onNext={next} onBack={back} onSkip={skip} /> : null
}

/** 帮助里的「在界面上看」：借一份示例讲其中一块 */
export function Tour({ from, route, home, open, setSetting, say, onClose }) {
  const chapter = CHAPTERS.find(c => c.id === from), steps = chapter.steps, [at, setAt] = useState(0)
  const [show, setShow] = useState(null), here = useRef(route), saved = useRef(null), [demo, setDemo] = useState(null)
  here.current = route
  useEffect(() => { get('projects/' + GUIDE).then(p => setDemo({ ...p, id: GUIDE }), () => { say('示例没有找到'); onClose() }) }, [])
  const step = steps[at]
  const leave = useCallback(() => {
    remote.notes?.on(false); setSetting('')
    if (saved.current) { location.hash = saved.current.hash; home.guide(null); saved.current = null }
    onClose()
  }, [home, setSetting, onClose])
  const next = useCallback(() => { if (at + 1 < steps.length) setAt(at + 1); else leave() }, [at, steps, leave])
  const back = useCallback(() => setAt(n => Math.max(0, n - 1)), [])

  // 换一步：先到那一页，拨好开关，再等要讲的东西出现
  useEffect(() => {
    if (!demo) return undefined
    if (!saved.current) saved.current = { hash: location.hash }
    let live = true, set = false, found = false, gone = 0, raf = 0
    const arrived = () => here.current.filter(Boolean).join('/') === step.at.join('/') && (step.at.length < 2 || remote.episode) && (step.at.length !== 1 || remote.tab)
    home.guide({ ...demo, notes: from === 'notes' ? home.now.current.find(p => p.id === GUIDE)?.notes ?? [] : [] })
    if (from !== 'agent') setSetting('')
    if (here.current.filter(Boolean).join('/') !== step.at.join('/')) open(...step.at)
    const tick = () => {
      if (!live) return
      raf = requestAnimationFrame(tick)
      if (!set) { if (arrived() && ++gone > 2) { set = true; gone = 0; step.enter?.() } return }
      gone++
      const el = gone > 2 || found ? find(step.target) : null
      if (found && step.done?.()) { live = false; return void next() }
      if (!el) { if (gone > 120) { gone = 0; step.enter?.() } return }
      gone = 3
      if (!found) { reveal(el); found = true }
      const box = spot(el)
      setShow(old => old?.at === at && same(old.box, box) ? old : { at, box })
    }
    raf = requestAnimationFrame(tick)
    return () => { live = false; cancelAnimationFrame(raf) }
  }, [at, demo])

  const now = show && steps[show.at]
  return <Spot step={now} no={show ? show.at + 1 : 0} of={steps.length} box={show?.box} through={now?.done && 'step'} tap={now?.click} onNext={next} onBack={back} onSkip={leave} />
}
