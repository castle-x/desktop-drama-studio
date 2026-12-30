// 控制中心：从右上角往下拉出来。无线局域网能开关，其余的只是摆着。
import { esc, glyph, make } from './ui.js';

const WIFI = 'M12 18.9 15 15.8a4.3 4.3 0 0 0-6 0zM12 9.9c2.9 0 5.300 1.200 7 3l-2 1.900a6.900 6.900 0 0 0-10 0l-2-1.900c1.700-1.800 4.100-3 7-3zM12 5c4.200 0 7.900 1.700 10.500 4.400l-2 2.100a11.800 11.800 0 0 0-17 0l-2-2.100C4.100 6.700 7.800 5 12 5z';
const svg = (d, line) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="${line ? 'none' : 'currentColor'}" ${line ? 'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"' : ''}><path d="${d}"/></svg>`;
const round = (icon, on, name) => `<button type="button" class="ios-cc-dot${on ? ' ios-on' : ''}" aria-label="${name}">${icon}</button>`;

export function createControl(kit, { opened }) {
  const el = make('ios-control', '<div class="ios-cc"></div>'),
    inner = el.firstElementChild;
  el.dataset.part = '控制中心';
  el.hidden = true;
  let at = 0,
    raf = 0,
    joining = 0;
  function paint() {
    const { net, wifi } = kit.world,
      on = net || Boolean(joining);
    inner.innerHTML = `<div class="ios-cc-box ios-cc-links">${round(svg('M20.500 3.500c-1-1-2.600-.8-3.700.3L13.500 7 5 4.800 3.500 6.300l7 3.700-3.500 3.600-2.800-.4L3 14.400l4 2.600 2.600 4 1.200-1.200-.4-2.800 3.600-3.500 3.700 7 1.500-1.500L17 10.500l3.200-3.300c1.100-1.100 1.300-2.700.3-3.700z'), false, '飞行模式')}
      <button type="button" class="ios-cc-dot ios-cc-wifi${on ? ' ios-on' : ''}" data-part="无线局域网" aria-label="无线局域网">${svg(WIFI)}</button>
      ${round(svg('M4 16v3M9 12.500V19M14 9v10M19 5v14', true), true, '蜂窝数据')}${round(svg('m7 7.500 10 9-5 4.500V3l5 4.500-10 9', true), true, '蓝牙')}
      <p>${on ? (net ? esc(wifi) : '正在连接…') : '无线局域网已关闭'}</p></div>
      <div class="ios-cc-box ios-cc-music"><span>未在播放</span><i>${svg('M19 6v12l-8-6zM11 6v12l-8-6z')}${svg('M7 4.500v15L19.500 12z')}${svg('M5 6v12l8-6zM13 6v12l8-6z')}</i></div>
      <div class="ios-cc-row"><div class="ios-cc-box ios-cc-low">${svg('M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1.500V4M12 20v2.500M1.500 12H4M20 12h2.500M4.600 4.600l1.700 1.700M17.700 17.700l1.700 1.700M4.600 19.400l1.700-1.700M17.700 6.300l1.700-1.700', true)}</div><div class="ios-cc-box ios-cc-low ios-cc-loud">${svg('M4 9.300h2.700l4-3.500c.6-.5 1.300-.2 1.300.6v11.200c0 .8-.7 1.100-1.300.6l-4-3.500H4c-.7 0-1.200-.5-1.200-1.200v-3c0-.7.5-1.200 1.200-1.200z')}</div></div>
      <div class="ios-cc-row ios-cc-tools">${['torch', 'alarm', 'camera', 'recent'].map((name) => `<button type="button" class="ios-cc-box">${glyph(name, 28)}</button>`).join('')}</div>`;
  }
  function draw(v) {
    at = v;
    el.hidden = v === 0;
    el.style.opacity = Math.min(1, v * 1.5).toFixed(3);
    inner.style.transform = `translateY(${((v - 1) * 70).toFixed(1)}px)`;
    opened(v > 0.3);
  }
  function pull(to) {
    cancelAnimationFrame(raf);
    const from = at,
      start = performance.now();
    (function step() {
      raf = requestAnimationFrame(() => {
        const t = Math.min(1, (performance.now() - start) / 300);
        draw(from + (to - from) * (1 - (1 - t) ** 3));
        if (t < 1) step();
      });
    })();
  }
  el.addEventListener('click', (e) => {
    if (e.target.closest('.ios-cc-wifi')) {
      clearTimeout(joining);
      if (kit.world.net || joining) {
        joining = 0;
        kit.online(false);
      } else
        joining = setTimeout(() => {
          joining = 0;
          kit.online(true);
        }, 1200);
      paint();
    } else if (!e.target.closest('.ios-cc-box')) pull(0);
  });
  return {
    el,
    paint,
    pull,
    at: () => at,
    drag(v) {
      cancelAnimationFrame(raf);
      if (!at) paint();
      draw(Math.min(1, Math.max(0, v)));
    },
    wifi: () => el.querySelector('.ios-cc-wifi'),
    reset() {
      cancelAnimationFrame(raf);
      clearTimeout(joining);
      joining = 0;
      draw(0);
    },
  };
}
