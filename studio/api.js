// 和本地服务说话。client 让服务分得清是哪个页面改的，不把改动又推回来。
export const client = Math.random().toString(36).slice(2)
const headers = { 'X-XP-Studio': '1', 'X-Client': client }
async function call(path, init) {
  let answer
  try { answer = await fetch('/api/' + path, { cache: 'no-store', ...init, headers }) } catch { throw Object.assign(Error('连不上本地服务，确认 serve.py 还在运行'), { offline: true }) }
  if (!answer.ok) throw Object.assign(Error((await answer.json().catch(() => ({}))).error || (answer.status === 404 ? '已经不在了' : `本机处理失败（${answer.status}）`)), { status: answer.status })
  return answer
}
export const get = path => call(path).then(answer => answer.json())
export const post = (path, data = {}, more) => call(path, { method: 'POST', body: JSON.stringify(data), ...more }).then(answer => answer.json())
/** at 是「项目/分集」 */
export const media = (at, take, name = 'original.mp4') => `/media/${at}/${take.id}/${name}?v=${take.rendered ?? 0}`
export const wait = ms => new Promise(done => setTimeout(done, ms))
/** 录制的文字信息和音频一起上传：4 字节长度、JSON、媒体 */
export function send(query, meta, bytes) {
  const json = new TextEncoder().encode(JSON.stringify(meta)), size = new Uint8Array(4)
  new DataView(size.buffer).setUint32(0, json.length, true)
  return call('takes?' + new URLSearchParams(query), { method: 'POST', body: new Blob([size, json, bytes]) }).then(answer => answer.json())
}
