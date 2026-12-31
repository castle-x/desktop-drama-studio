// 试演、剪辑和看成片时放音效。导出由 recording.py 混音，位置和音量一致。
import { holdable } from '../src/holdable'
import { cut, effectGain, gainOf, sized } from '../src/loudness.js'
const url = id => new URL(`../assets/effects/${id}.mp3`, document.baseURI)
const buffers = new Map(), live = new Set()
let audio, keep, turn = 0, sound
const ears = new Set()
/** 这部片子把哪种声音调了多少分贝。正在响的音效也马上跟着变 */
export const setSound = next => { sound = next; for (const o of live) if (o.want) o.gain.gain.setTargetAtTime(o.want(sound), audio.currentTime, .02) }
/** 每放一个音效说一声 */
export const listen = on => { ears.add(on); return () => ears.delete(on) }
const context = () => { if (!audio) { audio = new AudioContext({ latencyHint: 'interactive' }); keep = holdable(audio) } return audio }
export function load(id) {
  if (!buffers.has(id)) buffers.set(id, fetch(url(id)).then(r => { if (!r.ok) throw Error('音效没有加载出来，刷新页面再试'); return r.arrayBuffer() }).then(data => context().decodeAudioData(data)).catch(error => { buffers.delete(id); throw error }))
  return buffers.get(id)
}
async function sample(address) {
  if (!buffers.has(address)) buffers.set(address, fetch(address).then(r => r.arrayBuffer()).then(data => context().decodeAudioData(data)).catch(error => { buffers.delete(address); throw error }))
  return buffers.get(address)
}
/** 量一个声音文件 */
export const size = async (name, address) => sized(name, await sample(address))
/** 从第 from 秒放起。onEnd 在放完或被停下时说一声 */
export const playEffect = (id, volume, from, onEnd) => { for (const on of ears) on('fx-' + id); return play(() => load(id), mix => effectGain(mix, id, volume), from, onEnd) }
/** 导出时算好的音量，照着放 */
export const playMixed = (id, volume, from, onEnd) => play(() => load(id), volume, from, onEnd)
/** 单独听一下设备里的一种声音，和片子里放的一样响 */
export const playSample = (name, address, onEnd) => play(() => sample(address), (mix, buffer) => gainOf(name, sized(name, buffer), mix), 0, onEnd, cut(name))
async function play(get, volume, from = 0, onEnd, [lead, long] = [0]) {
  const mine = turn, ac = context(), asked = ac.currentTime
  keep(false)
  const buffer = await get()
  if (mine !== turn) return onEnd?.()
  const at = from + ac.currentTime - asked
  if (at >= buffer.duration) return onEnd?.()
  const source = ac.createBufferSource(), gain = ac.createGain(), want = typeof volume === 'function' && (mix => volume(mix, buffer)), one = { source, gain, want }
  source.buffer = buffer; gain.gain.value = want ? want(sound) : volume
  source.connect(gain).connect(ac.destination); live.add(one)
  source.onended = () => { live.delete(one); onEnd?.() }
  source.start(0, long ? lead : lead + at, long)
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
