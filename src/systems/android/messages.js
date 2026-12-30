// 短信：会话列表、对话、新建对话。
import { avatar, clock, date, esc, fullDate, glyph, iconButton, only, reveal, turn, when } from './ui.js';

export default function messages(el, kit) {
  const { chats, id: app } = kit;
  el.innerHTML = `
    <div class="and-view" data-view="list">
      <header class="and-top"><h1>短信</h1>${iconButton('search', '搜索')}<span data-me></span></header>
      <div class="and-scroll and-cards" data-rows></div>
      <button class="and-fab and-tap" data-act="new">${glyph('chatPlus')}<span>发起聊天</span></button>
    </div>
    <div class="and-view" data-view="new" hidden>
      <header class="and-top">${iconButton('back', '返回', 'back')}<h2>新对话</h2>${iconButton('more', '更多')}</header>
      <label class="and-to"><span>收件人</span><input placeholder="输入姓名、电话号码或电子邮件地址" enterkeyhint="done"></label>
      <div class="and-scroll" data-people></div>
    </div>
    <div class="and-view" data-view="talk" hidden>
      <header class="and-top">${iconButton('back', '返回', 'back')}<span class="and-who" data-who></span>${iconButton('callLine', '通话', 'call')}${iconButton('more', '更多')}</header>
      <div class="and-scroll and-talk"><div data-talk></div></div>
      <footer class="and-compose">${iconButton('plus', '附件')}<label><textarea rows="1" placeholder="短信"></textarea>${glyph('emoji')}${glyph('image')}</label><button class="and-send and-tap" data-act="send" aria-label="发送"></button></footer>
    </div>`;
  const $ = (q) => el.querySelector(q),
    views = [...el.children],
    page = (name) => views.find((v) => v.dataset.view === name),
    field = $('textarea'),
    search = $('.and-to input');
  let at = 'list',
    who = null,
    seen = 0; // 已经画过的最后一句，之后的才演入场

  function go(name, back) {
    turn(page(at), page(name), back);
    at = name;
  }
  const latest = (m) => (m.image ? '[图片]' : (m.note ?? (m.who === 'me' ? '您：' : '') + m.text));
  function rows() {
    $('[data-me]').innerHTML = avatar(kit.person('me'), 'and-avatar-s');
    const list = chats.list(app);
    $('[data-rows]').innerHTML = list.length
      ? list
          .map((chat) => {
            const last = chat.messages.at(-1),
              one = kit.person(chat.id);
            return `<button class="and-line and-tap${chat.unread ? ' and-new' : ''}" data-with="${esc(chat.id)}">${avatar(one)}<span class="and-line-main"><b>${esc(one.name)}</b><span>${esc(latest(last))}</span></span><span class="and-line-end"><time>${esc(when(last.time, kit.now()))}</time>${chat.unread ? `<em>${chat.unread}</em>` : ''}</span></button>`;
          })
          .join('')
      : `<div class="and-empty">${glyph('chat')}<p>您还没有任何对话</p></div>`;
  }
  function people() {
    const text = search.value.trim();
    $('[data-people]').innerHTML = kit
      .people()
      .filter((p) => p.name.includes(text))
      .map((p) => `<button class="and-line and-tap" data-with="${esc(p.id)}">${avatar(p)}<span class="and-line-main"><b>${esc(p.name)}</b></span></button>`)
      .join('');
  }
  const minutes = (time) => Date.parse(time.replace(' ', 'T')) / 6e4;
  function talk() {
    if (!who) return;
    const one = kit.person(who),
      { messages: list } = chats.get(app, who),
      now = kit.now();
    $('[data-who]').innerHTML = `${avatar(one, 'and-avatar-s')}<b>${esc(one.name)}</b>`;
    const near = (a, b) => a && b && !a.note && !b.note && a.who === b.who && !(minutes(b.time) - minutes(a.time) > 10);
    $('[data-talk]').innerHTML = list
      .map((m, i) => {
        const before = list[i - 1],
          stamp = !before || minutes(m.time) - minutes(before.time) > 30;
        const today = m.time.slice(0, 10) === now.slice(0, 10),
          full = /^\d{4}-/.test(m.time);
        const head = stamp ? `<p class="and-stamp">${full ? `${today ? '今天' : when(m.time, now) === clock(m.time) ? date(m.time) : /昨天/.test(when(m.time, now)) ? '昨天' : fullDate(m.time)} ${clock(m.time)}` : esc(m.time)}</p>` : '';
        if (m.note) return `${head}<p class="and-stamp">${esc(m.note)}</p>`;
        const cls = ['and-said', m.who === 'me' && 'and-mine', !stamp && near(before, m) && 'and-join-up', near(m, list[i + 1]) && 'and-join-down', m.id > seen && 'and-rise', m.image && 'and-pic'].filter(Boolean).join(' ');
        return `${head}<div class="${cls}">${m.image ? `<img src="${esc(m.image)}" alt="">` : esc(m.text)}</div>`;
      })
      .join('') + (list.at(-1)?.who === 'me' ? '<p class="and-sent">已发送</p>' : '');
    seen = list.at(-1)?.id ?? 0;
  }
  function draft() {
    const full = field.value.trim() !== '';
    $('.and-send').innerHTML = glyph(full ? 'send' : 'wave');
    $('.and-send').classList.toggle('and-ready', full);
  }
  function enterTalk(id) {
    who = id;
    seen = chats.get(app, id).messages.at(-1)?.id ?? 0;
    field.value = '';
    draft();
    talk();
    $('.and-talk').scrollTop = 0;
    go('talk');
    chats.read(app, id);
  }
  function back() {
    if (at === 'list') return false;
    who = null;
    rows();
    go('list', true);
    return true;
  }
  function send() {
    const text = field.value.trim();
    if (!text) return;
    field.value = '';
    draft();
    chats.add(app, who, { who: 'me', text });
    $('.and-talk').scrollTop = 0;
  }
  const reading = (id) => kit.front(app) && at === 'talk' && who === id;
  chats.on((where, id) => {
    if (where && where !== app) return;
    rows();
    if (who && (!id || id === who)) talk();
  });
  el.addEventListener('click', ({ target }) => {
    const act = target.closest('[data-act]')?.dataset.act,
      row = target.closest('[data-with]');
    if (row) enterTalk(row.dataset.with);
    else if (act === 'back') back();
    else if (act === 'send') send();
    else if (act === 'call') kit.launch('phone', { call: who });
    else if (act === 'new') {
      search.value = '';
      people();
      go('new');
    }
  });
  search.addEventListener('input', people);
  field.addEventListener('input', draft);
  field.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    send();
  });
  el.addEventListener('back', (e) => back() && e.preventDefault());

  async function chat({ with: id }, next, hand) {
    if (at === 'talk' && who === id) return;
    const press = async (target) => {
      await hand.click(target);
      await hand.wait(420);
    };
    if (at !== 'list') await press(page(at).querySelector('[data-act="back"]'));
    const find = (view) => page(view).querySelector(`[data-with="${CSS.escape(id)}"]`);
    if (!find('list')) await press($('[data-act="new"]'));
    const row = find(at);
    if (!row) throw Error('通讯录里没有这个人');
    await reveal(row, hand);
    await press(row);
  }
  return {
    outside: ['say'],
    acts: {
      chat,
      async say({ who: from, text }, next, hand) {
        const here = reading(from);
        chats.add(app, from, { who: from, text }, here);
        if (!here) {
          kit.sound('sms', 0.6);
          kit.banner({ app, title: kit.person(from).name, text, who: from, open: () => kit.launch(app, { with: from }) });
        }
        await hand.wait(500);
      },
      async reply({ to, text }, next, hand) {
        await chat({ with: to }, next, hand);
        await hand.click(field);
        await hand.wait(300);
        await hand.type(field, text, 0.85);
        await hand.wait(260);
        await hand.click($('.and-send'));
        await hand.wait(420);
      },
    },
    open(args) {
      if (args?.with && !(at === 'talk' && who === args.with)) enterTalk(args.with);
    },
    enter: rows,
    cast() {
      rows();
      talk();
    },
    reset() {
      at = 'list';
      who = null;
      field.value = search.value = '';
      draft();
      rows();
      only(views, page('list'));
      $('[data-rows]').scrollTop = 0;
    },
    spot: (line) => (line.do === 'reply' && at === 'talk' && who === line.to ? field.closest('label') : line.do === 'say' && at === 'talk' && who === line.who ? $('.and-talk') : line.do === 'open' && at === 'list' ? page('list').querySelector(`[data-with="${CSS.escape(line.with)}"]`) : null),
    describe: () =>
      at === 'talk'
        ? { with: kit.person(who).name, messages: chats.get(app, who).messages.slice(-12).map((m) => (m.note ? m.note : `${kit.person(m.who).name}：${m.text ?? '[图片]'}`)), draft: field.value }
        : { conversations: chats.list(app).map((c) => ({ with: kit.person(c.id).name, last: latest(c.messages.at(-1)), unread: c.unread })) },
  };
}
