// 窗口：打开、关闭、最小化、放大、拖动、谁在最前。内容由应用自己画。
import { make } from './ui.js';

export const BAR = 30; // 菜单栏高
export const DOCK = 74; // 程序坞连同下边距
const HOLD = 'button,input,textarea,a,.mac-place'; // 点在这些上面不拖窗口
const OPEN = { duration: 340, easing: 'cubic-bezier(.2,.85,.25,1)' };

/** from(id) 给出窗口从哪里长出来（程序坞图标或文件图标），changed() 在前后次序变化时调用 */
export function createWindows(layer, { from, changed }) {
  const all = new Map();
  let stack = [],
    idle = false, // 点了桌面：窗口还开着，只是都不在用
    W = 1280,
    H = 720;

  /** 建一个窗口，先藏着。look: { w, h, r 圆角, at: [左, 上] 红绿灯位置, dx, dy 离正中多远, part 批注时叫什么, bare 不要红绿灯 } */
  function add(id, look) {
    const el = make(
      `<section class="mac-win" data-win="${id}" data-part="${look.part}" hidden><div class="mac-body"></div>${
        look.bare
          ? ''
          : `<div class="mac-lights"><button data-act="close" aria-label="关闭"><svg viewBox="0 0 14 14"><path d="M4.500 4.500L9.500 9.500M9.500 4.500L4.500 9.500"/></svg></button><button data-act="min" aria-label="最小化"><svg viewBox="0 0 14 14"><path d="M3.700 7H10.300"/></svg></button><button data-act="zoom" aria-label="缩放"><svg viewBox="0 0 14 14"><path class="mac-solid" d="M4 5.800V10H8.200ZM5.800 4H10V8.200Z"/></svg></button></div>`
      }</section>`,
    );
    const [x, y] = look.at ?? [0, 0];
    el.style.cssText = `--r:${look.r}px;--lx:${x}px;--ly:${y}px`;
    const win = { id, el, look, body: el.firstElementChild, open: false, min: false, zoomed: false };
    all.set(id, win);
    layer.append(el);
    el.addEventListener('pointerdown', () => raise(id), true);
    el.addEventListener('click', (e) => {
      const act = e.target.closest('.mac-lights button')?.dataset.act;
      if (act) ({ close, min: minimize, zoom })[act](id);
    });
    el.addEventListener('pointerdown', (e) => {
      if (e.button || !e.target.closest('[data-drag]') || e.target.closest(HOLD)) return;
      drag(win, e);
    });
    el.addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-drag]') && !e.target.closest(HOLD)) zoom(id);
    });
    return win;
  }
  function drag(win, start) {
    const x = win.el.offsetLeft - start.clientX,
      y = win.el.offsetTop - start.clientY,
      done = new AbortController();
    document.addEventListener(
      'pointermove',
      (e) => {
        win.zoomed = false;
        put(win, e.clientX + x, e.clientY + y);
      },
      done,
    );
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => done.abort(), done);
  }
  /** 放到 (x, y)，整个窗口都留在画面里 */
  function put({ el }, x, y, w = el.offsetWidth, h = el.offsetHeight) {
    el.style.width = Math.min(w, W) + 'px';
    el.style.height = Math.min(h, H - BAR) + 'px';
    el.style.left = Math.round(Math.max(0, Math.min(x, W - w))) + 'px';
    el.style.top = Math.round(Math.max(BAR, Math.min(y, H - h))) + 'px';
  }
  function home(win) {
    const { dx = 0, dy = 0 } = win.look,
      w = Math.min(win.look.w, W - 40),
      h = Math.min(win.look.h, H - BAR - DOCK - 8);
    put(win, (W - w) / 2 + dx, BAR + (H - BAR - DOCK - h) / 2 + dy, w, h);
  }
  const fill = (win) => put(win, 8, BAR + 4, W - 16, H - BAR - DOCK - 8);

  function order() {
    const front = top();
    for (const win of all.values()) win.el.classList.toggle('mac-front', win === front);
    stack.forEach((win, i) => (win.el.style.zIndex = i + 1));
    changed();
  }
  const top = () => (idle ? undefined : stack.findLast((win) => !win.min));
  /** 从源头的小图标长到窗口的位置，倒过来放就是吸回去 */
  function grow(win, how) {
    const source = from(win.id)?.getBoundingClientRect(),
      { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = win.el;
    const small = source
      ? `translate(${source.left + source.width / 2 - x - w / 2}px,${source.top + source.height / 2 - y - h / 2}px) scale(${source.width / w},${source.height / h})`
      : 'scale(.9)';
    return win.el.animate(
      [
        { transform: small, opacity: 0 },
        { opacity: 1, offset: 0.35 },
        { transform: 'none', opacity: 1 },
      ],
      { ...OPEN, ...how },
    );
  }
  function raise(id) {
    const win = all.get(id),
      fresh = !win.open;
    if (!fresh && !win.min && top() === win) return;
    stack = [...stack.filter((w) => w !== win), win];
    idle = false;
    if (fresh || win.min) {
      for (const anim of win.el.getAnimations()) anim.cancel();
      win.el.hidden = false;
      if (fresh) home(win);
      win.open = true;
      win.min = false;
      grow(win);
    }
    order();
  }
  /** 播完收起的动画再藏起来。中途又打开时动画会被取消，就不藏了 */
  function leave(win, anim) {
    anim.onfinish = () => {
      win.el.hidden = true;
      anim.cancel();
    };
    order();
  }
  function close(id) {
    const win = all.get(id);
    if (!win.open) return;
    win.open = win.min = win.zoomed = false;
    stack = stack.filter((w) => w !== win);
    leave(win, win.el.animate([{}, { transform: 'scale(.97)', opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' }));
  }
  function minimize(id) {
    const win = all.get(id);
    win.min = true;
    leave(win, grow(win, { direction: 'reverse', duration: 380, easing: 'ease-in-out', fill: 'forwards' }));
  }
  function zoom(id) {
    const win = all.get(id),
      { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = win.el;
    if (win.zoomed) put(win, ...win.before);
    else {
      win.before = [x, y, w, h];
      fill(win);
    }
    win.zoomed = !win.zoomed;
    const { left, top, width, height } = win.el.style;
    win.el.animate([{ left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }, { left, top, width, height }], { duration: 280, easing: OPEN.easing });
  }

  return {
    add,
    raise,
    close,
    minimize,
    top: () => top()?.id ?? null,
    get: (id) => all.get(id),
    isOpen: (id) => all.get(id)?.open ?? false,
    open: () => stack.map((win) => win.id),
    blur() {
      idle = true;
      order();
    },
    reset() {
      stack = [];
      idle = false;
      for (const win of all.values()) {
        for (const anim of win.el.getAnimations()) anim.cancel();
        Object.assign(win, { open: false, min: false, zoomed: false });
        win.el.hidden = true;
      }
      order();
    },
    size(w, h) {
      [W, H] = [w, h];
      for (const win of stack) win.zoomed ? fill(win) : put(win, win.el.offsetLeft, win.el.offsetTop);
    },
  };
}
