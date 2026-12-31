// 一行一行的内容：头像、会话、联系人、消息。都返回 HTML 文字，不碰页面。
import { icon } from './icons.js';

export const escape = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const hash = (text) => [...text].reduce((sum, c) => (Math.imul(sum, 31) + c.codePointAt(0)) >>> 0, 7);

/** 头像。没有图片时用名字最后一个字加按编号固定下来的底色，群用成员头像拼 */
export function face(kit, id, size) {
  const who = kit.person(id),
    style = `width:${size}px;height:${size}px`;
  if (who.avatar) return `<span class="wx-face" style="${style}"><img src="${escape(who.avatar)}" alt="" decoding="sync"></span>`;
  if (who.kind === 'group') return mosaic(kit, id, size);
  const hue = (hash(id) * 47) % 360;
  return `<span class="wx-face" style="${style};font-size:${Math.round(size * 0.44 * 10) / 10}px;background:hsl(${hue} 26% 62%)">${escape([...who.name].at(-1))}</span>`;
}
function mosaic(kit, id, size) {
  const some = kit.members(id).slice(0, 9),
    side = some.length > 4 ? 3 : 2,
    gap = size / 24,
    each = (size - gap * (side + 1)) / side;
  return `<span class="wx-face wx-mosaic" style="width:${size}px;height:${size}px;gap:${gap}px">${some.map((p) => face(kit, p.id, each)).join('')}</span>`;
}

const DAY = 864e5,
  week = ['日', '一', '二', '三', '四', '五', '六'];
const ago = (time, now) => Math.round((Date.parse(now.slice(0, 10)) - Date.parse(time.slice(0, 10))) / DAY);
const date = (time) => time.slice(0, 10).split('-').map(Number);
const weekday = (time) => '星期' + week[new Date(time.slice(0, 10)).getUTCDay()];
/** 聊天里的时间：09:41、昨天 21:03、星期二 08:12、2026年5月3日 14:20 */
function when(time, now) {
  const days = ago(time, now),
    clock = time.slice(11, 16),
    [y, m, d] = date(time);
  return (days < 1 ? '' : days === 1 ? '昨天 ' : days < 7 ? weekday(time) + ' ' : `${y}年${m}月${d}日 `) + clock;
}
/** 会话列表里的时间，只写到天 */
function brief(time, now, touch) {
  const days = ago(time, now),
    [y, m, d] = date(time),
    same = y === date(now)[0];
  if (days < 1) return time.slice(11, 16);
  if (days < 7) return days === 1 ? '昨天' : weekday(time);
  if (touch) return (same ? '' : y + '年') + `${m}月${d}日`;
  return (same ? '' : y + '/') + time.slice(5, 10).replace('-', '/');
}

const links = (text) => escape(text).replace(/(?:https?:\/\/|www\.)[\w\-./?%&=#:~+@!,;]*[\w/]/g, '<a>$&</a>');

/** 一条消息用一行字怎么说 */
export const plain = (m) => (m.video ? '[视频]' : m.image ? '[图片]' : m.file ? `[文件] ${m.file}` : (m.mask ?? m.text));
const title = (m) => (m.video ? '视频' : m.image ? '图片' : m.file ? `文件 ${m.file}` : [...m.text].slice(0, 12).join(''));
/** 图片，或带播放按钮和时长的视频封面 */
function picture(kit, m) {
  const img = `<img class="wx-image" src="${escape(m.image)}" alt="" decoding="sync"${m.video ? ` data-video="${escape(m.video)}"` : ''}>`;
  if (!m.video) return img;
  const { frames, fps } = kit.world.videos[m.video] ?? { frames: [], fps: 1 };
  return `<span class="wx-film">${img}<i></i><b>0:${String(Math.max(1, Math.round(frames.length / fps))).padStart(2, '0')}</b></span>`;
}

/** 收文件的卡片。收到多少由 progress 填，卡片自己不换，图标不会闪 */
const fileCard = (kit, m) =>
  `<div class="wx-file" data-go="file" data-id="${m.id}" data-name="${escape(m.file)}" data-part="文件消息"><div><span><b>${escape(m.file)}</b><em></em></span><span class="wx-icon">${kit.fileIcon?.(m.file) ?? ''}</span></div><i></i><small></small></div>`;
export function progress(kit, el, m) {
  const got = m.got ?? 1,
    size = kit.fileSize?.(m.file) ?? '',
    [, n, unit] = size.match(/^([\d.]+)\s*(.+)$/) ?? [],
    write = (at, text) => at.textContent !== text && (at.textContent = text);
  write(el.querySelector('em'), got < 1 && n ? `${Math.floor(n * got)} ${unit} / ${size}` : size);
  write(el.querySelector('small'), got < 1 ? '正在接收' : '已存到「下载」');
  el.querySelector('i').style.width = got < 1 ? (got * 100).toFixed(1) + '%' : '0';
}
const body = (kit, m) => (m.image ? picture(kit, m) : m.file ? fileCard(kit, m) : `<p>${links(m.mask ?? m.text)}</p>`);

/** 会话列表的一行 */
export function row(kit, chat, { touch, on, draft }) {
  const who = kit.person(chat.id),
    last = chat.messages.at(-1),
    said = last && (last.note ?? plain(last)),
    from = last && !last.note && who.kind === 'group' && last.who !== 'me' ? kit.person(last.who).name + ': ' : '';
  return `<div class="wx-row${on ? ' wx-on' : ''}" data-go="chat" data-id="${escape(chat.id)}" data-part="会话 ${escape(who.name)}">
    <span class="wx-head">${face(kit, chat.id, touch ? 48 : 40)}<b class="wx-dot">${chat.unread > 99 ? '99+' : chat.unread || ''}</b></span>
    <div><h3>${escape(who.name)}</h3><time>${last ? brief(last.time, kit.now(), touch) : ''}</time><p>${draft ? `<i>[草稿]</i> ${escape(draft)}` : escape(from + (said ?? ''))}</p></div></div>`;
}

// 拼音首字母：每个字母取排在最前面的那个字当分界
const heads = [...'阿八嚓哒妸发旮哈讥咔垃痳拏噢妑七呥扨它穵夕丫帀'],
  letters = [...'ABCDEFGHJKLMNOPQRSTWXYZ'],
  order = new Intl.Collator('zh-Hans-CN');
function initial(name) {
  const first = name.trim()[0] ?? '';
  if (/[a-z]/i.test(first)) return first.toUpperCase();
  return /\p{Script=Han}/u.test(first) ? letters[heads.findLastIndex((h) => order.compare(h, first) <= 0)] ?? '#' : '#';
}
function byLetter(people) {
  const parts = new Map();
  for (const p of people.toSorted((a, b) => order.compare(a.name, b.name))) parts.set(initial(p.name), [...(parts.get(initial(p.name)) ?? []), p]);
  return [...parts].sort(([a], [b]) => (a === '#') - (b === '#') || (a < b ? -1 : 1));
}
/** 一个人或一个群，点了去 go */
export const person = (kit, p, go, size, on) =>
  `<div class="wx-row wx-name${on ? ' wx-on' : ''}" data-go="${go}" data-id="${escape(p.id)}" data-part="联系人 ${escape(p.name)}">${face(kit, p.id, size)}<div><h3>${escape(p.name)}</h3></div></div>`;

/** 手机的通讯录 */
export function phoneBook(kit) {
  const entry = (name, title, color, go = '') =>
      `<div class="wx-row wx-name"${go && ` data-go="${go}"`}><span class="wx-face" style="width:40px;height:40px;background:${color}">${icon(name)}</span><div><h3>${title}</h3></div></div>`,
    parts = byLetter(kit.people());
  return [
    `<div class="wx-index">${parts.map(([letter]) => `<span>${letter}</span>`).join('')}</div>`,
    entry('friends', '新的朋友', '#fa9d3b'),
    entry('group', '群聊', '#07c160', 'groups'),
    entry('tag', '标签', '#2782d7'),
    entry('official', '公众号', '#2782d7'),
    ...parts.flatMap(([letter, people]) => [`<h4>${letter}</h4>`, ...people.map((p) => person(kit, p, 'card', 40))]),
    `<p class="wx-count">${kit.people().length} 个朋友</p>`,
  ];
}
/** 电脑的通讯录：几组可以收起来 */
export function deskBook(kit, folded, picked) {
  const group = (id, title, count, rows) => [
    `<div class="wx-fold${folded.includes(id) ? '' : ' wx-on'}" data-go="fold" data-id="${id}">${icon('fold')}<span>${title}</span><i>${count || ''}</i></div>`,
    ...(folded.includes(id) ? [] : rows),
  ];
  const line = (p) => person(kit, p, 'card', 36, p.id === picked);
  return [
    ...group('new', '新的朋友', 0, []),
    ...group('groups', '群聊', kit.groups().length, kit.groups().map(line)),
    ...group('official', '公众号', 0, []),
    ...group('people', '联系人', kit.people().length, byLetter(kit.people()).flatMap(([letter, people]) => [`<h4>${letter}</h4>`, ...people.map(line)])),
  ];
}

/** 聊天记录窗口里的一条 */
export const entry = (kit, m) =>
  `<div class="wx-entry" data-at="${m.id}" data-part="${escape(`记录「${title(m)}」`)}">${face(kit, m.who, 36)}<div><h5>${escape(kit.person(m.who).name)}</h5><time>${when(m.time, kit.now())}</time>${body(kit, m)}</div></div>`;

/** 发现、我、资料卡里一组带箭头的格子：[[图标, 名字], …] */
export const cells = (items) =>
  `<div class="wx-cells">${items.map(([name, title]) => `<div class="wx-cell">${name && icon(name)}<span>${title}</span>${icon('next')}</div>`).join('')}</div>`;

/** 一段聊天。隔了五分钟以上才写时间 */
export function talk(kit, { messages }, group, touch) {
  const size = touch ? 40 : 36,
    now = kit.now();
  return messages.flatMap((m, i) => {
    const rows = [],
      gap = i ? Date.parse(m.time) - Date.parse(messages[i - 1].time) : Infinity;
    if (gap > 3e5) rows.push(`<p class="wx-time" data-part="聊天时间" data-at="${m.id}">${when(m.time, now)}</p>`);
    if (m.note) rows.push(`<p class="wx-note" data-part="系统提示" data-at="${m.id}" data-who="${escape(m.who)}">${escape(m.note)}</p>`);
    else
      rows.push(
        `<div class="wx-say${m.who === 'me' ? ' wx-my' : ''}">${face(kit, m.who, size)}<div data-part="${escape(`${m.who === 'me' ? '我' : kit.person(m.who).name}的消息「${title(m)}」`)}" data-at="${m.id}" data-who="${escape(m.who)}">${group && m.who !== 'me' ? `<h5>${escape(kit.person(m.who).name)}</h5>` : ''}${body(kit, m)}</div></div>`,
      );
    return rows;
  });
}
