// 进出项目和分集：点的那张封面直接变成下一页的画面，标题跟着飞过去。返回时原路缩回
import { flushSync } from 'react-dom'
const level = r => r[1] ? 2 : r[0] ? 1 : 0
// 首页的墙上和列表里各有一张，用正指着的那张，没有就用屏幕上看得到的
const card = id => { const all = [...document.querySelectorAll(`[data-card="${id}"]`)]; return all.find(el => el.matches(':hover, :focus-within')) ?? all.find(el => { const r = el.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 80 }) ?? all[0] }
const parts = (route, other) => {
  const n = level(route)
  if (n === 2) return [[...document.querySelectorAll('.sd-stage')].find(el => el.style.visibility !== 'hidden'), document.querySelector('.project-bar .select-trigger-crumb')]
  if (n === 1 && level(other) === 2) return [card(other[1])?.querySelector('.wk-cover'), card(other[1])?.querySelector('b')]
  if (n === 1) return [document.querySelector('.pj-cell .wk-cover'), document.querySelector('.sd-series .select-trigger')]
  return [card(other[0])?.querySelector('.wk-cover'), card(other[0])?.querySelector('b')]
}
export function travel(update, from, to) {
  if (!document.startViewTransition || document.querySelector('.hp-layer') || matchMedia('(prefers-reduced-motion: reduce)').matches) return update()
  const morph = level(from) !== level(to) && (!to[0] || !from[0] || from[0] === to[0])
  const tag = (route, other, on) => { if (morph) parts(route, other).forEach((el, i) => { if (el) el.style.viewTransitionName = on ? ['cover', 'title'][i] : '' }) }
  tag(from, to, true)
  const run = document.startViewTransition(() => { tag(from, to, false); flushSync(update); tag(to, from, true) })
  run.ready.catch(() => {}) // 连着点，上一次还没放完就被新的接手
  run.finished.finally(() => tag(to, from, false))
  return undefined
}
