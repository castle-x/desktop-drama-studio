// 水果电脑的外壳：壁纸、菜单栏、程序坞、桌面上的文件、右上角的横幅。窗口的开合在 windows.js。
import { dropFile, parts } from '../../world.js';
import { createBoot } from '../boot.js';
import { createIme } from './ime.js';
import { createLogin } from './login.js';
import { drawLook } from './look.js';
import { createMenuBar } from './menubar.js';
import { asset, at, closeMenu, esc, fileIcon, FROST, glyph, isFolder, make, popMenu } from './ui.js';
import { createWindows } from './windows.js';

const LOOK = 'look'; // 快速查看的窗口，算仿达的
const WINDOWS = {
  files: { w: 940, h: 560, r: 26, at: [19, 19], dy: -8 },
  weixing: { w: 880, h: 600, r: 20, at: [12, 12], dx: 40 },
  browser: { w: 1032, h: 604, r: 26, at: [19, 19], dx: -4 },
  notes: { w: 960, h: 560, r: 26, at: [19, 19], dx: -30, dy: -4 },
  terminal: { w: 646, h: 478, r: 16, at: [9, 9], dx: -60, dy: 10 },
};
const PLAIN = { w: 880, h: 580, r: 20, at: [12, 12] };
// 程序坞的次序。项目没选用的应用不出现，后面这些只是摆着
const DOCK = ['files', 'apps', 'browser', 'messages', 'mail', 'calendar', 'photos', 'music', 'notes', 'terminal', 'weixing', 'settings', '|', 'trash'];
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
  let source = null; // 快速查看是从哪个图标打开的
  const wins = createWindows(layer, { from: (id) => (id === LOOK ? source : tile(id)?.firstElementChild), changed });
  const bar = createMenuBar(mac, kit, {
    close(id, quit) {
      if (quit && id !== 'files') running.delete(id);
      wins.close(id === 'files' && wins.top() === LOOK ? LOOK : id);
      changed();
    },
    hide: (id) => wins.isOpen(id) && wins.minimize(id),
  });

  function changed() {
    const id = wins.top();
    for (const open of wins.open()) if (open !== LOOK) running.add(open);
    for (const el of dock.querySelectorAll('.mac-tile')) el.classList.toggle('mac-running', running.has(el.dataset.app));
    bar.show(id && id !== LOOK ? id : 'files');
  }
  const login = createLogin(mac, kit);
  const boot = createBoot(mac, { kind: 'fruit', bar: true, seconds: 2.2, start: () => kit.sound('startup', 0.5), ready: login.show });
  const front = () => {
    const id = wins.top() === LOOK ? 'files' : wins.top();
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
    wins.blur();
    pick(e.target.closest('.mac-file'));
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
    if (looking === path.join('/')) wins.close(LOOK);
  };
  let looking = '';
  kit.look = (name, node, icon, path = [name]) => {
    looking = path.join('/');
    drawLook(look.body, name, node);
    source = icon;
    Object.assign(look.look, look.body.querySelector('.mac-look-info') ? { w: 520, h: 250 } : { w: 640, h: 470 });
    wins.raise(LOOK);
    root.dispatchEvent(new CustomEvent('app-open', { detail: look.el }));
  };
  const look = wins.add(LOOK, { part: '快速查看窗口', r: 26, bare: true, dx: 60, dy: -10 });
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
    spot: (line) => ({ notify: bar.clock, net: bar.wifi })[line.do] ?? (['change', 'trash'].includes(line.do) ? [...desk.children].find((f) => f.dataset.name === parts(line.file ?? line.text).at(-1)) : null),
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
      ime.hide();
      running.clear();
      running.add('files');
      wins.reset();
      looking = '';
      drawDesk();
      login.hide();
      if (kit.world.off) boot.off();
      else boot.on();
    },
    enter: drawDesk,
    size: wins.size,
    describe: () => ({
      front: front() && kit.system.apps[front()].name,
      windows: wins.open().map((id) => (id === LOOK ? '快速查看：' + look.body.querySelector('b').textContent : kit.system.apps[id].name)),
      desktop: Object.keys(at(['桌面'])),
      notices: [...banners.children].map((el) => el.innerText),
    }),
  };
}
export const FILE_MENU = ['打开||open', '打开方式|>', '-', '移到废纸篓||trash', '-', '显示简介||info', '重新命名||pencil', '压缩||doc', '复制||copy', '制作替身', '快速查看||eye', '-', '拷贝||copy', '共享…||share', '-', '标签…||tag', '快速操作|>'];
