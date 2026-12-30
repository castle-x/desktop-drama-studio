// AI 经本地服务发来的请求，在这里变成对工作台的操作。剧本的读写不经过页面，AI 直接找服务。
import { post } from './api'
import { remote } from './remote'

let desk = null
/** 打开着的分集登记自己：它会什么、准备好没有 */
export const seat = next => { desk = next; return () => { if (desk === next) desk = null } }
async function until(test, what) {
  const end = performance.now() + 15000
  while (!test()) { if (performance.now() > end) throw Error(what); await new Promise(done => setTimeout(done, 60)) }
}
export async function ask({ call, op, args }) {
  let reply
  try {
    const want = args.episode && args.project + '/' + args.episode
    remote.asked = performance.now(); remote.guide?.()
    if (document.querySelector('.hp-layer:not([data-page])')) throw Error('用户正在看引导，等看完再来')
    if (want && desk?.key !== want) {
      if (desk?.busy()) throw Error('正在录另一集，先停下来')
      location.hash = want
    }
    await until(() => desk && (!want || desk.key === want) && desk.ready(), want ? '没有打开这一集' : '先指定要打开哪一集')
    if (!Object.hasOwn(desk.can, op)) throw Error('不会这个操作')
    reply = { ok: await desk.can[op](args) ?? null }
  } catch (error) { reply = { error: error.message } }
  post('reply', { call, reply }).catch(() => {})
}
