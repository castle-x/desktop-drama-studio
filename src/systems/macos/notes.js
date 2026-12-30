// 备忘录：文件夹、列表、正文。标题和正文分成两个输入框，录制时才还原得出来。
import { world } from '../../world.js';
import { esc, glyph } from './ui.js';

const day = (time) => time.slice(0, 10);
const longDate = (time) => `${+time.slice(0, 4)}年${+time.slice(5, 7)}月${+time.slice(8, 10)}日 ${time.slice(11, 16)}`;

export default function notes(el, kit) {
  el.innerHTML = `<div class="mac-split mac-notes">
    <aside class="mac-side" data-drag><div class="mac-side-list"></div></aside>
    <section class="mac-column"><header data-drag><h1>备忘录</h1><p></p></header><div class="mac-cards"></div></section>
    <main>
      <header class="mac-tools" data-drag>
        <div class="mac-pill mac-round"><button data-new aria-label="新建备忘录">${glyph('compose', 18)}</button></div>
        <div class="mac-pill"><button aria-label="格式">${glyph('text', 19)}</button><button aria-label="核对清单">${glyph('check', 18)}</button><button aria-label="表格">${glyph('table', 18)}</button><button aria-label="附件">${glyph('clip', 18)}</button></div>
        <div class="mac-pill"><button aria-label="共享">${glyph('share', 18)}</button><button aria-label="更多">${glyph('more', 18)}</button></div>
        <label class="mac-pill mac-find">${glyph('search', 16, 2)}<input placeholder="搜索" spellcheck="false" aria-label="搜索"></label>
      </header>
      <div class="mac-sheet"><time></time><textarea class="mac-title" rows="1" spellcheck="false" aria-label="标题"></textarea><textarea class="mac-text" rows="1" spellcheck="false" aria-label="正文"></textarea></div>
    </main>
  </div>`;
  const $ = (selector) => el.querySelector(selector);
  const sheet = $('.mac-sheet'),
    title = $('.mac-title'),
    text = $('.mac-text'),
    find = $('input'),
    cards = $('.mac-cards');
  let all, open, folder;

  /** 剧本给的可以是 { title, text, time }，也可以只是一段文字：第一行当标题 */
  function read(note) {
    const { title, text = '', time = '' } = typeof note === 'string' ? { text: note } : note;
    if (title !== undefined) return { title, text, time };
    const [first, ...rest] = text.split('\n');
    return { title: first, text: rest.join('\n').replace(/^\n+/, ''), time };
  }
  const dated = (note) => /^\d{4}-\d\d-\d\d/.test(note.time);
  const isToday = (note) => dated(note) && day(note.time) === day(kit.now());
  const short = (note) => (!dated(note) ? note.time : isToday(note) ? note.time.slice(11, 16) || '今天' : `${note.time.slice(0, 4)}/${+note.time.slice(5, 7)}/${+note.time.slice(8, 10)}`);
  function drawList() {
    const words = find.value.trim().toLowerCase(),
      found = (folder === '最近删除' ? [] : all).filter((n) => (n.title + n.text).toLowerCase().includes(words));
    const card = (n) =>
      `<div class="mac-card${n === open ? ' mac-on' : ''}" data-i="${all.indexOf(n)}"><b>${esc(n.title || '新建备忘录')}</b><p><time>${esc(short(n))}</time>${esc(n.text.trim().split('\n')[0] || '无附加文本')}</p><small>${glyph('folder', 13)}备忘录</small></div>`;
    const part = (name, some) => (some.length ? `<h2>${name}</h2>${some.map(card).join('')}` : '');
    cards.innerHTML = part('今天', found.filter(isToday)) + part('更早', found.filter((n) => !isToday(n)));
    $('.mac-column h1').textContent = folder;
    $('.mac-column header p').textContent = found.length ? `${found.length} 个备忘录` : '没有备忘录';
    for (const p of el.querySelectorAll('.mac-place')) p.classList.toggle('mac-on', p.querySelector('span').textContent === folder);
    for (const i of el.querySelectorAll('.mac-side em')) i.textContent = all.length || '';
  }
  function show(note) {
    open = note;
    sheet.classList.toggle('mac-none', !note);
    title.value = note?.title ?? '';
    text.value = note?.text ?? '';
    $('.mac-sheet time').textContent = note ? (dated(note) ? longDate(note.time) : note.time) : '';
    sheet.scrollTop = 0;
    drawList();
  }
  function create() {
    find.value = '';
    folder = '备忘录';
    all.unshift({ title: '', text: '', time: kit.now() });
    show(all[0]);
    title.focus({ preventScroll: true });
  }

  $('.mac-side-list').innerHTML =
    '<h2>oCloud</h2>' +
    [['所有 oCloud 备忘录', 'folder'], ['备忘录', 'folder'], ['最近删除', 'trash']]
      .map(([name, icon], i) => `<div class="mac-place">${glyph(icon, 18)}<span>${name}</span>${i < 2 ? '<em></em>' : ''}</div>`)
      .join('');
  $('.mac-side-list').addEventListener('click', (e) => {
    const place = e.target.closest('.mac-place');
    if (!place) return;
    folder = place.querySelector('span').textContent;
    drawList();
  });
  $('[data-new]').addEventListener('click', create);
  cards.addEventListener('click', (e) => {
    const card = e.target.closest('.mac-card');
    if (card) show(all[card.dataset.i]);
  });
  find.addEventListener('input', drawList);
  sheet.addEventListener('input', () => {
    if (!open) return;
    Object.assign(open, { title: title.value, text: text.value, time: kit.now() });
    all = [open, ...all.filter((n) => n !== open)];
    if (text.selectionStart === text.value.length && document.activeElement === text) sheet.scrollTop = sheet.scrollHeight;
    drawList();
  });
  title.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    text.focus({ preventScroll: true });
    text.setSelectionRange(0, 0);
  });
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet && open) text.focus({ preventScroll: true });
  });

  return {
    acts: {
      async write({ text: words }, next, hand) {
        const [first, ...rest] = words.split('\n');
        await hand.click($('[data-new]'));
        await hand.wait(320);
        await hand.type(title, first, 0.36);
        if (!rest.length) return;
        hand.enter(title);
        await hand.wait(60);
        await hand.type(text, rest.join('\n').replace(/^\n/, ''), 0.36);
      },
    },
    reset() {
      all = world.notes.map(read);
      find.value = '';
      folder = '备忘录';
      show(all[0]);
    },
    spot: () => $('[data-new]'),
    describe: () => ({ notes: all.map((n) => n.title), open: open && { title: open.title, text: open.text } }),
  };
}
