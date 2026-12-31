// 水果电脑的外壳：壁纸、菜单栏、程序坞、桌面上的文件、右上角的横幅。窗口的开合在 windows.js。
import { dropFile, filmOf, parts, receiveFile } from '../../world.js';
import { createBoot } from '../boot.js';
import { createFilm } from './film.js';
import { createIme } from '../ime.js';
import { createLogin } from './login.js';
import { drawLook } from './look.js';
import { createMenuBar } from './menubar.js';
import { asset, at, closeMenu, esc, fileIcon, FROST, glyph, isFolder, isOldFilm, make, popMenu, shapeOf, sizeText } from './ui.js';
import { createWindows } from './windows.js';

const LOOK = 'look', // 快速查看的窗口
  FILM = 'film', // 放影片的窗口
  OWN = [LOOK, FILM]; // 这两个算仿达的
const WINDOWS = {
  files: { w: 940, h: 560, r: 26, at: [19, 19], dy: -8 },
  weixing: { w: 880, h: 600, r: 20, at: [12, 12], dx: 40 },
  oo: { w: 900, h: 604, r: 20, at: [12, 12], dx: 16, dy: -6 },
  browser: { w: 1032, h: 604, r: 26, at: [19, 19], dx: -4 },
  cloude: { w: 900, h: 604, r: 20, at: [16, 16], dx: 10, dy: -6 },
  notes: { w: 960, h: 560, r: 26, at: [19, 19], dx: -30, dy: -4 },
  terminal: { w: 646, h: 478, r: 16, at: [9, 9], dx: -60, dy: 10 },
};
const PLAIN = { w: 880, h: 580, r: 20, at: [12, 12] };
// 程序坞的次序。项目没选用的应用不出现，后面这些只是摆着
const DOCK = ['files', 'apps', 'browser', 'messages', 'mail', 'calendar', 'photos', 'music', 'notes', 'cloude', 'terminal', 'weixing', 'oo', 'settings', '|', 'trash'];
const DECOR = { apps: 'App', messages: '信息', mail: '邮件', calendar: '日历', photos: '照片', music: '音乐', settings: '系统设置', trash: '废纸篓' };
const STAY = 5200; // 横幅停多久

export default function shell(root, kit) {
  const mac = make(`<div class="mac"><div class="mac-desk"></div><div class="mac-wins"></div><div class="mac-dock" data-part="程序坞"></div><div class="mac-banners"></div></div>`);
  root.append(mac);
  const [desk, layer, dock, banners] = mac.children;
  const iconOf = (id) => (id in DECOR ? asset(id + '.svg') : new URL('../../../' + kit.system.apps[id].icon, import.meta.url).href);
  // 日历的图标上是当天的日期
  const today = () => {
    const day = kit.now().slice(0, 10);
    return `<i>周${'日一二三四五六'[new Date(day + 'T00:00Z').getUTCDay()]}</i><b>${+day.slice(8)}</b>`;
  };
  const face = (id) => `<div class="mac-face"><img src="${iconOf(id)}" alt="" draggable="false">${id === 'calendar' ? `<span>${today()}</span>` : ''}</div>`;
  const running = new Set(['files']);

  dock.innerHTML = FROST + DOCK.filter((id) => id === '|' || id in DECOR || kit.ids.includes(id))
    .map((id) =>
      id === '|'
        ? '<hr>'
        : `<div class="mac-tile" data-app="${id}">${face(id)}<em>${DECOR[id] ?? kit.system.apps[id].name}</em></div>`,
    )
    .join('');
  const tile = (id) => dock.querySelector(`[data-app="${id}"]`);
  let film = null,
    filming = false;
  let source = null; // 快速查看是从哪个图标打开的
  const wins = createWindows(layer, { from: (id) => (OWN.includes(id) ? source : tile(id)?.firstElementChild), changed });
  const bar = createMenuBar(mac, kit, {
    close(id, quit) {
      if (quit && id !== 'files') running.delete(id);
      wins.close(id === 'files' && OWN.includes(wins.top()) ? wins.top() : id);
      changed();
    },
    hide: (id) => wins.isOpen(id) && wins.minimize(id),
    shutdown: askOff,
  });

  function changed() {
    const id = wins.top();
    for (const open of wins.open()) if (!OWN.includes(open)) running.add(open);
    for (const el of dock.querySelectorAll('.mac-tile')) el.classList.toggle('mac-running', running.has(el.dataset.app));
    bar.show(id && !OWN.includes(id) ? id : 'files');
    // 窗口关了就不放了
    if (filming && !wins.isOpen(FILM)) film.stop();
    filming = wins.isOpen(FILM);
  }
  const login = createLogin(mac, kit);
  const boot = createBoot(mac, { kind: 'fruit', bar: true, seconds: 2.2, start: () => kit.sound('startup', 0.5), ready: login.show });
  const front = () => {
    const id = OWN.includes(wins.top()) ? 'files' : wins.top();
    return id && wins.isOpen(id) ? id : null;
  };

  dock.addEventListener('click', (e) => {
    const el = e.target.closest('.mac-tile');
    if (!el) return;
    const id = el.dataset.app;
    if (id in DECOR || !running.has(id))
      el.firstElementChild.animate([{ translate: '0 0' }, { translate: '0 -20px', easing: 'cubic-bezier(.4,0,.8,.4)' }, { translate: '0 0' }], { duration: 460, easing: 'cubic-bezier(.2,.6,.5,1)' });
    if (id in DECOR) return;
    if (wins.isOpen(id)) wins.raise(id);
    else kit.launch(id);
  });

  // 桌面
  function drawDesk() {
    desk.innerHTML = Object.entries(at(['桌面']))
      .map(([name, node]) => `<div class="mac-file" data-name="${esc(name)}" data-part="桌面图标 ${esc(name)}"><span class="mac-icon">${fileIcon(name, node)}</span><b>${esc(name)}</b></div>`)
      .join('');
    tile('calendar').querySelector('span').innerHTML = today();
    bar.refresh();
  }
  const pick = (el) => desk.querySelectorAll('.mac-file').forEach((f) => f.classList.toggle('mac-picked', f === el));
  function openFile(el) {
    const name = el.dataset.name,
      node = at(['桌面', name]);
    if (isFolder(node)) kit.launch('files', { path: ['桌面', name] });
    else kit.look(name, node, el.firstElementChild, ['桌面', name]);
  }
  desk.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.mac-file');
    wins.blur();
    pick(el);
    if (el && !e.button) kit.carry(e, el.firstElementChild, ['桌面', el.dataset.name]);
  });
  desk.addEventListener('dblclick', (e) => {
    const el = e.target.closest('.mac-file');
    if (el) openFile(el);
  });
  mac.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const el = e.target.closest('.mac-desk .mac-file');
    if (el) popMenu(mac, FILE_MENU, spot(e), (picked) => (picked === '打开' ? openFile(el) : picked === '移到废纸篓' && kit.trash(['桌面', el.dataset.name])));
    else if (e.target === desk) popMenu(mac, ['新建文件夹||folder', '-', '显示简介||info', '更改墙纸…||picture', '编辑小组件…||icons', '-', '使用叠放||group', '排序方式|>', '整理', '显示“显示”选项'], spot(e));
  });
  const spot = (e) => [e.clientX - mac.getBoundingClientRect().left, e.clientY - mac.getBoundingClientRect().top];
  // 点到别处就收起菜单
  mac.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.target.closest('.mac-menu,.mac-bar nav,.mac-wifi')) bar.dismiss();
    },
    true,
  );
  document.addEventListener('keydown', (e) => e.key === 'Escape' && bar.dismiss());

  // 横幅
  const timers = new Map();
  function dismiss(el) {
    clearTimeout(timers.get(el));
    timers.delete(el);
    el.animate([{}, { translate: '110% 0' }], { duration: 320, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).onfinish = () => el.remove();
  }
  function banner({ app, from, title = from, text, open }) {
    const id = kit.ids.includes(app) ? app : Object.keys(DECOR).find((key) => DECOR[key] === from);
    const el = make(`<div class="mac-banner" data-part="通知">${FROST}${id ? face(id) : `<span class="mac-badge">${glyph('note', 22)}</span>`}<div class="mac-said"><b>${esc(title ?? '')}</b><p>${esc(text)}</p></div><time>现在</time></div>`);
    banners.prepend(el);
    if (banners.children[3]) dismiss(banners.children[3]);
    el.animate([{ translate: '110% 0' }, { translate: '0 0' }], { duration: 460, easing: 'cubic-bezier(.2,.9,.25,1)' });
    el.addEventListener('click', () => {
      dismiss(el);
      open?.();
    });
    timers.set(el, setTimeout(dismiss, STAY, el));
    kit.sound('banner');
  }

  // 提示框：图标、一句标题、一句说明、几个按钮，最后一个是蓝的。点了哪个就交给 done
  let alert = null;
  function ask({ icon, title, text, buttons = ['好'], done = () => {} }) {
    alert?.remove();
    alert = make(`<div class="mac-alert" data-part="提示框">${FROST}<img src="${icon}" alt="" draggable="false"><b>${esc(title)}</b><p>${esc(text)}</p><footer>${buttons.map((name) => `<button>${name}</button>`).join('')}</footer></div>`);
    mac.append(alert);
    alert.animate([{ opacity: 0, scale: 0.94 }, {}], { duration: 180, easing: 'ease-out' });
    alert.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      alert.remove();
      alert = null;
      done(button.textContent);
    });
  }
  /** 蓝色的那个按钮。没有提示框就是 undefined */
  const yes = () => alert?.querySelector('button:last-child');

  // 关机：先问一句，点了「关机」窗口一个个收掉，再黑屏
  let leaving = 0;
  function askOff() {
    ask({
      icon: asset('system.svg'),
      title: '你确定要现在将电脑关机吗？',
      text: '所有打开的应用都会退出。',
      buttons: ['取消', '关机'],
      done(name) {
        if (name !== '关机') return;
        for (const id of wins.open()) wins.close(id);
        leaving = setTimeout(() => {
          boot.off();
          mac.querySelector('.boot').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-in' });
        }, 520);
      },
    });
  }

  // 拖文件：图标跟着指针走，松手时下面是能收文件的应用（窗口或程序坞图标）就交给它，不是就飞回去
  const accepts = (id) => kit.ids.includes(id) && kit.system.apps[id].does?.includes('drop');
  kit.finder = {};
  kit.carry = (start, icon, path) => {
    const done = new AbortController(),
      { left, top } = mac.getBoundingClientRect(),
      home = icon.getBoundingClientRect();
    let ghost = null,
      over = null,
      to = [start.clientX, start.clientY];
    const mark = (next) => {
      if (over === next) return;
      over?.classList.remove('mac-aimed');
      over = next;
      over?.classList.add('mac-aimed');
    };
    const under = () => {
      const el = document.elementFromPoint(...to)?.closest('.mac-tile, .mac-win');
      return el && accepts(el.dataset.app ?? el.dataset.win) ? el : null;
    };
    document.addEventListener(
      'pointermove',
      (e) => {
        to = [e.clientX, e.clientY];
        if (!ghost && Math.hypot(to[0] - start.clientX, to[1] - start.clientY) < 5) return;
        if (!ghost) {
          ghost = make(`<div class="mac-carried"><span class="mac-icon">${icon.innerHTML}</span><b>${esc(path.at(-1))}</b></div>`);
          mac.append(ghost);
        }
        ghost.style.transform = `translate(${Math.round(to[0] - left - 40)}px, ${Math.round(to[1] - top - 36)}px)`;
        mark(under());
      },
      done,
    );
    const drop = () => {
      done.abort();
      const id = over && (over.dataset.app ?? over.dataset.win);
      mark(null);
      if (!ghost) return;
      if (id) {
        ghost.remove();
        kit.launch(id, { file: path });
      } else
        ghost.animate([{}, { transform: `translate(${home.left - left}px, ${home.top - top}px)`, opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
    };
    for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, drop, done);
  };

  // 应用能用的：弹出菜单、快速查看、应用图标、输入法
  kit.menu = (e, items, pick) => popMenu(mac, items, spot(e), pick);
  kit.appIcon = iconOf;
  const ime = createIme(mac);
  /** 像人一样用输入法打字 */
  kit.compose = ime.type;
  /** 扔进废纸篓。正开着它的快速查看也一起关掉 */
  kit.trash = (path) => {
    dropFile(path);
    kit.changed(path);
    if (looking === path.join('/')) for (const id of OWN) wins.close(id);
  };
  let looking = '',
    rolling = null; // 影片开始放了没有
  kit.look = (name, node, icon, path = [name]) => {
    looking = path.join('/');
    for (const id of OWN) wins.close(id);
    if (isOldFilm(name))
      return ask({ icon: asset('video.svg'), title: `无法打开文稿“${name}”。`, text: '文件可能已损坏，或是 QuickTime Player 无法识别的文件格式。' });
    const reel = shapeOf(name, node) === 'video' && filmOf(name);
    if (reel) {
      source = icon;
      rolling = film.open(reel, (w, h) => {
        const { width, height } = mac.getBoundingClientRect(),
          k = Math.min(860 / w, 510 / h, (width - 40) / w, (height - 112) / h);
        Object.assign(screen.look, { w: Math.round(w * k), h: Math.round(h * k) });
        wins.raise(FILM);
        root.dispatchEvent(new CustomEvent('app-open', { detail: screen.el }));
      });
      return;
    }
    drawLook(look.body, name, node);
    source = icon;
    Object.assign(look.look, look.body.querySelector('.mac-look-info') ? { w: 520, h: 250 } : { w: 640, h: 470 });
    wins.raise(LOOK);
    root.dispatchEvent(new CustomEvent('app-open', { detail: look.el }));
  };
  const look = wins.add(LOOK, { part: '快速查看窗口', r: 26, bare: true, dx: 60, dy: -10 });
  const screen = wins.add(FILM, { part: '影片窗口', r: 16, at: [12, 12], dy: -21 });
  film = createFilm(screen.body);
  /** 正放着影片就看到画面放完，指针挪到窗口外面不挡着。打不开就看清提示，点「好」 */
  kit.watch = async (hand) => {
    if (alert) {
      await hand.wait(1500);
      await press(hand, yes());
      return;
    }
    if (!rolling) return;
    await rolling;
    rolling = null;
    if (!film.moving()) return;
    const { right, bottom } = screen.el.getBoundingClientRect(),
      all = mac.getBoundingClientRect();
    await hand.walk([Math.round(Math.min(right + 34, all.right - 24)), Math.round(bottom - 30)]);
    while (film.moving()) await hand.wait(60);
    await hand.wait(300);
  };
  kit.fileIcon = (name) => fileIcon(name, '');
  kit.fileSize = (name) => sizeText(name, at(['下载', name]) ?? '');
  /** 收下一个文件，放进「下载」 */
  kit.receive = (name) => kit.changed(receiveFile(name));
  /** 打开「下载」里的文件，窗口从 icon 长出来 */
  kit.openFile = (name, icon) => at(['下载', name]) !== undefined && kit.look(name, at(['下载', name]), icon, ['下载', name]);
  look.el.addEventListener('click', (e) => e.target.closest('[data-look]') && wins.close(LOOK));
  const press = async (hand, el) => {
    await hand.click(el);
    await hand.wait(260);
  };
  async function show(id, hand) {
    if (front() === id) return;
    await press(hand, tile(id));
    await hand.wait(200);
  }

  return {
    body: (id) => (wins.get(id) ?? wins.add(id, { ...(WINDOWS[id] ?? PLAIN), part: kit.system.apps[id].name + '窗口' })).body,
    raise: wins.raise,
    close: wins.close,
    isOpen: wins.isOpen,
    front,
    show,
    async leave(id, hand) {
      if (id === 'files' && wins.isOpen(LOOK)) await press(hand, look.el.querySelector('[data-look]'));
      if (id === 'files' && wins.isOpen(FILM)) await press(hand, screen.el.querySelector('[data-act=close]'));
      if (!wins.isOpen(id)) return;
      await show(id, hand);
      await press(hand, wins.get(id).el.querySelector('[data-act=close]'));
    },
    icon: tile,
    banner,
    acts: {
      async boot(line, next, hand) {
        await boot.run(hand);
        const { width, height } = mac.getBoundingClientRect();
        hand.jump([Math.round(width * 0.56), Math.round(height * 0.6)]);
        await login.enter(hand);
      },
      /** 把文件拖到程序坞的图标上，应用打开时已经带着它。正看着的聊天里就有这个文件，直接从聊天里拖，没有才去仿达找 */
      async drop({ text }, next, hand) {
        const id = kit.ids.find(accepts);
        const card = [...(wins.get(front())?.el.querySelectorAll('.wx-file') ?? [])].findLast((el) => el.dataset.name === text);
        if (!card) await show('files', hand);
        const icon = card?.querySelector('.wx-icon') ?? (await kit.finder.reveal(text, hand));
        await hand.drag(icon, tile(id).firstElementChild, 1000);
        await hand.wait(800);
      },
      /** 系统菜单里点「关机…」，再点一次确认，等到屏幕全黑 */
      async shutdown(line, next, hand) {
        await bar.shutdown(hand);
        await hand.wait(900);
        await hand.click(yes());
        while (boot.phase() !== 'off') await hand.wait(40);
        hand.jump([-40, -40]);
        await hand.wait(1000);
      },
      net: ({ off }, next, hand) => bar.net(Boolean(off), hand),
      /** 在桌面图标上按右键，选「移到废纸篓」 */
      async trash({ text }, next, hand) {
        const names = parts(text),
          name = names.at(-1),
          el = [...desk.children].find((f) => f.dataset.name === name);
        if (!el || (names.length > 1 && names[0] !== '桌面')) throw Error('桌面上没有这个文件：' + text);
        if (looking === '桌面/' + name && wins.isOpen(LOOK)) await press(hand, look.el.querySelector('[data-look]'));
        await hand.menu(el.firstElementChild);
        await hand.wait(480);
        const item = [...mac.querySelectorAll('.mac-menu .mac-item')].find((one) => one.innerText.trim() === '移到废纸篓');
        if (!item) throw Error('桌面图标被窗口挡住了');
        await press(hand, item);
        await hand.wait(300);
      },
      notify: async ({ from, text }) => banner({ app: kit.ids.find((id) => [kit.system.apps[id].name, ...(kit.system.apps[id].aka ?? [])].includes(from)), from, text }),
    },
    outside: ['notify'],
    clock: () => bar.clock,
    spot: (line) => ({ notify: bar.clock, net: bar.wifi, shutdown: mac.querySelector('.mac-bar nav span') })[line.do] ?? (['change', 'trash'].includes(line.do) ? [...desk.children].find((f) => f.dataset.name === parts(line.file ?? line.text).at(-1)) : null),
    phase: () => (boot.phase() === 'on' && login.shown() ? 'login' : boot.phase()),
    power: () => (boot.phase() === 'on' ? boot.off() : boot.start()),
    net: () => bar.signs(),
    changed(names) {
      drawDesk();
      if (looking !== names.join('/') || !wins.isOpen(LOOK) || at(names) === undefined) return;
      drawLook(look.body, names.at(-1), at(names));
      const text = look.body.lastElementChild;
      text.scrollTop = text.scrollHeight;
    },
    reset() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      banners.replaceChildren();
      closeMenu(mac);
      clearTimeout(leaving);
      alert?.remove();
      alert = null;
      mac.querySelector('.mac-carried')?.remove();
      ime.hide();
      running.clear();
      running.add('files');
      wins.reset();
      looking = '';
      rolling = null;
      film.stop();
      drawDesk();
      login.hide();
      if (kit.world.off) boot.off();
      else boot.on();
    },
    enter: drawDesk,
    size: wins.size,
    describe: () => ({
      front: front() && kit.system.apps[front()].name,
      windows: wins.open().map((id) => (id === LOOK ? '快速查看：' + look.body.querySelector('b').textContent : id === FILM ? '影片：' + looking.split('/').at(-1) : kit.system.apps[id].name)),
      desktop: Object.keys(at(['桌面'])),
      ...(alert && { alert: alert.innerText }),
      notices: [...banners.children].map((el) => el.innerText),
    }),
  };
}
export const FILE_MENU = ['打开||open', '打开方式|>', '-', '移到废纸篓||trash', '-', '显示简介||info', '重新命名||pencil', '压缩||doc', '复制||copy', '制作替身', '快速查看||eye', '-', '拷贝||copy', '共享…||share', '-', '标签…||tag', '快速操作|>'];
