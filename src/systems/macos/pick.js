// 选文件的窗口：网页里点「选择」时从浏览器窗口上方出来。不合要求的文件是灰的，点不动。
import { at, esc, fileIcon, files, glyph, isFolder, make, sizeText } from './ui.js';

const SIDE = { 桌面: 'desktop', 文稿: 'doc', 下载: 'download' };
const MORE = { 图片: 'picture', 音乐: 'music', 影片: 'film' };

export function createPicker(host) {
  let el = null,
    answer = null,
    path = ['下载'],
    chosen = null,
    fits = () => true;

  function close(result) {
    el?.remove();
    el = null;
    answer?.(result);
    answer = null;
  }
  function draw() {
    const own = Object.entries(files()).filter(([name, node]) => isFolder(node) && !(name in SIDE)).map(([name]) => [name, MORE[name] ?? 'folder']);
    const all = Object.entries(at(path) ?? {});
    el.querySelector('aside').innerHTML =
      '<h2>个人收藏</h2>' + [...Object.entries(SIDE), ...own].map(([name, icon]) => `<div class="mac-place${path.length === 1 && path[0] === name ? ' mac-on' : ''}" data-place="${esc(name)}">${glyph(icon, 16)}<span>${esc(name)}</span></div>`).join('');
    el.querySelector('header').textContent = path.at(-1);
    el.querySelector('ul').innerHTML = all
      .map(([name, node]) => `<li data-name="${esc(name)}" class="${name === chosen ? 'mac-on' : isFolder(node) || fits(name, node) ? '' : 'mac-dim'}"><span class="mac-icon">${fileIcon(name, node)}</span><b>${esc(name)}</b><em>${isFolder(node) ? '--' : sizeText(name, node)}</em></li>`)
      .join('');
    el.querySelector('.mac-go').disabled = !chosen;
  }
  function go(to) {
    path = to;
    chosen = null;
    draw();
  }
  function open(name) {
    if (isFolder(at([...path, name]))) go([...path, name]);
    else close([...path, name]);
  }
  const rowOf = (e) => {
    const row = e.target.closest('li');
    return row && !row.classList.contains('mac-dim') ? row.dataset.name : null;
  };
  return {
    /** 打开窗口，等人选。选好了给出一段段的路径，取消了是 null。accept(名字, 内容) 说哪些能选 */
    ask(accept) {
      close(null);
      fits = accept;
      chosen = null;
      el = make(`<div class="mac-pick"><div data-part="选文件窗口"><aside></aside><main><header></header><ul></ul><footer><button data-no>取消</button><button class="mac-go">打开</button></footer></main></div></div>`);
      host.append(el);
      draw();
      el.firstElementChild.animate([{ transform: 'translateY(-14px)', opacity: 0 }, {}], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' });
      el.addEventListener('click', (e) => {
        const place = e.target.closest('[data-place]')?.dataset.place,
          name = rowOf(e);
        if (place) go([place]);
        else if (e.target.closest('[data-no]')) close(null);
        else if (e.target.closest('.mac-go')) open(chosen);
        else if (name) {
          // 只换选中的样子，不重画，第二下双击才落在同一行上
          chosen = name;
          for (const row of el.querySelectorAll('li')) row.classList.toggle('mac-on', row.dataset.name === name);
          el.querySelector('.mac-go').disabled = false;
        }
      });
      el.addEventListener('dblclick', (e) => rowOf(e) && open(rowOf(e)));
      return new Promise((done) => (answer = done));
    },
    /** 像人一样在开着的窗口里选中一个文件 */
    async choose(names, hand) {
      const find = (selector, key, name) => [...el.querySelectorAll(selector)].find((one) => one.dataset[key] === name);
      if (path.join('/') !== names.slice(0, -1).join('/')) {
        await hand.click(find('[data-place]', 'place', names[0]));
        await hand.wait(360);
        for (const name of names.slice(1, -1)) {
          await hand.click(find('li', 'name', name), true);
          await hand.wait(360);
        }
      }
      const row = find('li', 'name', names.at(-1));
      row.scrollIntoView({ block: 'nearest' });
      await hand.click(row);
      await hand.wait(360);
      await hand.click(el.querySelector('.mac-go'));
    },
    reset() {
      close(null);
      path = ['下载'];
    },
  };
}
