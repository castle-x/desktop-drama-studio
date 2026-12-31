// 卫星：电脑版和手机版是同一份数据、同一套动作，只是版面不同。版面由系统清单里的 touch 决定。
// 电脑上的 OO（../oo/）用的也是这一套，名字、侧栏、工具栏和提示音由 skin 给，样子在它自己的样式里。
import { playData } from '../../audio.js';
import { icon } from './icons.js';
import { cells, deskBook, entry, escape, face, hash, person, phoneBook, plain, progress, row, talk as talkRows } from './rows.js';

const url = (name) => new URL(`../../../assets/weixing/${name}`, import.meta.url).href;
const plus = `<button class="wx-tool" title="更多">${icon('add')}</button>`;
export const tool = (name, title, go = '') => `<button class="wx-tool" title="${title}"${go && ` data-go="${go}"`}>${icon(name)}</button>`;

const desk = (skin) => `
  <nav class="wx-nav" data-part="${skin.name}侧栏">
    <i class="wx-drag" data-drag></i>
    <span class="wx-mine"></span>
    <button data-go="tab" data-id="chats" title="聊天">${icon('chats')}${icon('chats-on')}<b class="wx-dot"></b></button>
    <button data-go="tab" data-id="contacts" title="通讯录">${icon('contacts')}${icon('contacts-on')}</button>
    ${skin.nav}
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
      <header class="wx-bar" data-part="聊天标题"><i class="wx-drag" data-drag></i><h2></h2>${skin.top}</header>
      <div class="wx-scroll wx-says"><div></div></div>
      <footer class="wx-write">
        <div class="wx-tools" data-part="聊天工具栏">${skin.tools}</div>
        <textarea data-part="输入框" data-go="write" aria-label="输入消息"></textarea>${skin.foot ?? ''}
      </footer>
      ${skin.roster ? '<aside class="wx-roster" data-part="群成员" hidden></aside>' : ''}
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

/** 编码错乱的样子：先是「锟斤拷」，后面是这句话按 UTF-8 存、按 GBK 读出来的字。同一句每次都一样 */
const garble = (text) => '锟斤拷' + new TextDecoder('gbk').decode(new TextEncoder().encode(text)).replace(/[^\p{Script=Han}]/gu, '');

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

export const chatApp = (skin) => function (el, kit) {
  const { touch, id: system } = kit.system,
    { chats, id: app } = kit;
  el.innerHTML = `<div class="wx ${touch ? 'wx-phone' : 'wx-desk'} wx-${system} ${skin.look ?? ''}">${touch ? phone : desk(skin)}</div>`;
  el.firstElementChild.insertAdjacentHTML('beforeend', '<div class="wx-view" data-part="查看图片" data-bar="light" hidden><img alt="" decoding="sync"></div>');
  const wx = el.firstElementChild,
    viewer = wx.lastElementChild,
    big = viewer.firstElementChild,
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
  /** 聊天就在眼前，没被聊天记录窗口挡住 */
  const watching = (id) => viewing(id) && (!state.log || Boolean(state.aside));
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
    log.style.translate = state.aside ? state.aside.map((n) => n + 'px').join(' ') : '';
    const list = chats.record(app, state.chat).filter((m) => fits(m) && (!words || (m.text ?? m.file)?.toLowerCase().includes(words)));
    paint(box, [...(list.length ? list.map((m) => entry(kit, m)) : ['<p class="wx-none">没有内容</p>']), ...(state.loading ? ['<p class="wx-loading"><i></i></p>'] : [])]);
    drawFiles(box);
    if (stick || words) box.scrollTop = box.scrollHeight;
  }
  /** 文件卡片上收到多少了 */
  function drawFiles(box) {
    for (const el of box.querySelectorAll('.wx-file')) {
      const m = chats.get(app, state.chat).messages.find((one) => String(one.id) === el.dataset.id);
      if (m) progress(kit, el, m);
    }
  }
  /** 收文件：大的边收边走进度，收完放进「下载」。换了一场就不收了 */
  function take(m) {
    const mine = round,
      ms = /[GT]B|[3-9]\d MB|\d{3}(\.\d+)? MB/.test(kit.fileSize(m.file)) ? 2800 : 500,
      start = performance.now();
    return new Promise((done) => {
      const tick = () => {
        if (mine !== round) return done();
        m.got = Math.min(1, (performance.now() - start) / ms);
        if (m.got === 1) kit.receive(m.file);
        for (const box of [says, log?.querySelector('.wx-scroll')]) if (box && state.chat) drawFiles(box);
        if (m.got === 1) done();
        else setTimeout(tick, 60);
      };
      tick();
    });
  }
  function drawTalk() {
    const chat = chats.get(app, state.chat),
      group = isGroup(chat.id),
      body = says.firstElementChild,
      last = chat.messages.at(-1)?.id,
      grows = says.last && last > says.last && says.of === chat.id && touch,
      before = body.offsetHeight;
    paint(talk.querySelector('h2'), [`<span>${escape(kit.person(chat.id).name)}</span>`, ...(group ? [`<i>(${kit.crowd(chat.id)})</i>`] : [])]);
    if (skin.roster) {
      const box = talk.querySelector('.wx-roster');
      box.hidden = !group;
      if (group) paint(box, skin.roster(kit, chat.id));
    }
    paint(body, talkRows(kit, chat, group, touch));
    drawFiles(body);
    if (says.last !== last || says.of !== chat.id) says.scrollTop = 0;
    Object.assign(says, { last, of: chat.id });
    const more = Math.min(body.offsetHeight - before, body.offsetHeight - says.clientHeight);
    if (grows && more > 0) body.animate([{ transform: `translateY(${more}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
  }

  const wxid = skin.number;
  function card(id) {
    const who = kit.person(id),
      group = isGroup(id),
      head = `<div class="wx-who">${face(kit, id, touch ? 64 : 60)}<div><h2>${escape(who.name)}</h2>${group ? `<p>${kit.crowd(id)} 位成员</p>` : `<p>${skin.name}号：${wxid(id)}</p>`}</div></div>`;
    if (touch)
      return [head, cells([['', '朋友资料']]), cells([['', '朋友圈']]), `<div class="wx-acts"><button data-go="chat" data-id="${escape(id)}">${icon('chats')}发消息</button><button>${icon('video')}音视频通话</button></div>`];
    return [
      head,
      ...(group ? [] : ['<dl><dt>备注</dt><dd>点击添加备注</dd></dl>', `<dl><dt>${skin.moments}</dt><dd></dd></dl>`]),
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
      Object.assign(state, { log: 'all', aside: null });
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
    file(id) {
      const m = chats.get(app, state.chat).messages.find((one) => String(one.id) === id);
      if ((m?.got ?? 1) === 1) kit.openFile?.(m.file, says.querySelector(`.wx-file[data-id="${id}"] .wx-icon`));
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
  let hush = null;
  let round = 0; // 第几遍，回到开头就加一
  /** 点聊天里的图片看大图，再点一下收起 */
  function zoom(img) {
    hush?.();
    hush = null;
    big.style.transform = '';
    viewer.hidden = !img;
    if (img) big.src = img.src;
    if (img && touch) input.blur();
  }
  /** 点开视频，从头放到尾，停在最后一帧。中途收起就不放了 */
  async function roll(img, wait) {
    const { fps, frames, sound } = kit.world.videos[img.dataset.video],
      pictures = frames.map((src) => Object.assign(new Image(), { src }));
    await Promise.all(pictures.map((p) => p.decode().catch(() => {})));
    zoom(img);
    const mine = (hush = playData(sound)),
      start = performance.now();
    for (;;) {
      const at = Math.min(frames.length - 1, Math.floor(((performance.now() - start) / 1000) * fps));
      if (big.src !== frames[at]) big.src = frames[at];
      if (at === frames.length - 1) return;
      await wait(16);
      if (hush !== mine) return;
    }
  }
  const tick = (ms) => new Promise((done) => setTimeout(done, ms));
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
    if (e.target.matches('.wx-image') && !grab?.moved) {
      if (!e.target.dataset.video) return zoom(e.target);
      // 照剧本点的时候由那一句来放，这里只管人点的
      return kit.world.scripted ? undefined : roll(e.target, tick);
    }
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
  // 聊天记录窗口按住标题栏拖走，留在屏幕里面。aside 是离原来的位置多远
  log?.firstElementChild.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return;
    const [x, y] = state.aside ?? [0, 0],
      home = log.getBoundingClientRect(),
      all = kit.root.getBoundingClientRect(),
      keep = (move, low, high) => Math.round(Math.max(Math.min(low, 0), Math.min(move, Math.max(high, 0)))),
      done = new AbortController();
    document.addEventListener(
      'pointermove',
      (now) => {
        state.aside = [
          x + keep(now.clientX - e.clientX, all.left + 8 - home.left, all.right - 8 - home.right),
          y + keep(now.clientY - e.clientY, all.top + 38 - home.top, all.bottom - 8 - home.bottom),
        ];
        drawLog();
      },
      done,
    );
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => done.abort(), done);
  });
  // 收完的文件能直接拖走，外壳没有给 carry 就是这台设备拖不了
  says.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.wx-file'),
      m = card && chats.get(app, state.chat).messages.find((one) => String(one.id) === card.dataset.id);
    if (m && !e.button && (m.got ?? 1) === 1) kit.carry?.(e, card.querySelector('.wx-icon'), ['下载', m.file]);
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
    if (!target) throw Error(skin.name + '里找不到这个人或群');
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
          seen = watching(id),
          { name } = kit.person(id);
        chats.add(app, id, { who: line.who, text: line.text }, seen);
        kit.sound(skin.sound, seen ? 0.2 : 0.7);
        if (!seen) kit.banner({ app, title: name, text: id === line.who ? line.text : `${kit.person(line.who).name}: ${line.text}`, open: () => kit.launch(app, { with: id }) });
        await hand.wait(1100);
      },
      async reply(line, next, hand) {
        await chat({ with: line.to }, next, hand);
        await hand.click(input);
        await hand.wait(touch ? 320 : 120);
        input.value = '';
        // 电脑上有输入法，中文一个拼音一个拼音打；手机的键盘自己会跟着字动
        if (kit.compose) await kit.compose(hand, input, line.text);
        else await hand.type(input, line.text);
        await hand.wait(220);
        if (touch) await hand.click($('.wx-send'));
        else hand.enter(input);
        await hand.wait(400);
      },
      /** 图片从 world.pics 里取，按名字找 */
      async pic(line, next, hand) {
        const id = line.to ?? line.who,
          seen = watching(id),
          image = kit.world.pics[line.text];
        if (!image) throw Error('没有准备这张图片：' + line.text);
        chats.add(app, id, { who: line.who, image }, seen);
        kit.sound(skin.sound, seen ? 0.2 : 0.7);
        if (!seen) kit.banner({ app, title: kit.person(id).name, text: id === line.who ? '[图片]' : `${kit.person(line.who).name}: [图片]`, open: () => kit.launch(app, { with: id }) });
        await hand.wait(1100);
      },
      /** 视频从 world.videos 里取，按名字找 */
      async video(line, next, hand) {
        const id = line.to ?? line.who,
          seen = watching(id),
          image = kit.world.videos[line.text]?.frames[0];
        if (!image) throw Error('没有准备这段视频：' + line.text);
        chats.add(app, id, { who: line.who, image, video: line.text }, seen);
        kit.sound(skin.sound, seen ? 0.2 : 0.7);
        if (!seen) kit.banner({ app, title: kit.person(id).name, text: id === line.who ? '[视频]' : `${kit.person(line.who).name}: [视频]`, open: () => kit.launch(app, { with: id }) });
        await hand.wait(1100);
      },
      /** 发来一个文件，收完放进「下载」。内容用 world.later['下载/名字'] 准备好的 */
      async sendfile(line, next, hand) {
        if (!kit.receive) throw Error('这台设备收不了文件');
        const id = line.to ?? line.who,
          seen = watching(id),
          said = chats.add(app, id, { who: line.who, file: line.text, got: 0 }, seen).messages.at(-1);
        kit.sound(skin.sound, seen ? 0.2 : 0.7);
        if (!seen) kit.banner({ app, title: kit.person(id).name, text: id === line.who ? plain(said) : `${kit.person(line.who).name}: ${plain(said)}`, open: () => kit.launch(app, { with: id }) });
        await Promise.race([take(said), hand.wait(3300)]);
        await hand.wait(700);
      },
      /** 点开最新的一段视频，看完，停在最后一帧 */
      async watch(line, next, hand) {
        await shut(hand);
        const img = [...says.querySelectorAll('[data-video]')].at(-1);
        if (!img?.offsetWidth) throw Error('正开着的聊天里没有视频');
        await reach(img, hand);
        await hand.click(img);
        // 指针挪开，不挡着看
        if (!touch) {
          const { right, bottom } = wx.getBoundingClientRect();
          hand.walk([Math.round(right - 60), Math.round(bottom - 40)]).catch(() => {});
        }
        await roll(img, hand.wait);
        await hand.wait(300);
      },
      /** 大图开着时，凑近看其中一处。x、y 是这处在图片里的位置，百分比 */
      async magnify(line, next, hand) {
        if (viewer.hidden) throw Error('先点开图片');
        const all = viewer.getBoundingClientRect(),
          k = Math.min(all.width / big.naturalWidth, all.height / big.naturalHeight),
          dx = (line.x / 100 - 0.5) * big.naturalWidth * k,
          dy = (line.y / 100 - 0.5) * big.naturalHeight * k,
          from = +(big.style.transform.match(/scale\(([\d.]+)\)/)?.[1] ?? 1);
        // 指针停在要看的地方旁边，不挡住它
        if (!touch) await hand.walk([Math.round(all.left + all.width / 2 + dx + 110), Math.round(all.top + all.height / 2 + dy + 90)]);
        await hand.wait(200);
        const start = performance.now();
        for (let t = 0; t < 1; ) {
          t = Math.min(1, (performance.now() - start) / 1100);
          const near = t * t * (3 - 2 * t),
            s = from * (line.z / from) ** near,
            pull = from > 1 ? 1 : (1 - 1 / s) / (1 - 1 / line.z);
          big.style.transform = `translate(${(-dx * s * pull).toFixed(2)}px, ${(-dy * s * pull).toFixed(2)}px) scale(${s.toFixed(4)})`;
          await hand.wait(16);
        }
        await hand.wait(300);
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
      /** 把聊天记录窗口拖到聊天的左边，指着最下面那条，再指聊天里最后一句：两边对着看 */
      async aside(line, next, hand) {
        if (!state.log) throw Error('还没有打开聊天记录');
        const bar = log.firstElementChild.getBoundingClientRect(),
          from = [Math.round(bar.left + bar.width * 0.72), Math.round(bar.top + bar.height / 2)],
          away = talk.getBoundingClientRect().left - 12 - bar.right;
        await hand.drag(from, [Math.max(from[0] + away, 20), from[1]], 900);
        await hand.wait(500);
        const last = log.querySelector('.wx-entry:last-child p'),
          said = [...says.querySelectorAll('[data-who]')].at(-1);
        if (last) await hand.walk(last);
        await hand.wait(700);
        // 停在这句话旁边，不挡字
        if (said) {
          const { right, bottom } = said.getBoundingClientRect(),
            edge = says.getBoundingClientRect().right;
          await hand.walk([Math.round(Math.min(right + 90, edge - 70)), Math.round(bottom - 4)]);
        }
        await hand.wait(400);
      },
      /** 聊天记录里自己多出一条，聊天窗口里看不到。正开着聊天记录时，当着面加载出来 */
      async ahead(line, next, hand) {
        const id = line.to ?? line.who,
          told = () => chats.foretell(app, id, { who: line.who, text: line.text, time: line.time });
        if (!state.log || state.chat !== id) {
          told();
          return hand.wait(200);
        }
        try {
          state.loading = true;
          drawLog();
          await hand.wait(900);
        } finally {
          state.loading = false;
        }
        told();
        log.querySelector('.wx-entry:last-child')?.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
        await hand.wait(300);
      },
      /** 没有人碰，也没有输入法：乱码一阵一阵冒出来，发出去以后才变成看得懂的话 */
      async garble(line, next, hand) {
        if (!viewing(line.to)) {
          chats.add(app, line.to, { who: 'me', text: line.text });
          return hand.wait(900);
        }
        if (!viewer.hidden) {
          zoom(null);
          await hand.wait(700);
        }
        const mask = garble(line.text),
          size = [...mask].length,
          real = [...line.text];
        input.value = '';
        for (const [i, char] of [...mask].entries()) {
          input.value += char;
          typed();
          await hand.wait([60, 45, 260, 50, 50, 320, 70][i % 7]);
        }
        await hand.wait(900);
        input.value = '';
        typed();
        const said = chats.add(app, line.to, { who: 'me', text: line.text, mask }).messages.at(-1);
        try {
          await hand.wait(700);
          for (let k = 1; k < real.length; k++) {
            said.mask = real.slice(0, k).join('') + [...mask].slice(Math.round((size * k) / real.length)).join('');
            draw();
            await hand.wait(70);
          }
        } finally {
          delete said.mask;
          draw();
        }
        await hand.wait(900);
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
      /** 对方抖了一下窗口：开着就整个窗口抖，没开着就来一条通知 */
      async shake(line, next, hand) {
        const id = line.to ?? line.who,
          seen = watching(id);
        chats.add(app, id, { who: line.who, note: `"${kit.person(line.who).name}"给你发送了一个窗口抖动` }, seen);
        kit.sound(skin.sound, seen ? 0.5 : 0.7);
        if (seen) (wx.closest('[data-win]') ?? wx).animate([0, -9, 8, -8, 7, -6, 5, -3, 0].map((x, i) => ({ translate: `${x}px ${i % 2 ? 3 : 0}px` })), { duration: 620 });
        else kit.banner({ app, title: kit.person(id).name, text: '[窗口抖动]', open: () => kit.launch(app, { with: id }) });
        await hand.wait(1100);
      },
      async recall(line, next, hand) {
        const said = (c) => c.messages.findLast((m) => m.who === line.who && !m.note)?.id ?? 0,
          [latest] = chats.list(app).sort((a, b) => said(b) - said(a));
        if (!latest || !said(latest)) throw Error('没有可以撤回的消息');
        chats.recall(app, latest.id, line.who);
        await hand.wait(900);
      },
    },
    outside: ['say', 'recall', 'pic', 'video', 'sendfile', 'ghost', 'garble', 'ahead', 'shake'],
    open(args) {
      if (args?.with) openChat(args.with);
      else if (!touch && state.chat) input.focus({ preventScroll: true });
      look();
    },
    enter: draw,
    cast: draw,
    reset() {
      zoom(null);
      round++;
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
      if (line.do === 'zoom') return line.on === 'log' ? state.log && log.querySelector('.wx-entry:last-child') : line.on === 'said' && state.chat ? [...says.querySelectorAll('[data-who]')].at(-1) : null;
      if (line.do === 'magnify') return viewer.hidden ? [...says.querySelectorAll('.wx-image')].at(-1) : big;
      const id = ['open', 'log'].includes(line.do) ? line.with : ['look', 'watch'].includes(line.do) ? state.chat : (line.to ?? (line.do === 'reply' ? null : line.who));
      if (line.do === 'aside') return state.log ? log.firstElementChild : $('.wx-tools [data-go="log"]');
      if (['log', 'ahead'].includes(line.do) && state.log) return [...log.querySelectorAll('.wx-entry')].findLast((m) => !line.text || m.innerText.includes(line.text));
      if (state.chat !== id || (!touch && state.tab !== 'chats')) {
        if (touch && wx.dataset.on) return backOf();
        const there = at(view('chats'), id);
        return there?.offsetWidth ? there : tabOf('chats');
      }
      if (line.do === 'open') return talk.querySelector('h2');
      if (line.do === 'log' || line.do === 'ahead') return $('.wx-tools [data-go="log"]');
      if (['reply', 'ghost', 'garble'].includes(line.do)) return input;
      if (line.do === 'watch') return [...says.querySelectorAll('[data-video]')].at(-1);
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
          messages: chats.get(app, open).messages.slice(-12).map((m) => m.note ?? `${name(m.who)}：${plain(m)}`),
          draft: input.value,
          ...(state.log && { history: chats.record(app, open).slice(-12).map((m) => `${m.time.slice(5, 16)} ${name(m.who)}：${plain(m)}`) }),
          ...(!viewer.hidden && { viewing: '正在看大图' }),
        }),
        ...(shown && { card: name(shown) }),
        unread: chats.list(app).filter((c) => c.unread).map((c) => `${name(c.id)}（${c.unread}）`),
      };
    },
  };
};

const weixing = chatApp({
  name: '卫星',
  sound: 'weixingMessage',
  moments: '朋友圈',
  number: (id) => 'wxid_' + [...'0123456789'].map((c) => (hash(c + id) % 36).toString(36)).join(''),
  nav: `<button title="收藏">${icon('fav')}</button>
    <button title="朋友圈">${icon('moments')}</button>
    <button title="小程序">${icon('mini')}</button>
    <button class="wx-low" title="手机">${icon('phone')}</button>`,
  top: tool('more', '聊天信息'),
  tools: `${tool('emoji', '表情')}${tool('file', '发送文件')}${tool('shot', '截图')}${tool('history', '聊天记录', 'log')}<span></span>${tool('call', '语音通话')}${tool('video', '视频通话')}`,
});
weixing.sounds = { weixingMessage: url('message.wav') };
export default weixing;
