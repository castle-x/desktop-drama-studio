import { holdable } from './holdable.js';
import { cut, gainOf, sized } from './loudness.js';
export const context = new AudioContext({ latencyHint: 'interactive' });
/** 整台设备的声音停住，false 接着响 */
export const holdAudio = holdable(context);
export const desktopMix = context.createGain();
desktopMix.connect(context.destination);
/** 这部片子把哪种声音调了多少分贝 */
let mix = {};
const voices = new Set();
/** 换一份，正在响的也马上跟着变 */
export function setSound(next) {
  mix = next ?? {};
  for (const v of voices) v.gain.gain.setTargetAtTime(gainOf(v.name, v.size, mix) * v.by, context.currentTime, 0.02);
}
/** 把 src 按 name 该有的响度接到 out 上。by 是再乘多少 */
export function voice(name, src, out = desktopMix, by = 1) {
  const one = { name, by, size: sized(name, src.buffer), gain: context.createGain() };
  one.gain.gain.value = gainOf(name, one.size, mix) * by;
  src.connect(one.gain).connect(out);
  voices.add(one);
  src.addEventListener('ended', () => voices.delete(one));
}
let ear = null;
/** 每响一声说一次，快进时没真的出声也说 */
export const listen = (next) => (ear = next);
export const heard = (name, url, by = 1) => ear?.(name, url, by, quiet.on);
/** 快进补演的时候不出声 */
export const quiet = { on: false };
/** 放一段写在剧本里的声音（data:audio），from 是从第几秒开始。返回停下它的函数 */
export function playData(url, from = 0) {
  let src,
    over = quiet.on || !url;
  if (url) heard('video', url);
  if (!over)
    context.decodeAudioData(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer).then(
      (buffer) => {
        if (over) return;
        src = context.createBufferSource();
        src.buffer = buffer;
        voice('video', src);
        src.start(0, from);
      },
      (e) => console.warn('视频的声音放不出来', e),
    );
  return () => {
    over = true;
    src?.stop();
  };
}
export const monitorMix = context.createGain();
monitorMix.connect(context.destination);
/** 一台设备的声音。sfx 是「名字: 地址」，一个名字可以给几个地址轮着放。
    按下鼠标或手指放 click，右键放 rclick，双击放 dblclick，打字放 key、space、back、enter，没给就不出声。
    多响由 loudness.js 定，by 是在那基础上再乘多少。 */
export function soundBank(sfx, { zone = '#root' } = {}) {
  const bus = context.createGain(),
    limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -6;
  bus.connect(limiter).connect(desktopMix);
  const samples = new Map(),
    active = new Set();
  const files = Object.entries(sfx).flatMap(([key, path]) =>
    Array.isArray(path) ? path.map((url) => [key, url]) : [[key, path]],
  );
  for (const [key, url] of files) {
    const buffer = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => context.decodeAudioData(data))
      .then((data) => (sized(key, data), data))
      .catch((e) => console.warn(key, e));
    samples.set(url, buffer);
  }
  const resume = () => {
    if (context.state === 'suspended') context.resume();
  };
  let enabled = true,
    epoch = 0;
  async function play(name, by = 1) {
    const url = pick(name);
    if (!enabled || !url || document.getElementById('root').hidden) return;
    heard(name, new URL(url, location.href).href, by);
    if (quiet.on) return;
    resume();
    const token = epoch,
      data = await samples.get(url);
    if (!data || token !== epoch) return;
    const src = context.createBufferSource();
    src.buffer = data;
    voice(name, src, bus, by);
    active.add(src);
    src.onended = () => active.delete(src);
    src.start(0, ...cut(name));
  }
  const pick = (name) => (Array.isArray(sfx[name]) ? sfx[name][Math.floor(Math.random() * sfx[name].length)] : sfx[name]);
  document.addEventListener(
    'mousedown',
    (e) => {
      resume();
      if (e.target.closest(zone) && e.button !== 1)
        play(e.button === 2 ? 'rclick' : e.detail === 2 && sfx.dblclick ? 'dblclick' : 'click');
    },
    true,
  );
  // 一声按键有三分之一秒长。字打得再快，也按手能敲出来的间隔出声，不然叠成一片噪音
  const BEATS = [95, 130, 85, 110, 150, 100];
  let beat = 0,
    free = 0;
  const tap = (name) => {
    if (performance.now() < free) return;
    free = performance.now() + BEATS[beat++ % BEATS.length];
    play(name);
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (!e.target.closest('#root') || e.ctrlKey || e.altKey || e.metaKey || !e.target.matches('textarea,input:not([type=range])'))
        return;
      const special = { Backspace: 'back', Enter: 'enter', Space: 'space' }[e.code];
      if (special === 'enter') play(special);
      else if (special) tap(special);
      else if (e.key.length === 1 || /^(Key|Digit)/.test(e.code)) tap('key');
    },
    true,
  );
  function toggleSound() {
    enabled = !enabled;
    epoch++;
    if (!enabled) for (const src of active) src.stop();

    document.dispatchEvent(new CustomEvent('desktop-sound', { detail: enabled }));
    return enabled;
  }
  return {
    play,
    toggleSound,
    stopSounds() {
      epoch++;
      for (const src of active) src.stop();
    },
  };
}
