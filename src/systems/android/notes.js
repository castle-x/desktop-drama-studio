// 便签：两列卡片、新建、编辑。返回就保存。
import { clock, esc, glyph, iconButton, only, turn, when } from './ui.js';

export default function notes(el, kit) {
  el.innerHTML = `
    <div class="and-view" data-view="list">
      <div class="and-search and-tap">${glyph('menu')}<span>搜索便签</span>${glyph('grid')}</div>
      <div class="and-scroll"><div class="and-wall"></div></div>
      <button class="and-fab and-fab-round and-tap" data-act="new" aria-label="新建便签">${glyph('plus')}</button>
    </div>
    <div class="and-view and-edit" data-view="edit" hidden>
      <header class="and-top">${iconButton('back', '返回', 'back')}<h2></h2>${iconButton('pin', '置顶')}${iconButton('bell', '提醒')}${iconButton('trash', '删除', 'drop')}</header>
      <input placeholder="标题" autocomplete="off"><textarea placeholder="便签"></textarea>
      <footer>${iconButton('plus', '添加')}${iconButton('palette', '背景')}${iconButton('text', '格式')}<small></small>${iconButton('undo', '撤消')}${iconButton('more', '更多')}</footer>
    </div>`;
  const $ = (q) => el.querySelector(q),
    [list, editor] = el.children,
    title = $('.and-edit > input'),
    text = $('textarea');
  let all = [],
    open = null; // 正在编辑的那一条

  function draw() {
    $('.and-wall').innerHTML = all.length
      ? all.map((one, i) => `<button class="and-memo and-tap" data-memo="${i}">${one.title ? `<b>${esc(one.title)}</b>` : ''}<span>${esc(one.text)}</span>${one.time ? `<time>${esc(when(one.time, kit.now()))}</time>` : ''}</button>`).join('')
      : `<div class="and-empty">${glyph('doc')}<p>您添加的便签会显示在这里</p></div>`;
  }
  function edit(one) {
    open = one;
    title.value = one.title ?? '';
    text.value = one.text ?? '';
    const time = one.time || kit.now();
    $('footer small').textContent = `修改时间：${/^\d{4}-/.test(time) ? clock(time) : time}`;
    turn(list, editor);
  }
  function save(keep = true) {
    if (!open) return false;
    const next = { title: title.value.trim(), text: text.value.trim() },
      changed = next.title !== (open.title ?? '') || next.text !== (open.text ?? '');
    if (changed || !keep) all = all.filter((one) => one !== open);
    if (changed && keep && (next.title || next.text)) all.unshift({ ...next, time: kit.now() });
    open = null;
    draw();
    turn(editor, list, true);
    return true;
  }
  el.addEventListener('click', ({ target }) => {
    const act = target.closest('[data-act]')?.dataset.act,
      memo = target.closest('[data-memo]');
    if (memo) edit(all[memo.dataset.memo]);
    else if (act === 'new') {
      edit({});
      text.focus({ preventScroll: true });
    } else if (act === 'back') save();
    else if (act === 'drop') save(false);
  });
  text.addEventListener('input', () => (text.scrollTop = text.scrollHeight));
  title.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    text.focus();
  });
  el.addEventListener('back', (e) => save() && e.preventDefault());
  return {
    acts: {
      async write({ text: words }, next, hand) {
        if (open) {
          await hand.click($('[data-act="back"]'));
          await hand.wait(420);
        }
        await hand.click($('[data-act="new"]'));
        await hand.wait(460);
        // 有好几行时，第一行当标题
        const [, head, rest] = words.match(/^([^\n]{1,30})\n+([\s\S]+)$/) ?? [null, '', words];
        if (head) {
          await hand.click(title);
          await hand.type(title, head, 0.4);
          await hand.click(text);
        }
        await hand.type(text, rest, 0.34);
        await hand.wait(700);
        await hand.click($('[data-act="back"]'));
        await hand.wait(520);
      },
    },
    enter: draw,
    reset() {
      all = kit.world.notes.map((one) => (typeof one === 'string' ? { text: one } : one));
      open = null;
      title.value = text.value = '';
      draw();
      only([list, editor], list);
      $('.and-scroll').scrollTop = 0;
    },
    spot: () => (open ? text : $('[data-act="new"]')),
    describe: () => (open ? { editing: { title: title.value, text: text.value } } : { notes: all.map((one) => [one.title, one.text].filter(Boolean).join('\n').slice(0, 200)) }),
  };
}
