// 绿色机器人手机外壳和自带应用共用的小零件：线条图标、头像、时间写法、页面切换。
const dot = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const solid = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const handset =
  'M4.2 3.6h3.1c.6 0 1.1.4 1.2 1l.6 3c.1.5 0 .9-.4 1.2l-1.8 1.6a14 14 0 0 0 6.7 6.7l1.6-1.8c.3-.4.7-.5 1.2-.4l3 .6c.6.1 1 .6 1 1.2v3.1c0 .7-.5 1.2-1.2 1.2C10.4 21 3 13.6 3 4.8c0-.7.5-1.2 1.2-1.2z';
// 24 × 24，2px 圆头线条。只写 d 的是一条路径，其余是现成的标记
const glyphs = {
  back: 'M20 12H5M11 5.5 4.5 12 11 18.5',
  forward: 'M4 12h15M13 5.5 19.5 12 13 18.5',
  down: 'm6 9.5 6 6 6-6',
  next: 'm9.5 6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  more: dot(12, 5.5) + dot(12, 12) + dot(12, 18.5),
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15.2 15.2 4.8 4.8"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  lens: '<path d="M4 9V7a3 3 0 0 1 3-3h2M15 4h2a3 3 0 0 1 3 3v2M4 15v2a3 3 0 0 0 3 3h5"/><circle cx="12" cy="12" r="3"/>' + dot(18, 18, 1.8),
  emoji: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2a4.2 4.2 0 0 0 7 0"/>' + dot(9.2, 10, 1.3) + dot(14.8, 10, 1.3),
  image: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m5 17 4.5-5 3.2 3.5 2-2.2L19 17.5"/>',
  send: solid('M4.3 19.2 20.2 12.7c.7-.3.7-1.2 0-1.5L4.3 4.8c-.6-.2-1.2.2-1.2.8v4.6l8.2 1.8-8.2 1.8v4.6c0 .6.6 1 1.2.8z'),
  wave: 'M4 10.5v3M8 7.5v9M12 4.5v15M16 7.5v9M20 10.5v3',
  chat: '<path d="M6.5 4.5h11a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8l-4.5 3.8V7.5a3 3 0 0 1 3-3zM8 9h8M8 12.5h5"/>',
  chatPlus: '<path d="M6.5 4.5h11a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8l-4.5 3.8V7.5a3 3 0 0 1 3-3zM12 7.5v6M9 10.5h6"/>',
  bubbles: solid('M9.5 4C5.4 4 2 6.8 2 10.2c0 2 1.2 3.7 2.9 4.8l-.6 2.2 2.5-1.3c.7.2 1.5.3 2.2.3 0-4 3.4-6.7 7.5-6.7C16 6.3 13 4 9.5 4z') + solid('M16 10.6c-3.3 0-6 2.2-6 4.9s2.7 4.9 6 4.9c.6 0 1.2-.1 1.8-.2l2.1 1.1-.5-1.8c1.6-.9 2.6-2.3 2.6-4 0-2.7-2.7-4.9-6-4.9z'),
  call: solid(handset),
  callLine: `<path d="${handset}"/>`,
  callEnd: `<g transform="rotate(135 12 12)">${solid(handset)}</g>`,
  callIn: 'M18 6 7 17M7 9v8h8',
  callOut: 'M6 18 17 7M9 7h8v8',
  callMiss: 'M4 8l8 7 8-8M20 12V7h-5',
  keypad: [5.5, 12, 18.5].flatMap((y) => [5.5, 12, 18.5].map((x) => dot(x, y, 1.9))).join(''),
  mute: '<path d="M15 11V6.5a3 3 0 0 0-5.7-1.3M9 9.5v2a3 3 0 0 0 4.5 2.6M5.5 11.5a6.5 6.5 0 0 0 10.3 5.3M18.5 11.5c0 .9-.2 1.7-.5 2.5M12 18v3M4 4l16 16"/>',
  speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M17.8 5.8a8.2 8.2 0 0 1 0 12.4"/>',
  history: '<path d="M4.5 8.5A8.5 8.5 0 1 1 3.5 12M4 4v4.5h4.5M12 7.5V12l3 2"/>',
  person: solid('M12 4a4.2 4.2 0 1 0 0 8.4A4.2 4.2 0 0 0 12 4zM12 14.2c-4.2 0-7.8 2.1-7.8 4.6 0 .8.6 1.2 1.3 1.2h13c.7 0 1.3-.4 1.3-1.2 0-2.5-3.6-4.6-7.8-4.6z'),
  home: 'M4.5 10.5 12 4.5l7.5 6V18a1.5 1.5 0 0 1-1.5 1.5h-3.5V14h-5v5.5H6A1.5 1.5 0 0 1 4.5 18z',
  tune: `<path d="M4 7.5h7M17 7.5h3M4 16.5h3M13 16.5h7"/><circle cx="14" cy="7.5" r="2.5"/><circle cx="10" cy="16.5" r="2.5"/>`,
  star: 'm12 4.5 2.3 4.8 5.2.7-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 10l5.2-.7z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  grid: '<rect x="4.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.5"/>',
  folder: solid('M4.5 5h4.7c.5 0 1 .2 1.4.6L12 7h7.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5z'),
  download: 'M12 4v10.5M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  video: '<rect x="3.5" y="5" width="17" height="14" rx="3"/>' + solid('M10 9v6l5-3z'),
  audio: '<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.7" cy="17.5" r="2.3"/><circle cx="16.7" cy="15.5" r="2.3"/>',
  doc: 'M7 3.5h6.5L18.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5zM13 4v5h5M9 13h6M9 16.5h4',
  apps: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  phone: '<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M10.5 18h3"/>',
  share: '<circle cx="17" cy="6" r="2.5"/><circle cx="7" cy="12" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="m9.2 10.8 5.6-3.5M9.2 13.2l5.6 3.5"/>',
  trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.5h5.4a1.5 1.5 0 0 0 1.5-1.5L17 7',
  pin: 'M9 4h6M10 4v6l-3 3.5h10L14 10V4M12 13.5V20',
  palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 1.9-.9 1.9-1.8 0-1.3-1-1.5-1-2.6 0-.9.7-1.6 1.7-1.6h2.2a3.7 3.7 0 0 0 3.7-3.7C20.5 6.7 16.7 3.5 12 3.5z"/>' + dot(8, 11, 1.3) + dot(11, 7.7, 1.3) + dot(15.5, 8.5, 1.3),
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  undo: 'M8.5 5 4.5 9l4 4M4.5 9H14a5 5 0 0 1 0 10H9',
  shift: 'M12 4.5 4.5 12H8.5v6.5h7V12h4z',
  backspace: 'M8.5 5.5H19A1.5 1.5 0 0 1 20.5 7v10a1.5 1.5 0 0 1-1.5 1.5H8.5L3 12zM11 9.5l5 5M16 9.5l-5 5',
  enter: 'M19.5 6v5a3 3 0 0 1-3 3H5M9 9.5 4.5 14 9 18.5',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.3 3.8 5.2 3.8 8.5s-1.3 6.2-3.8 8.5c-2.5-2.3-3.8-5.2-3.8-8.5s1.3-6.2 3.8-8.5z"/>',
  clipboard: 'M9 5H6.5A1.5 1.5 0 0 0 5 6.5v12A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-12A1.5 1.5 0 0 0 17.5 5H15M9 3.5h6v3H9z',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M10.2 3.5h3.6l.5 2.6 1.9 1.1 2.5-.9 1.8 3.1-2 1.7v1.8l2 1.7-1.8 3.1-2.5-.9-1.9 1.1-.5 2.6h-3.6l-.5-2.6-1.9-1.1-2.5.9-1.8-3.1 2-1.7v-1.8l-2-1.7 1.8-3.1 2.5.9 1.9-1.1z"/>',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5M4.5 16.5h15M10 19.8a2.2 2.2 0 0 0 4 0',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  sun: '<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"/>',
  moon: solid('M20 14.2A8.3 8.3 0 0 1 9.8 4c.2-.6-.4-1.1-1-.8a9.3 9.3 0 1 0 12 12c.3-.6-.2-1.2-.8-1z'),
  bluetooth: 'm7 7.5 10 9-5 4.5V3l5 4.5-10 9',
  torch: 'M8 3.5h8v3.2l-2 2.8V19a1.5 1.5 0 0 1-1.5 1.5h-1A1.5 1.5 0 0 1 10 19V9.5L8 6.7zM12 12.5V14',
  dnd: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>',
  camera: '<path d="M8.5 6 10 4h4l1.5 2H18a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-8A2.5 2.5 0 0 1 6 6z"/><circle cx="12" cy="12.5" r="3.5"/>',
  finger: 'M6.5 6.2a8.5 8.5 0 0 1 11 0M4.5 10.5a8.3 8.3 0 0 1 15 0M6 17.5c.8-1.7 1-3 1-4.7a5 5 0 0 1 10 0c0 1.5-.1 2.7-.4 4M9 19.8c1-2 1.5-4 1.5-7a1.5 1.5 0 0 1 3 0c0 2.9-.4 5.2-1.3 7.7M16 19.5l-.4 1',
  wifi: solid('M12 4.5C7.8 4.5 4 6 1.2 8.5c-.4.3-.4.8-.1 1.2l10.1 11c.4.5 1.2.5 1.6 0l10.1-11c.3-.4.3-.9-.1-1.2C20 6 16.2 4.5 12 4.5z'),
  signal: solid('M20.3 3.3 3.2 20.4c-.6.6-.2 1.6.7 1.6H20.5c.8 0 1.5-.7 1.5-1.5V4c0-.9-1.1-1.3-1.7-.7z'),
  noSignal: '<path d="M20.5 4.5v8M20.5 4.5 4.5 20.5h8"/><path d="m16 16 5 5M21 16l-5 5"/>',
};
export const glyph = (name, cls = '') =>
  `<svg class="and-g ${cls}" viewBox="0 0 24 24">${glyphs[name][0] === '<' ? glyphs[name] : `<path d="${glyphs[name]}"/>`}</svg>`;
export const esc = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const node = (html) => {
  const box = document.createElement('template');
  box.innerHTML = html.trim();
  return box.content.firstElementChild;
};
export const asset = (path) => new URL('../../../' + path, import.meta.url).href;
export const iconButton = (name, label, act = '') =>
  `<button class="and-icon and-tap" aria-label="${label}"${act && ` data-act="${act}"`}>${glyph(name)}</button>`;

const tones = [
  ['#d3e3fd', '#0b57a4'],
  ['#fadcc8', '#8a4112'],
  ['#c9ebd0', '#1a6a3a'],
  ['#ecdcff', '#6a3ea1'],
  ['#ffd9e2', '#97305a'],
  ['#c5ebee', '#0c6370'],
];
/** 头像：有图用图，没有就是固定底色加名字的最后一个字 */
export function avatar(person, cls = '') {
  if (person.avatar) return `<img class="and-avatar ${cls}" src="${esc(person.avatar)}" alt="">`;
  const [back, ink] = tones[[...person.id].reduce((sum, c) => sum * 7 + c.codePointAt(0), 5) % tones.length];
  return `<span class="and-avatar ${cls}" style="background:${back};color:${ink}">${esc([...person.name].at(-1)) || glyph('person')}</span>`;
}

const day = (text) => Date.parse(text.slice(0, 10) + 'T00:00Z') / 864e5;
const weekday = (text) => '周' + '日一二三四五六'[new Date(text.slice(0, 10) + 'T00:00Z').getUTCDay()];
export const clock = (time) => time.slice(11, 16);
export const date = (time) => `${+time.slice(5, 7)}月${+time.slice(8, 10)}日`;
export const fullDate = (time) => `${date(time)} ${weekday(time)}`;
/** 列表里的时间：今天写几点，近几天写星期，再早写日期。剧本给的随便什么写法原样显示 */
export function when(time, now) {
  if (!/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(time)) return time;
  const gap = day(now) - day(time);
  return gap <= 0 ? clock(time) : gap === 1 ? '昨天' : gap < 7 ? weekday(time) : date(time);
}

export const calm = 'cubic-bezier(.2, 0, 0, 1)';
/** 应用里从一页到另一页：新的一页滑进来，旧的退开 */
export function turn(from, to, back) {
  if (from === to) return;
  for (const view of [from, to]) for (const move of view.getAnimations()) move.cancel();
  if (from.contains(document.activeElement)) document.activeElement.blur();
  const seen = from.offsetWidth > 0,
    x = back ? -72 : 72;
  to.hidden = false;
  if (!seen) return void (from.hidden = true);
  const timing = { duration: 340, easing: calm };
  to.animate([{ transform: `translateX(${x}px)`, opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], timing);
  from.animate([{ transform: 'none', opacity: 1 }, { opacity: 0, offset: 0.4 }, { transform: `translateX(${-x}px)`, opacity: 0 }], timing).onfinish = () => {
    from.hidden = true;
  };
}
/** 只留一页，不演切换。回到一场的开头用 */
export function only(views, view) {
  for (const one of views) {
    for (const move of one.getAnimations()) move.cancel();
    one.hidden = one !== view;
  }
}
/** 目标在列表的看不见处时，用手把列表滑过去 */
export async function reveal(el, hand) {
  const list = el.closest('.and-scroll');
  for (let i = 0; list && i < 12; i++) {
    const a = el.getBoundingClientRect(),
      b = list.getBoundingClientRect(),
      far = a.bottom > b.bottom - 40 ? a.bottom - b.bottom + 90 : a.top < b.top ? a.top - b.top - 60 : 0;
    if (!far) return;
    const x = b.left + b.width / 2,
      y = b.top + b.height / 2,
      step = Math.max(-b.height * 0.4, Math.min(b.height * 0.4, far));
    await hand.drag([x, y + step / 2], [x, y - step / 2], 300);
    await hand.wait(160);
  }
}
