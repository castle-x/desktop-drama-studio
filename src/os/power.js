import { updateBootSequence } from './boot.js';

// 开机画面按 1.5 倍放：该有的都有，不让人干等
const PACE = 1.5;

export function mountPower(desk, { closeAll, startup, stopSounds }) {
  const boot = desk.querySelector('#boot'),
    screen = document.createElement('div');
  screen.id = 'power-screen';
  screen.dataset.part = '关机画面';
  screen.hidden = true;
  desk.append(screen);
  const flag = desk.querySelector('#xp-start-btn svg').outerHTML;
  let phase = 'on',
    pending;
  const set = (next) => {
    phase = next;
    desk.dataset.power = phase;
    screen.hidden = phase === 'on' || phase === 'boot';
    boot.hidden = phase !== 'boot';
    for (const child of desk.children) if (child !== screen && child !== boot) child.inert = phase !== 'on';
  };
  function wake() {
    if (phase === 'sleep') return set('on');
    if (phase !== 'off') return;
    set('boot');
    const begin = performance.now();
    let sounded = false;
    function frame() {
      if (phase !== 'boot') return;
      const t = ((performance.now() - begin) / 1000) * PACE;
      updateBootSequence(boot, t);
      if (t >= 4.9 && !sounded) {
        startup();
        sounded = true;
      }
      if (t < 5.4) requestAnimationFrame(frame);
      else set('on');
    }
    frame();
  }
  function off() {
    stopSounds();
    screen.replaceChildren();
    set('off');
  }
  function shutdown(restart) {
    set('closing');
    closeAll();
    stopSounds();
    screen.innerHTML =
      '<div class="xp-end"><div>' +
      flag +
      '<small>Microsoft</small>Windows<sup>xp</sup><p>正在保存您的设置…</p></div></div>';
    pending = setTimeout(() => {
      screen.querySelector('p').textContent = 'Windows 正在关机…';
      pending = setTimeout(() => {
        off();
        if (restart) pending = setTimeout(wake, 500);
      }, 1550);
    }, 1050);
  }
  function prompt() {
    if (phase !== 'on') return;
    desk.querySelector('#start-menu').hidden = true;
    set('confirm');
    screen.innerHTML = `<div class="xp-power" data-part="关闭计算机对话框"><header>关闭计算机${flag}</header>
   <div><button data-power-action="sleep"><i>☾</i>待机(S)</button><button data-power-action="off"><i>⏻</i>关闭(U)</button><button data-power-action="restart"><i>↻</i>重新启动(R)</button></div>
   <footer><button class="xp-btn" data-power-action="cancel">取消</button></footer></div>`;
    screen.querySelector('[data-power-action=off]').focus({ preventScroll: true });
  }
  function action(key) {
    if (phase !== 'confirm') return;
    if (key === 'cancel') {
      screen.replaceChildren();
      set('on');
    }
    if (key === 'sleep') {
      screen.replaceChildren();
      stopSounds();
      set('sleep');
    }
    if (key === 'restart' || key === 'off') shutdown(key === 'restart');
  }
  screen.onclick = (e) => {
    if (phase === 'sleep') return wake();
    action(e.target.closest('button')?.dataset.powerAction);
  };
  desk.addEventListener(
    'contextmenu',
    (e) => {
      if (phase !== 'on') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (desk.closest('[hidden]')) return;
    if (phase === 'sleep') return wake();
    if (phase === 'confirm') {
      const key = { Escape: 'cancel', u: 'off', r: 'restart', s: 'sleep' }[e.key];
      if (key) {
        e.preventDefault();
        action(key);
      }
    }
  });
  desk.querySelector('#xp-turn-off').onclick = prompt;
  set('on');
  return {
    on: () => phase === 'on',
    phase: () => phase,
    off,
    boot: wake,
    toggle: () => (phase === 'on' ? prompt() : wake()),
    // 换场时直接回到开机状态，不演开机动画
    wake() {
      clearTimeout(pending);
      screen.replaceChildren();
      if (phase !== 'on') set('on');
    },
  };
}
