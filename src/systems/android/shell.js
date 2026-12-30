// 绿色机器人手机的外壳：锁屏、主屏幕、状态栏、通知、键盘和手势。应用各占一整屏，点图标放大打开，上滑缩回图标。
import { createBoot } from '../boot.js';
import { createKeyboard } from './keyboard.js';
import { asset, avatar, clock, esc, fullDate, glyph, node } from './ui.js';

const TOP = 34,
  FOOT = 26,
  EDGE = 14;
// 只摆着好看的应用，也给系统通知当图标
const props = { 照片: 'photos', 日历: 'calendar', 时钟: 'clock', 地图: 'maps', 应用商店: 'store', 音乐: 'music', 计算器: 'calculator', 设置: 'settings', 相机: 'camera', 邮件: 'mail', 天气: 'weather' };
const small = { weixing: 'bubbles', messages: 'chat', phone: 'call' };
const mix = (a, b, k) => a + (b - a) * k,
  clamp = (x) => Math.min(1, Math.max(0, x));

export default function shell(root, kit) {
  const { ids, system, world, chats } = kit;
  const iconOf = (id) => asset(system.apps[id].icon);
  const appIcon = (id, name = system.apps[id].name) => `<button class="and-app" data-app="${id}" data-part="${system.apps[id].name}图标"><img src="${iconOf(id)}" alt="" draggable="false"><i hidden></i><span>${name}</span></button>`;
  const prop = (name) => `<button class="and-app" data-part="${name}图标"><img src="${asset(`assets/android/${props[name]}.svg`)}" alt="" draggable="false"><span>${name}</span></button>`;
  const dock = ['phone', 'messages', 'weixing', 'browser'].filter((id) => ids.includes(id));
  const spare = ['邮件', '天气', '照片'].slice(0, 4 - dock.length);
  const screen = node(`<div class="and">
    <div class="and-home" data-part="主屏幕">
      <div class="and-desk">
        <div class="and-glance" data-part="日期小部件"><b data-date></b><span data-weather></span></div>
        <div class="and-grid">${ids.filter((id) => !dock.includes(id)).map((id) => appIcon(id)).join('')}${Object.keys(props).slice(0, 8).filter((name) => !spare.includes(name)).map(prop).join('')}</div>
        <div class="and-dock" data-part="底部图标栏">${dock.map((id) => appIcon(id)).join('')}${[...spare, '相机'].map(prop).join('')}</div>
        <div class="and-find" data-part="搜索框">${glyph('search')}<span></span>${glyph('mic')}${glyph('lens')}</div>
      </div>
    </div>
    ${ids.map((id) => `<div class="and-win" data-app="${id}" data-part="${system.apps[id].name}界面" hidden><div class="and-body"></div><img class="and-splash" src="${iconOf(id)}" alt="" hidden></div>`).join('')}
    <div class="and-lock" data-part="锁屏" hidden>
      <div class="and-lock-in">
        <div class="and-lock-big" data-part="锁屏时间"><b data-hour></b><b data-minute></b><span><span data-date></span><span data-weather></span></span></div>
        <div class="and-lock-small" data-part="锁屏时间"><b data-clock></b><span><span data-date></span><span data-weather></span></span></div>
        <div class="and-notes"></div>
        <button class="and-finger" aria-label="指纹解锁">${glyph('finger')}</button>
        <button class="and-corner">${glyph('torch')}</button><button class="and-corner">${glyph('camera')}</button>
        <p>上滑即可解锁</p>
      </div>
    </div>
    <div class="and-heads" hidden></div>
    <div class="and-shade" data-part="通知栏" hidden>
      <div class="and-panel">
        <div class="and-shade-top"><b data-clock></b><span data-date></span></div>
        <div class="and-tiles">${[
          ['wifi', '互联网', true],
          ['bluetooth', '蓝牙', true],
          ['torch', '手电筒', false],
          ['dnd', '勿扰模式', false],
        ]
          .map(([icon, name, on]) => `<button class="and-tile and-tap" data-tile="${icon}" aria-pressed="${on}">${glyph(icon)}<span>${name}<small></small></span></button>`)
          .join('')}</div>
        <div class="and-bright"><i>${glyph('sun')}</i></div>
        <div class="and-notes"></div>
        <button class="and-clear and-tap">全部清除</button>
      </div>
    </div>
    <div class="and-bar" data-part="状态栏"><b data-clock></b><span class="and-bar-notes"></span><span class="and-bar-end"><i data-wifi>${glyph('wifi')}</i><i data-signal></i><em><i></i>78</em></span></div>
    <div class="and-edge" hidden>${glyph('back')}</div>
    <div class="and-nav"><i></i></div>
  </div>`);
  root.append(screen);
  const $ = (q) => screen.querySelector(q),
    all = (q) => screen.querySelectorAll(q);
  const [home, desk, lock, lockIn, heads, shade, panel, edge] = ['home', 'desk', 'lock', 'lock-in', 'heads', 'shade', 'panel', 'edge'].map((name) => $('.and-' + name));
  const wins = Object.fromEntries(ids.map((id) => [id, $(`.and-win[data-app="${id}"]`)]));
  const body = (id) => wins[id].firstElementChild;
  const board = createKeyboard(kit);
  lock.before(board.el);

  const boot = createBoot(screen, { kind: 'robot', seconds: 1.9, ready: () => setLock(true) });
  let joining = 0; // 正在连无线网

  let current = null, // 打开着的应用，null 是主屏幕
    locked = false,
    fresh = true, // 刚回到开头，这时打开应用不演动画
    under = {}, // 每个应用打开之前在看什么
    notes = [],
    count = 0,
    pulled = 0, // 通知栏拉下来多少
    hideHeads = 0,
    touch = null,
    swallow = false;
  const W = () => screen.clientWidth,
    H = () => screen.clientHeight;
  const above = () => locked && current && 'overlock' in body(current).dataset;
  const front = () => (locked && !above() ? null : current);
  const homeIcon = (id) => $(`.and-home [data-app="${id}"] img`);

  // 动画都用这一个：每一帧把样子写进行内样式，录下来就是看到的
  const moves = new Map();
  function tween(name, from, to, ms, draw, done) {
    cancelAnimationFrame(moves.get(name)?.frame);
    const start = performance.now(),
      move = { end: () => (draw(to), moves.delete(name), done?.()) };
    moves.set(name, move);
    draw(from);
    (function step() {
      move.frame = requestAnimationFrame((time) => {
        const t = clamp((time - start) / ms);
        if (t === 1) return move.end();
        draw(mix(from, to, 1 - (1 - t) ** 3.6));
        step();
      });
    })();
  }
  /** 有动画没演完就直接到终点 */
  function finish(name) {
    const move = moves.get(name);
    if (!move) return;
    cancelAnimationFrame(move.frame);
    move.end();
  }

  // ── 应用窗口 ──
  const full = { x: 0, y: 0, s: 1, r: 0 };
  /** v 从 0 到 1：从 at 的样子缩成主屏幕上的图标 */
  function shrink(id, v, at = full) {
    const win = wins[id],
      icon = homeIcon(id),
      w = W();
    // 主屏幕自己也在缩放，按排版位置算图标落在哪里
    let x = 0,
      y = 0;
    for (let el = icon; el && el !== screen; el = el.offsetParent) ((x += el.offsetLeft), (y += el.offsetTop));
    win.style.transform = `translate(${mix(at.x, x, v).toFixed(2)}px, ${mix(at.y, y, v).toFixed(2)}px) scale(${mix(at.s, icon.offsetWidth / w, v).toFixed(4)})`;
    win.style.clipPath = `inset(0px 0px ${((H() - w) * v).toFixed(1)}px round ${mix(at.r, w / 2, v).toFixed(1)}px)`;
    const splash = win.lastElementChild;
    splash.hidden = v < 0.4;
    splash.style.opacity = clamp((v - 0.4) / 0.35).toFixed(3);
    desk.style.opacity = clamp(v * 1.5 - 0.3).toFixed(3);
    desk.style.transform = `scale(${mix(0.9, 1, v).toFixed(4)})`;
  }
  function settle() {
    for (const id of ids) {
      wins[id].hidden = id !== current;
      wins[id].style.cssText = '';
      wins[id].lastElementChild.hidden = true;
      wins[id].classList.toggle('and-front', id === current);
    }
    home.hidden = current !== null;
    desk.style.cssText = '';
    tint();
  }
  function raise(id) {
    finish('win');
    if (pulled && !fresh) pull(0);
    if (current === id) return;
    const before = current;
    drop();
    tuck();
    under[id] = before;
    current = id;
    const win = wins[id];
    if (fresh || (locked && !above())) return settle();
    win.hidden = false;
    for (const one of all('.and-win')) one.classList.toggle('and-front', one === win);
    tint();
    if (!before && !locked) return tween('win', 1, 0, 440, (v) => shrink(id, v), settle);
    tween('win', 1, 0, 380, (v) => ((win.style.transform = `translateY(${(v * 64).toFixed(1)}px)`), (win.style.opacity = clamp((1 - v) * 1.6).toFixed(3))), settle);
  }
  function close(id) {
    finish('win');
    if (current !== id) return;
    drop();
    const win = wins[id];
    current = under[id] ?? null;
    if (current) wins[current].hidden = false;
    else home.hidden = false;
    tint();
    tween('win', 0, 1, 260, (v) => ((win.style.transform = `scale(${mix(1, 0.92, v).toFixed(4)})`), (win.style.opacity = (1 - v).toFixed(3))), settle);
  }
  function goHome(at) {
    finish('win');
    if (!current) return;
    drop();
    const id = current;
    current = null;
    home.hidden = false;
    tint();
    tween('win', 0, 1, 420, (v) => shrink(id, v, at), settle);
  }
  /** 手指带着窗口往上走 */
  function lift(id, dy) {
    const p = clamp(dy / H()),
      s = 1 - p * 0.55,
      at = { s, x: (W() * (1 - s)) / 2, y: (H() * (1 - s)) / 2 - dy * 0.14, r: Math.min(36, p * 260) };
    shrink(id, 0, at);
    desk.style.opacity = 0;
    home.hidden = false;
    screen.toggleAttribute('data-light', p > 0.04);
    return at;
  }
  function back() {
    if (pulled) return pull(0);
    if ('typing' in screen.dataset) return drop();
    const id = front();
    if (id && body(id).dispatchEvent(new CustomEvent('back', { cancelable: true })) && !locked) goHome();
  }

  // ── 键盘 ──
  const drop = () => {
    if (screen.contains(document.activeElement)) document.activeElement.blur();
    sync();
  };
  /** 正在输入的框在眼前，键盘就在；不靠焦点事件，舞台不在最前时收不到它们 */
  function sync() {
    const el = document.activeElement,
      on = el?.matches('input, textarea') && front() && body(front()).contains(el) && el.offsetWidth > 0;
    screen.toggleAttribute('data-typing', Boolean(on));
    if (on) board.aim(el);
  }
  root.addEventListener('focusin', sync);
  root.addEventListener('focusout', () => queueMicrotask(sync));
  root.addEventListener('keydown', (e) => {
    if (!e.target.matches('input, textarea')) return;
    sync();
    board.follow(e);
  });

  // ── 状态栏和时间 ──
  function tint() {
    const id = front(),
      marks = id ? [body(id), ...body(id).querySelectorAll('[data-bar]')].filter((el) => el.dataset.bar && el.offsetWidth) : [];
    screen.toggleAttribute('data-light', pulled < 0.5 && (!id || marks.at(-1)?.dataset.bar === 'light'));
  }
  const eyes = new MutationObserver(tint);
  for (const id of ids) eyes.observe(body(id), { attributes: true, attributeFilter: ['data-bar', 'hidden', 'class'], childList: true, subtree: true });
  const put = (q, text) => all(q).forEach((el) => el.textContent !== text && (el.textContent = text));
  /** 剧本没有天气，按月份给一个说得过去的 */
  const warm = [3, 6, 12, 19, 24, 28, 31, 30, 25, 19, 12, 5];
  function tick() {
    const now = kit.now(),
      hour = +now.slice(11, 13),
      night = hour < 6 || hour > 18;
    put('[data-clock]', clock(now));
    put('[data-hour]', now.slice(11, 13));
    put('[data-minute]', now.slice(14, 16));
    put('[data-date]', fullDate(now));
    for (const el of all('[data-weather]')) {
      const text = `${warm[+now.slice(5, 7) - 1] - (night ? 5 : 0)}°C`;
      if (el.textContent !== text) el.innerHTML = glyph(night ? 'moon' : 'sun') + text;
    }
  }
  setInterval(tick, 400);
  function signs() {
    $('[data-wifi]').hidden = !world.net;
    $('[data-signal]').innerHTML = glyph(world.net ? 'signal' : 'noSignal');
    const tile = $('[data-tile="wifi"]');
    tile.setAttribute('aria-pressed', world.net);
    tiles();
  }
  const tiles = () =>
    all('.and-tile').forEach((el) => {
      const on = el.getAttribute('aria-pressed') === 'true';
      el.querySelector('small').textContent = !on ? '关闭' : el.dataset.tile !== 'wifi' ? '开启' : world.net ? world.wifi : '正在连接…';
    });
  function wifi(on) {
    clearTimeout(joining);
    joining = 0;
    if (on)
      joining = setTimeout(() => {
        joining = 0;
        kit.online(true);
      }, 1200);
    else if (world.net) kit.online(false);
  }
  function dots() {
    for (const el of all('.and-home [data-app]')) el.querySelector('i').hidden = !chats.unread(el.dataset.app);
  }

  // ── 通知 ──
  const appOf = (name) => (ids.includes(name) ? name : ids.find((id) => system.apps[id].name === name));
  const face = (note) => {
    const id = appOf(note.app),
      icon = id ? iconOf(id) : props[note.app] && asset(`assets/android/${props[note.app]}.svg`);
    if (note.who) return `<span class="and-note-pic">${avatar(kit.person(note.who))}<img src="${icon}" alt=""></span>`;
    return icon ? `<img class="and-note-pic" src="${icon}" alt="">` : `<span class="and-note-pic and-note-bell">${glyph('bell')}</span>`;
  };
  function ago(time) {
    const minutes = Math.floor((Date.parse(kit.now().replace(' ', 'T')) - Date.parse(time.replace(' ', 'T'))) / 6e4);
    return minutes < 1 ? '现在' : minutes < 60 ? `${minutes} 分钟` : clock(time);
  }
  const card = (note) =>
    `<button class="and-note and-tap" data-part="通知" data-note="${note.id}">${face(note)}<span class="and-note-main"><span class="and-note-head"><b>${esc(note.title)}</b><small>${ago(note.time)}</small></span><span class="and-note-text">${esc(note.text)}</span></span></button>`;
  function list() {
    const html = notes.toReversed().slice(0, 5).map(card).join('');
    for (const el of all('.and-notes')) el.innerHTML = html;
    lock.toggleAttribute('data-some', notes.length > 0);
    $('.and-clear').hidden = !notes.length;
    $('.and-bar-notes').innerHTML = [...new Set(notes.map((n) => small[appOf(n.app)] ?? 'bell'))].slice(0, 3).map((name) => glyph(name)).join('');
  }
  const slide = (from, to, ms, done) => tween('heads', from, to, ms, (v) => ((heads.style.transform = `translateY(${(v * -90).toFixed(1)}%)`), (heads.style.opacity = clamp(1.2 - v * 1.3).toFixed(3))), done);
  function tuck() {
    clearTimeout(hideHeads);
    if (!heads.hidden) slide(0, 1, 260, () => (heads.hidden = true));
  }
  function banner({ app, title, text, open, who }) {
    const note = { id: ++count, app, title, text, open, who, time: kit.now() };
    notes.push(note);
    list();
    if (locked && !above()) {
      const [first] = $('.and-lock .and-notes').children;
      return first.animate([{ transform: 'translateY(-24px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.2, 0, 0, 1)' });
    }
    if (pulled) return;
    heads.innerHTML = card(note);
    heads.hidden = false;
    slide(1, 0, 420);
    clearTimeout(hideHeads);
    hideHeads = setTimeout(tuck, 5000);
  }
  const forget = (test) => {
    notes = notes.filter((note) => !test(note));
    list();
    const shown = heads.querySelector('[data-note]');
    if (shown && !notes.some((note) => note.id === +shown.dataset.note)) tuck();
  };
  function visit(id) {
    const note = notes.find((one) => one.id === id);
    if (!note) return; // 卡片收起的途中又点了一下
    forget((one) => one === note);
    if (pulled) pull(0);
    if (locked && !above()) unlock();
    const app = appOf(note.app);
    if (note.open) note.open();
    else if (app) kit.launch(app);
  }
  chats.on((app, id) => {
    dots();
    if (app && !chats.unread(app)) forget((note) => appOf(note.app) === app && note.app !== 'phone');
  });

  // ── 下拉通知栏 ──
  function drawShade(v) {
    pulled = v;
    shade.hidden = v === 0;
    if (v) heads.hidden = true;
    shade.style.opacity = clamp(v * 1.6).toFixed(3);
    panel.style.transform = `translateY(${((v - 1) * 90).toFixed(1)}px)`;
    tint();
  }
  const pull = (to) => tween('shade', pulled, to, 320, drawShade);

  // ── 锁屏 ──
  function drawLock(v) {
    lock.style.setProperty('--gone', clamp(v * 1.25).toFixed(3));
    lockIn.style.opacity = clamp(1 - v * 1.5).toFixed(3);
    lockIn.style.transform = `translateY(${(v * -170).toFixed(1)}px) scale(${mix(1, 0.96, v).toFixed(4)})`;
  }
  let gone = 0;
  function setLock(on) {
    locked = on;
    screen.toggleAttribute('data-locked', on);
    lock.hidden = !on;
    gone = 0;
    drawLock(0);
    tint();
  }
  function unlock() {
    if (!locked) return;
    kit.sound('unlock', 0.6);
    locked = false;
    screen.removeAttribute('data-locked');
    tint();
    tween('lock', gone, 1, 380, drawLock, () => {
      lock.hidden = true;
      gone = 0;
      drawLock(0);
    });
    if (!current) tween('desk', 0, 1, 460, (v) => ((desk.style.opacity = v.toFixed(3)), (desk.style.transform = v === 1 ? '' : `scale(${mix(1.12, 1, v).toFixed(4)})`)));
  }
  $('.and-finger').addEventListener('click', unlock);

  // ── 手指 ──
  const mine = (e) => !(world.scripted && e.isTrusted);
  function ripple(e) {
    const el = e.target.closest('.and-tap');
    if (!el || el.disabled) return;
    const b = el.getBoundingClientRect(),
      x = e.clientX - b.left,
      y = e.clientY - b.top,
      far = Math.hypot(Math.max(x, b.width - x), Math.max(y, b.height - y)) * 2;
    const wave = node(`<i class="and-ripple" style="left:${x.toFixed()}px;top:${y.toFixed()}px;width:${far.toFixed()}px;height:${far.toFixed()}px"></i>`);
    el.append(wave);
    wave.animate([{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.5 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], { duration: 480, easing: 'ease-out' }).onfinish = () => wave.remove();
  }
  /** 这根手指按在哪里，决定它接下来的滑动是什么意思 */
  function meaning({ target, clientX: x, clientY: y }) {
    if (heads.contains(target)) return 'heads';
    if (pulled) return 'shade';
    if (y < TOP) return 'pull';
    if (locked && !above()) return 'lock';
    if (current && y > H() - FOOT) return locked ? null : 'home';
    if (current && (x < EDGE || x > W() - EDGE)) return 'edge';
    if (!current) return 'pull';
    for (let el = target; el && el !== screen; el = el.parentElement)
      if (/auto|scroll/.test(getComputedStyle(el).overflowY + getComputedStyle(el).overflowX) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && !el.matches('input, textarea')) {
        touch.list = el;
        touch.from = [el.scrollLeft, el.scrollTop];
        return 'list';
      }
    return null;
  }
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button || !mine(e)) return;
      swallow = false;
      for (const el of all('.and-press')) el.classList.remove('and-press');
      e.target.closest('.and-app')?.classList.add('and-press');
      ripple(e);
      touch = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      touch.kind = meaning(e);
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!touch || !mine(e)) return;
      const dx = (touch.dx = e.clientX - touch.x),
        dy = (touch.dy = e.clientY - touch.y);
      if (!touch.moved && Math.hypot(dx, dy) < 7) return;
      if (!touch.moved) for (const el of all('.and-press')) el.classList.remove('and-press');
      touch.moved = true;
      if (touch.kind === 'list') {
        touch.list.scrollLeft = touch.from[0] - dx;
        touch.list.scrollTop = touch.from[1] - dy;
      } else if (touch.kind === 'home') {
        finish('win');
        if (current) touch.at = lift(current, Math.max(0, -dy));
      } else if (touch.kind === 'lock') drawLock((gone = clamp(-dy / (H() * 0.6))));
      else if (touch.kind === 'pull') drawShade(clamp(dy / (H() * 0.4)));
      else if (touch.kind === 'shade') drawShade(clamp(1 + dy / (H() * 0.4)));
      else if (touch.kind === 'heads') heads.style.transform = Math.abs(dx) > Math.abs(dy) ? `translateX(${dx}px)` : `translateY(${Math.min(0, dy)}px)`;
      else if (touch.kind === 'edge') {
        const right = touch.x > W() / 2,
          reach = clamp((right ? -dx : dx) / 60);
        edge.hidden = reach === 0;
        edge.classList.toggle('and-edge-right', right);
        edge.style.cssText = `top:${touch.y - 24}px;width:${(12 + reach * 36).toFixed(1)}px;opacity:${reach.toFixed(2)}`;
        touch.reach = reach;
      }
    },
    true,
  );
  function release(e) {
    if (!touch || !mine(e)) return;
    const { kind, dx, dy, moved, at, reach } = touch;
    touch = null;
    for (const el of all('.and-press')) el.classList.remove('and-press');
    if (!moved) return;
    swallow = true;
    if (kind === 'home' && at) {
      const id = current;
      if (dy < -60) goHome(at);
      else tween('win', -dy, 0, 240, (v) => lift(id, Math.max(0, v)), settle);
    } else if (kind === 'lock') {
      if (dy < -90) unlock();
      else tween('lock', gone, 0, 260, (v) => drawLock((gone = v)));
    } else if (kind === 'pull') pull(dy > 70 ? 1 : 0);
    else if (kind === 'shade') pull(dy < -50 ? 0 : 1);
    else if (kind === 'heads') {
      if (Math.abs(dx) > 90) {
        heads.hidden = true;
        forget((note) => note.id === +heads.firstElementChild.dataset.note);
      } else if (dy < -24) tuck();
      else slide(0, 0, 1);
    } else if (kind === 'edge') {
      edge.hidden = true;
      if (reach === 1) back();
    }
  }
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);
  // 点到别处不会让输入框失去焦点，和真手机一样
  root.addEventListener('mousedown', (e) => e.target.closest('input, textarea') || e.preventDefault());
  root.addEventListener(
    'click',
    (e) => {
      if (!swallow || !e.isTrusted) return;
      swallow = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  root.addEventListener('click', ({ target }) => {
    if (target.matches('input, textarea')) {
      target.focus({ preventScroll: true });
      sync();
    }
    const note = target.closest('[data-note]'),
      tile = target.closest('.and-tile'),
      app = target.closest('.and-home [data-app]');
    if (note) visit(+note.dataset.note);
    else if (app) kit.launch(app.dataset.app);
    else if (tile) {
      tile.setAttribute('aria-pressed', tile.getAttribute('aria-pressed') !== 'true');
      if (tile.dataset.tile === 'wifi') wifi(tile.getAttribute('aria-pressed') === 'true');
      tiles();
    } else if (target.closest('.and-clear')) {
      forget(() => true);
      pull(0);
    } else if (target === shade) pull(0);
    else if (target.closest('.and-ime-foot')) drop();
    sync();
  });

  const swipeHome = async (hand) => {
    const x = Math.round(W() / 2);
    await hand.drag([x, H() - 9], [x + 6, Math.round(H() * 0.52)], 300);
    await hand.wait(480);
  };
  const acts = {
    async boot(line, next, hand) {
      await boot.run(hand);
      await hand.wait(500);
    },
    async net({ off = false }, next, hand) {
      if (world.net === !off) throw Error(off ? '已经断开了' : '已经连上网了');
      const x = Math.round(W() * 0.5);
      if (!pulled) {
        await hand.drag([x, 12], [x + 6, Math.round(H() * 0.46)], 320);
        await hand.wait(480);
      }
      await hand.click($('[data-tile="wifi"]'));
      while (world.net === off) await hand.wait(40);
      await hand.wait(700);
      await hand.drag([x, Math.round(H() * 0.84)], [x + 6, Math.round(H() * 0.4)], 260);
      await hand.wait(420);
    },
    async notify({ from, text }, next, hand) {
      kit.sound('banner', 0.6);
      banner({ app: from, title: from, text });
      await hand.wait(900);
    },
    async unlock(line, next, hand) {
      if (!locked) return;
      const x = Math.round(W() * 0.52);
      await hand.drag([x, Math.round(H() * 0.84)], [x + 8, Math.round(H() * 0.4)], 280);
      await hand.wait(520);
    },
  };
  return {
    body,
    raise,
    close,
    isOpen: (id) => current === id,
    front,
    acts,
    outside: ['notify'],
    banner,
    async show(id, hand) {
      if (front() === id) return;
      await acts.unlock(null, null, hand);
      if (pulled) {
        pull(0);
        await hand.wait(340);
      }
      if (current === id) return;
      if (current) await swipeHome(hand);
      await hand.click($(`.and-home [data-app="${id}"]`));
      await hand.wait(520);
    },
    async leave(id, hand) {
      if (front() === id) await swipeHome(hand);
    },
    icon: (id) => (!locked && !current ? homeIcon(id) : null),
    clock: () => $(locked ? '.and-lock-big' : '.and-bar [data-clock]'),
    spot: (line) => (line.do === 'unlock' && locked ? $('.and-finger') : line.do === 'net' ? $('.and-bar-end') : null),
    phase: boot.phase,
    power: () => (boot.phase() === 'on' ? boot.off() : boot.start()),
    net: signs,
    reset() {
      for (const name of [...moves.keys()]) finish(name);
      clearTimeout(hideHeads);
      touch = null;
      swallow = false;
      fresh = true;
      setTimeout(() => (fresh = false));
      if (screen.contains(document.activeElement)) document.activeElement.blur();
      screen.removeAttribute('data-typing');
      board.reset();
      for (const el of all('.and-ripple')) el.remove();
      current = null;
      under = {};
      clearTimeout(joining);
      joining = 0;
      if (world.off) boot.off();
      else boot.on();
      setLock(Boolean(world.lock));
      drawShade(0);
      heads.hidden = edge.hidden = true;
      forget(() => true);
      signs();
      dots();
      tick();
      settle();
    },
    enter() {
      signs();
      dots();
      list();
      tick();
    },
    describe: () => ({
      front: front() ? system.apps[front()].name : locked ? '锁屏' : '主屏幕',
      keyboard: 'typing' in screen.dataset,
      notifications: notes.map(({ app, title, text }) => ({ app: system.apps[appOf(app)]?.name ?? app, title, text })),
    }),
  };
}
