// 备忘录：列表和编辑页。标题和正文是两个输入框，录制只认输入框里的字。
import { clock, esc, glyph, pages, parse, short, today } from './ui.js';

const DAY = 864e5;
const read = (note) => {
  const { title, text = '', time } = typeof note === 'string' ? { text: note } : note;
  const [first, ...rest] = text.split('\n');
  return title === undefined ? { title: first, text: rest.join('\n'), time } : { title, text, time };
};

export default function notes(el, kit) {
  el.innerHTML = `
    <section class="ios-page ios-notes"><div class="ios-scroll"><h1 class="ios-title">备忘录</h1><p class="ios-total"></p><div class="ios-groups"></div></div>
      <header class="ios-top"><button type="button" class="ios-round ios-glass">${glyph('back')}</button><button type="button" class="ios-round ios-glass">${glyph('more')}</button></header>
      <footer class="ios-foot"><div class="ios-field ios-glass">${glyph('search', 21)}<span>搜索</span>${glyph('mic', 21)}</div><button type="button" class="ios-round ios-new ios-glass">${glyph('compose', 26)}</button></footer></section>
    <section class="ios-page ios-editor" hidden><div class="ios-scroll"><p class="ios-stamp"></p><textarea class="ios-heading" rows="1" spellcheck="false"></textarea><textarea class="ios-prose" rows="1" spellcheck="false"></textarea></div>
      <header class="ios-top"><button type="button" class="ios-round ios-back ios-glass">${glyph('back')}</button><span class="ios-pair ios-glass">${glyph('share')}${glyph('more')}</span><button type="button" class="ios-round ios-done">${glyph('check')}</button></header>
      <footer class="ios-foot"><span class="ios-tools ios-glass">${['text', 'list', 'table', 'clip', 'pen'].map((name) => glyph(name, 25)).join('')}</span><button type="button" class="ios-round ios-new ios-glass">${glyph('compose', 26)}</button></footer></section>`;
  const $ = (selector) => el.querySelector(selector),
    [list, editor, groups, total, stamp, heading, prose, scroll] = ['.ios-notes', '.ios-editor', '.ios-groups', '.ios-total', '.ios-stamp', '.ios-heading', '.ios-prose', '.ios-editor .ios-scroll'].map($);
  const view = pages(list);
  let all = [], // 剧本给的和这一场里写的（mine），新的在前
    open = null;

  function draw() {
    const now = today(kit),
      parts = new Map();
    for (const note of all) {
      const time = parse(note.time),
        days = time ? Math.floor(now / DAY) - Math.floor(time / DAY) : -1;
      const name = !time ? '' : days <= 0 ? '今天' : days === 1 ? '昨天' : days <= 7 ? '过去 7 天' : days <= 30 ? '过去 30 天' : `${time.getUTCFullYear()}年`;
      parts.set(name, [...(parts.get(name) ?? []), note]);
    }
    total.textContent = `${all.length} 个备忘录`;
    groups.innerHTML = [...parts]
      .map(([name, some]) => `${name && `<h2>${name}</h2>`}<div class="ios-card">${some.map((note) => `<button type="button" class="ios-row" data-note="${all.indexOf(note)}"><span class="ios-row-text"><b>${esc(note.title || '新建备忘录')}</b><p><time>${esc(short(note.time, now))}</time>${esc(note.text.split('\n').find((line) => line.trim()) ?? '无附加文本')}</p></span></button>`).join('')}</div>`)
      .join('');
  }
  function edit(note, fresh, still) {
    open = note;
    heading.value = note.title;
    prose.value = note.text;
    const time = parse(note.time);
    stamp.textContent = time ? `${time.getUTCFullYear()}年${time.getUTCMonth() + 1}月${time.getUTCDate()}日 ${clock(time)}` : (note.time ?? '');
    scroll.scrollTop = 0;
    view.go(editor, still);
    if (fresh) heading.focus({ preventScroll: true });
  }
  const create = () => {
    keep();
    edit({ title: '', text: '', time: kit.now(), mine: true }, true);
  };
  /** 存下正在写的这一条。空的不留 */
  function keep() {
    if (!open) return;
    Object.assign(open, { title: heading.value, text: prose.value });
    const written = open.title.trim() || open.text.trim();
    all = [...(written && !all.includes(open) ? [open] : []), ...all.filter((note) => note !== open || written)];
    draw();
  }
  el.addEventListener('click', (e) => {
    const at = (selector) => e.target.closest(selector);
    if (at('[data-note]')) edit(all[at('[data-note]').dataset.note]);
    else if (at('.ios-new')) create();
    else if (at('.ios-done')) el.contains(document.activeElement) && document.activeElement.blur();
    else if (at('.ios-back')) {
      el.contains(document.activeElement) && document.activeElement.blur();
      keep();
      open = null;
      view.back(list);
    } else if (e.target === scroll) prose.focus({ preventScroll: true });
  });
  heading.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    prose.focus({ preventScroll: true });
  });
  editor.addEventListener('input', () => {
    keep();
    const box = document.activeElement;
    if (box.selectionEnd === box.value.length && (box === prose || !prose.value)) scroll.scrollTop = scroll.scrollHeight;
  });
  return {
    acts: {
      async write(line, next, hand) {
        const [first, ...rest] = line.text.split('\n');
        await hand.click((view.now() === editor ? editor : list).querySelector('.ios-new'));
        await hand.wait(620);
        await hand.type(heading, first, 0.42);
        if (rest.length) {
          await hand.wait(120);
          hand.enter(heading);
          await hand.wait(160);
          await hand.type(prose, rest.join('\n'), 0.42);
        }
        await hand.wait(420);
        await hand.click($('.ios-done'));
        await hand.wait(450);
      },
    },
    reset() {
      open = null;
      all = kit.world.notes.map(read);
      heading.value = prose.value = '';
      view.back(list, true);
      list.querySelector('.ios-scroll').scrollTop = 0;
      draw();
    },
    enter() {
      const mine = all.filter((note) => note.mine);
      all = [...mine, ...kit.world.notes.map(read)];
      draw();
    },
    spot: () => (view.now() === editor ? prose : list.querySelector('.ios-new')),
    describe: () => (view.now() === editor ? { page: '编辑', title: heading.value, text: prose.value } : { page: '列表', notes: all.map((note) => note.title) }),
  };
}
