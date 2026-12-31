// 试演、剪辑和看成片时放音效。导出由 recording.py 混音，位置和音量一致。
import { holdable } from '../src/holdable'
const url = id => new URL(`../assets/effects/${id}.mp3`, document.baseURI)
const buffers = new Map(), live = new Set()
let audio, keep, turn = 0
const context = () => { if (!audio) { audio = new AudioContext({ latencyHint: 'interactive' }); keep = holdable(audio) } return audio }
export function load(id) {
  if (!buffers.has(id)) buffers.set(id, fetch(url(id)).then(r => { if (!r.ok) throw Error('音效没有加载出来，刷新页面再试'); return r.arrayBuffer() }).then(data => context().decodeAudioData(data)).catch(error => { buffers.delete(id); throw error }))
  return buffers.get(id)
}
/** 从第 from 秒放起。onEnd 在放完或被停下时说一声 */
export async function playEffect(id, volume, from = 0, onEnd) {
  const mine = turn, ac = context(), asked = ac.currentTime
  keep(false)
  const buffer = await load(id)
  if (mine !== turn) return onEnd?.()
  const at = from + ac.currentTime - asked
  if (at >= buffer.duration) return onEnd?.()
  const source = ac.createBufferSource(), gain = ac.createGain(), one = { source, gain }
  source.buffer = buffer; gain.gain.value = volume
  source.connect(gain).connect(ac.destination); live.add(one)
  source.onended = () => { live.delete(one); onEnd?.() }
  source.start(0, at)
  return undefined
}
/** 暂停时一起停住，false 从停住的地方接着响 */
export function hold(on) { keep?.(on) }
/** 全部停下，fade 秒内收掉 */
export function hush(fade = .04) {
  turn++
  if (audio?.state === 'suspended') { fade = 0; keep(false) }
  for (const { source, gain } of live) { const now = audio.currentTime; gain.gain.setValueAtTime(gain.gain.value, now); gain.gain.linearRampToValueAtTime(0, now + fade); source.stop(now + fade) }
  live.clear()
}
