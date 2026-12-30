// 关机、开机：水果电脑、水果手机、绿色机器人手机共用。XP 有自己的（src/os/power.js）。
// 画面每一帧按时间写进行内样式，录下来就是看到的。
/** 一个完整的苹果，没有缺口。水果电脑菜单栏上的也是它 */
export const FRUIT = 'M12.15 8.3C11.5 8.3 10.5 7.5 9.4 7.5C7.9 7.5 6.5 8.4 5.7 9.7C4.2 12.4 5.3 16.3 6.8 18.5C7.5 19.5 8.3 20.7 9.4 20.7C10.5 20.7 10.9 20 12.15 20C13.4 20 13.8 20.7 14.9 20.7C16 20.7 16.8 19.5 17.5 18.5C19 16.3 20.1 12.4 18.6 9.7C17.8 8.4 16.4 7.5 14.9 7.5C13.8 7.5 12.8 8.3 12.15 8.3ZM14.6 6.2C15.2 5.5 15.6 4.5 15.5 3.5C14.6 3.5 13.6 4.1 13 4.8C12.5 5.4 12 6.4 12.1 7.4C13.1 7.4 14.1 6.9 14.6 6.2Z';
const APPLE = `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${FRUIT}"/></svg>`;
const ROBOT = `<svg viewBox="0 0 96 96"><path d="M48 25V13" stroke="#5fd38a" stroke-width="5" stroke-linecap="round"/><circle cx="48" cy="11" r="6" fill="#b6f5cb"/><rect x="14" y="26" width="68" height="54" rx="17" fill="#5fd38a"/><rect x="4" y="43" width="7" height="20" rx="3.5" fill="#5fd38a"/><rect x="85" y="43" width="7" height="20" rx="3.5" fill="#5fd38a"/><g data-eyes><circle cx="35" cy="49" r="6" fill="#08130c"/><circle cx="61" cy="49" r="6" fill="#08130c"/></g><path d="M37 65h22" stroke="#08130c" stroke-width="4" stroke-linecap="round"/></svg>`;
const clamp = (x) => Math.min(1, Math.max(0, x));
/** 进度条不匀速：快一段、卡一下、再走完 */
const crawl = (t) => (t < 0.35 ? t * 1.7 : t < 0.6 ? 0.595 + (t - 0.35) * 0.32 : 0.675 + (t - 0.6) * 0.8125);

/** 黑屏退去要几秒 */
const FADE = 0.35;

/** kind 是 fruit 或 robot；bar 为真时下面有进度条；ready() 在黑屏退去之前调，把后面的画面摆好 */
export function createBoot(host, { kind, bar, seconds = 2, start: begin, ready }) {
  const el = document.createElement('div');
  el.className = 'boot boot-' + kind;
  el.dataset.part = '开机画面';
  el.hidden = true;
  el.innerHTML = `<div class="boot-logo">${kind === 'robot' ? ROBOT : APPLE}</div>${bar ? '<div class="boot-bar"><i></i></div>' : ''}${kind === 'robot' ? '<div class="boot-dots"><i></i><i></i><i></i></div>' : ''}`;
  host.append(el);
  const $ = (selector) => el.querySelector(selector),
    logo = $('.boot-logo');
  let phase = 'on',
    raf = 0;
  function draw(t) {
    logo.style.opacity = clamp((t - 0.25) / 0.35).toFixed(2);
    if (bar) {
      $('.boot-bar').style.opacity = clamp((t - 0.5) / 0.25).toFixed(2);
      $('.boot-bar i').style.width = (crawl(clamp((t - 0.6) / (seconds - 0.8))) * 100).toFixed(1) + '%';
    }
    if (kind === 'robot') {
      const blink = (t > 1 && t < 1.12) || (t > 1.3 && t < 1.42);
      $('[data-eyes]').setAttribute('transform', blink ? 'matrix(1 0 0 0.12 0 43)' : '');
      el.querySelectorAll('.boot-dots i').forEach((dot, i) => (dot.style.opacity = t < 0.6 ? 0 : (0.25 + 0.75 * clamp(Math.sin(t * 5 - i * 0.9))).toFixed(2)));
    }
    el.style.opacity = clamp(1 - (t - seconds) / FADE).toFixed(3);
  }
  function set(next) {
    cancelAnimationFrame(raf);
    phase = next;
    el.hidden = next === 'on';
    draw(0);
  }
  function start() {
    if (phase !== 'off') return;
    set('boot');
    const from = performance.now();
    let shown = false,
      rung = false;
    (function step() {
      raf = requestAnimationFrame(() => {
        const t = (performance.now() - from) / 1000;
        if (!rung && t > 0.2) {
          rung = true;
          begin?.();
        }
        if (!shown && t >= seconds) {
          shown = true;
          ready();
        }
        if (t >= seconds + FADE) return set('on');
        draw(t);
        step();
      });
    })();
  }
  // 黑屏时点一下就是按了电源键
  el.addEventListener('click', start);
  return {
    phase: () => phase,
    off: () => set('off'),
    on: () => set('on'),
    start,
    /** 剧本里的「开机」：按下电源，等到屏幕亮起来 */
    async run(hand) {
      if (phase === 'on') throw Error('已经开着机');
      start();
      while (phase !== 'on') await hand.wait(40);
    },
  };
}
