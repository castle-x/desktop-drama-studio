// 信息：会话列表、对话、新信息。对方是一串号码时按短信（绿色），其余按 oMessage（蓝色）。
import { avatar, BOUNCE, esc, glyph, isNumber, long, pages, parse, sheet, short, SMOOTH, tap, today } from './ui.js';

const GAP = 15 * 6e4;

export default function messages(el, kit) {
  el.innerHTML = `
    <section class="ios-page ios-threads"><div class="ios-scroll"><h1 class="ios-title">信息</h1><div class="ios-rows"></div></div>
      <header class="ios-top"><button type="button" class="ios-round ios-word ios-glass">编辑</button><button type="button" class="ios-round ios-glass">${glyph('filter')}</button></header>
      <footer class="ios-foot"><div class="ios-field ios-glass">${glyph('search', 21)}<span>搜索</span>${glyph('mic', 21)}</div><button type="button" class="ios-round ios-new ios-glass">${glyph('compose', 26)}</button></footer></section>
    <section class="ios-page ios-talk" hidden><div class="ios-scroll"><div class="ios-thread"></div></div>
      <header class="ios-top"><button type="button" class="ios-round ios-back ios-glass">${glyph('back')}<b></b></button><button type="button" class="ios-round ios-glass">${glyph('video', 26)}</button><div class="ios-whom"></div></header>
      <footer class="ios-foot"><button type="button" class="ios-round ios-glass">${glyph('plus')}</button><div class="ios-field ios-compose ios-glass"><textarea rows="1"></textarea><button type="button" class="ios-send" hidden>${glyph('up', 20)}</button><span class="ios-dictate">${glyph('mic', 21)}</span></div></footer></section>
    <section class="ios-sheet ios-fresh" hidden><header><h2>新信息</h2><button type="button" class="ios-round ios-close">${glyph('close', 22)}</button></header><label>收件人：<input type="text" autocomplete="off" spellcheck="false"></label><div class="ios-people"></div></section>`;
  const $ = (selector) => el.querySelector(selector),
    [list, talk, fresh, rows, thread, scroll, input, send, to, people] = ['.ios-threads', '.ios-talk', '.ios-fresh', '.ios-rows', '.ios-thread', '.ios-talk .ios-scroll', '.ios-compose textarea', '.ios-send', '.ios-fresh input', '.ios-people'].map($);
  const view = pages(list);
  let who = null,
    count = 0;

  const last = (chat) => chat.messages.at(-1);
  function drawList() {
    const now = today(kit);
    rows.innerHTML = kit.chats
      .list(kit.id)
      .map((chat) => {
        const person = kit.person(chat.id),
          said = last(chat);
        return `<button type="button" class="ios-row${chat.unread ? ' ios-unread' : ''}" data-chat="${esc(chat.id)}">${avatar(person)}<span class="ios-row-text"><span><b>${esc(person.name)}</b><time>${esc(short(said.time, now))}</time>${glyph('next', 15)}</span><p>${esc(said.image ? '附件：1张图像' : said.note ?? said.text)}</p></span></button>`;
      })
      .join('');
    const more = kit.chats.unread(kit.id) - (who ? kit.chats.get(kit.id, who).unread : 0);
    $('.ios-back b').textContent = more || '';
    $('.ios-back').classList.toggle('ios-word', more > 0);
  }
  function drawTalk(moving) {
    if (!who) return;
    const person = kit.person(who),
      sms = isNumber(person.name),
      now = today(kit),
      { messages: said } = kit.chats.get(kit.id, who);
    $('.ios-whom').innerHTML = `${avatar(person)}<span class="ios-glass">${esc(person.name)}${glyph('next', 11)}</span>`;
    input.placeholder = sms ? '信息 · 短信' : 'oMessage 信息';
    talk.classList.toggle('ios-sms', sms);
    let before = null;
    thread.innerHTML = said
      .map((m, i) => {
        const at = parse(m.time),
          after = said[i + 1],
          gap = !before || (at && parse(before.time) ? at - parse(before.time) > GAP : m.time !== before.time);
        const head = gap && m.time ? `<div class="ios-when">${i ? '' : `<span>${sms ? '短信' : 'oMessage 信息'}</span>`}<span><b>${esc(long(m.time, now)[0])}</b> ${long(m.time, now)[1]}</span></div>` : '';
        const near = after && after.who === m.who && !after.note && !(parse(after.time) - at > GAP);
        before = m;
        if (m.note) return `${head}<div class="ios-when">${esc(m.note)}</div>`;
        const mine = m.who === 'me';
        return `${head}<div class="ios-said${mine ? ' ios-mine' : ''}${near ? '' : ' ios-end'}">${m.image ? `<img src="${esc(m.image)}" alt="">` : `<p>${esc(m.text)}</p>`}</div>${mine && !after && !sms ? '<div class="ios-sent">已送达</div>' : ''}`;
      })
      .join('');
    const old = scroll.scrollTop;
    scroll.scrollTop = scroll.scrollHeight;
    if (!moving || said.length <= count) return void (count = said.length);
    count = said.length;
    // 旧的往上让，新的一句从输入框那边长出来
    const bubble = [...thread.querySelectorAll('.ios-said')].at(-1),
      up = scroll.scrollTop - old;
    if (up > 0) thread.animate([{ transform: `translateY(${up}px)` }, { transform: 'translateY(0)' }], { duration: 420, easing: SMOOTH });
    bubble.animate([{ transform: 'translateY(26px) scale(0.72)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 480, easing: BOUNCE });
    thread.querySelector('.ios-sent')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: 900 });
  }
  const viewing = (id) => kit.front(kit.id) && view.now() === talk && who === id && fresh.hidden;
  function openTalk(id, still) {
    who = id;
    count = Infinity;
    input.value = '';
    ready();
    kit.chats.read(kit.id, id);
    drawTalk();
    view.go(talk, still);
    scroll.scrollTop = scroll.scrollHeight;
  }
  const ready = () => {
    send.hidden = !input.value.trim();
    $('.ios-dictate').hidden = !send.hidden;
  };
  function drawPeople() {
    const text = to.value.trim();
    people.innerHTML = kit
      .people()
      .filter((p) => p.name.includes(text))
      .map((p) => `<button type="button" class="ios-row" data-to="${esc(p.id)}">${avatar(p)}<span class="ios-row-text"><b>${esc(p.name)}</b></span></button>`)
      .join('');
  }
  function submit() {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    ready();
    kit.chats.add(kit.id, who, { who: 'me', text });
    kit.sound('sent');
  }
  kit.chats.on((app, id) => {
    if (app && app !== kit.id) return;
    drawList();
    if (id === who) drawTalk(true);
  });
  new ResizeObserver(() => (scroll.scrollTop = scroll.scrollHeight)).observe(scroll);

  el.addEventListener('click', (e) => {
    const at = (selector) => e.target.closest(selector);
    if (at('[data-chat]')) openTalk(at('[data-chat]').dataset.chat);
    else if (at('.ios-back')) {
      input.blur();
      view.back(list);
    } else if (at('.ios-new')) {
      to.value = '';
      drawPeople();
      sheet(fresh, true);
      to.focus({ preventScroll: true });
    } else if (at('.ios-close')) {
      to.blur();
      sheet(fresh, false);
    } else if (at('[data-to]')) {
      to.blur();
      openTalk(at('[data-to]').dataset.to, true);
      sheet(fresh, false);
    } else if (at('.ios-send')) submit();
    else if (at('.ios-thread')) input.blur();
  });
  input.addEventListener('input', ready);
  to.addEventListener('input', drawPeople);

  async function go(id, hand) {
    if (viewing(id)) return;
    if (!fresh.hidden) {
      await hand.click($('.ios-close'));
      await hand.wait(500);
    }
    if (view.now() === talk) {
      if (who === id) return;
      await hand.click($('.ios-back'));
      await hand.wait(480);
    }
    const row = () => rows.querySelector(`[data-chat="${CSS.escape(id)}"]`);
    if (row()) await tap(hand, row());
    else {
      await hand.click($('.ios-new'));
      await hand.wait(560);
      await hand.type(to, kit.person(id).name, 1);
      await hand.wait(260);
      await tap(hand, people.querySelector(`[data-to="${CSS.escape(id)}"]`) ?? people);
    }
    await hand.wait(520);
  }
  return {
    acts: {
      chat: (line, next, hand) => go(line.with, hand),
      async reply(line, next, hand) {
        await go(line.to, hand);
        if (document.activeElement !== input) {
          await hand.click(input);
          await hand.wait(380);
        }
        await hand.type(input, line.text, 0.85);
        await hand.wait(220);
        await hand.click(send);
        await hand.wait(620);
      },
      async say(line, next, hand) {
        const id = line.to ?? line.who,
          seen = viewing(id),
          name = kit.person(line.who).name;
        kit.chats.add(kit.id, id, { who: line.who, text: line.text }, seen);
        kit.sound('sms');
        if (!seen) kit.banner({ app: kit.id, title: name, text: line.text, open: () => kit.launch(kit.id, { with: id }) });
        await hand.wait(900);
      },
    },
    outside: ['say'],
    open: (args) => args?.with && openTalk(args.with, true),
    reset() {
      who = null;
      sheet(fresh, false, true);
      view.back(list, true);
      list.querySelector('.ios-scroll').scrollTop = 0;
      drawList();
    },
    enter() {
      drawList();
      drawTalk();
    },
    cast() {
      drawList();
      drawTalk();
    },
    spot(line) {
      const id = line.do === 'open' ? line.with : line.do === 'reply' ? line.to : (line.to ?? line.who);
      if (!viewing(id)) return rows.querySelector(`[data-chat="${CSS.escape(id)}"]`);
      return line.do === 'reply' ? input : line.do === 'say' ? [...thread.querySelectorAll('.ios-said')].at(-1) : $('.ios-whom');
    },
    describe: () =>
      view.now() === talk
        ? { page: '对话', with: kit.person(who).name, messages: kit.chats.get(kit.id, who).messages.slice(-12).map((m) => m.note ?? `${kit.person(m.who).name}：${m.text ?? '[图片]'}`), draft: input.value }
        : { page: '列表', chats: kit.chats.list(kit.id).map((c) => `${kit.person(c.id).name}：${last(c).note ?? last(c).text ?? '[图片]'}${c.unread ? `（${c.unread} 条未读）` : ''}`) },
  };
}
