// 水果手机外壳和自带应用共用的小件：图形、头像、时间写法、页面推进。
export const asset = (name) => new URL(`../../../assets/ios/${name}`, import.meta.url).href;
export const esc = (text = '') => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export function make(cls, html = '', tag = 'div') {
  const el = document.createElement(tag);
  el.className = cls;
  el.innerHTML = html;
  return el;
}

/** 弹簧曲线。damping 越小越弹，配合 duration 用 */
const spring = (damping, turns = 7.5) =>
  `linear(${Array.from({ length: 31 }, (_, i) => {
    const t = i / 30,
      w = Math.sqrt(1 - damping * damping) * turns;
    if (i === 30) return 1;
    return (1 - Math.exp(-damping * turns * t) * (Math.cos(w * t) + ((damping * turns) / w) * Math.sin(w * t))).toFixed(4);
  })})`;
export const SMOOTH = spring(0.97),
  BOUNCE = spring(0.8);

const stroke = (d, width = 2) => `<path fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`,
  solid = (d) => `<path fill="currentColor" fill-rule="evenodd" d="${d}"/>`;
const HANDSET =
  'M8.5 4.7C8 3.9 7.1 3.8 6.4 4.3l-1 .8C4.2 6 3.9 7.3 4.4 9c.7 2.1 2.2 4.4 4.1 6.3 1.9 1.9 4.2 3.4 6.4 4.2 1.7.5 3 .2 4-1l.7-1c.6-.7.4-1.6-.3-2.2l-2.9-2c-.7-.5-1.5-.4-2 .2l-.9.8c-.3.3-.7.4-1.1.2-.9-.5-1.7-1.2-2.6-2-.8-.9-1.5-1.7-2-2.6-.2-.4-.2-.8.1-1.1l.9-.9c.6-.6.7-1.3.2-2z';
const GLYPHS = {
  back: stroke('M14.5 5 7.5 12l7 7', 2.3),
  next: stroke('m9.5 5.5 6.5 6.5-6.5 6.5', 2.4),
  down: stroke('m6 9.5 6 5.5 6-5.5'),
  close: stroke('M6 6l12 12M18 6 6 18', 2.2),
  check: stroke('m5 12.8 4.7 5L19 6.5', 2.5),
  plus: stroke('M12 4.5v15M4.5 12h15', 2.1),
  up: stroke('M12 19.5V5M6 10.8 12 4.8l6 6', 2.7),
  compose: stroke('M12.5 5H7.2C5.4 5 4.2 6.2 4.2 8v8.8c0 1.8 1.2 3 3 3H16c1.8 0 3-1.2 3-3v-5.3', 1.8) + stroke('m10.2 13.9.6-2.5 8.2-8.2c.5-.5 1.3-.5 1.8 0s.5 1.3 0 1.8l-8.2 8.2z', 1.6),
  search: stroke('M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.3 15.3 20 20', 2),
  mic: solid('M12 3a3.2 3.2 0 0 0-3.2 3.2v5.3a3.2 3.2 0 0 0 6.4 0V6.2A3.2 3.2 0 0 0 12 3z') + stroke('M6 10.8v.9a6 6 0 0 0 12 0v-.9M12 17.8V21M9 21h6', 1.6),
  mute: solid('M12 3a3.2 3.2 0 0 0-3.2 3.2v5.3a3.2 3.2 0 0 0 6.4 0V6.2A3.2 3.2 0 0 0 12 3z') + stroke('M6 10.8v.9a6 6 0 0 0 12 0v-.9M12 17.8V21M9 21h6M4.5 3.5l15 17', 1.6),
  filter: stroke('M4.5 7.5h15M7.5 12h9M10.3 16.5h3.4', 2),
  more: solid('M5 10.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zm7 0a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zm7 0a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z'),
  reload: stroke('M19 12a7 7 0 1 1-2.3-5.2M17 2.9v4.2h-4.2', 1.9),
  share: stroke('M8.5 9.5H7.3c-1.2 0-2 .8-2 2v6.7c0 1.2.8 2 2 2h9.4c1.2 0 2-.8 2-2v-6.7c0-1.2-.8-2-2-2h-1.2M12 14V3.5M8.8 6.5 12 3.3l3.2 3.2', 1.7),
  video: solid('M5.5 6.5h7.6c1.6 0 2.6 1 2.6 2.6v5.8c0 1.6-1 2.6-2.6 2.6H5.5c-1.6 0-2.6-1-2.6-2.6V9.1c0-1.6 1-2.6 2.6-2.6zM17 10.8l3.3-2.5c.5-.4 1-.1 1 .5v6.4c0 .6-.5.9-1 .5L17 13.2z'),
  phone: solid(HANDSET),
  hang: `<g transform="translate(12 13.4) rotate(135) translate(-12 -12)">${solid(HANDSET)}</g>`,
  speaker: solid('M4 9.3h2.7l4-3.5c.6-.5 1.3-.2 1.3.6v11.2c0 .8-.7 1.1-1.3.6l-4-3.5H4c-.7 0-1.2-.5-1.2-1.2v-3c0-.7.5-1.2 1.2-1.2z') + stroke('M14.8 9.3c1.3 1.5 1.3 3.9 0 5.4M17.3 7.2c2.3 2.7 2.3 6.9 0 9.6M19.8 5.2c3.2 3.9 3.2 9.7 0 13.6', 1.5),
  pad: solid([5.5, 12, 18.5].flatMap((y) => [5.5, 12, 18.5].map((x) => `M${x - 2} ${y}a2 2 0 1 1 4 0 2 2 0 0 1-4 0z`)).join('')),
  person: solid('M12 4a4.2 4.2 0 1 1 0 8.4A4.2 4.2 0 0 1 12 4zM4.5 19.2c0-3 3.3-5.2 7.5-5.2s7.5 2.2 7.5 5.2c0 .9-.6 1.3-1.5 1.3H6c-.9 0-1.5-.4-1.5-1.3z'),
  contact: solid('M12 2.8a9.2 9.2 0 1 1 0 18.4 9.2 9.2 0 0 1 0-18.4zM12 6.5a3.2 3.2 0 0 0-3.2 3.3c0 1.9 1.4 3.4 3.2 3.4s3.2-1.5 3.2-3.4A3.2 3.2 0 0 0 12 6.5zm0 8.2c-2.3 0-4.4 1-5.5 2.5a7.5 7.5 0 0 0 11 0c-1.1-1.5-3.2-2.5-5.5-2.5z'),
  star: solid('m12 3 2.7 5.7 6.2.8-4.6 4.3 1.2 6.2-5.5-3-5.5 3 1.2-6.2L3.1 9.5l6.2-.8z'),
  recent: solid('M12 2.8a9.2 9.2 0 1 1 0 18.4 9.2 9.2 0 0 1 0-18.4zm-.9 3.7v6c0 .3.2.6.4.8l3.9 2.3.9-1.5-3.5-2.1V6.5z'),
  voicemail: stroke('M6.7 15.8a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6zm10.6 0a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6zM6.7 15.8h10.6', 1.9),
  alarm: stroke('M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 9.5V13l2.5 1.5M3.5 7 7 4M20.5 7 17 4', 1.8),
  bubble: solid('M12 4c-5.1 0-9 3.2-9 7.3 0 2.5 1.5 4.6 3.8 6-.1 1-.7 1.9-1.6 2.6-.2.2-.1.4.2.4 1.7-.1 3.2-.8 4.2-1.7.8.1 1.6.2 2.4.2 5.1 0 9-3.3 9-7.5S17.1 4 12 4z'),
  torch: solid('M8 2.8h8c.5 0 .9.4.9.9v1H7.1v-1c0-.5.4-.9.9-.9zM7.1 6h9.8v.6c0 1.3-.5 2.2-1.2 3.1-.6.7-.8 1.3-.8 2.2v7.8c0 .9-.6 1.5-1.5 1.5h-2.8c-.9 0-1.5-.6-1.5-1.5v-7.8c0-.9-.2-1.5-.8-2.2-.7-.9-1.2-1.8-1.2-3.1zm4.9 5.6a1.1 1.1 0 0 0-1.1 1.1v1.5a1.1 1.1 0 0 0 2.2 0v-1.5a1.1 1.1 0 0 0-1.1-1.1z'),
  camera: solid('M9 5.2c.4-.8 1-1.2 1.9-1.2h2.2c.9 0 1.5.4 1.9 1.2l.5.9h2.7c1.8 0 2.8 1 2.8 2.8v7.8c0 1.8-1 2.8-2.8 2.8H5.8C4 19.5 3 18.5 3 16.7V8.9c0-1.8 1-2.8 2.8-2.8h2.7zM12 8.3a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8zm0 1.7a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4z'),
  shift: stroke('M12 4.5 4.8 12h3.7v5.5c0 .6.4 1 1 1h5c.6 0 1-.4 1-1V12h3.7z', 1.6),
  erase: stroke('M9 6h9c1.7 0 2.7 1 2.7 2.7v6.6c0 1.7-1 2.7-2.7 2.7H9c-.8 0-1.5-.3-2-.9l-3.6-4.2c-.4-.5-.4-1.3 0-1.8L7 6.9c.5-.6 1.2-.9 2-.9zM11 9.5l5 5M16 9.5l-5 5', 1.6),
  smile: stroke('M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM8 13.8c.8 1.7 2.2 2.6 4 2.6s3.2-.9 4-2.6', 1.5) + solid('M9 8.3c.6 0 1 .6 1 1.4s-.4 1.4-1 1.4-1-.6-1-1.4.4-1.4 1-1.4zm6 0c.6 0 1 .6 1 1.4s-.4 1.4-1 1.4-1-.6-1-1.4.4-1.4 1-1.4z'),
  globe: stroke('M12 20.8a8.8 8.8 0 1 0 0-17.6 8.8 8.8 0 0 0 0 17.6zM12 3.2c-2.3 2.2-3.6 5.3-3.6 8.8s1.3 6.6 3.6 8.8c2.3-2.2 3.6-5.3 3.6-8.8S14.3 5.4 12 3.2zM3.2 12h17.6M4.7 7.3h14.6M4.7 16.7h14.6', 1.3),
  shield: solid('M12 2.8 19 5.3c.4.2.7.5.7 1v5.2c0 4.7-3 8-7.3 9.7-.3.1-.5.1-.8 0-4.3-1.7-7.3-5-7.3-9.7V6.3c0-.5.3-.8.7-1z'),
  text: solid('M8 5h1.7l4.8 13h-2.1l-1.3-3.7H6.5L5.2 18H3.2zm.8 2.6L7.1 12.7h3.5zM18 9.3c2.2 0 3.4 1.1 3.4 3V18h-1.7v-1.2c-.5.9-1.4 1.4-2.5 1.4-1.7 0-2.9-1-2.9-2.6 0-1.5 1.2-2.5 3.3-2.6l2-.1v-.7c0-.9-.6-1.4-1.7-1.4-.9 0-1.5.4-1.7 1.1h-1.7c.2-1.6 1.5-2.6 3.5-2.6zm1.6 5-1.8.1c-1.1.1-1.7.5-1.7 1.2s.6 1.2 1.5 1.2c1.2 0 2-.8 2-1.8z'),
  list: stroke('M10.5 6.5H20M10.5 12H20M10.5 17.5H20', 1.8) + stroke('m3.5 6.5 1.2 1.2L7 5M3.5 12l1.2 1.2L7 10.5M3.5 17.5l1.2 1.2L7 16', 1.5),
  table: stroke('M6.5 5h11c1.5 0 2.5 1 2.5 2.5v9c0 1.5-1 2.5-2.5 2.5h-11C5 19 4 18 4 16.5v-9C4 6 5 5 6.5 5zM4 9.7h16M4 14.3h16M12 5v14', 1.6),
  clip: stroke('m18.5 11.2-6.8 6.8c-1.7 1.7-4.3 1.7-5.9.1s-1.6-4.2.1-5.9l7-7c1.1-1.1 2.8-1.1 3.9 0s1.1 2.8 0 3.9l-6.9 6.9c-.5.5-1.3.5-1.8 0s-.5-1.3 0-1.8l6.2-6.2', 1.6),
  pen: stroke('M12 20.8a8.8 8.8 0 1 0 0-17.6 8.8 8.8 0 0 0 0 17.6zM9 18.8l1.8-9.3L12 7l1.2 2.5 1.8 9.3M10 14h4', 1.5),
  info: stroke('M12 20.8a8.8 8.8 0 1 0 0-17.6 8.8 8.8 0 0 0 0 17.6zM10.5 10.8H12v5.4M10.2 16.2h3.6', 1.5) + solid('M12 7a1.1 1.1 0 1 1 0 2.2A1.1 1.1 0 0 1 12 7z'),
  arrowIn: stroke('M17 7 7.5 16.5M7 9.5v7.3h7.3', 2.2),
  arrowOut: stroke('M7 17 16.5 7.5M9.5 7h7.3v7.3', 2.2),
};
export const glyph = (name, size = 24) => `<svg class="ios-glyph" width="${size}" height="${size}" viewBox="0 0 24 24">${GLYPHS[name]}</svg>`;

/** 名字是一串号码的，没有存进通讯录 */
export const isNumber = (name) => /^[+\d][\d\s-]*$/.test(name);
export const avatar = (person, cls = '') =>
  `<span class="ios-avatar ${cls}">${person.avatar ? `<img src="${esc(person.avatar)}" alt="">` : isNumber(person.name) || !person.name ? glyph('person') : esc([...person.name].at(-1))}</span>`;

const two = (n) => String(n).padStart(2, '0'),
  DAY = 864e5,
  WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
export const weekday = (time) => WEEK[time.getUTCDay()];
/** 剧本里的时间可以是「2026-05-12 09:41」，也可以是现成的字。认得出就给 Date */
export const parse = (time = '') => (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(time) ? new Date(time.slice(0, 16).replace(' ', 'T') + 'Z') : null);
export const clock = (time) => `${two(time.getUTCHours())}:${two(time.getUTCMinutes())}`;
const ago = (time, now) => Math.floor(now / DAY) - Math.floor(time / DAY);
const date = (time, now, sep) =>
  sep
    ? [time.getUTCFullYear(), time.getUTCMonth() + 1, time.getUTCDate()].join('/')
    : (time.getUTCFullYear() === now.getUTCFullYear() ? '' : time.getUTCFullYear() + '年') + `${time.getUTCMonth() + 1}月${time.getUTCDate()}日`;
/** 列表右边的时间：今天写钟点，昨天写昨天，一周内写星期，再早写日期 */
export function short(text, now) {
  const time = parse(text);
  if (!time) return text ?? '';
  const days = ago(time, now);
  return days <= 0 ? clock(time) : days === 1 ? '昨天' : days < 7 ? weekday(time) : date(time, now, true);
}
/** 对话中间的时间：[日子, 钟点] */
export function long(text, now) {
  const time = parse(text);
  if (!time) return [text ?? '', ''];
  const days = ago(time, now);
  return [days <= 0 ? '今天' : days === 1 ? '昨天' : days < 7 ? weekday(time) : `${date(time, now)} ${weekday(time)}`, clock(time)];
}
export const today = (kit) => parse(kit.now());

/** 一个应用里的几页。go 往里推一页，back 退回来；still 为真时直接换，不演 */
export function pages(first) {
  let now = first,
    settle = () => {};
  first.hidden = false;
  function turn(next, back, still) {
    settle();
    if (next === now) return;
    const from = now;
    now = next;
    next.hidden = false;
    if (still) return void (from.hidden = true);
    const over = back ? from : next,
      under = back ? next : from,
      play = (el, frames) => el.animate(back ? frames.toReversed() : frames, { duration: 460, easing: SMOOTH });
    over.style.zIndex = 2;
    const moves = [
      play(over, [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }]),
      play(under, [{ transform: 'translateX(0)', filter: 'brightness(1)' }, { transform: 'translateX(-30%)', filter: 'brightness(0.9)' }]),
    ];
    settle = () => {
      settle = () => {};
      for (const move of moves) move.cancel();
      over.style.zIndex = '';
      from.hidden = true;
    };
    moves[0].onfinish = () => settle();
  }
  return { now: () => now, go: (page, still) => turn(page, false, still), back: (page, still) => turn(page, true, still) };
}
/** 从底下升起的一张。落下以后藏起来 */
export function sheet(el, open, still) {
  for (const move of el.getAnimations()) move.cancel();
  if (open) el.hidden = false;
  if (still) return void (el.hidden = !open);
  const frames = [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }];
  const move = el.animate(open ? frames : frames.toReversed(), { duration: 480, easing: SMOOTH });
  if (!open) move.onfinish = () => (el.hidden = true);
}
/** 列表里的这一条滚到看得见，再去点 */
export async function tap(hand, el) {
  el.scrollIntoView({ block: 'nearest' });
  await hand.click(el);
}
