// 录好的一条怎么送进项目，剪好的怎么导出。
import { closeups, initialMotion, motionPlan } from '../src/motion.js'
import { get, post, send } from './api'

const pack = bytes => { let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text) }
export const unpack = text => Uint8Array.from(atob(text ?? ''), c => c.charCodeAt(0))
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
export function upload(project, episode, scene, by, { pcm, meta }, lines = [], effects = [], shots = []) {
  const clips = [[0, meta.frames, 1]], path = meta.states.map(([at, [x, y]]) => [at, x, y])
  const motion = initialMotion({ ...meta, clips, path })
  const extra = { clips, motion: { ...motion, shots: closeups(motion.shots, shots, meta.frames) }, peaks: pack(peaks(pcm, meta.rate, meta.frames)) }
  return send({ project, episode, scene, by, kind: 'raw' }, { ...meta, ...extra, lines: lines.filter(l => l.at < meta.frames), effects: effects.filter(e => e.at < meta.frames) }, pcm)
}
/** 导出：镜头在这里算好，本机照着合成 */
export async function exportFilm(project, episode, scenes, { save, whole, name }) {
  const items = []
  for (const scene of scenes) { const full = await get(`takes/${project}/${episode.id}/${scene.pick}`); items.push({ take: full.id, clips: full.clips, motion: motionPlan(full), effects: full.effects }) }
  return (await post('export', { project, episode: episode.id, items, save, whole, name })).job
}
