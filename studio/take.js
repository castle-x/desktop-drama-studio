// 录好的一条怎么送进项目
import { initialMotion } from '../src/motion.js'
import { send } from './api'

const pack = bytes => { let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text) }
/** 每帧的音量，画声音轨用 */
function peaks(pcm, rate, frames) {
  const result = new Uint8Array(frames)
  for (let f = 0; f < frames; f++) {
    let top = 0
    const end = Math.min(pcm.length, Math.floor((f + 1) * rate / 30) * 2)
    for (let i = Math.floor(f * rate / 30) * 2; i < end; i++) top = Math.max(top, Math.abs(pcm[i]))
    result[f] = Math.min(255, Math.round(255 * Math.sqrt(top / 32768)))
  }
  return result
}
/** of 是导出时自动录的，写着照哪一版剧本录的；没有就是手动录的。scale 是合成时一点画成几个像素 */
export function upload(project, episode, scene, by, { pcm, meta }, { lines = [], of, scale = meta.scale } = {}) {
  const clips = [[0, meta.frames, 1]], path = meta.states.map(([at, [x, y]]) => [at, x, y])
  const extra = { clips, motion: { ...initialMotion({ ...meta, clips, path }), smooth: 0, ...(of && { shots: [] }) }, peaks: pack(peaks(pcm, meta.rate, meta.frames)), ...(of && { of }) }
  return send({ project, episode, scene, by, kind: 'raw' }, { ...meta, ...extra, scale, lines: lines.filter(l => l.at < meta.frames) }, pcm)
}
