// 卫星：电脑版和手机版是同一份数据、同一套动作，只是版面不同。版面由系统清单里的 touch 决定。
import { icon } from './icons.js';
import { cells, deskBook, entry, escape, face, hash, person, phoneBook, row, talk as talkRows } from './rows.js';

const url = (name) => new URL(`../../../assets/weixing/${name}`, import.meta.url).href;
const plus = `<button class="wx-tool" title="更多">${icon('add')}</button>`;
const tool = (name, title, go = '') => `<button class="wx-tool" title="${title}"${go && ` data-go="${go}"`}>${icon(name)}</button>`;

const desk = `
  <nav class="wx-nav" data-part="卫星侧栏">
    <i class="wx-drag" data-drag></i>
    <span class="wx-mine"></span>
    <button data-go="tab" data-id="chats" title="聊天">${icon('chats')}${icon('chats-on')}<b class="wx-dot"></b></button>
    <button data-go="tab" data-id="contacts" title="通讯录">${icon('contacts')}${icon('contacts-on')}</button>
    <button title="收藏">${icon('fav')}</button>
    <button title="朋友圈">${icon('moments')}</button>
    <button title="小程序">${icon('mini')}</button>
    <button class="wx-low" title="手机">${icon('phone')}</button>
    <button title="更多">${icon('menu')}</button>
  </nav>
  <aside class="wx-side">
    <header>
      <i class="wx-drag" data-drag></i>
      <label class="wx-find" data-part="搜索框">${icon('search')}<input placeholder="搜索" data-go="find" /></label>
      ${plus}
    </header>
    <div class="wx-scroll" data-view="chats" data-part="会话列表"></div>
    <div class="wx-scroll" data-view="contacts" data-part="通讯录"></div>
    <div class="wx-scroll" data-view="found" data-part="搜索结果"></div>
  </aside>
  <main class="wx-main">
    <div class="wx-blank" data-part="空聊天区"><i class="wx-drag" data-drag></i>${icon('chats-on')}</div>
    <section class="wx-page wx-info" data-part="资料卡"><i class="wx-drag" data-drag></i><div class="wx-card"></div></section>
    <section class="wx-page wx-talk" data-part="聊天窗口">
      <header class="wx-bar" data-part="聊天标题"><i class="wx-drag" data-drag></i><h2></h2>${tool('more', '聊天信息')}</header>
      <div class="wx-scroll wx-says"><div></div></div>
      <footer class="wx-write">
        <div class="wx-tools" data-part="聊天工具栏">${tool('emoji', '表情')}${tool('file', '发送文件')}${tool('shot', '截图')}${tool('history', '聊天记录', 'log')}<span></span>${tool('call', '语音通话')}${tool('video', '视频通话')}</div>
        <textarea data-part="输入框" data-go="write" aria-label="输入消息"></textarea>
      </footer>
    </section>
  </main>
  <section class="wx-log" data-part="聊天记录窗口" hidden>
    <header><button data-go="unlog" title="关闭"></button><h2></h2></header>
    <label class="wx-find">${icon('search')}<input placeholder="搜索" aria-label="搜索聊天记录" /></label>
    <nav>${Object.entries({ all: '全部', image: '图片与视频', link: '链接' }).map(([id, name]) => `<button data-go="kind" data-id="${id}">${name}</button>`).join('')}</nav>
    <div class="wx-scroll"></div>
  </section>`;

const back = `<button class="wx-tool wx-back" data-go="back" title="返回">${icon('back')}<b></b></button>`;
const tabs = { chats: '卫星', contacts: '通讯录', discover: '发现', me: '我' };
const phone = `
  <section class="wx-home">
    <header class="wx-bar"><h2></h2><button class="wx-tool wx-seek" data-go="seek" title="搜索">${icon('search')}</button><button class="wx-tool wx-new" title="更多">${icon('plus')}${icon('invite')}</button></header>
    <div class="wx-scroll" data-view="chats" data-part="会话列表"><button class="wx-search" data-part="搜索框" data-go="seek">${icon('search')}搜索</button><div class="wx-rows"></div></div>
    <div class="wx-scroll" data-view="contacts" data-part="通讯录"><button class="wx-search" data-part="搜索框" data-go="seek">${icon('search')}搜索</button><div class="wx-rows"></div></div>
    <div class="wx-scroll" data-view="discover" data-part="发现页">${[
      [['c-moments', '朋友圈']],
      [['c-channels', '视屏号'], ['c-live', '直播']],
      [['c-scan', '扫一扫']],
      [['c-look', '瞧一瞧'], ['c-find', '找一找']],
      [['c-near', '附近']],
      [['c-mini', '小程序']],
    ].map(cells).join('')}</div>
    <div class="wx-scroll" data-view="me" data-part="我的页面"><div class="wx-mine"></div>${[
      [['c-pay', '服务']],
      [['c-fav', '收藏'], ['c-moments', '朋友圈'], ['c-card', '订单与卡包'], ['c-emoji', '表情']],
      [['c-set', '设置']],
    ].map(cells).join('')}</div>
    <nav class="wx-tabs" data-part="底部标签">${Object.entries(tabs).map(([id, name]) => `<button data-go="tab" data-id="${id}">${icon(id)}${icon(id + '-on')}<span>${name}</span><b class="wx-dot"></b></button>`).join('')}</nav>
  </section>
  <section class="wx-page wx-groups" data-part="群聊列表"><header class="wx-bar">${back}<h2>群聊</h2></header><div class="wx-scroll"></div></section>
  <section class="wx-page wx-info" data-part="资料卡"><header class="wx-bar">${back}${tool('more', '更多')}</header><div class="wx-scroll wx-card"></div></section>
  <section class="wx-page wx-seeking">
    <header class="wx-bar"><label class="wx-find" data-part="搜索框">${icon('search')}<input placeholder="搜索" data-go="find" /></label><button data-go="back">取消</button></header>
    <div class="wx-scroll" data-view="found" data-part="搜索结果"></div>
  </section>
  <section class="wx-page wx-talk" data-part="聊天窗口">
    <header class="wx-bar" data-part="聊天标题">${back}<h2></h2>${tool('more', '聊天信息')}</header>
    <div class="wx-scroll wx-says"><div></div></div>
    <footer class="wx-write">${tool('voice', '语音')}<textarea rows="1" enterkeyhint="send" data-part="输入框" data-go="write" aria-label="输入消息"></textarea>${tool('emoji', '表情')}${tool('plus', '更多功能')}<button class="wx-send" data-part="发送按钮" data-go="send">发送</button></footer>
  </section>`;

/** 换成新的几行，没变的行留着原来的元素，图片不会闪 */
function paint(box, rows) {
  const all = rows.join('');
  if (box.all === all) return;
  const old = box.rows ?? new Map();
  box.all = all;
  box.rows = new Map(
    rows.map((html) => {
      if (old.has(html)) return [html, old.get(html)];
      const made = document.createElement('template');
      made.innerHTML = html;
      return [html, made.content.firstElementChild];
    }),
  );
  box.replaceChildren(...box.rows.values());
}

export default function weixing(el, kit) {
  const { touch, id: system } = kit.system,
    { chats, id: app } = kit;
  el.innerHTML = `<div class="wx ${touch ? 'wx-phone' : 'wx-desk'} wx-${system}">${touch ? phone : desk}</div>`;
  el.firstElementChild.insertAdjacentHTML('beforeend', '<div class="wx-view" data-part="查看图片" data-bar="light" hidden><img alt="" decoding="sync"></div>');
  const wx = el.firstElementChild,
    viewer = wx.lastElementChild,
    $ = (selector) => wx.querySelector(selector),
    view = (name) => $(`[data-view="${name}"]`),
    talk = $('.wx-talk'),
    says = $('.wx-says'),
    input = $('.wx-write textarea'),
    find = $('.wx-find input'),
    log = $('.wx-log'),
    seek = log?.querySelector('input'),
    drafts = new Map();
  const known = (id) => [...kit.people(), ...kit.groups()].some((p) => p.id === id);
  const start = () => ({ tab: 'chats', chat: known(kit.world.chat) ? kit.world.chat : null, card: null, groups: false, seeking: false, log: null, folded: ['new', 'groups', 'official'] });
  let state = start();

  const isGroup = (id) => kit.person(id).kind === 'group';
  /** 正在看着这个聊天 */
  const viewing = (id) => state.chat === id && (touch || state.tab === 'chats') && kit.front(app);
  /** 列表里的会话。刚从通讯录点开、还没说过话的也在里面 */
  function sessions() {
    const list = chats.list(app);
    return state.chat && !list.some((c) => c.id === state.chat) ? [chats.get(app, state.chat), ...list] : list;
  }

  function draw() {
    const unread = chats.unread(app),
      count = unread > 99 ? '99+' : unread || '';
    for (const b of wx.querySelectorAll('[data-go="tab"]')) {
      b.classList.toggle('wx-on', b.dataset.id === state.tab);
      if (b.dataset.id === 'chats') b.querySelector('.wx-dot').textContent = count;
    }
    const list = sessions().map((c) => row(kit, c, { touch, on: !touch && c.id === state.chat, draft: c.id !== state.chat && drafts.get(c.id) }));
    if (touch) {
      wx.dataset.tab = state.tab;
      wx.dataset.on = state.chat ? 'talk' : state.seeking ? 'seeking' : state.card ? 'info' : state.groups ? 'groups' : '';
      $('.wx-home h2').textContent = tabs[state.tab] + (state.tab === 'chats' && count ? `(${count})` : '');
      $('.wx-back b').textContent = '';
      talk.querySelector('.wx-back b').textContent = count;
      for (const [name, on] of Object.entries({ groups: state.groups, info: state.card, seeking: state.seeking, talk: state.chat })) $('.wx-' + name).classList.toggle('wx-on', Boolean(on));
      paint(view('chats').querySelector('.wx-rows'), list);
      paint(view('contacts').querySelector('.wx-rows'), phoneBook(kit));
      paint($('.wx-groups .wx-scroll'), kit.groups().map((g) => person(kit, g, 'chat', 40)));
      paint($('.wx-mine'), [`<div>${face(kit, 'me', 64)}<div><h2>${escape(kit.person('me').name)}</h2><p><span>卫星号：${wxid('me')}</span>${icon('qr')}${icon('next')}</p><p><i>＋ 状态</i></p></div></div>`]);
    } else {
      paint($('.wx-mine'), [face(kit, 'me', 36)]);
      paint(view('chats'), list);
      paint(view('contacts'), deskBook(kit, state.folded, state.card));
      $('.wx-info').classList.toggle('wx-on', state.tab === 'contacts' && Boolean(state.card));
      talk.classList.toggle('wx-on', state.tab === 'chats' && Boolean(state.chat));
    }
    const words = find.value.trim(),
      tab = !touch && words ? 'found' : state.tab;
    for (const v of wx.querySelectorAll('[data-view]')) v.classList.toggle('wx-on', v.dataset.view === tab);
    paint(view('found'), found(words));
    if (state.card) paint($('.wx-card'), card(state.card));
    if (state.chat) drawTalk();
    if (log) drawLog();
  }
  /** 聊天记录：开着的时候 state.log 是在看哪一类 */
  function drawLog() {
    const words = seek.value.trim().toLowerCase(),
      fits = { all: () => true, image: (m) => m.image, link: (m) => /https?:\/\/|www\./.test(m.text ?? '') }[state.log],
      box = log.querySelector('.wx-scroll'),
      // 往上翻着的时候不拉回最下面
      stick = log.hidden || box.scrollTop + box.clientHeight > box.scrollHeight - 8;
    log.hidden = !state.log || !state.chat;
    if (log.hidden) return;
    log.querySelector('h2').textContent = `“${kit.person(state.chat).name}”的聊天记录`;
    for (const b of log.querySelectorAll('nav button')) b.classList.toggle('wx-on', b.dataset.id === state.log);
    const list = chats.record(app, state.chat).filter((m) => fits(m) && (!words || m.text?.toLowerCase().includes(words)));
    paint(box, list.length ? list.map((m) => entry(kit, m)) : ['<p class="wx-none">没有内容</p>']);
    if (stick || words) box.scrollTop = box.scrollHeight;
  }
  function drawTalk() {
    const chat = chats.get(app, state.chat),
      group = isGroup(chat.id),
      body = says.firstElementChild,
      last = chat.messages.at(-1)?.id,
      grows = says.last && last > says.last && says.of === chat.id && touch,
      before = body.offsetHeight;
    paint(talk.querySelector('h2'), [`<span>${escape(kit.person(chat.id).name)}</span>`, ...(group ? [`<i>(${kit.crowd(chat.id)})</i>`] : [])]);
    paint(body, talkRows(kit, chat, group, touch));
    if (says.last !== last || says.of !== chat.id) says.scrollTop = 0;
    Object.assign(says, { last, of: chat.id });
    const more = Math.min(body.offsetHeight - before, body.offsetHeight - says.clientHeight);
    if (grows && more > 0) body.animate([{ transform: `translateY(${more}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
  }

  const wxid = (id) => 'wxid_' + [...'0123456789'].map((c) => (hash(c + id) % 36).toString(36)).join('');
  function card(id) {
    const who = kit.person(id),
      group = isGroup(id),
      head = `<div class="wx-who">${face(kit, id, touch ? 64 : 60)}<div><h2>${escape(who.name)}</h2>${group ? `<p>${kit.crowd(id)} 位成员</p>` : `<p>卫星号：${wxid(id)}</p>`}</div></div>`;
    if (touch)
      return [head, cells([['', '朋友资料']]), cells([['', '朋友圈']]), `<div class="wx-acts"><button data-go="chat" data-id="${escape(id)}">${icon('chats')}发消息</button><button>${icon('video')}音视频通话</button></div>`];
    return [
      head,
      ...(group ? [] : ['<dl><dt>备注</dt><dd>点击添加备注</dd></dl>', '<dl><dt>朋友圈</dt><dd></dd></dl>']),
      `<div class="wx-acts"><button data-go="chat" data-id="${escape(id)}">${icon('chats')}发消息</button>${group ? '' : `<button>${icon('call')}语音聊天</button><button>${icon('video')}视频聊天</button>`}</div>`,
    ];
  }
  function found(words) {
    if (!words) return [];
    const part = (title, list) => {
      const hits = list.filter((p) => p.name.toLowerCase().includes(words.toLowerCase()));
      return hits.length ? [`<h4>${title}</h4>`, ...hits.map((p) => person(kit, p, 'chat', touch ? 40 : 36))] : [];
    };
    const all = [...part('联系人', kit.people()), ...part('群聊', kit.groups())];
    return all.length ? all : ['<p class="wx-none">无搜索结果</p>'];
  }

  /** 打出来的字变了：手机上加号和「发送」换着出现，长了就露出最后一行 */
  function typed() {
    wx.classList.toggle('wx-typed', Boolean(input.value.trim()));
    input.scrollTop = input.scrollHeight;
  }
  function look() {
    if (viewing(state.chat)) chats.read(app, state.chat);
  }
  function openChat(id) {
    if (state.chat !== id) {
      state.log = null;
      leave();
      input.value = drafts.get(id) ?? '';
      typed();
    }
    find.value = '';
    Object.assign(state, { tab: 'chats', chat: id, card: null, groups: false, seeking: false });
    draw();
    look();
    if (!touch) input.focus({ preventScroll: true });
  }
  /** 离开正开着的聊天，没发出去的字留成草稿 */
  function leave() {
    if (state.chat) drafts.set(state.chat, input.value.trim());
    if (touch) input.blur();
  }
  const go = {
    chat: openChat,
    write: () => input.focus({ preventScroll: true }),
    find: () => find.focus({ preventScroll: true }),
    tab(id) {
      find.value = '';
      state.tab = id;
      draw();
      look();
    },
    card(id) {
      state.card = id;
      draw();
    },
    groups() {
      state.groups = true;
      draw();
    },
    log() {
      seek.value = '';
      state.log = 'all';
      draw();
    },
    unlog() {
      state.log = null;
      draw();
    },
    kind(id) {
      state.log = id;
      draw();
      log.querySelector('.wx-scroll').scrollTop = 1e6;
    },
    fold(id) {
      state.folded = state.folded.includes(id) ? state.folded.filter((f) => f !== id) : [...state.folded, id];
      draw();
    },
    seek() {
      state.seeking = true;
      draw();
      find.focus({ preventScroll: true });
    },
    back() {
      if (state.chat) {
        leave();
        state.chat = null;
      } else if (state.seeking) {
        find.value = '';
        find.blur();
        state.seeking = false;
      } else if (state.card) state.card = null;
      else state.groups = false;
      draw();
    },
    send() {
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      typed();
      chats.add(app, state.chat, { who: 'me', text });
    },
  };

  let grab = null;
  /** 点聊天里的图片看大图，再点一下收起 */
  function zoom(img) {
    viewer.hidden = !img;
    if (img) viewer.firstElementChild.src = img.src;
    if (img && touch) input.blur();
  }
  async function shut(hand) {
    if (state.log) {
      await hand.click(log.querySelector('[data-go="unlog"]'));
      await hand.wait(260);
    }
    if (viewer.hidden) return;
    await hand.click(viewer);
    await hand.wait(260);
  }
  wx.addEventListener('click', (e) => {
    if (viewer.contains(e.target)) return zoom(null);
    if (e.target.matches('.wx-image') && !grab?.moved) return zoom(e.target);
    const { go: what, id } = e.target.closest('[data-go]')?.dataset ?? {};
    if (grab?.moved) return;
    look();
    go[what]?.(id);
  });
  // 点输入框旁边的按钮不丢掉光标，手机上键盘也就不会收起来
  wx.addEventListener('mousedown', (e) => {
    if (e.target.closest('.wx-write') && e.target !== input) e.preventDefault();
  });
  input.addEventListener('input', typed);
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    go.send();
  });
  find.addEventListener('input', draw);
  seek?.addEventListener('input', draw);
  // 手指按住一页往上推
  if (touch) {
    wx.addEventListener('pointerdown', (e) => {
      const box = e.target.closest('.wx-scroll');
      if (box === says) input.blur();
      grab = box && { box, y: e.clientY, top: box.scrollTop };
    });
    wx.addEventListener('pointermove', (e) => {
      if (!grab || !e.buttons) return;
      if (Math.abs(e.clientY - grab.y) > 6) grab.moved = true;
      if (grab.moved) grab.box.scrollTop = grab.top - (e.clientY - grab.y);
    });
  }
  chats.on((at) => (!at || at === app) && draw());

  /** 目标不在眼前时先把那一页滚过去 */
  async function reach(target, hand) {
    const box = target.closest('.wx-scroll');
    for (let turn = 0; box && turn < 40; turn++) {
      const b = box.getBoundingClientRect(),
        t = target.getBoundingClientRect(),
        off = t.top < b.top ? t.top - b.top - 40 : t.bottom > b.bottom ? t.bottom - b.bottom + 40 : 0,
        from = box.scrollTop,
        step = Math.max(-b.height * 0.6, Math.min(b.height * 0.6, off)),
        x = b.left + b.width / 2,
        y = b.top + b.height / 2;
      if (!off) return;
      if (touch) await hand.drag([x, y + step / 2], [x, y - step / 2], 260);
      else {
        await hand.walk([x, y]);
        for (let k = 1; k <= 12; k++) {
          box.scrollTop = from + (step * k) / 12;
          await hand.wait(16);
        }
      }
      if (Math.abs(box.scrollTop - from) < 1) return;
    }
  }
  async function tap(target, hand) {
    if (!target) throw Error('卫星里找不到这个人或群');
    await reach(target, hand);
    await hand.click(target);
    await hand.wait(touch ? 420 : 240);
  }
  const at = (box, id) => box.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const backOf = () => $(`.wx-${wx.dataset.on} [data-go="back"]`);
  const tabOf = (id) => $(`[data-go="tab"][data-id="${id}"]`);
  async function chat(line, next, hand) {
    const id = line.with;
    await shut(hand);
    if (viewing(id)) return;
    while (touch && wx.dataset.on) await tap(backOf(), hand);
    if (sessions().some((c) => c.id === id)) {
      if (state.tab !== 'chats' || find.value) await tap(tabOf('chats'), hand);
      return viewing(id) || tap(at(view('chats'), id), hand);
    }
    await tap(tabOf('contacts'), hand);
    const group = isGroup(id);
    if (touch && group) {
      await tap($('[data-go="groups"]'), hand);
      return tap(at($('.wx-groups'), id), hand);
    }
    const fold = group ? 'groups' : 'people';
    if (!touch && state.folded.includes(fold)) await tap(at(view('contacts'), fold), hand);
    await tap(at(view('contacts'), id), hand);
    await tap($('.wx-card [data-go="chat"]'), hand);
  }

  return {
    acts: {
      chat,
      async say(line, next, hand) {
        const id = line.to ?? line.who,
          seen = viewing(id) && !state.log,
          { name } = kit.person(id);
        chats.add(app, id, { who: line.who, text: line.text }, seen);
        kit.sound('weixingMessage', seen ? 0.2 : 0.7);
        if (!seen) kit.banner({ app, title: name, text: id === line.who ? line.text : `${kit.person(line.who).name}: ${line.text}`, open: () => kit.launch(app, { with: id }) });
        await hand.wait(1100);
      },
      async reply(line, next, hand) {
        await chat({ with: line.to }, next, hand);
        await hand.click(input);
        await hand.wait(touch ? 320 : 120);
        input.value = '';
        await hand.type(input, line.text);
        await hand.wait(220);
        if (touch) await hand.click($('.wx-send'));
        else hand.enter(input);
        await hand.wait(400);
      },
      /** 图片从 world.pics 里取，按名字找 */
      async pic(line, next, hand) {
        const id = line.to ?? line.who,
          seen = viewing(id) && !state.log,
          image = kit.world.pics[line.text];
        if (!image) throw Error('没有准备这张图片：' + line.text);
        chats.add(app, id, { who: line.who, image }, seen);
        kit.sound('weixingMessage', seen ? 0.2 : 0.7);
        if (!seen) kit.banner({ app, title: kit.person(id).name, text: id === line.who ? '[图片]' : `${kit.person(line.who).name}: [图片]`, open: () => kit.launch(app, { with: id }) });
        await hand.wait(1100);
      },
      /** 点开聊天里最新的一张图片，看着不动。下一句要用到聊天时自己收起 */
      async unlook(line, next, hand) {
        await shut(hand);
        return hand.wait(300);
      },
      async look(line, next, hand) {
        await shut(hand);
        const img = [...says.querySelectorAll('.wx-image')].at(-1);
        if (!img?.offsetWidth) throw Error('正开着的聊天里没有图片');
        await reach(img, hand);
        await hand.click(img);
        await hand.wait(900);
      },
      /** 翻和这个人的聊天记录，指着最下面那条。已经开着就直接看 */
      async log(line, next, hand) {
        if (!state.log || state.chat !== line.with) {
          await chat({ with: line.with }, next, hand);
          await hand.click($('.wx-tools [data-go="log"]'));
          await hand.wait(500);
        }
        const last = log.querySelector('.wx-entry:last-child p');
        if (last) await hand.walk(last);
        await hand.wait(300);
      },
      async unlog(line, next, hand) {
        await shut(hand);
      },
      /** 聊天记录里自己多出一条，聊天窗口里看不到 */
      async ahead(line, next, hand) {
        chats.foretell(app, line.to ?? line.who, { who: line.who, text: line.text, time: line.time });
        await hand.wait(200);
      },
      /** 没有人碰，字自己一个个出现，然后发出去。对方的聊天没开着就直接发 */
      async ghost(line, next, hand) {
        if (!viewing(line.to)) chats.add(app, line.to, { who: 'me', text: line.text });
        else {
          zoom(null);
          input.value = '';
          for (const char of line.text) {
            input.value += char;
            typed();
            await hand.wait(150);
          }
          await hand.wait(700);
          go.send();
        }
        await hand.wait(900);
      },
      async recall(line, next, hand) {
        const said = (c) => c.messages.findLast((m) => m.who === line.who && !m.note)?.id ?? 0,
          [latest] = chats.list(app).sort((a, b) => said(b) - said(a));
        if (!latest || !said(latest)) throw Error('没有可以撤回的消息');
        chats.recall(app, latest.id, line.who);
        await hand.wait(900);
      },
    },
    outside: ['say', 'recall', 'pic', 'ghost', 'ahead'],
    open(args) {
      if (args?.with) openChat(args.with);
      else if (!touch && state.chat) input.focus({ preventScroll: true });
      look();
    },
    enter: draw,
    cast: draw,
    reset() {
      zoom(null);
      drafts.clear();
      input.value = find.value = '';
      if (seek) seek.value = '';
      input.blur();
      typed();
      state = start();
      draw();
      for (const box of wx.querySelectorAll('.wx-scroll')) box.scrollTop = 0;
      for (const move of wx.getAnimations({ subtree: true })) move.finish();
    },
    spot(line) {
      const id = ['open', 'log'].includes(line.do) ? line.with : line.do === 'look' ? state.chat : (line.to ?? (line.do === 'reply' ? null : line.who));
      if (['log', 'ahead'].includes(line.do) && state.log) return [...log.querySelectorAll('.wx-entry')].findLast((m) => !line.text || m.innerText.includes(line.text));
      if (state.chat !== id || (!touch && state.tab !== 'chats')) {
        if (touch && wx.dataset.on) return backOf();
        const there = at(view('chats'), id);
        return there?.offsetWidth ? there : tabOf('chats');
      }
      if (line.do === 'open') return talk.querySelector('h2');
      if (line.do === 'log' || line.do === 'ahead') return $('.wx-tools [data-go="log"]');
      if (['reply', 'ghost'].includes(line.do)) return input;
      if (line.do === 'look') return [...says.querySelectorAll('.wx-image')].at(-1);
      return [...says.querySelectorAll(`[data-who="${CSS.escape(line.who)}"]`)].findLast((m) => !line.text || m.innerText.includes(line.text));
    },
    describe() {
      const page = touch && state.seeking ? '搜索' : touch && state.groups ? '群聊' : tabs[state.tab],
        open = (touch || state.tab === 'chats') && state.chat,
        shown = !open && (touch || state.tab === 'contacts') && state.card,
        name = (id) => (id === 'me' ? '我' : kit.person(id).name);
      return {
        page: open ? '聊天' : shown ? '资料卡' : page,
        ...(open && {
          with: name(open),
          messages: chats.get(app, open).messages.slice(-12).map((m) => m.note ?? `${name(m.who)}：${m.image ? '[图片]' : m.text}`),
          draft: input.value,
          ...(state.log && { history: chats.record(app, open).slice(-12).map((m) => `${m.time.slice(5, 16)} ${name(m.who)}：${m.image ? '[图片]' : m.text}`) }),
          ...(!viewer.hidden && { viewing: '正在看大图' }),
        }),
        ...(shown && { card: name(shown) }),
        unread: chats.list(app).filter((c) => c.unread).map((c) => `${name(c.id)}（${c.unread}）`),
      };
    },
  };
}
weixing.sounds = { weixingMessage: url('message.wav') };
