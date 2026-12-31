// 资源管理器：「我的文档」「我的电脑」和里面的文件夹。样子对照中文版 XP SP3。
import { world } from '../world.js';
import { titleBar } from './console.js';
import { isFolder, isImage } from './disk.js';
import { isZip } from './zip.js';
import { escape } from './show.js';

const xp = (name) => new URL(`../../assets/xp/${name}.png`, import.meta.url).href;
const picture = xp('680(32x32)'),
  paper = xp('302(16x16)');
const kinds = {
  txt: ['文本文档', xp('327(16x16)')],
  exe: ['应用程序', xp('743(32x32)')],
  lnk: ['快捷方式', xp('743(32x32)')],
  doc: ['Microsoft Word 文档', paper],
  htm: ['HTML 文档', xp('ie-paper')],
  html: ['HTML 文档', xp('ie-paper')],
  jpg: ['JPEG 图像', picture],
  jpeg: ['JPEG 图像', picture],
  png: ['PNG 图像', picture],
  gif: ['GIF 图像', picture],
  bmp: ['BMP 图像', picture],
};
const zip =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#ffe48a" stroke="#a97b12" d="M1.5 3.5h5l1.5 2h6.5v8h-13z"/><path fill="#fff3bf" d="M2 6.5h12v1H2z"/><path stroke="#555" stroke-width="2" stroke-dasharray="1 1" d="M10.5 5.5v5"/><path fill="#d8d8d8" stroke="#555" stroke-width=".7" d="M9.3 10.2h2.4v2.6H9.3z"/></svg>',
  );
const drive =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#f4f4f0" stroke="#666" d="M3.5 4.5h9l3 5h-15z"/><path fill="#c9c9c2" stroke="#666" d="M.5 9.5h15v3H.5z"/><path stroke="#3a3" d="M11 11h2.5"/></svg>',
  );
/** 文件的类型和小图标 */
export function kindOf(name, item) {
  if (isFolder(item)) return ['文件夹', xp('318(16x16)')];
  const ext = name.includes('.') ? name.split('.').at(-1).toLowerCase() : '';
  if (isZip(name)) return [ext.toUpperCase() + ' 压缩文件', zip];
  return kinds[ext] ?? (isImage(item) ? ['图像', picture] : [ext ? ext.toUpperCase() + ' 文件' : '文件', paper]);
}
/** 「大小」一栏写几 KB。剧本写了多大就用它的 */
function sizeOf(name, item) {
  const [, n, unit] = (world.sizes[name] ?? '').match(/^([\d.]+)\s*([KMG])B$/i) ?? [];
  const kb = n ? n * { K: 1, M: 1024, G: 1048576 }[unit.toUpperCase()] : Math.max(1, (item?.length ?? 0) / 1024);
  return Math.ceil(kb).toLocaleString('en-US') + ' KB';
}
const same = (a, b) => a.length === b.length && a.every((name, i) => name === b[i]);

/** open(名字, 内容) 打开一个文件；moved() 换了文件夹，标题变了 */
export function mountExplorer(el, disk, open, moved) {
  let history = [disk.docs()],
    pos = 0;
  const path = () => history[pos];
  const titleOf = (at) => (!at.length ? '我的电脑' : same(at, disk.docs()) ? '我的文档' : at.at(-1));

  function rows() {
    if (!path().length)
      return [
        { key: 'C:', name: '本地磁盘 (C:)', icon: drive, type: '本地磁盘' },
        { key: '我的文档', name: '我的文档', icon: xp('308(16x16)'), type: '文件夹' },
      ];
    return Object.entries(disk.get(path())).map(([name, item], i) => {
      const [type, icon] = kindOf(name, item);
      // 剧本不写日期，按这一场的时间往前排，同一个文件每次都一样
      const date = new Date(Date.parse(world.clock.slice(0, 16) + 'Z') - (i * 3 + 2) * 864e5 - i * 37 * 6e4);
      return {
        key: name,
        name,
        icon,
        type,
        size: isFolder(item) ? '' : sizeOf(name, item),
        date: date.toISOString().slice(0, 16).replace('T', ' '),
      };
    });
  }
  function render() {
    if (!isFolder(disk.get(path()))) return reset();
    const list = rows(),
      icon = path().length ? xp('308(16x16)') : xp('676(16x16)');
    const tool = (nav, name, off, text = '') =>
      `<div class="exp-tbtn ${off ? 'disabled' : ''}" ${nav && `data-nav="${nav}"`}><img src="${xp(name)}" width="20" height="20"/>${text && `<span>${text}</span>`}</div>`;
    el.innerHTML = `
    ${titleBar(`<img src="${icon}" width="16" height="16"/>`, escape(titleOf(path())))}
    <div class="exp-menubar">
      <div class="exp-menus"><span>文件(F)</span><span>编辑(E)</span><span>查看(V)</span><span>收藏(A)</span><span>工具(T)</span><span>帮助(H)</span></div>
      <div class="exp-win-flag"><img src="${xp('windows')}" width="18" height="18"/></div>
    </div>
    <div class="exp-toolbar">
      ${tool('back', 'back', !pos, '后退 ▾')}${tool('forward', 'forward', pos === history.length - 1, '▾')}${tool('up', 'up', !path().length)}
      <div class="exp-tsep"></div>
      ${tool('', '299(32x32)', false, '搜索')}${tool('', '318(32x32)', false, '文件夹')}
    </div>
    <div class="exp-addrbar">
      <span style="color:#555">地址(D)</span>
      <div class="exp-addr-input"><img src="${icon}" width="15" height="15"/><span>${escape(path().join('\\') + (path().length === 1 ? '\\' : '') || '我的电脑')}</span></div>
      <div class="exp-go"><img src="${xp('290')}" width="14" height="14"/><span>转到</span></div>
    </div>
    <div class="exp-main">
      <div class="exp-sidebar">
        <div class="exp-card">
          <div class="exp-card-head"><span>文件和文件夹任务</span><span>⌃</span></div>
          <div class="exp-card-body"><div>创建一个新文件夹</div><div>将这个文件夹发布到 Web</div><div>共享此文件夹</div></div>
        </div>
        <div class="exp-card">
          <div class="exp-card-head"><span>其它位置</span><span>⌃</span></div>
          <div class="exp-card-body"><div>桌面</div><div data-nav="docs">我的文档</div><div>共享文档</div><div data-nav="computer">我的电脑</div><div>网上邻居</div></div>
        </div>
      </div>
      <div class="exp-list">
        <div class="exp-list-head"><div class="exp-col-name">名称</div><div class="exp-col-size">大小</div><div class="exp-col-type">类型</div><div class="exp-col-date">修改日期</div></div>
        ${list
          .map(
            (r) => `<div class="exp-row" data-row="${escape(r.key)}" title="${escape(r.name)}">
          <div class="exp-col-name"><img src="${r.icon}" width="16" height="16"/><span>${escape(r.name)}</span></div>
          <div class="exp-col-size">${r.size ?? ''}</div><div class="exp-col-type">${r.type}</div><div class="exp-col-date">${r.date ?? ''}</div>
        </div>`,
          )
          .join('')}
      </div>
    </div>
    <div class="exp-statusbar"><span>${list.length} 个对象</span></div>`;
  }
  function go(next) {
    if (!same(next, path())) {
      history.splice(++pos);
      history.push(next);
    }
    render();
    moved();
  }
  function step(by) {
    if (!history[pos + by]) return;
    pos += by;
    render();
    moved();
  }
  function reset() {
    history = [disk.docs()];
    pos = 0;
    render();
  }
  const nav = {
    back: () => step(-1),
    forward: () => step(1),
    up: () => path().length && go(path().slice(0, -1)),
    docs: () => go(disk.docs()),
    computer: () => go([]),
  };
  el.addEventListener('click', (e) => {
    nav[e.target.closest('[data-nav]')?.dataset.nav]?.();
    const row = e.target.closest('.exp-row');
    if (row || e.target.closest('.exp-list'))
      for (const one of el.querySelectorAll('.exp-row')) one.classList.toggle('selected', one === row);
  });
  el.addEventListener('dblclick', (e) => {
    const key = e.target.closest('.exp-row')?.dataset.row;
    if (key === undefined) return;
    if (!path().length && key === '我的文档') return nav.docs();
    const next = [...path(), key],
      item = disk.get(next);
    if (isFolder(item)) go(next);
    else open(key, item, next);
  });
  reset();
  /** 「我的文档」里一个文件多大，写成聊天里的样子 */
  const size = (name) => world.sizes[name] ?? sizeOf(name, disk.get([...disk.docs(), name]));
  return { size, path, title: () => titleOf(path()), render, reset, go };
}
