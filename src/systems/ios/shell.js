// 水果手机的外壳：锁屏、主屏幕、状态栏、横幅，应用怎么打开、怎么上滑回去。
import { createBoot } from '../boot.js';
import { createControl } from './control.js';
import { createKeyboard } from './keyboard.js';
import { asset, BOUNCE, clock, esc, glyph, make, parse, SMOOTH, today, weekday } from './ui.js';

// 主屏幕上的图标。清单里选了的应用能打开，其余的只是摆着
const GRID = [
  ['video', 'PaceTime'], ['calendar', '日历'], ['photos', '照片'], ['camera', '相机'],
  ['mail', '邮件'], ['notes', '备忘录'], ['reminders', '提醒事项'], ['clock', '时钟'],
  ['weather', '天气'], ['maps', '地图'], ['store', 'Epp Store'], ['health', '健康'],
  ['wallet', '钱包'], ['settings', '设置'], ['files', '文件'], ['calculator', '计算器'],
];
const DOCK = [['phone', '电话'], ['browser', 'Bafari 浏览器'], ['messages', '信息'], ['music', '音乐']];
const BUILT_IN = [...GRID, ...DOCK, ['books', '图书']];
const field = (el) => (el?.matches?.('input,textarea') ? el : null);

export default function shell(root, kit) {
  const { system } = kit,
    picture = (id) => (system.apps[id] ? new URL(`../../../${system.apps[id].icon}`, import.meta.url).href : asset(id + '.svg'));
  const face = { calendar: ' ', clock: ' ' }; // 这两个图标上有当天的日期和时间，见 dial
  const tile = (id) => `<span class="ios-icon"><img src="${picture(id)}" alt="">${face[id] ? `<span class="ios-face-${id}">${face[id]}</span>` : ''}</span>`;
  const icon = ([id, name]) =>
    `<button type="button" class="ios-app" data-icon="${id}" data-part="${esc(name)}图标">${tile(id)}<em hidden></em><span class="ios-name">${esc(name)}</span></button>`;
  const others = kit.ids.filter((id) => !BUILT_IN.some(([known]) => known === id)).map((id) => [id, system.apps[id].name]);
  const wall = `<img class="ios-wall" src="${asset('wallpaper.webp')}" alt="">`;
  const screen = make(
    'ios-screen',
    `<div class="ios-home" data-part="主屏幕">${wall}<div class="ios-springboard"><div class="ios-grid">${[...GRID, ...others].map(icon).join('')}</div>
      <button type="button" class="ios-seek ios-glass" data-part="搜索按钮">${glyph('search', 14)}搜索</button><div class="ios-dock ios-glass" data-part="程序坞">${DOCK.map(icon).join('')}</div></div></div>
    <div class="ios-wins"></div>
    <div class="ios-lock" data-part="锁屏" hidden>${wall}<div class="ios-lock-face" data-part="锁屏时间"><div class="ios-lock-date"></div><div class="ios-lock-time"></div></div><div class="ios-lock-notes"></div>
      <div class="ios-lock-feet"><button type="button" class="ios-glass">${glyph('torch', 27)}</button><button type="button" class="ios-glass">${glyph('camera', 27)}</button></div></div>
    <div class="ios-cover" data-bar="light" data-part="来电界面" hidden></div>
    <div class="ios-banner ios-glass" data-part="通知" hidden></div>
    <div class="ios-status" data-part="状态栏"><time></time><button type="button" class="ios-island" data-part="灵洞岛"><span>${glyph('phone', 18)}</span><span></span></button><span class="ios-signs">
      <svg class="ios-cell" width="19" height="13" viewBox="0 0 19 13"><path fill="currentColor" d="M1.6 8.500h.8q1.100 0 1.100 1.100v1.800q0 1.100-1.100 1.100h-.8q-1.100 0-1.100-1.100V9.600q0-1.100 1.100-1.100zM6.600 6h.8q1.100 0 1.100 1.100v4.300q0 1.100-1.100 1.100h-.8q-1.100 0-1.100-1.100V7.100Q5.500 6 6.600 6zM11.600 3.300h.8q1.100 0 1.100 1.100v7q0 1.100-1.100 1.100h-.8q-1.100 0-1.100-1.100v-7q0-1.100 1.100-1.100zM16.600.5h.8q1.100 0 1.100 1.100v9.800q0 1.100-1.100 1.100h-.8q-1.100 0-1.100-1.100V1.600Q15.500.5 16.600.5z"/></svg>
      <svg class="ios-wifi" width="17" height="13" viewBox="0 0 17 13"><path fill="currentColor" d="M8.500 2.600c2.300 0 4.400.9 6 2.400.1.100.3.100.4 0l1.200-1.200c.1-.1.1-.3 0-.5C14 1.300 11.300.2 8.500.2S3 1.300.9 3.300c-.1.100-.1.300 0 .5L2.100 5c.1.100.3.100.4 0 1.600-1.500 3.700-2.400 6-2.400zm0 4c1.300 0 2.500.5 3.400 1.300.1.100.3.100.4 0l1.200-1.200c.1-.1.1-.3 0-.5a7.300 7.300 0 0 0-10 0c-.1.200-.1.400 0 .5l1.200 1.200c.1.100.3.100.4 0 .9-.8 2.100-1.300 3.400-1.300zm2.300 3c.1-.1.1-.3 0-.5a3.600 3.600 0 0 0-4.600 0c-.1.200-.1.400 0 .5l2.100 2.100c.1.100.3.100.4 0z"/></svg>
      <span class="ios-power"><i>82</i></span></span></div>
    <div class="ios-bar" data-part="主屏幕指示条"><i></i></div>`,
  );
  root.replaceChildren(screen);
  const $ = (selector) => screen.querySelector(selector),
    [board, wins, lock, cover, banner, island, seen] = ['.ios-springboard', '.ios-wins', '.ios-lock', '.ios-cover', '.ios-banner', '.ios-island', '.ios-lock-notes'].map($);
  const keyboard = createKeyboard(screen);
  wins.after(keyboard.el);
  const control = createControl(kit, { opened: (on) => screen.classList.toggle('ios-under', on) });
  $('.ios-status').before(control.el);
  const boot = createBoot(screen, { kind: 'fruit', seconds: 1.7, ready: () => setLock(true) });
  kit.key = keyboard.find; // 键盘上的一个键，应用演的时候去点它

  const made = {}, // 每个应用的一整屏：{ win, body }
    opened = new Set();
  let front = null,
    locked = false,
    talking = null, // 接着电话时的样子：'full' 占满屏幕，'small' 收在灵洞岛里
    notes = [],
    from = null, // 从横幅点开时，应用从横幅的位置长出来
    typing = null,
    hiding = 0;
  /** 回到开场、换场的那一下不演动画 */
  const still = () => screen.classList.contains('ios-still');
  function freeze() {
    screen.classList.add('ios-still');
    requestAnimationFrame(() => screen.classList.remove('ios-still'));
  }
  const W = () => screen.clientWidth,
    H = () => screen.clientHeight;

  // 应用的姿势：左上角在哪、缩到多小、露出多高、圆角多大
  const pose = ({ x = 0, y = 0, s = 1, h = H(), r = 0 }) => ({ transform: `translate(${x}px,${y}px) scale(${s})`, clipPath: `inset(0px 0px ${H() - h}px 0px round ${r}px)` });
  function spot(id) {
    const at = $(`[data-icon="${id}"] .ios-icon`).getBoundingClientRect(),
      s = at.width / W();
    return pose({ x: at.left, y: at.top, s, h: W(), r: W() * 0.24 });
  }
  const top = (id) => (made[id].win.style.zIndex = 2);
  const rest = (win) => {
    for (const move of win.getAnimations()) move.cancel();
    win.style.transform = win.style.clipPath = win.style.zIndex = '';
  };
  /** 应用从图标长到满屏，或者反过来。at 是另外的起点：打开时是横幅，收回时是手指松开的地方。
      skin 是盖在上面的图标：打开时淡出，收回时淡入，从横幅长出来的没有它 */
  function morph(id, open, at, done) {
    const { win } = made[id],
      skin = win.lastElementChild,
      app = $(`[data-icon="${id}"]`),
      time = open ? 520 : 480;
    rest(win);
    top(id);
    if (!open || !at) skin.animate(open ? [{ opacity: 1 }, { opacity: 0, offset: 0.2 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }], { duration: time });
    app.animate([{ opacity: 0 }, { opacity: 0 }], { duration: time });
    win.animate(open ? [at ?? spot(id), pose({})] : [at, spot(id)], { duration: time, easing: SMOOTH }).onfinish = () => {
      rest(win);
      done?.();
    };
  }
  function raise(id) {
    const { win } = made[id],
      last = front,
      start = from;
    from = null;
    opened.add(id);
    if (banner.note?.app === id) lift();
    if (front === id) return;
    blur();
    front = id;
    win.hidden = false;
    const settle = () => {
      for (const other in made) if (other !== front) made[other].win.hidden = true;
    };
    if (still() || locked) {
      rest(win);
      settle();
    } else {
      for (const move of board.getAnimations()) move.cancel();
      morph(id, true, start, settle);
      if (last) made[last].win.style.zIndex = '';
    }
    screen.classList.add('ios-away');
    tint();
  }
  /** 应用缩回自己的图标 */
  function home() {
    if (!front) return;
    const id = front,
      { win } = made[id],
      now = win.style.transform ? { transform: win.style.transform, clipPath: win.style.clipPath } : pose({});
    blur();
    front = null;
    screen.classList.remove('ios-away');
    for (const other in made) if (other !== id) made[other].win.hidden = true;
    if (still()) {
      rest(win);
      win.hidden = true;
    } else morph(id, false, now, () => (win.hidden = true));
    tint();
  }

  // 键盘：谁拿着光标就给谁打字。按 activeElement 看，窗口不在最前时也对
  const blur = () => {
    field(document.activeElement)?.blur();
    aim(null);
  };
  function aim(next) {
    if (next === typing) return;
    const body = (next ?? typing).closest('.ios-body');
    if (next && typing && body !== typing.closest('.ios-body')) aim(null);
    typing = next;
    if (next) {
      // 键盘上沿是圆角，角落里露出来的要和输入条一个颜色
      let under = next.parentElement;
      while (under !== body && /^rgba|\//.test(getComputedStyle(under).backgroundColor)) under = under.parentElement;
      const { backgroundColor } = getComputedStyle(under);
      made[body.dataset.app].win.style.backgroundColor = /^rgba/.test(backgroundColor) ? '' : backgroundColor;
    }
    keyboard.aim(next, still());
    body.style.height = next ? `${H() - keyboard.el.offsetHeight}px` : '';
    body.style.setProperty('--safe-bottom', next ? '0px' : '');
    screen.classList.toggle('ios-typing', Boolean(next));
  }

  // 状态栏、日历和时钟图标、锁屏上的时间
  let minute = '';
  function dial(force) {
    const now = today(kit),
      text = clock(now),
      stamp = kit.now().slice(0, 16);
    if (!force && stamp === minute) return;
    minute = stamp;
    $('.ios-status time').textContent = text;
    $('.ios-lock-time').textContent = text;
    $('.ios-lock-date').textContent = `${now.getUTCMonth() + 1}月${now.getUTCDate()}日 ${weekday(now)}`;
    face.calendar = `<b>${weekday(now).replace('星期', '周')}</b><strong>${now.getUTCDate()}</strong>`;
    face.clock = [(now.getUTCHours() % 12) * 30 + now.getUTCMinutes() / 2, now.getUTCMinutes() * 6, 200].map((turn) => `<i style="rotate:${turn}deg"></i>`).join('');
    for (const id in face) $(`.ios-app .ios-face-${id}`).innerHTML = face[id];
    screen.classList.toggle('ios-offline', !kit.world.net);
    stack();
  }
  /** 应用里写着 data-bar="light" 的元素看得见时，状态栏变白 */
  function tint() {
    const light = talking === 'full' || locked || !front || [...made[front].body.querySelectorAll('[data-bar="light"]')].some((el) => el.offsetWidth);
    screen.classList.toggle('ios-light', Boolean(light));
    screen.classList.toggle('ios-bare', !front && !locked && talking !== 'full');
  }
  new MutationObserver(tint).observe(wins, { subtree: true, childList: true, attributeFilter: ['data-bar', 'hidden', 'class'] });
  function badges() {
    for (const id of kit.ids) {
      const badge = $(`[data-icon="${id}"] em`),
        count = kit.chats.unread(id);
      badge.hidden = !count;
      badge.textContent = count > 99 ? '99+' : count;
    }
  }
  kit.chats.on(badges);

  // 通知
  const source = (note) => note.app ?? BUILT_IN.find(([, name]) => name.replace(/ (通话|浏览器)$/, '') === note.title)?.[0] ?? 'reminders';
  const card = (note, when) => `${tile(source(note))}<div><header><b>${esc(note.title)}</b><time>${when}</time></header><p>${esc(note.text)}</p></div>`;
  function stack() {
    const now = parse(kit.now());
    seen.innerHTML = notes
      .slice(0, 4)
      .map((note, i) => {
        const past = Math.floor((now - note.at) / 6e4);
        return `<button type="button" class="ios-note ios-glass" data-part="通知" data-note="${i}">${card(note, past < 1 ? '现在' : past < 60 ? `${past}分钟前` : clock(note.at))}</button>`;
      })
      .join('');
  }
  function drop(note) {
    clearTimeout(hiding);
    for (const move of banner.getAnimations()) move.cancel();
    banner.hidden = false;
    banner.note = note;
    banner.innerHTML = card(note, '现在');
    banner.animate([{ transform: 'translateY(-120%) scale(0.8)', opacity: 0.4 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 620, easing: BOUNCE });
    hiding = setTimeout(lift, 5000);
  }
  function lift() {
    clearTimeout(hiding);
    if (banner.hidden) return;
    banner.animate([{ transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: 'translateY(-120%) scale(0.85)', opacity: 0 }], { duration: 300, easing: 'ease-in' }).onfinish = () => (banner.hidden = true);
  }
  function notify(note) {
    if (!locked) return drop(note);
    notes.unshift({ ...note, at: parse(kit.now()) });
    stack();
    const [first, ...rest] = seen.children;
    first.animate([{ transform: 'translateY(60px) scale(0.9)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 560, easing: BOUNCE });
    const by = first.offsetHeight + 8;
    for (const el of rest) el.animate([{ transform: `translateY(${-by}px)` }, { transform: 'translateY(0)' }], { duration: 460, easing: SMOOTH });
  }
  function grow(el) {
    const at = el.getBoundingClientRect(),
      s = at.width / W();
    from = pose({ x: at.left, y: at.top, s, h: at.height / s, r: 24 / s });
  }
  const follow = (note) => (note.open ? note.open() : note.app && kit.launch(note.app));

  // 锁屏
  function setLock(on) {
    locked = on;
    for (const el of [lock, ...lock.children]) {
      for (const move of el.getAnimations()) move.cancel();
      el.style.transform = el.style.opacity = '';
    }
    lock.hidden = !on;
    if (on) stack();
    else notes = [];
    tint();
  }
  const peel = (dy) => {
    const p = Math.min(1, dy / (H() * 0.5));
    for (const el of [...lock.children].slice(1)) Object.assign(el.style, { transform: `translateY(${-dy * 0.8}px)`, opacity: 1 - p });
  };
  function release(open) {
    const parts = [...lock.children].slice(1);
    const ease = { duration: 380, easing: SMOOTH };
    if (!open) {
      for (const el of parts) {
        el.animate([{ transform: el.style.transform, opacity: el.style.opacity }, { transform: 'translateY(0)', opacity: 1 }], ease);
        el.style.transform = el.style.opacity = '';
      }
      return;
    }
    kit.sound('unlock');
    locked = false;
    tint();
    for (const el of parts) el.animate([{ transform: el.style.transform || 'translateY(0)', opacity: el.style.opacity || 1 }, { transform: `translateY(${-H() * 0.7}px)`, opacity: 0 }], ease);
    // 锁屏和主屏幕是同一张壁纸，底下没有应用时不用淡出
    if (!front) board.animate([{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 620, easing: SMOOTH });
    lock.firstElementChild.animate([{ opacity: front ? 1 : 0 }, { opacity: 0 }], ease).onfinish = () => setLock(false);
  }

  // 占满屏幕的通话。上滑收进灵洞岛，点灵洞岛再展开
  function talk(state) {
    if (state === talking) return;
    const last = talking,
      at = pose({ x: W() * 0.31, y: 11, s: 0.38, h: 96, r: 48 });
    talking = state;
    if (state === 'full') blur();
    island.classList.toggle('ios-calling', state === 'small');
    for (const move of cover.getAnimations()) move.cancel();
    if (state === 'full') {
      cover.hidden = false;
      lift(); // 上一条横幅会盖住来电人的名字
    }
    const swing = last === 'full' ? [pose({}), at] : [at, pose({})];
    if (still()) cover.hidden = state !== 'full';
    else if (state === 'full' && !last) cover.animate([{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: SMOOTH });
    else if (state === 'full') cover.animate(swing, { duration: 460, easing: SMOOTH });
    else if (last === 'full') cover.animate(state ? swing : [{ opacity: 1 }, { opacity: 0 }], { duration: state ? 420 : 300, easing: SMOOTH }).onfinish = () => (cover.hidden = true);
    tint();
  }
  /** 电话应用用的：el 里画通话，state 是 'full'、'small' 或 null，text 显示在灵洞岛右边 */
  kit.call = {
    el: cover,
    state: () => talking,
    locked: () => locked,
    set: talk,
    text: (text) => (island.lastElementChild.textContent = text),
  };

  // 手指。按下去的样子用类名写，录制和剧本里的手都看得见
  let drag = null,
    pressed = null,
    slid = false;
  const unpress = () => {
    pressed?.classList.remove('ios-press');
    pressed = null;
  };
  screen.addEventListener('pointerdown', (e) => {
    slid = false;
    unpress();
    pressed = e.target.closest('button,[data-tap]');
    pressed?.classList.add('ios-press');
    const low = e.target.closest('.ios-bar'),
      what = control.at() ? 'control' : e.clientY < 46 && e.clientX > W() * 0.62 && talking !== 'full' ? 'pull' : talking === 'full' ? low && 'call' : locked ? 'lock' : front && low && 'app';
    drag = what ? { what, x: e.clientX, y: e.clientY, dy: 0 } : e.target.closest('.ios-banner') ? { what: 'banner', y: e.clientY, dy: 0 } : null;
  });
  screen.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.dy = Math.max(0, drag.y - e.clientY);
    if ((drag.what === 'pull' ? e.clientY - drag.y : drag.dy) < 6 && !slid) return;
    slid = true;
    unpress();
    if (drag.what === 'pull') control.drag((e.clientY - drag.y) / (H() * 0.36));
    if (drag.what === 'control') control.drag(1 - drag.dy / (H() * 0.36));
    if (drag.what === 'lock') peel(drag.dy);
    if (drag.what !== 'app') return;
    const p = Math.min(1, drag.dy / (H() * 0.55)),
      s = 1 - p * 0.42;
    blur();
    top(front);
    Object.assign(made[front].win.style, pose({ x: (W() * (1 - s)) / 2 + (e.clientX - drag.x) * 0.5, y: H() * (1 - s) - drag.dy * 0.34, s, r: Math.min(46, drag.dy) }));
  });
  function letGo() {
    unpress();
    if (!drag || !slid) return void (drag = null);
    const { what, dy } = drag,
      far = dy > 70;
    drag = null;
    if (what === 'pull') control.pull(control.at() > 0.35 ? 1 : 0);
    else if (what === 'control') control.pull(far ? 0 : 1);
    else if (what === 'lock') release(far);
    else if (what === 'call' && far) talk('small');
    else if (what === 'banner') lift();
    else if (what === 'app' && far) home();
    else if (what === 'app') {
      const { win } = made[front],
        now = { transform: win.style.transform, clipPath: win.style.clipPath };
      win.animate([now, pose({})], { duration: 360, easing: SMOOTH }).onfinish = () => rest(win);
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) screen.addEventListener(type, letGo);
  // 点按钮不收键盘，点输入框才换光标
  screen.addEventListener('mousedown', (e) => field(e.target) || e.preventDefault());
  screen.addEventListener('click', (e) => {
    if (slid && e.isTrusted) return e.stopPropagation();
    if (!e.isTrusted) field(e.target)?.focus({ preventScroll: true });
    const app = e.target.closest('.ios-app')?.dataset.icon,
      note = e.target.closest('.ios-note')?.dataset.note;
    if (kit.ids.includes(app)) kit.launch(app);
    else if (note) {
      const picked = notes[note];
      grow(e.target.closest('.ios-note'));
      release(true);
      follow(picked);
    } else if (e.target.closest('.ios-banner')) {
      grow(banner);
      lift();
      follow(banner.note);
    } else if (e.target.closest('.ios-calling')) talk('full');
  }, true);

  requestAnimationFrame(function beat() {
    if (!screen.isConnected) return;
    dial();
    const next = field(document.activeElement);
    keyboard.look();
    aim(next?.closest('.ios-body') && next.offsetWidth && !next.readOnly ? next : null);
    requestAnimationFrame(beat);
  });

  const swipe = async (hand) => {
    await hand.drag([W() / 2, H() - 8], [W() / 2 + 6, H() * 0.52], 320);
    await hand.wait(520);
  };
  const device = {
    body(id) {
      if (made[id]) return made[id].body;
      const win = make('ios-win', `<div class="ios-body" data-app="${id}"></div><div class="ios-skin"><img src="${picture(id)}" alt=""></div>`);
      win.dataset.win = id;
      win.dataset.part = system.apps[id].name + '界面';
      win.hidden = true;
      wins.append(win);
      made[id] = { win, body: win.firstElementChild };
      return made[id].body;
    },
    raise,
    close(id) {
      opened.delete(id);
      if (front === id) home();
    },
    isOpen: (id) => opened.has(id),
    front: () => (talking === 'full' ? 'phone' : locked ? null : front),
    async show(id, hand) {
      if (device.front() === id) return;
      if (talking === 'full') await swipe(hand);
      if (id === 'phone' && talking) {
        await hand.click(island);
        return hand.wait(480);
      }
      if (locked) await swipe(hand);
      if (front === id) return;
      if (front) await swipe(hand);
      await hand.click($(`[data-icon="${id}"]`));
      await hand.wait(540);
    },
    async leave(id, hand) {
      if (talking !== 'full' && !locked && front === id) await swipe(hand);
      else opened.delete(id);
    },
    icon: (id) => (front || locked || talking === 'full' ? null : $(`[data-icon="${id}"]`)),
    outside: ['notify'],
    acts: {
      async notify({ from: title, text }, next, hand) {
        kit.sound('notify');
        notify({ title, text });
        await hand.wait(1500);
      },
      boot: async (line, next, hand) => {
        await boot.run(hand);
        await hand.wait(500);
      },
      async net({ off = false }, next, hand) {
        if (kit.world.net === !off) throw Error(off ? '已经断开了' : '已经连上网了');
        await hand.drag([W() - 46, 16], [W() - 62, H() * 0.44], 340);
        await hand.wait(560);
        await hand.click(control.wifi());
        while (kit.world.net === off) await hand.wait(40);
        await hand.wait(700);
        await hand.drag([W() / 2, H() * 0.86], [W() / 2 + 6, H() * 0.5], 260);
        await hand.wait(420);
      },
      async unlock(line, next, hand) {
        if (talking === 'full') await swipe(hand);
        if (locked) await swipe(hand);
      },
    },
    banner: notify,
    phase: boot.phase,
    power: () => (boot.phase() === 'on' ? boot.off() : boot.start()),
    net() {
      dial(true);
      if (control.at()) control.paint();
    },
    clock: () => [$('.ios-lock-time'), $('.ios-status time')].find((el) => el.offsetWidth),
    spot: (line) => (line.do === 'net' ? $('.ios-signs') : null),
    reset() {
      control.reset();
      if (kit.world.off) boot.off();
      else boot.on();
      freeze();
      field(document.activeElement)?.blur();
      aim(null);
      keyboard.aim(null, true);
      clearTimeout(hiding);
      drag = from = null;
      unpress();
      talk(null);
      for (const el of [banner, board, ...Object.values(made).flatMap(({ win }) => [win, win.lastElementChild]), ...screen.querySelectorAll('.ios-app')]) for (const move of el.getAnimations()) move.cancel();
      banner.hidden = true;
      for (const { win } of Object.values(made)) {
        rest(win);
        win.hidden = true;
      }
      opened.clear();
      front = null;
      screen.classList.remove('ios-away');
      setLock(kit.world.lock);
      notes = [];
      dial(true);
      badges();
    },
    enter() {
      if (kit.world.lock && !locked) {
        kit.sound('lock');
        blur();
        freeze();
        setLock(true);
      }
      dial(true);
    },
    size(w, h) {
      const tall = h > 800;
      screen.classList.toggle('ios-tall', tall);
      screen.style.setProperty('--safe-top', tall ? '62px' : '54px');
      screen.style.setProperty('--safe-bottom', tall ? '30px' : '26px');
    },
    describe: () => ({
      screen: talking === 'full' ? '通话' : locked ? '锁屏' : front ? system.apps[front].name : '主屏幕',
      windows: [...opened].map((id) => system.apps[id].name),
      ...(notes.length && { notices: notes.map(({ title, text }) => `${title}：${text}`) }),
      ...(!banner.hidden && { banner: `${banner.note.title}：${banner.note.text}` }),
    }),
  };
  return device;
}
