import { useEffect, useRef, useState } from 'react'

/*
 * 全局唯一的提示条：从底部升起，下沿一条细线烧完就自己收起。指针停在上面或正按着时细线暂停，往下拖可以提前收起。
 * 消息由调用方拿着，`onDone` 在提示条收起后清掉它。显示中来了新消息就原地换字、重新计时，不再升起一次。
 * 消息也可以是 { text, action, onAction, duration }：右端多一个按钮，点了先收起再做事，免得它接着说的话被一起清掉。
 */
const FAR = 36, FAST = 0.35, OUT = 220
const read = message => typeof message === 'object' ? message : { text: message }

export default function Toast({ message, onDone, duration = 3000 }) {
  const [item, setItem] = useState(null), [leaving, setLeaving] = useState(false)
  const card = useRef(null), fuse = useRef(null), burn = useRef(null), drag = useRef(null), after = useRef(null), turn = useRef(0)

  const onDoneNow = useRef(onDone)
  useEffect(() => { onDoneNow.current = onDone })

  useEffect(() => {
    if (message) { setItem({ ...read(message), turn: ++turn.current }); setLeaving(false); after.current = () => onDoneNow.current?.() }
    else { after.current = null; setLeaving(true) }
  }, [message])

  // 细线烧完就收起。用脚本计时：系统设了减少动态效果时，样式里的动画会全部停掉
  useEffect(() => {
    if (!item) return undefined
    burn.current = fuse.current.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: item.duration || duration, fill: 'forwards' })
    burn.current.onfinish = () => setLeaving(true)
    if (card.current.matches(':hover, :focus-within')) burn.current.pause()
    return () => burn.current.cancel()
  }, [item?.turn])
  useEffect(() => {
    if (!leaving || !item) return undefined
    burn.current.pause()
    const timer = setTimeout(() => {
      const then = after.current
      after.current = null
      setItem(null); setLeaving(false)
      then?.()
    }, OUT)
    return () => clearTimeout(timer)
  }, [leaving, item?.turn])
  const stay = () => burn.current?.pause()
  const go = () => { if (!leaving && !drag.current && !card.current?.matches(':hover, :focus-within')) burn.current?.play() }
  function act() {
    const run = item.onAction
    after.current = () => { onDoneNow.current?.(); if (run) setTimeout(run, 0) }
    setLeaving(true)
  }
  function grab(event) {
    if (event.button || event.target.closest('button')) return
    drag.current = { from: event.clientY, y: 0, at: event.timeStamp, speed: 0 }
    card.current.setPointerCapture(event.pointerId)
    card.current.dataset.held = ''
  }
  function pull(event) {
    const d = drag.current
    if (!d) return
    const y = event.clientY - d.from, passed = event.timeStamp - d.at
    if (passed > 0) d.speed = (y - d.y) / passed
    d.y = y; d.at = event.timeStamp
    // 往上拉不动，只让一点
    card.current.style.translate = `0 ${y > 0 ? y : -8 * (1 - Math.exp(y / 40))}px`
  }
  function drop(event) {
    const d = drag.current
    if (!d) return
    drag.current = null
    delete card.current.dataset.held
    const flung = event.timeStamp - d.at < 80 && d.speed > FAST
    if (event.type === 'pointerup' && d.y > 0 && (d.y > FAR || flung)) setLeaving(true)
    else { card.current.style.translate = ''; go() }
  }

  // 外层一直在，读屏才会念出后来放进去的字
  return <div className="toast" role="status">
    {item && <div ref={card} className="toast-card" data-leaving={leaving || undefined} onPointerDown={grab} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}
      onPointerEnter={stay} onPointerLeave={go} onFocus={stay} onBlur={() => requestAnimationFrame(go)}>
      <span className="toast-text">{item.text}</span>
      {item.action && <button type="button" className="toast-action focus-ring" onClick={act}>{item.action}</button>}
      <i ref={fuse} className="toast-fuse" aria-hidden="true" />
    </div>}
  </div>
}
