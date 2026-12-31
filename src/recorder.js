import { context, desktopMix } from './audio.js';
import { world } from './world.js';
let moduleReady;
const FPS = 30,
  LIMIT = 9000;
// 同一张大图在画面里待多久都只记一份，画面里留它的号码。HTML 里不会有 \x01，拿它做记号不会撞上
const PICTURE = /data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]{2000,}/g;
export function lift(html, part) {
  return html.replace(PICTURE, (url) => {
    if (!part.known.has(url)) {
      part.known.set(url, part.known.size);
      part.bytes += url.length;
    }
    return `\x01${part.known.get(url)}\x01`;
  });
}
const clamp = (x, max) => Math.min(max, Math.max(0, x));
const tick = () => Math.round(context.currentTime * context.sampleRate);

// Save changed markup, not keystrokes. Live form values, scroll offsets and canvases
// aren't represented by innerHTML, so transfer those to the detached copy as well.
export function snapshot(root, pressed, hover) {
  // 合成时动画都是关掉的，所以把此刻动到哪里直接写进元素
  const moves = new Map();
  for (const { effect } of root.getAnimations({ subtree: true })) {
    if (!effect?.target || effect.pseudoElement) continue;
    const names = moves.get(effect.target) ?? moves.set(effect.target, new Set()).get(effect.target);
    for (const step of effect.getKeyframes())
      for (const name in step)
        if (!['offset', 'computedOffset', 'easing', 'composite'].includes(name))
          names.add(name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()));
  }
  const copy = root.cloneNode(true);
  const nodes = root.querySelectorAll('*'),
    clones = copy.querySelectorAll('*');
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i],
      out = clones[i];
    const over = hover ? hover.has(el) : el.matches(':hover');
    if (over) out.dataset.over = '';
    if (pressed && (hover ? over : el.matches(':active'))) out.dataset.down = '';
    if (el.scrollLeft || el.scrollTop) out.dataset.scroll = [el.scrollLeft, el.scrollTop];
    if (el.matches('textarea,input:not([type=file])')) {
      if (el.tagName === 'TEXTAREA') out.textContent = el.value;
      else out.setAttribute('value', el.value);
      out.toggleAttribute('checked', !!el.checked);
      if (el === document.activeElement && el.selectionStart != null)
        out.dataset.caret = [el.selectionStart, el.selectionEnd];
    }
    if (el.matches('canvas') && el.offsetWidth) {
      out.style.backgroundImage = 'url(' + el.toDataURL() + ')';
    }
    if (el.matches('img') && el.src.startsWith('blob:') && el.naturalWidth) {
      const c = document.createElement('canvas');
      c.width = el.naturalWidth;
      c.height = el.naturalHeight;
      c.getContext('2d').drawImage(el, 0, 0);
      out.src = c.toDataURL();
    }
    const moving = moves.get(el);
    if (moving) for (const name of moving) out.style.setProperty(name, getComputedStyle(el).getPropertyValue(name));
  }
  for (const el of copy.querySelectorAll('[hidden],[data-win]'))
    if (el.hidden || el.style.display === 'none') el.remove();
  return copy.innerHTML;
}
function delta(prev, next) {
  if (prev === next) return null;
  const n = Math.min(prev.length, next.length);
  let a = 0,
    b = 0;
  while (a < n && prev[a] === next[a]) a++;
  while (b < n - a && prev[prev.length - b - 1] === next[next.length - b - 1]) b++;
  // Include the entire code point when the edit is between UTF-16 surrogates.
  if (a && /[\uD800-\uDBFF]/.test(next[a - 1])) a--;
  if (b && /[\uDC00-\uDFFF]/.test(next[next.length - b])) b--;
  return [a, b, next.slice(a, next.length - b)];
}
export const build = () => document.querySelector('meta[name=build]').content;

// 没有人点过页面时浏览器不放声音，resume 会一直等下去
async function wakeAudio() {
  if (context.state === 'running') return;
  await Promise.race([context.resume(), new Promise((resolve) => setTimeout(resolve, 1500))]);
  if (context.state !== 'running') throw Error('浏览器还没允许播放声音，先在工作台里点一下');
}

/** 录 root 里的画面和桌面混音。cut() 把录到的内容在此刻切开，前一段立刻可用，后一段接着录。 */
export async function record(root, { hover, onLimit, screen }) {
  await wakeAudio();
  moduleReady ??= context.audioWorklet.addModule(new URL('./pcm.js', import.meta.url));
  await moduleReady;
  const tap = new AudioWorkletNode(context, 'desktop-tap', { channelCount: 2, channelCountMode: 'explicit' });
  const rate = context.sampleRate,
    flushes = [];
  const fresh = (start) => ({
    start,
    total: 0,
    segments: [],
    states: [],
    marks: [],
    clicks: [],
    launches: [],
    html: '',
    known: new Map(),
    last: -1,
    bytes: 0,
  });
  let chunks = [],
    part = fresh(tick()),
    paused = false,
    ended = false,
    raf,
    pressed = false,
    dirty = true,
    pointer = [-40, -40];
  tap.port.onmessage = ({ data }) => {
    if (!data) flushes.shift()?.();
    else if (!paused || data.start < (part.segments.at(-1)?.[1] ?? 0)) chunks.push(data);
  };
  desktopMix.connect(tap);
  tap.connect(context.destination);
  const elapsed = () => part.total + (paused ? 0 : tick() - part.start);
  const frame = () => Math.floor((elapsed() * FPS) / rate);
  const abort = new AbortController(),
    opts = { capture: true, signal: abort.signal };
  const foreign = (e) => world.scripted && e.isTrusted;
  function mark() {
    const at = frame();
    if (at - (part.marks.at(-1) ?? -30) >= 12) part.marks.push(at);
  }
  root.addEventListener(
    'app-open',
    ({ detail: win }) => {
      if (paused || !win.offsetWidth) return;
      part.launches.push([
        frame(),
        win.offsetLeft + win.offsetWidth / 2,
        win.offsetTop + win.offsetHeight / 2,
        win.offsetWidth,
        win.offsetHeight,
      ]);
    },
    opts,
  );
  const observer = new MutationObserver(() => (dirty = true));
  observer.observe(root, { childList: true, attributes: true, subtree: true, characterData: true });
  for (const type of [
    'input',
    'scroll',
    'focusin',
    'focusout',
    'selectionchange',
    'change',
    'pointerover',
    'pointerout',
  ])
    document.addEventListener(type, () => (dirty = true), opts);
  for (const type of ['pointermove', 'pointerdown', 'pointerup', 'pointerleave'])
    document.addEventListener(
      type,
      (e) => {
        if (foreign(e)) return;
        pointer =
          root.contains(e.target) && type !== 'pointerleave'
            ? [Math.round(e.clientX), Math.round(e.clientY)]
            : [-40, -40];
        if (type === 'pointerdown' && !paused && pointer[0] >= 0 && pointer[1] >= 0)
          part.clicks.push([frame(), ...pointer]);
        if (type === 'pointermove' && !paused && pointer[0] >= 0) mark();
        if (type === 'pointerdown' || type === 'pointerup') {
          pressed = type === 'pointerdown';
          dirty = true;
        }
      },
      opts,
    );
  for (const type of ['click', 'input', 'keydown', 'wheel', 'pointerdown'])
    document.addEventListener(
      type,
      (e) => {
        if (!paused && !foreign(e) && e.target.closest?.('#root')) mark();
      },
      opts,
    );
  function sample() {
    raf = requestAnimationFrame(sample);
    if (paused) return;
    const f = frame();
    if (f >= LIMIT || part.bytes > 115000000) {
      onLimit(f >= LIMIT ? '超过 5 分钟' : '画面变化太多');
      return;
    }
    if (f === part.last) return;
    part.last = f;
    let patch = null;
    if (
      dirty ||
      root.querySelector('canvas')?.offsetWidth ||
      root.getAnimations({ subtree: true }).length
    ) {
      const next = lift(snapshot(root, pressed, world.scripted ? hover() : null), part);
      patch = delta(part.html, next);
      part.html = next;
      dirty = false;
      if (patch) part.bytes += patch[2].length * 3;
    }
    if (patch || String(part.previous) !== String(pointer)) {
      part.states.push([part.states.length ? f : 0, pointer, patch]);
      part.previous = pointer;
    }
  }
  function close(end) {
    if (paused) return;
    part.segments.push([part.start, end, part.total]);
    part.total += end - part.start;
  }
  async function pack(done) {
    await new Promise((resolve) => {
      flushes.push(resolve);
      tap.port.postMessage('flush');
      setTimeout(resolve, 300);
    });
    const { segments, total, states, marks, clicks, launches, last, known } = done;
    const pcm = new Int16Array(total * 2);
    for (const [a, b, offset] of segments)
      for (const { start, samples } of chunks) {
        const lo = clamp(a - start, samples.length / 2),
          hi = clamp(b - start, samples.length / 2);
        if (hi > lo) pcm.set(samples.subarray(lo * 2, hi * 2), (offset + start + lo - a) * 2);
      }
    const keep = segments.at(-1)?.[1] ?? 0;
    chunks = chunks.filter(({ start, samples }) => start + samples.length / 2 > keep);
    const frames = Math.max(last + 1, Math.min(LIMIT, Math.ceil((total * FPS) / rate)));
    return {
      pcm,
      meta: {
        ...screen(),
        clicks: clicks.filter(([at]) => at < frames),
        launches,
        states,
        pictures: [...known.keys()],
        marks,
        frames,
        rate,
        build: build(),
      },
    };
  }
  sample();
  return {
    seconds: () => elapsed() / rate,
    get paused() {
      return paused;
    },
    pause(on = !paused) {
      if (on === paused) return paused;
      if (on) close(tick());
      else {
        part.start = tick();
        dirty = true;
      }
      paused = on;
      return paused;
    },
    cut() {
      const done = part,
        end = tick();
      close(end);
      part = fresh(end);
      dirty = true;
      if (!done.states.length) return null;
      return pack(done);
    },
    async stop() {
      if (ended) return null;
      ended = true;
      cancelAnimationFrame(raf);
      abort.abort();
      observer.disconnect();
      close(tick());
      const result = part.states.length ? await pack(part) : null;
      desktopMix.disconnect(tap);
      tap.disconnect();
      tap.port.close();
      return result;
    },
  };
}
