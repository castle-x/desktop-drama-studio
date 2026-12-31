// 舞台自己的钟。暂停时画面、动画和计时器一起停住；快进时把前面的句子很快补演一遍，从中间开始演就靠它。
// 要最先载入：后面的代码用到的 performance.now、setTimeout 和 requestAnimationFrame 都是这里的。
const real = {
  now: performance.now.bind(performance),
  frame: window.requestAnimationFrame.bind(window),
  unframe: window.cancelAnimationFrame.bind(window),
  set: window.setTimeout.bind(window),
  clear: window.clearTimeout.bind(window),
};
const STEP = 40, // 快进时每一步走多少毫秒
  SETTLE = 25; // 走多少步等浏览器真的画一帧，让动画结束的通知送到
let mode = 'run', // run 正常，hold 停住，skip 快进
  base = real.now(),
  from = base,
  serial = 1,
  turn = 0; // 换一次状态加一，旧的循环看到变了就收手
const timers = new Map(),
  frames = new Map(),
  playing = new Set();
let holding = false,
  frozen = [],
  paused = [];

export const now = () => (mode === 'run' ? base + real.now() - from : base);
/** 正停在某一刻 */
export const held = () => mode === 'hold';
const call = (f, ...args) => {
  try {
    f(...args);
  } catch (error) {
    reportError(error);
  }
};
function ring(id) {
  const t = timers.get(id);
  if (!t) return;
  if (t.every === undefined) timers.delete(id);
  else {
    t.due = Math.max(t.due + t.every, now());
    arm(id, t);
  }
  call(t.f, ...t.args);
}
function arm(id, t) {
  if (mode === 'run') t.real = real.set(ring, Math.max(0, t.due - now()), id);
}
function show(id, f) {
  if (mode !== 'run') return;
  f.real = real.frame(() => {
    frames.delete(id);
    f.f(now());
  });
}
function timer(f, ms, every, args) {
  const id = serial++,
    t = { f, args, due: now() + Math.max(0, +ms || 0), every };
  timers.set(id, t);
  arm(id, t);
  return id;
}
const stop = (id) => {
  real.clear(timers.get(id)?.real);
  timers.delete(id);
};
performance.now = now;
window.setTimeout = (f, ms, ...args) => timer(f, ms, undefined, args);
window.setInterval = (f, ms, ...args) => timer(f, ms, Math.max(4, +ms || 0), args);
window.clearTimeout = window.clearInterval = stop;
window.requestAnimationFrame = (f) => {
  const id = serial++,
    one = { f };
  frames.set(id, one);
  show(id, one);
  return id;
};
window.cancelAnimationFrame = (id) => {
  real.unframe(frames.get(id)?.real);
  frames.delete(id);
};
// 音乐是 audio 元素放的，不听上面的钟，暂停时单独停下
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  playing.add(this);
  return play.call(this);
};

function change(next) {
  if (next === mode) return false;
  base = now();
  from = real.now();
  mode = next;
  turn++;
  for (const t of timers.values()) real.clear(t.real);
  for (const f of frames.values()) real.unframe(f.real);
  if (mode === 'run') {
    for (const [id, t] of timers) arm(id, t);
    for (const [id, f] of frames) show(id, f);
  }
  return true;
}
const painted = () => new Promise((done) => (real.frame(done), real.set(done, 60)));
const finish = () => {
  for (const a of document.getAnimations())
    try {
      a.finish();
    } catch {
      // 一直循环的动画没有结尾
    }
};
const next = new MessageChannel(),
  waits = [];
next.port1.onmessage = () => waits.shift()?.();
const breath = () => new Promise((done) => (waits.push(done), next.port2.postMessage(0)));
function step() {
  base += STEP;
  for (const [id, f] of [...frames]) if (frames.delete(id)) call(f.f, base);
  for (const [id] of [...timers].filter(([, t]) => t.due <= base).sort((a, b) => a[1].due - b[1].due)) ring(id);
}
async function pump() {
  const mine = turn;
  for (let n = 1; mode === 'skip' && mine === turn; n++) {
    step();
    if (n % SETTLE) await breath();
    else {
      finish();
      await painted();
    }
  }
}
function thaw() {
  for (const a of frozen) a.play();
  for (const el of paused) play.call(el).catch(() => {});
  frozen = [];
  paused = [];
}
/** 正常走 */
export function run() {
  if (change('run')) thaw();
}
/** 停在这一刻 */
export function hold() {
  if (!change('hold')) return;
  frozen = document.getAnimations().filter((a) => a.playState === 'running');
  for (const a of frozen) a.pause();
  paused = [...playing].filter((el) => !el.paused);
  holding = true;
  for (const el of paused) el.pause();
  holding = false;
}
const stopSound = HTMLMediaElement.prototype.pause;
HTMLMediaElement.prototype.pause = function () {
  if (mode !== 'run' && !holding) paused = paused.filter((el) => el !== this);
  return stopSound.call(this);
};
/** 停着的时候往前走，走到 done() 为真再停住。动画跟着走同样长，不直接跳到结尾 */
export async function advance(done) {
  if (mode !== 'hold') return;
  change('skip');
  const mine = turn;
  let gone = 0;
  const songs = [...paused],
    sync = () => {
      for (const el of songs) if (paused.includes(el)) el.currentTime += gone / 1000;
      gone = 0;
    };
  // 歌只是跟着停住，播放器不该显示成「暂停」
  for (const el of songs) Object.defineProperty(el, 'paused', { configurable: true, get: () => !paused.includes(el) });
  for (let n = 1; mine === turn && !done(); n++) {
    step();
    gone += STEP;
    for (const a of document.getAnimations()) if (a.playState === 'running') (a.pause(), frozen.push(a));
    frozen = frozen.filter((a) => {
      try {
        if (a.currentTime + STEP < a.effect.getComputedTiming().endTime) return ((a.currentTime += STEP), true);
        a.finish();
      } catch {
        // 元素已经不在了
      }
      return false;
    });
    if (n % 12) await breath();
    else {
      if (gone > 900) sync();
      await painted();
    }
  }
  if (mine === turn) (sync(), await painted());
  for (const el of songs) delete el.paused;
  if (mine === turn) change('hold');
}
/** 快进。关掉时等画面落定再返回 */
export async function skip(on) {
  if (on) {
    if (change('skip')) {
      thaw();
      pump();
    }
    return;
  }
  if (mode !== 'skip') return;
  finish();
  await painted();
  if (mode === 'skip') change('run');
}
