// 屏幕录像砖家：2008 年录屏用的软件。只是样子，不录真的屏幕，停下来就在假的 C 盘「我的文档」里多一个文件。
import { now, world } from '../world.js';
import { titleBar } from './console.js';
import { escape } from './show.js';

export const captureIcon = new URL('../../assets/windows/capture.svg', import.meta.url).href;
const picture = `<img src="${captureIcon}" width="16" height="16"/>`;
const FORMATS = ['EXE', 'AVI', 'WMV'];
const chk = (text, on = true) => `<span class="cap-check"><span class="xp-chk">${on ? '✓' : ''}</span>${text}</span>`;

/** tray 是托盘里的小图标；edge 是录的时候屏幕四周那圈红线，bar 是能暂停和停止的悬浮工具栏；hide、show 收起和放回窗口；kept() 录好了，文件夹要跟着变 */
export function mountCapture(el, tray, edge, bar, disk, { hide, show, kept, folder }) {
  let from = null, // 这一段从什么时候开始录，null 是没在录
    before = 0, // 暂停之前已经录了多少毫秒
    paused = false,
    ticking,
    format,
    made;
  const taken = () => disk.get(disk.docs()) ?? {};
  /** 录像1、录像2……数到还没有的那个 */
  function fresh() {
    for (let n = 1; ; n++) if (!Object.keys(taken()).some((name) => name.replace(/\.[^.]+$/, '') === '录像' + n)) return '录像' + n;
  }
  function render(name = fresh()) {
    el.innerHTML = `${titleBar(picture, '屏幕录像砖家 V7')}
      <div class="exp-menubar"><div class="exp-menus"><span>文件(F)</span><span>录制(R)</span><span>转换工具(C)</span><span>编辑工具(E)</span><span>帮助(H)</span></div></div>
      <div class="cap-tools">
        <button type="button" class="cap-start" title="开始录制 (F2)"><i></i>开始录制</button>
        <button type="button" disabled><i></i>暂停</button>
        <button type="button" class="cap-stop" disabled><i></i>停止</button>
        <button type="button" class="cap-folder"><i></i>打开文件夹</button>
      </div>
      <div class="cap-body"><div class="cap-tabs"><span class="on">基本设置</span><span>录制目标</span><span>声音</span><span>快捷键</span></div>
      <div class="cap-page">
        <div class="save-row"><label>文件名：</label><input class="save-field" value="${escape(name)}" aria-label="文件名" spellcheck="false"></div>
        <div class="save-row"><label>保存到：</label><div class="save-field">${escape(disk.docs().join('\\'))}</div></div>
        <div class="cap-row">${chk('同时录制声音')}${chk('同时录制光标')}<span>录制频率：<b>15</b> 帧/秒</span></div>
        <div class="cap-row"><span>生成格式：</span>${FORMATS.map((one) => `<button type="button" class="cap-radio" data-format="${one}" aria-pressed="${one === format}"><i></i>${one}</button>`).join('')}</div>
        <p>F2 开始或停止，F3 暂停或继续</p>
      </div>
      <div class="cap-list"><div class="cap-head"><span>录像文件</span><span>大小</span><span>录制时间</span></div>
        ${made.map((one, i) => `<div class="cap-file${i ? '' : ' selected'}"><span>${picture}${escape(one.name)}</span><span>${one.size}</span><span>${one.at}</span></div>`).join('')}
      </div></div>
      <div class="exp-statusbar"><span>${made.length ? `已保存 ${escape(made[0].name)}` : '就绪'}</span></div>`;
    el.querySelector('.cap-start').onclick = start;
    el.querySelector('.cap-folder').onclick = folder;
    for (const one of el.querySelectorAll('[data-format]'))
      one.onclick = () => {
        format = one.dataset.format;
        for (const other of el.querySelectorAll('[data-format]')) other.setAttribute('aria-pressed', other === one);
      };
  }
  function start() {
    if (from !== null) return;
    const field = el.querySelector('input');
    if (!field.value.trim() || /[\\/:*?"<>|]/.test(field.value)) return field.select();
    from = performance.now();
    tray.hidden = edge.hidden = bar.hidden = false;
    mark();
    tick();
    ticking = setInterval(tick, 250);
    hide();
  }
  const length = () => before + (paused ? 0 : performance.now() - from);
  function tick() {
    const sec = Math.floor(length() / 1000);
    bar.querySelector('time').textContent = [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':');
    const off = !paused && Math.floor(length() / 500) % 2 === 1;
    for (const one of [tray, bar]) one.classList.toggle('off', off);
  }
  /** 暂停和正在录，工具栏和红线的样子不一样 */
  function mark() {
    for (const one of [bar, edge]) one.classList.toggle('paused', paused);
    bar.querySelector('b').textContent = paused ? '已暂停' : '正在录制';
    const button = bar.querySelector('[data-capture=pause]');
    button.querySelector('span').textContent = paused ? '继续' : '暂停';
    button.title = (paused ? '继续' : '暂停') + '录制 (F3)';
  }
  function pause(on = !paused) {
    if (from === null || on === paused) return;
    if (on) before = length();
    else from = performance.now();
    paused = on;
    mark();
    tick();
  }
  function stop() {
    if (from === null) return;
    const name = `${el.querySelector('input').value.trim()}.${format.toLowerCase()}`,
      sec = length() / 1000;
    quiet();
    // 没写多大，就按录了多久算
    world.sizes = { [name]: `${Math.max(0.1, sec * 0.12).toFixed(1)} MB`, ...world.sizes };
    disk.put([...disk.docs(), name], '');
    made = [{ name, size: world.sizes[name], at: now().slice(11, 16) }, ...made.filter((one) => one.name !== name)];
    render();
    show();
    kept();
  }
  /** 不录了，托盘里的小图标收起来 */
  function quiet() {
    from = null;
    before = 0;
    paused = false;
    clearInterval(ticking);
    tray.hidden = edge.hidden = bar.hidden = true;
    tray.classList.remove('off');
  }
  function reset() {
    quiet();
    bar.removeAttribute('style');
    format = 'WMV';
    made = [];
    render();
  }
  tray.onclick = stop;
  bar.innerHTML = `<i></i><b></b><time></time><button type="button" data-capture="pause"><i></i><span></span></button><button type="button" data-capture="stop" title="停止录制 (F2)"><i></i><span>停止</span></button>`;
  bar.querySelector('[data-capture=pause]').onclick = () => pause();
  bar.querySelector('[data-capture=stop]').onclick = stop;
  // 挡住东西时能拖开
  bar.onpointerdown = (e) => {
    if (e.target.closest('button')) return;
    const scale = bar.getBoundingClientRect().width / bar.offsetWidth,
      at = [bar.offsetLeft - e.clientX / scale, bar.offsetTop - e.clientY / scale],
      room = bar.offsetParent;
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove = (m) =>
      Object.assign(bar.style, {
        left: Math.max(0, Math.min(room.clientWidth - bar.offsetWidth, at[0] + m.clientX / scale)) + 'px',
        top: Math.max(0, Math.min(room.clientHeight - bar.offsetHeight, at[1] + m.clientY / scale)) + 'px',
        right: 'auto',
        margin: 0,
      });
    bar.onpointerup = () => (bar.onpointermove = null);
  };
  reset();
  return { reset, start, pause, stop, paused: () => paused, on: () => from !== null };
}
