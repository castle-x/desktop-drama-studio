import { holdable } from './holdable.js';
// Keep the original recordings intact. Skip only the quiet lead-ins.
const lead = {
  click: 0.29,
  dblclick: 0.42,
  rclick: 0.08,
  ooCough: 0.21,
  ooDidi: 0.04,
  xpBalloon: 0.07,
  xpRestore: 0.075,
  xpMin: 0.01,
};
const level = {
  click: 0.32,
  dblclick: 0.32,
  rclick: 0.33,
  ooDidi: 0.55,
  ooKnock: 0.46,
  ooSystem: 0.38,
  ooCough: 0.48,
  xpMin: 2,
  xpRestore: 2,
  xpBalloon: 1.6,
};
export const context = new AudioContext({ latencyHint: 'interactive' });
/** 整台设备的声音停住，false 接着响 */
export const holdAudio = holdable(context);
export const desktopMix = context.createGain();
desktopMix.connect(context.destination);
/** 快进补演的时候不出声 */
export const quiet = { on: false };
/** 放一段写在剧本里的声音（data:audio），from 是从第几秒开始。返回停下它的函数 */
export function playData(url, from = 0) {
  let src,
    over = quiet.on || !url;
  if (!over)
    context.decodeAudioData(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer).then(
      (buffer) => {
        if (over) return;
        src = context.createBufferSource();
        src.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = 0.6;
        src.connect(gain).connect(desktopMix);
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
    按下鼠标或手指放 click，右键放 rclick，双击放 dblclick，打字放 key、space、back、enter，没给就不出声。 */
export function soundBank(sfx, { zone = '#root', soft = 0.3, loud = 0.48 } = {}) {
  const mix = context.createGain(),
    limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -6;
  mix.connect(limiter).connect(desktopMix);
  const samples = new Map(),
    active = new Set();
  const files = Object.entries(sfx).flatMap(([key, path]) =>
    Array.isArray(path) ? path.map((url) => [key, url]) : [[key, path]],
  );
  for (const [key, url] of files) {
    const buffer = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => context.decodeAudioData(data))
      .catch((e) => console.warn(key, e));
    samples.set(url, { key, buffer });
  }
  const resume = () => {
    if (context.state === 'suspended') context.resume();
  };
  let enabled = true,
    epoch = 0;
  async function playSfx(url, volume = 0.72) {
    if (!enabled || quiet.on || !url || document.getElementById('root').hidden) return;
    resume();
    const { key, buffer } = samples.get(url),
      token = epoch;
    const data = await buffer;
    if (!data || token !== epoch) return;
    const src = context.createBufferSource(),
      gain = context.createGain();
    src.buffer = data;
    gain.gain.value = level[key] ?? volume;
    src.connect(gain).connect(mix);
    active.add(src);
    src.onended = () => active.delete(src);
    // Use only the second down/up pair from the real double-click recording.
    if (key === 'dblclick' || key === 'click') src.start(0, lead[key], 0.19);
    else src.start(0, lead[key] || 0);
  }
  const pick = (name) => (Array.isArray(sfx[name]) ? sfx[name][Math.floor(Math.random() * sfx[name].length)] : sfx[name]);
  const play = (name, volume) => playSfx(pick(name), volume);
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
  const tap = (name, volume) => {
    if (performance.now() < free) return;
    free = performance.now() + BEATS[beat++ % BEATS.length];
    play(name, volume);
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (!e.target.closest('#root') || e.ctrlKey || e.altKey || e.metaKey || !e.target.matches('textarea,input:not([type=range])'))
        return;
      const special = { Backspace: 'back', Enter: 'enter', Space: 'space' }[e.code];
      if (special === 'enter') play(special, loud);
      else if (special) tap(special, loud);
      else if (e.key.length === 1 || /^(Key|Digit)/.test(e.code)) tap('key', soft);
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
    playSfx,
    toggleSound,
    stopSounds() {
      epoch++;
      for (const src of active) src.stop();
    },
  };
}
