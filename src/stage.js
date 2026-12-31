// 舞台页：一台模拟的设备单独住在一个 iframe 里，外面的工作台和 AI 只通过 window.stage 和它说话。
// 用哪个系统写在地址里（stage.html?system=macos）。系统自己的外壳和应用在 src/systems/ 和 src/apps/。
// perform 是命令层：一句剧本对应一串真的鼠标和键盘事件，手动、照剧本、AI 看起来像同一个人在用。
import * as time from './time.js';
import { backstage } from './backstage.js';
import { context, desktopMix, holdAudio, listen, monitorMix, quiet, setSound } from './audio.js';
import { build, record, snapshot } from './recorder.js';
import { box, createHand, shown, Stopped } from './systems/hand.js';
import { systems } from './systems/index.js';
import { setClock, world } from './world.js';

const system = systems[new URLSearchParams(location.search).get('system')] ?? systems.windows;
const root = document.getElementById('root');
const cursor = document.createElement('div');
cursor.id = 'actor';
cursor.innerHTML =
  (system.touch
    ? '<i></i>'
    : '<svg width="16" height="22"><path stroke="black" fill="white" stroke-width="1.3" d="M1 1v16l4-4 4 8 3-1.5-4-8h6z"/></svg>') + '<b></b>';
document.body.append(cursor);

let device = null,
  recording = null,
  [size] = system.sizes;
const hand = createHand(root, cursor, () => recording?.paused, system.touch);
const START = () => [Math.round(size.w * 0.48), Math.round(size.h * 0.46)];
const screen = () => ({ width: size.w, height: size.h, scale: size.scales[0], touch: Boolean(system.touch), styles: system.styles, system: system.id });

/** 演一句。演完返回 true，被停下返回 false，演不了就报错。 */
async function perform(line, next) {
  const mine = hand.take();
  world.scripted = true;
  try {
    if (line.do === 'wait' || line.do === 'zoom') await mine.wait(line.sec * 1000); // 特写的镜头由工作台推
    else if (line.do === 'free') await mine.wait(1500);
    else if (line.do === 'sfx') return true; // 音效由工作台放，不进设备的声音
    else await device.perform(line, next, mine);
    return true;
  } catch (error) {
    delete cursor.dataset.down;
    if (error instanceof Stopped) return false;
    throw error;
  }
}

const stage = {
  system: system.id,
  /** 装好这个项目的设备。project: { apps, people, sound }，sound 是这部片子把每种声音调了多少 */
  async load(project) {
    setSound(project.sound);
    const { default: mount } = await import(`./systems/${system.id}/index.js`);
    device = mount(root, { system, project });
    device.size(size.w, size.h);
    return this;
  },
  /** 角色改了名字或头像 */
  cast: (people) => device.cast(people),
  /** 换一份每种声音的响度，正在响的也跟着变 */
  sound: setSound,
  /** 每响一声说一次：名字、文件、倍数、是不是快进 */
  listen,
  perform,
  /** 手动拍的时候，让好友说话、来电。不动指针 */
  cue: (line) => device.cue(line),
  /** 设备现在的样子，给 AI 看的文字版 */
  describe: () => ({ system: system.version, ...device.describe() }),
  /** 回到一场的开头，不留上一遍的痕迹 */
  reset(scene) {
    hand.stop();
    device.reset(scene);
    hand.home(world.off ? [-40, -40] : START());
  },
  /** 连着拍下一场：设备不动，只换时间和外部条件 */
  enter: (scene) => device.enter(scene),
  clock: setClock,
  stop: hand.stop,
  size(w, h) {
    size = system.sizes.find((s) => s.w === w && s.h === h) ?? system.sizes[0];
    device?.size(size.w, size.h);
  },
  launch: (id) => device.launch(id),
  phase: () => device.phase(),
  power: () => device.power(),
  get music() {
    return device?.music;
  },
  icon: (id) => device?.icon(id),
  mute: (on) => (desktopMix.gain.value = on ? 0 : 1),
  /** 设备里的时间，毫秒。暂停时不走 */
  now: time.now,
  /** 停住这台设备，画面、动画、计时和声音一起停；false 接着走 */
  pause(on) {
    if (on) {
      time.hold();
      holdAudio(true);
    } else {
      time.run();
      quiet.on = false;
      holdAudio(false);
    }
  },
  /** 快进：补演前面的句子，不出声。返回的 Promise 等到画面落定 */
  async skip(on) {
    if (on) quiet.on = true;
    await time.skip(on);
    if (!on) quiet.on = false;
  },
  spot(line) {
    // 还没开机，屏幕上什么都没有，不指
    if (shown(root.querySelector('.boot'))) return null;
    const el = device?.spot(line);
    return shown(el) ? { ...box(el), from: hand.at() } : null;
  },
  /** 特写推近哪里：那个东西在屏幕上的中点。镜头由工作台推，设备自己不动 */
  aim(line) {
    const el = device.aim?.(line.on);
    if (!shown(el)) throw Error('屏幕上现在没有要特写的地方');
    const { x, y, w, h } = box(el);
    return { x: Math.round(x + w / 2), y: Math.round(y + h / 2) };
  },
  /** 谁在操作：null 是人，'' 是照剧本，有名字就在指针旁写出来 */
  actor(name) {
    world.scripted = name !== null;
    cursor.hidden = name === null;
    cursor.lastChild.textContent = name || '';
  },
  async record(onLimit) {
    recording = await record(root, { hover: hand.over, onLimit, screen });
    if (world.scripted) hand.put(hand.at(), true);
    device.music?.start?.();
    return recording;
  },
  async stopRecord() {
    const session = recording;
    recording = null;
    return session?.stop();
  },
  /** 一帧画面，交给本机服务出图 */
  still: () => ({
    ...screen(),
    frames: 1,
    rate: 48000,
    build: build(),
    states: [[0, world.scripted && !system.touch ? hand.at().map(Math.round) : [-40, -40], [0, 0, snapshot(root, false, hand.over())]]],
  }),
  /** 停着的时候往前走，走到 done() 为真再停住 */
  async advance(done) {
    quiet.on = true;
    await time.advance(done);
  },
  /** 现在这一帧的样子，倒回去重演时先盖在上面 */
  photo: () => ({ root: root.cloneNode(false).outerHTML, html: snapshot(root, false, hand.over()), hand: cursor.outerHTML }),
  theme: (name) => (document.documentElement.dataset.theme = name),
};
// 人用鼠标的时候记住位置，轮到剧本时从那里接着走
document.addEventListener('pointermove', (e) => {
  if (e.isTrusted && !world.scripted) hand.put([e.clientX, e.clientY]);
});
stage.actor(null);
if (backstage) for (const mix of [desktopMix, monitorMix]) mix.disconnect(context.destination);
// 样式到齐了再开工，外壳要量尺寸
const [first] = document.querySelectorAll('link');
await Promise.all(
  system.styles.map((name) => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(name + '.css', import.meta.url).href });
    const done = new Promise((ok, no) => ((link.onload = ok), (link.onerror = () => no(Error('样式没有加载：' + name)))));
    first.before(link);
    return done;
  }),
);
window.stage = stage;
parent.dispatchEvent(new CustomEvent('stage-ready'));
// 直接打开这个网址：没有工作台，自己装上全部应用
if (parent === window) {
  Object.assign(root.style, { width: size.w + 'px', height: size.h + 'px', margin: 'auto' });
  await stage.load({ apps: null, people: [{ id: 'me', name: '我' }] });
  stage.reset({});
}
