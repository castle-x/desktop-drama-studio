// 手：把一个动作变成一串真的指针和键盘事件。手动、照剧本、AI 看起来像同一个人在用。
export class Stopped extends Error {}
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const frame = () => new Promise((done) => requestAnimationFrame(done));
export const shown = (el) => Boolean(el && el.offsetWidth > 0);
export const box = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
export const center = (el) => {
  const b = box(el);
  return [Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2)];
};

/** cursor 是画出来的指针；held() 为真时（录制暂停）停在原地 */
export function createHand(root, cursor, held, touch) {
  let at = [0, 0],
    over = new Set(),
    token = 0;
  const fire = (el, type, more = {}) =>
    el.dispatchEvent(
      new (type.startsWith('pointer') ? PointerEvent : type === 'wheel' ? WheelEvent : MouseEvent)(type, {
        bubbles: true,
        cancelable: true,
        clientX: at[0],
        clientY: at[1],
        view: window,
        ...(type.startsWith('pointer') && { pointerType: touch ? 'touch' : 'mouse', pointerId: 1, isPrimary: true }),
        ...more,
      }),
    );
  function put(point, tell) {
    at = point;
    cursor.style.transform = `translate(${at[0]}px,${at[1]}px)`;
    if (!tell) return;
    const el = document.elementFromPoint(at[0], at[1]);
    if (!el || !root.contains(el)) return;
    const chain = new Set();
    for (let n = el; n && n !== root; n = n.parentElement) chain.add(n);
    const moved = !over.has(el) || chain.size !== over.size;
    over = touch ? new Set() : chain;
    if (moved) fire(el, 'pointerover');
    fire(el, 'pointermove', { buttons: 'down' in cursor.dataset ? 1 : 0 });
  }
  /** 演一句用的一只手。停下或开始下一句时，上一只手的每一步都会作废 */
  function take() {
    const mine = ++token;
    const alive = () => {
      if (mine !== token) throw new Stopped();
    };
    async function wait(ms) {
      const end = performance.now() + ms;
      while (performance.now() < end) {
        await frame();
        alive();
        while (held()) {
          await frame();
          alive();
        }
      }
    }
    /** 走到一个点或一个元素的中间。each 在每走一步以后叫一次，pace 是快慢怎么变 */
    async function walk(to, ms, each, pace = ease) {
      if (!Array.isArray(to)) to = center(to);
      const from = at,
        far = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (far < 2) return;
      ms ??= 260 + far * 0.62;
      const bow = 'down' in cursor.dataset ? 0 : Math.min(46, far * 0.09),
        start = performance.now();
      for (;;) {
        const t = Math.min(1, (performance.now() - start) / ms),
          k = pace(t),
          lift = Math.sin(Math.PI * k) * bow;
        put([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k - lift], true);
        each?.();
        if (t === 1) return;
        await frame();
        alive();
      }
    }
    /** 在原地按下、松开。el 是收到事件的元素 */
    async function press(el, twice, hold = 60) {
      for (let n = 1; n <= (twice ? 2 : 1); n++) {
        cursor.dataset.down = '';
        fire(el, 'pointerdown', { buttons: 1 });
        fire(el, 'mousedown', { detail: n });
        await wait(hold);
        fire(el, 'pointerup');
        fire(el, 'mouseup');
        fire(el, 'click', { detail: n });
        delete cursor.dataset.down;
        if (twice && n === 1) await wait(70);
      }
      if (twice) fire(el, 'dblclick', { detail: 2 });
    }
    async function click(el, twice) {
      await walk(el);
      await wait(110);
      await press(el, twice);
    }
    /** 在一个点或元素上按右键 */
    async function menu(to) {
      await walk(to);
      await wait(110);
      const el = document.elementFromPoint(at[0], at[1]) ?? root;
      for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'contextmenu']) {
        if (type === 'pointerup') await wait(60);
        fire(el, type, { button: 2, ...(/down$/.test(type) && { buttons: 2 }) });
      }
    }
    /** 从 from 按住拖到 to，手机上的滑动也用它。事件发给起点下面的元素 */
    async function drag(from, to, ms = 340) {
      await walk(from);
      const el = document.elementFromPoint(at[0], at[1]) ?? root;
      cursor.dataset.down = '';
      fire(el, 'pointerdown', { buttons: 1 });
      await wait(50);
      await walk(to, ms);
      fire(el, 'pointerup');
      delete cursor.dataset.down;
    }
    /** 指针停在 el 上拨一下滚轮，by 是滚多少像素，负数往回滚。一下是一段平滑的滚动，pace 是快慢怎么变 */
    async function wheel(el, by, ms = 340, pace = ease) {
      if (!over.has(el)) await walk(el);
      const from = el.scrollTop,
        start = performance.now();
      for (let t = 0, told = 0; t < 1; ) {
        await frame();
        alive();
        t = Math.min(1, (performance.now() - start) / ms);
        const gone = by * pace(t);
        el.scrollTop = from + gone;
        fire(document.elementFromPoint(at[0], at[1]) ?? el, 'wheel', { deltaY: gone - told });
        told = gone;
        // 指针没动，下面的东西换了
        put(at, true);
      }
    }
    /** 横着的滑块上，某个值在屏幕的哪里 */
    const notch = (el, value) => {
      const b = box(el);
      return [b.x + (b.w * (value - el.min)) / (el.max - el.min), b.y + b.h / 2];
    };
    /** 按住横着的滑块（input type=range）拖到 value。按下以后 60 毫秒开始动 */
    async function slide(el, value, ms = 700) {
      await walk(notch(el, el.value));
      const b = box(el),
        [low, high] = [+el.value, value].sort((x, y) => x - y);
      cursor.dataset.down = '';
      fire(el, 'pointerdown', { buttons: 1 });
      fire(el, 'mousedown', { detail: 1 });
      await wait(60);
      const move = () => {
        el.value = Math.min(high, Math.max(low, +el.min + ((at[0] - b.x) / b.w) * (el.max - el.min)));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      // 一上来就动，到头慢慢停
      await walk(notch(el, value), ms, move, (t) => 1 - (1 - t) ** 2);
      await wait(90);
      fire(el, 'pointerup');
      fire(el, 'mouseup');
      delete cursor.dataset.down;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    /** 往 input 或 textarea 里打字。固定的快慢变化，不用随机数：同一句每次打出来都一样。pace 也可以是函数，按打了几成给快慢 */
    async function type(el, text, pace = 1) {
      el.focus({ preventScroll: true });
      const chars = [...text];
      let owed = 0; // 比一帧还短的停顿攒起来，多等的下次少等，不然每个字都要多等一帧
      for (const [i, char] of chars.entries()) {
        const code = char === ' ' ? 'Space' : 'KeyA';
        el.dispatchEvent(new KeyboardEvent('keydown', { key: char, code, bubbles: true }));
        el.value += char;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        owed += [70, 105, 60, 88, 132, 74][i % 6] * (typeof pace === 'function' ? pace(i / chars.length) : pace);
        if (owed < 16) continue;
        const from = performance.now();
        await wait(owed);
        owed = Math.max(-16, owed - (performance.now() - from));
      }
    }
    const enter = (el) =>
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }),
      );
    /** 指针直接到一个点。开机时屏幕上没有指针，放到画面外面 */
    const jump = (point) => put(point, true);
    return { wait, walk, press, click, menu, drag, wheel, notch, slide, type, enter, jump };
  }
  return {
    take,
    put,
    at: () => at,
    over: () => over,
    home(point) {
      over = new Set();
      put(point);
    },
    stop() {
      token++;
      delete cursor.dataset.down;
    },
  };
}
