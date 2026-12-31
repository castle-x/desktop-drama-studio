// XP 上收文件和解压：另存为、解压进度两个小窗口，和压缩包的右键菜单。东西只进假的 C 盘。
import { escape } from './show.js';
import { isFolder } from './disk.js';

export const isZip = (name) => /\.(zip|rar|7z)$/i.test(name);
export const stem = (name) => name.replace(/\.[^.]+$/, '');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/** 压缩包里的每个文件，写成 文件夹\文件 */
const flat = (dir, at) =>
  Object.entries(dir).flatMap(([name, item]) => (isFolder(item) ? flat(item, `${at}${name}\\`) : [at + name]));

/** desk 是桌面；disk 是 C 盘；icon(名字, 内容) 给出文件的小图标 */
export function mountZip(desk, disk, icon) {
  let box,
    round = 0;
  /** 关掉小窗口，正在走的进度作废 */
  function reset() {
    round++;
    box?.remove();
    box = null;
  }
  function dialog(title, part, body) {
    reset();
    box = document.createElement('section');
    box.className = 'xp-win xp-dialog';
    box.dataset.part = part;
    box.setAttribute('role', 'dialog');
    box.innerHTML = `<div class="xp-win-titlebar"><div class="xp-win-title-left"><span>${escape(title)}</span></div><button type="button" class="xp-ctrl close" aria-label="关闭">×</button></div>${body}`;
    box.querySelector('.close').onclick = reset;
    desk.append(box);
    return box;
  }
  /** 「另存为」，存进我的文档。点了保存才叫 accept */
  function save(name, accept) {
    const list = Object.entries(disk.get(disk.docs()))
      .map(([key, item]) => `<li><img src="${icon(key, item)}" width="16" height="16"/><span>${escape(key)}</span></li>`)
      .join('');
    const el = dialog(
      '另存为',
      '另存为窗口',
      `<div class="save-body">
        <div class="save-row"><label>保存在(I):</label><div class="save-field"><img src="${new URL('../../assets/xp/308(16x16).png', import.meta.url).href}" width="16" height="16"/>我的文档</div></div>
        <ul>${list}</ul>
        <div class="save-row"><label>文件名(N):</label><div class="save-field">${escape(name)}</div><button type="button" class="xp-btn default" data-save="yes">保存(S)</button></div>
        <div class="save-row"><label>保存类型(T):</label><div class="save-field">所有文件 (*.*)</div><button type="button" class="xp-btn" data-save="no">取消</button></div>
      </div>`,
    );
    el.querySelector('[data-save=no]').onclick = reset;
    el.querySelector('[data-save=yes]').onclick = () => {
      reset();
      accept();
    };
  }
  /** 解压 path 里的 name。into 为真时放进和压缩包同名的文件夹，为假时散在当前文件夹 */
  async function unpack(path, name, into, done) {
    const inside = disk.inside(name),
      files = flat(inside, into ? stem(name) + '\\' : '');
    const el = dialog(
      `正在解压 ${name}`,
      '解压窗口',
      `<div class="unzip-body"><p>正在解压</p><p class="unzip-file"></p><div class="unzip-bar"><i></i></div><p class="unzip-to">到 ${escape(path.join('\\'))}</p><footer><button type="button" class="xp-btn">取消</button></footer></div>`,
    );
    el.querySelector('footer button').onclick = reset;
    const mine = round,
      steps = 24;
    for (let n = 0; n <= steps; n++) {
      el.querySelector('.unzip-file').textContent = files[Math.min(files.length - 1, Math.floor((n / steps) * files.length))] ?? '';
      el.querySelector('i').style.width = Math.round((n / steps) * 100) + '%';
      await wait(70);
      if (mine !== round) return;
    }
    if (into) disk.put([...path, stem(name)], inside);
    else for (const [key, item] of Object.entries(inside)) disk.put([...path, key], item);
    reset();
    done();
  }
  return { reset, save, unpack, busy: () => Boolean(box) };
}
