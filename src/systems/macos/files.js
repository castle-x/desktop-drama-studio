// 仿达：侧栏、图标和列表两种视图、搜索、路径栏。内容来自 world.files。
import { world } from '../../world.js';
import { FILE_MENU } from './shell.js';
import { asset, at, esc, fileIcon, files, glyph, isFolder, kindOf, locate, seedOf, sizeText } from './ui.js';

const SIDE = { 最近使用: 'recent', 应用程序: 'apps', 桌面: 'desktop', 文稿: 'doc', 下载: 'download' };
const MORE = { 图片: 'picture', 音乐: 'music', 影片: 'film' };
const DISK = 'Nacintosh HD';
const VIEWS = { icons: '图标', list: '列表', columns: '分栏', gallery: '画廊' };
const isShown = { icons: true, list: true };

export default function manager(el, kit) {
  el.innerHTML = `<div class="mac-split mac-manager">
    <aside class="mac-side" data-drag><div class="mac-side-list"></div></aside>
    <main>
      <header class="mac-tools" data-drag>
        <div class="mac-pill"><button data-go="-1" aria-label="返回">${glyph('back', 19, 2)}</button><button data-go="1" aria-label="前进">${glyph('forward', 19, 2)}</button></div>
        <h1></h1>
        <div class="mac-pill mac-seg">${Object.entries(VIEWS)
          .map(([id, name]) => `<button data-view="${id}" aria-label="显示为${name}">${glyph(id, 17)}</button>`)
          .join('')}</div>
        <div class="mac-pill"><button aria-label="共享">${glyph('share', 18)}</button><button aria-label="标签">${glyph('tag', 17)}</button><button aria-label="更多">${glyph('more', 18)}</button></div>
        <label class="mac-pill mac-find">${glyph('search', 16, 2)}<input placeholder="搜索" spellcheck="false" aria-label="搜索"></label>
      </header>
      <div class="mac-files"></div>
      <footer><div class="mac-path"></div><p></p></footer>
    </main>
  </div>`;
  const $ = (selector) => el.querySelector(selector);
  const side = $('.mac-side-list'),
    list = $('.mac-files'),
    find = $('input');
  let path = ['桌面'],
    past = [],
    next = [],
    view = 'icons',
    picked = null;

  /** 当前位置里的东西：[{ name, node, path }] */
  function entries() {
    if (path[0] === '应用程序') return kit.ids.map((id) => ({ name: kit.system.apps[id].name, app: id }));
    const walk = (dir, from, deep) =>
      Object.entries(dir ?? {}).flatMap(([name, node]) => [{ name, node, path: [...from, name] }, ...(deep && isFolder(node) ? walk(node, [...from, name], true) : [])]);
    if (path[0] === '最近使用') return walk(files(), [], true).filter((f) => !isFolder(f.node));
    const words = find.value.trim().toLowerCase(),
      here = path[0] === DISK ? [] : path;
    return words ? walk(at(here), here, true).filter((f) => f.name.toLowerCase().includes(words)) : walk(at(here), here);
  }
  function dateOf(name) {
    const seed = seedOf(name),
      d = new Date(Date.parse(world.clock.slice(0, 10) + 'T00:00Z') - (1 + (seed % 70)) * 864e5 + (540 + (seed % 600)) * 6e4).toISOString();
    return `${+d.slice(0, 4)}年${+d.slice(5, 7)}月${+d.slice(8, 10)}日 ${d.slice(11, 16)}`;
  }
  const icon = (f) => `<span class="mac-icon">${f.app ? `<img src="${kit.appIcon(f.app)}" alt="" draggable="false">` : fileIcon(f.name, f.node)}</span>`;

  function drawSide() {
    const own = Object.fromEntries(Object.entries(files()).filter(([name, node]) => isFolder(node) && !(name in SIDE)).map(([name]) => [name, MORE[name] ?? 'folder']));
    const part = (title, items) =>
      `<h2>${title}</h2>` + Object.entries(items).map(([name, mark]) => `<div class="mac-place${path.length === 1 && path[0] === name ? ' mac-on' : ''}" data-place="${esc(name)}">${glyph(mark, 18)}<span>${esc(name)}</span></div>`).join('');
    side.innerHTML = part('个人收藏', { ...SIDE, ...own }) + part('oCloud', { 'oCloud 云盘': 'cloud', 已共享: 'shared' }) + part('位置', { [DISK]: 'disk', 网络: 'globe' });
  }
  function draw() {
    const all = entries(),
      words = find.value.trim();
    drawSide();
    $('h1').textContent = words ? `正在搜索“${path.at(-1)}”` : path.at(-1);
    $('[data-go="-1"]').disabled = !past.length;
    $('[data-go="1"]').disabled = !next.length;
    for (const b of el.querySelectorAll('[data-view]')) b.classList.toggle('mac-on', b.dataset.view === view);
    list.className = 'mac-files mac-as-' + view;
    list.innerHTML =
      (view === 'list' ? '<div class="mac-row mac-head"><span>名称</span><span>修改日期</span><span>大小</span><span>种类</span></div>' : '') +
      all
        .map((f, i) =>
          view === 'list'
            ? `<div class="mac-file mac-row" data-i="${i}" data-name="${esc(f.name)}"><span>${icon(f)}<b>${esc(f.name)}</b></span><span>${dateOf(f.name)}</span><span>${f.app || isFolder(f.node) ? '--' : sizeText(f.name, f.node)}</span><span>${f.app ? '应用程序' : kindOf(f.name, f.node)}</span></div>`
            : `<div class="mac-file" data-i="${i}" data-name="${esc(f.name)}">${icon(f)}<b>${esc(f.name)}</b></div>`,
        )
        .join('');
    list.scrollTop = 0;
    const trail = path[0] === DISK ? path : [DISK, ...path];
    $('.mac-path').innerHTML = trail
      .map((name, i) => `<span><img src="${asset(i || path[0] === DISK ? 'folder.svg' : 'disk.svg')}" alt="">${esc(name)}</span>`)
      .join(glyph('forward', 10, 2.4));
    picked = null;
    count(all.length);
  }
  const count = (all) => ($('footer p').textContent = picked ? `选择了 1 项（共 ${all} 项），384.62 GB 可用` : `${all} 项，384.62 GB 可用`);
  function pick(file) {
    picked = file;
    for (const f of list.querySelectorAll('.mac-file')) f.classList.toggle('mac-picked', f === file);
    count(list.querySelectorAll('.mac-file').length);
  }
  function go(to, keep) {
    if (!keep) {
      past.push(path);
      next = [];
    }
    path = to;
    find.value = '';
    draw();
  }
  function open(file) {
    const f = entries()[file.dataset.i];
    if (f.app) kit.launch(f.app);
    else if (isFolder(f.node)) go(f.path);
    else kit.look(f.name, f.node, file.querySelector('.mac-icon'), f.path);
  }

  el.addEventListener('click', (e) => {
    const button = e.target.closest('button'),
      place = e.target.closest('[data-place]');
    if (place) go([place.dataset.place]);
    if (button?.dataset.view in isShown) {
      view = button.dataset.view;
      draw();
    }
    if (button?.dataset.go) {
      const back = button.dataset.go === '-1';
      (back ? next : past).push(path);
      go((back ? past : next).pop(), true);
    }
  });
  list.addEventListener('pointerdown', (e) => {
    const file = e.target.closest('.mac-file'),
      f = file && entries()[file.dataset.i];
    pick(file);
    if (f?.path && !e.button) kit.carry(e, file.querySelector('.mac-icon'), f.path);
  });
  list.addEventListener('dblclick', (e) => {
    const file = e.target.closest('.mac-file');
    if (file) open(file);
  });
  list.addEventListener('contextmenu', (e) => {
    e.stopPropagation();
    e.preventDefault();
    const file = e.target.closest('.mac-file');
    pick(file);
    if (file) kit.menu(e, FILE_MENU, (name) => (name === '打开' ? open(file) : name === '移到废纸篓' && entries()[file.dataset.i].path && kit.trash(entries()[file.dataset.i].path)));
    else kit.menu(e, ['新建文件夹||folder', '-', '显示简介||info', '-', '显示|>', '使用群组||group', '排序方式|>', '显示“显示”选项']);
  });
  find.addEventListener('input', draw);

  const named = (name) => [...list.querySelectorAll('.mac-file')].find((f) => f.dataset.name === name);
  const target = (text) => {
    const parts = text.replace(/^~?\/+/, '').split('/').map((p) => p.trim()).filter(Boolean);
    return at(parts) === undefined && parts.length === 1 && !(parts[0] in SIDE) ? locate(parts[0]) : parts;
  };
  /** 把放着这个文件的文件夹打开，给出它的图标 */
  kit.finder.reveal = async (text, hand) => {
    const to = target(text);
    if (!to || at(to) === undefined) throw Error('电脑里没有这个文件：' + text);
    const dir = to.slice(0, -1);
    if (find.value || path.join('/') !== dir.join('/')) await acts.file({ text: dir.join('/') }, null, hand);
    const file = named(to.at(-1));
    file.scrollIntoView({ block: 'nearest' });
    return file.querySelector('.mac-icon');
  };
  const acts = {
      async file({ text }, next, hand) {
        const to = target(text);
        if (!to || (at(to) === undefined && !(to[0] in SIDE))) throw Error('电脑里没有这个文件：' + text);
        const look = kit.root.querySelector('[data-win=look]:not([hidden]) [data-look], [data-win=film]:not([hidden]) [data-act=close]');
        if (look) {
          await hand.click(look);
          await hand.wait(300);
        }
        // 已经在它上面某一层就接着往里点，否则从侧栏重新进
        if (find.value || path.length >= to.length || path.some((name, i) => name !== to[i])) {
          const top = to[0] in SIDE || isFolder(at([to[0]])) ? to[0] : DISK;
          const place = [...side.querySelectorAll('[data-place]')].find((p) => p.dataset.place === top);
          place.scrollIntoView({ block: 'nearest' });
          await hand.click(place);
          await hand.wait(420);
        }
        for (const name of to.slice(path[0] === DISK ? 0 : path.length)) {
          const file = named(name);
          file.scrollIntoView({ block: 'nearest' });
          await hand.click(file.querySelector('.mac-icon'), true);
          await hand.wait(480);
        }
        await kit.watch(hand);
      },
  };
  return {
    acts,
    open(args) {
      if (args?.path) go(args.path);
    },
    reset() {
      [path, past, next, view] = [['桌面'], [], [], 'icons'];
      find.value = '';
      draw();
    },
    enter: draw,
    changed: draw,
    spot: ({ text }) => named(target(text)?.at(-1)) ?? list,
    describe: () => ({ path: path.join('/'), items: entries().map((f) => f.name), selected: picked?.dataset.name }),
  };
}
