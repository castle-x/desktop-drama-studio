// 文件：分类、目录和查看页。内容来自剧本的 world.files，没给就是一部新手机的空目录。
import { date, esc, glyph, iconButton, only, reveal, turn } from './ui.js';

const blank = { DCIM: {}, Documents: {}, Download: {}, Movies: {}, Music: {}, Pictures: {} };
const types = {
  image: ['图片', /\.(jpe?g|png|gif|webp|heic|bmp)$/i],
  video: ['视频', /\.(mp4|mov|mkv|avi|3gp)$/i],
  audio: ['音频', /\.(mp3|m4a|wav|flac|amr|ogg)$/i],
  doc: ['文档', /./],
  apps: ['应用', /\.apk$/i],
};
const typeOf = (name, value) => (value.startsWith('data:image') ? 'image' : (Object.keys(types).find((type) => type !== 'doc' && types[type][1].test(name)) ?? 'doc'));
const isFolder = (value) => typeof value === 'object';
const size = (text) => {
  const bytes = new Blob([text]).size;
  return bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${(bytes / 1000).toFixed(1)} kB` : `${(bytes / 1e6).toFixed(1)} MB`;
};

export default function files(el, kit) {
  const tile = (type, icon, name) => `<button class="and-kind and-tap" data-type="${type}">${glyph(icon)}<span>${name}</span></button>`;
  el.innerHTML = `
    <div class="and-view" data-view="home">
      <header class="and-top">${iconButton('menu', '菜单')}<h1>文件</h1>${iconButton('search', '搜索')}${iconButton('more', '更多')}</header>
      <div class="and-scroll">
        <h3 class="and-label">类别</h3>
        <div class="and-kinds">${tile('download', 'download', '下载内容')}${tile('image', 'image', '图片')}${tile('video', 'video', '视频')}${tile('audio', 'audio', '音频')}${tile('doc', 'doc', '文档')}${tile('apps', 'apps', '应用')}</div>
        <h3 class="and-label">内部存储空间</h3>
        <div class="and-cards" data-root></div>
      </div>
    </div>
    <div class="and-view" data-view="folder" hidden>
      <header class="and-top">${iconButton('back', '返回', 'back')}<h2 data-title></h2>${iconButton('search', '搜索')}${iconButton('more', '更多')}</header>
      <div class="and-crumbs" data-crumbs></div>
      <div class="and-scroll and-cards" data-list></div>
    </div>
    <div class="and-view and-reader" data-view="file" hidden>
      <header class="and-top">${iconButton('back', '返回', 'back')}<h2 data-name></h2>${iconButton('share', '分享')}${iconButton('more', '更多')}</header>
      <div class="and-scroll" data-content></div>
    </div>`;
  const $ = (q) => el.querySelector(q),
    views = [...el.children],
    [home, folder, file] = views;
  let path = [], // 现在在哪个目录
    kind = null, // 从「类别」进来的
    opened = null;

  const tree = () => kit.world.files ?? blank;
  const at = (parts) => parts.reduce((dir, name) => (dir && isFolder(dir) ? dir[name] : undefined), tree());
  function flat(dir, parts = []) {
    return Object.entries(dir).flatMap(([name, value]) => (isFolder(value) ? flat(value, [...parts, name]) : [[[...parts, name], value]]));
  }
  function row(parts, value) {
    const name = parts.at(-1),
      type = isFolder(value) ? 'folder' : typeOf(name, value),
      more = isFolder(value) ? `${Object.keys(value).length} 项` : `${size(value)} · ${date(kit.now())}`;
    const pic = type === 'image' && value.startsWith('data:image') ? `<img class="and-thumb" src="${esc(value)}" alt="">` : `<i class="and-thumb and-thumb-${type}">${glyph(type)}</i>`;
    return `<button class="and-line and-tap" data-path="${esc(parts.join('/'))}">${pic}<span class="and-line-main"><b>${esc(name)}</b><span>${more}</span></span>${glyph('more')}</button>`;
  }
  const sorted = (dir) => Object.entries(dir).sort((a, b) => isFolder(b[1]) - isFolder(a[1]) || a[0].localeCompare(b[0], 'zh'));
  const empty = `<div class="and-empty">${glyph('folder')}<p>这里没有任何文件</p></div>`;
  function draw() {
    const rows = (parts) => sorted(at(parts)).map(([name, value]) => row([...parts, name], value)).join('') || empty;
    $('[data-root]').innerHTML = rows([]);
    $('[data-title]').textContent = kind ? (kind === 'download' ? '下载内容' : types[kind][0]) : (path.at(-1) ?? '');
    $('[data-crumbs]').innerHTML = kind ? '' : ['内部存储空间', ...path].map((name, i) => `${i ? glyph('next') : ''}<button data-up="${i}">${esc(name)}</button>`).join('');
    if (kind)
      $('[data-list]').innerHTML =
        flat(tree())
          .filter(([parts, value]) => (kind === 'download' ? /^(download|下载)/i.test(parts[0]) && parts.length > 1 : typeOf(parts.at(-1), value) === kind))
          .map(([parts, value]) => row(parts, value))
          .join('') || empty;
    else $('[data-list]').innerHTML = rows(path);
  }
  const view = () => (opened ? file : path.length || kind ? folder : home);
  function show(change, back) {
    const before = view();
    change();
    const after = view();
    if (after !== file) draw();
    if (before === after) {
      $('[data-list]').scrollTop = 0;
      $('[data-list]').animate([{ transform: `translateX(${back ? -40 : 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2, 0, 0, 1)' });
    } else turn(before, after, back);
  }
  function open(parts) {
    const value = at(parts);
    if (isFolder(value)) return show(() => ((path = parts), (kind = null)));
    fill(parts);
    show(() => (opened = parts));
  }
  function fill(parts) {
    const value = at(parts),
      type = typeOf(parts.at(-1), value),
      picture = value.startsWith('data:image');
    file.classList.toggle('and-dark', picture);
    file.dataset.bar = picture ? 'light' : 'dark';
    $('[data-name]').textContent = parts.at(-1);
    $('[data-content]').innerHTML = picture ? `<img src="${esc(value)}" alt="">` : type === 'doc' ? `<pre>${esc(value)}</pre>` : `<div class="and-empty">${glyph(type)}<p>${esc(value) || '无法打开此文件'}</p></div>`;
    $('[data-content]').scrollTop = 0;
  }
  function back() {
    if (view() === home) return false;
    show(() => {
      if (opened) opened = null;
      else if (kind) kind = null;
      else path = path.slice(0, -1);
    }, true);
    return true;
  }
  el.addEventListener('click', ({ target }) => {
    const hit = (name) => target.closest(`[data-${name}]`)?.dataset[name];
    if (hit('path')) open(hit('path').split('/'));
    else if (hit('type')) show(() => (kind = hit('type')));
    else if (hit('up')) +hit('up') !== path.length && show(() => (path = path.slice(0, +hit('up'))), true);
    else if (hit('act') === 'back') back();
  });
  el.addEventListener('back', (e) => back() && e.preventDefault());
  return {
    acts: {
      async file({ text }, next, hand) {
        const want = text.split('/').map((name) => name.trim()).filter(Boolean);
        if (at(want) === undefined) throw Error('手机里没有这个文件：' + text);
        while (opened || kind || path.some((name, i) => name !== want[i])) {
          await hand.click(view().querySelector('[data-act="back"]'));
          await hand.wait(400);
        }
        for (let n = path.length + 1; n <= want.length; n++) {
          const line = [...view().querySelectorAll('[data-path]')].find((one) => one.dataset.path === want.slice(0, n).join('/'));
          await reveal(line, hand);
          await hand.click(line);
          await hand.wait(560);
        }
      },
    },
    enter: draw,
    changed(names) {
      if (opened?.join('/') === names.join('/') && at(opened) !== undefined) fill(opened);
      draw();
    },
    reset() {
      path = [];
      kind = opened = null;
      draw();
      only(views, home);
      $('.and-scroll').scrollTop = 0;
    },
    describe: () =>
      opened ? { file: opened.join('/'), text: $('[data-content]').innerText.slice(0, 600) } : { folder: kind ? $('[data-title]').textContent : '/' + path.join('/'), items: [...view().querySelectorAll('[data-path]')].map((one) => one.dataset.path.split('/').at(-1)) },
  };
}
