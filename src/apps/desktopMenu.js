// XP shell menus live inside the scaled desktop, including in recorded frames.
import { extraIcons, folderIcon, textIcon } from '../icons.js';
import { world } from '../world.js';
import { escape } from './show.js';
const clamp = (n, max) => Math.max(0, Math.min(n, max));
const label = (icon) => icon.querySelector('span').textContent;
const row = (id, name, extra = {}) => ({ id, name, ...extra });
const setLabel = (icon, name) => {
  icon.querySelector('span').textContent = name;
  icon.dataset.part = '桌面图标 ' + name;
};
const build = (html) => {
  const box = document.createElement('template');
  box.innerHTML = html;
  return box.content.firstElementChild;
};
export function desktopMenu(desk, menu, sound, user) {
  const grid = desk.querySelector('.desktop-grid');
  const originals = [...grid.children],
    names = originals.map(label);
  const bliss = desk.style.backgroundImage,
    vora = `url("${new URL('../../assets/xp/vora.webp', import.meta.url).href}")`;
  const icons = () => [...grid.children];
  let current, custom, sub, timer, clipboard, refreshTimer, dialog;
  const defaults = { auto: true, snap: true, show: true, color: '#004e98', sort: '' };
  let config;
  // from 是复制图标时照着画的那一个
  const files = new Map();
  /** 回到一场的开头：图标、名字、壁纸都还原 */
  function reset() {
    close();
    clipboard = null;
    config = { ...defaults, wall: world.wall === 'vora' ? vora : bliss };
    files.clear();
    originals.forEach((el, i) => {
      el.querySelector('.xp-rename')?.remove();
      setLabel(el, names[i]);
      el.querySelector('span').hidden = false;
      el.style.removeProperty('transform');
      const type = ['explorer', 'ie'].includes(el.dataset.app) ? '系统对象' : '快捷方式';
      files.set(el, { from: el, name: names[i], type, modified: i });
    });
    grid.replaceChildren(...originals);
    grid.insertAdjacentHTML('beforeend', extraIcons(world));
    for (const el of grid.querySelectorAll('[data-extra]')) {
      // 这些图标是原版的，不随仓库带。没有这张图就不摆
      el.querySelector('img').onerror = () => el.remove();
      files.set(el, { from: el, name: label(el), type: '快捷方式', modified: files.size });
    }
    apply();
  }
  function apply() {
    grid.hidden = !config.show;
    desk.style.backgroundImage = config.wall || 'none';
    desk.style.backgroundColor = config.color;
  }
  function refresh() {
    clearTimeout(refreshTimer);
    grid.style.visibility = 'hidden';
    refreshTimer = setTimeout(() => (grid.style.visibility = ''), 95);
  }
  function sort(key) {
    config.sort = key;
    const value = (file) => (key === 'size' ? file.text?.length || 0 : file[key]);
    const list = icons().sort((a, b) => {
      const x = value(files.get(a)),
        y = value(files.get(b));
      return typeof x === 'number' ? x - y : String(x).localeCompare(y, 'zh-CN', { numeric: true });
    });
    for (const el of list) {
      el.style.removeProperty('transform');
      grid.append(el);
    }
  }
  function select(icon) {
    for (const el of icons()) el.classList.toggle('selected', el === icon);
  }
  function rename(icon) {
    select(icon);
    const file = files.get(icon),
      span = icon.querySelector('span');
    const edit = document.createElement('input');
    edit.className = 'xp-rename';
    edit.value = file.name;
    edit.maxLength = 48;
    span.hidden = true;
    icon.append(edit);
    let cancelled = false;
    edit.onkeydown = (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        cancelled = e.key === 'Escape';
        edit.blur();
      }
    };
    edit.onblur = () => {
      const value = edit.value.trim();
      if (
        !cancelled &&
        value &&
        !/[\\/:*?"<>|]/.test(value) &&
        !icons().some((el) => el !== icon && label(el) === value)
      ) {
        file.name = value;
        setLabel(icon, value);
      }
      span.hidden = false;
      edit.remove();
    };
    edit.focus();
    edit.setSelectionRange(0, edit.value.endsWith('.txt') ? edit.value.length - 4 : edit.value.length);
  }
  function insert(file) {
    const el = file.from.cloneNode(true);
    el.classList.remove('selected');
    el.removeAttribute('style');
    el.querySelector('.xp-rename')?.remove();
    setLabel(el, file.name);
    el.querySelector('span').hidden = false;
    if (file.shortcut && !el.querySelector('.shortcut-badge')) {
      const mark = document.createElement('div');
      mark.className = 'shortcut-badge';
      mark.textContent = '↗';
      el.querySelector('.icon-wrap').append(mark);
    }
    files.set(el, file);
    grid.append(el);
    return el;
  }
  function create(source, shortcut = false) {
    config.show = true;
    apply();
    const file = { ...source, modified: Date.now(), custom: true };
    if (shortcut) {
      file.shortcut = true;
      file.type = '快捷方式';
      file.name = '快捷方式 到 ' + file.name;
    }
    const base = file.name.replace(/\.txt$/, ''),
      suffix = file.name.slice(base.length);
    let n = 2;
    while (icons().some((el) => label(el) === file.name)) file.name = base + ' (' + n++ + ')' + suffix;
    const el = insert(file);
    rename(el);
  }
  function panel(title, content, accept) {
    dialog?.remove();
    const el = document.createElement('section');
    dialog = el;
    el.className = 'xp-win shell-panel';
    el.dataset.part = title;
    el.setAttribute('role', 'dialog');
    el.innerHTML =
      '<div class="xp-win-titlebar"><span></span><button class="xp-ctrl close" aria-label="关闭">×</button></div><div class="shell-body">' +
      content +
      '</div><footer><button class="xp-btn default">确定</button><button class="xp-btn">取消</button></footer>';
    el.querySelector('span').textContent = title;
    const close = () => {
      el.remove();
      dialog = null;
      desk.focus({ preventScroll: true });
    };
    el.querySelector('.close').onclick = el.querySelector('footer button:last-child').onclick = close;
    el.querySelector('.default').onclick = () => {
      accept?.(el);
      close();
    };
    el.onkeydown = (e) => {
      if (e.key === 'Escape') close();
    };
    const bar = el.firstElementChild;
    bar.onpointerdown = (e) => {
      if (e.button || e.target.closest('button')) return;
      bar.setPointerCapture(e.pointerId);
      const left = el.offsetLeft,
        top = el.offsetTop,
        scale = desk.getBoundingClientRect().width / desk.offsetWidth;
      bar.onpointermove = (m) => {
        if (!bar.hasPointerCapture(m.pointerId)) return;
        el.style.left =
          clamp(left + (m.clientX - e.clientX) / scale, desk.clientWidth - el.offsetWidth) + 'px';
        el.style.top =
          clamp(top + (m.clientY - e.clientY) / scale, desk.clientHeight - el.offsetHeight - 26) + 'px';
      };
    };
    desk.append(el);
    el.querySelector('.default').focus();
    return el;
  }
  function properties(icon) {
    if (icon) {
      const file = files.get(icon);
      const el = panel(
        file.name + ' 属性',
        '<fieldset><legend>常规</legend><p></p><hr>位置　C:\\Documents and Settings\\' +
          escape(user()) +
          '\\桌面</fieldset>',
      );
      el.querySelector('p').textContent = file.name + '　　' + file.type;
      return;
    }
    const el = panel(
      '显示 属性',
      '<fieldset><legend>桌面</legend><div class="xp-wall"></div>背景(K)：<div class="wall-options"><button>（无）</button><button>Bliss</button><button>Vora</button></div>颜色(C)：<div class="wall-options colors"></div></fieldset>',
      () => {
        config.wall = wall;
        config.color = color;
        apply();
      },
    );
    let { wall, color } = config;
    const swatches = el.querySelector('.colors');
    for (const c of ['#004e98', '#008080', '#3a6ea5', '#000000', '#808080', '#400040']) {
      const btn = document.createElement('button');
      btn.style.backgroundColor = c;
      btn.title = c;
      btn.onclick = () => {
        color = c;
        wall = '';
        preview();
      };
      swatches.append(btn);
    }
    const buttons = el.querySelectorAll('.wall-options:not(.colors) button');
    function preview() {
      const screen = el.querySelector('.xp-wall');
      screen.style.backgroundImage = wall || 'none';
      screen.style.backgroundColor = color;
      buttons.forEach((b, i) => b.classList.toggle('chosen', ['', bliss, vora][i] === wall));
    }
    buttons.forEach(
      (b, i) =>
        (b.onclick = () => {
          wall = ['', bliss, vora][i];
          preview();
        }),
    );
    preview();
  }
  grid.addEventListener('dblclick', (e) => {
    const el = e.target.closest('.desktop-icon'),
      file = files.get(el);
    if (el?.dataset.extra && !e.target.matches('input')) {
      e.stopPropagation();
      select(null);
      return panel(file.name, `<p class="xp-cannot">${el.dataset.extra}</p>`);
    }
    if (!file?.custom || e.target.matches('input')) return;
    if (file.text != null) {
      e.stopPropagation();
      const win = panel(file.name + ' - 记事本', '<textarea spellcheck="false"></textarea>', (el) => {
        file.text = el.querySelector('textarea').value;
        file.modified = Date.now();
      });
      const input = win.querySelector('textarea');
      input.value = file.text;
      input.focus();
    } else if (file.folder) {
      e.stopPropagation();
      panel(file.name, '<div class="xp-empty-folder"></div>0 个对象');
    }
  });
  const arrange = () => [
    ...[
      ['name', '名称(N)'],
      ['size', '大小(Z)'],
      ['type', '类型(T)'],
      ['modified', '修改时间(D)'],
    ].map(([id, name]) => row(id, name, { mark: config.sort === id ? '●' : '' })),
    null,
    row('auto', '自动排列(A)', { mark: config.auto ? '✓' : '' }),
    row('snap', '对齐到网格(L)', { mark: config.snap ? '✓' : '' }),
    null,
    row('show', '显示桌面图标(D)', { mark: config.show ? '✓' : '' }),
    row('web', '在桌面上锁定 Web 项目(W)', { disabled: true }),
    row('wizard', '运行桌面清理向导(U)', { disabled: true }),
  ];
  const fresh = () => [
    row('folder', '文件夹(F)', { image: '318' }),
    row('shortcut', '快捷方式(S)', { disabled: !clipboard }),
    null,
    row('text', '文本文档(T)', { image: '327' }),
  ];
  const desktopRows = () => [
    row('arrange', '排列图标(I)', { children: arrange }),
    row('refresh', '刷新(E)'),
    null,
    row('paste', '粘贴(P)', { disabled: !clipboard }),
    row('link', '粘贴快捷方式(S)', { disabled: !clipboard }),
    null,
    row('new', '新建(W)', { children: fresh }),
    null,
    row('props', '属性(R)'),
  ];
  const iconRows = () => [
    row('open', '打开(O)', { bold: true }),
    null,
    row('copy', '复制(C)'),
    row('linkHere', '创建快捷方式(S)'),
    null,
    row('rename', '重命名(M)'),
    row('props', '属性(R)'),
  ];
  function run(action) {
    const icon = current,
      own = custom;
    close();
    sound();
    if (own) return own(action);
    switch (action) {
      case 'refresh':
        refresh();
        break;
      case 'open':
        icon.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        break;
      case 'props':
        properties(icon);
        break;
      case 'copy':
        clipboard = { ...files.get(icon) };
        break;
      case 'linkHere':
        create(files.get(icon), true);
        break;
      case 'paste':
      case 'link':
      case 'shortcut':
        create(clipboard, action !== 'paste');
        break;
      case 'rename':
        rename(icon);
        break;
      case 'folder':
        create({ name: '新建文件夹', type: '文件夹', from: build(folderIcon), folder: true });
        break;
      case 'text':
        create({ name: '新建 文本文档.txt', type: '文本文档', from: build(textIcon), text: '' });
        break;
      case 'auto':
      case 'show':
      case 'snap':
        config[action] = !config[action];
        apply();
        if (action === 'auto' && config.auto) for (const el of icons()) el.style.removeProperty('transform');
        if (action === 'snap' && config.snap && config.show) {
          const bounds = desk.getBoundingClientRect(),
            scale = desk.clientWidth / bounds.width;
          for (const el of icons()) {
            const r = el.getBoundingClientRect();
            place(el, (r.left - bounds.left) * scale, (r.top - bounds.top) * scale);
          }
        }
        break;
      default:
        sort(action);
    }
  }
  function close() {
    clearTimeout(timer);
    sub = null;
    menu.style.display = 'none';
    menu.replaceChildren();
    current = null;
    custom = null;
  }
  function render(parent, rows) {
    parent.setAttribute('role', 'menu');
    for (const spec of rows) {
      const item = document.createElement('div');
      parent.append(item);
      if (!spec) {
        item.className = 'xp-menu-sep';
        item.setAttribute('role', 'separator');
        continue;
      }
      item.className = 'xp-menu-item' + (spec.disabled ? ' disabled' : '');
      item.dataset.ctx = spec.id;
      item.setAttribute('role', 'menuitem');
      item.setAttribute('aria-disabled', !!spec.disabled);
      if (spec.bold) item.style.fontWeight = 'bold';
      if (spec.children) {
        item.setAttribute('aria-haspopup', 'menu');
        item.submenu = spec.children;
      }
      const mark = document.createElement('b');
      mark.textContent = spec.mark || '';
      if (spec.image)
        mark.style.backgroundImage =
          'url("' + new URL('../../assets/xp/' + spec.image + '(16x16).png', import.meta.url).href + '")';
      const name = document.createElement('span');
      name.textContent = spec.name;
      item.append(mark, name);
    }
  }
  function mark(parent, item) {
    for (const child of parent.children)
      child.classList.toggle('active', child === item && !item.classList.contains('disabled'));
  }
  function collapse() {
    clearTimeout(timer);
    sub?.remove();
    sub = null;
  }
  function expand(item) {
    collapse();
    if (!item.submenu) return;
    sub = document.createElement('div');
    sub.className = 'xp-context-menu';
    sub.dataset.part = '右键菜单';
    menu.append(sub);
    render(sub, item.submenu());
    const x =
      menu.offsetLeft + menu.offsetWidth + sub.offsetWidth <= desk.clientWidth
        ? menu.offsetWidth - 5
        : 3 - sub.offsetWidth;
    sub.style.left = x + 'px';
    sub.style.top =
      clamp(menu.offsetTop + item.offsetTop - 2, desk.clientHeight - sub.offsetHeight) -
      menu.offsetTop -
      1 +
      'px';
  }
  function activate(item, keyboard = false) {
    if (!item || item.classList.contains('disabled')) return;
    if (!item.submenu) return run(item.dataset.ctx);
    mark(menu, item);
    expand(item);
    if (keyboard) mark(sub, sub.firstElementChild);
  }
  menu.onpointermove = (e) => {
    const item = e.target.closest('[data-ctx]'),
      parent = e.target.closest('.xp-context-menu');
    if (!parent || item?.classList.contains('active')) return;
    clearTimeout(timer);
    mark(parent, item);
    if (parent === menu) timer = setTimeout(() => (item ? expand(item) : collapse()), 250);
  };
  menu.onpointerleave = () => {
    clearTimeout(timer);
    if (!sub) mark(menu, null);
  };
  menu.onclick = (e) => {
    e.stopPropagation();
    if (e.button === 0 && !e.ctrlKey) activate(e.target.closest('[data-ctx]'));
  };
  function open(x, y, icon) {
    close();
    current = icon;
    select(icon);
    desk.focus({ preventScroll: true });
    show(x, y, icon ? iconRows() : desktopRows());
  }
  function show(x, y, rows) {
    render(menu, rows);
    menu.style.display = 'block';
    const w = menu.offsetWidth,
      h = menu.offsetHeight;
    menu.style.left = clamp(x + w > desk.clientWidth ? x - w : x, desk.clientWidth - w) + 'px';
    menu.style.top = clamp(y + h > desk.clientHeight ? y - h : y, desk.clientHeight - h) + 'px';
  }
  const point = (e) => {
    const r = desk.getBoundingClientRect();
    return [
      Math.round(((e.clientX - r.left) * desk.clientWidth) / r.width),
      Math.round(((e.clientY - r.top) * desk.clientHeight) / r.height),
    ];
  };
  /** 窗口里的右键菜单。rows 是 [{ id, name, … }]，null 是分隔线，选了哪条就叫 choose(id) */
  function popup(e, rows, choose) {
    close();
    custom = choose;
    show(...point(e), rows);
  }
  desk.tabIndex = -1;
  desk.addEventListener('contextmenu', (e) => {
    if (e.target.closest('[data-win],.xp-dialog,.xp-taskbar,.shell-panel,#start-menu,#boot,.xp-rename')) return;
    if (menu.contains(e.target)) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    open(...point(e), e.target.closest('.desktop-icon'));
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!menu.contains(e.target)) close();
    },
    true,
  );
  window.addEventListener('blur', close);
  window.addEventListener(
    'keydown',
    (e) => {
      if (desk.closest('[hidden]') || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (menu.style.display === 'none') {
        if (!desk.contains(e.target) || e.target.closest('[data-win],input,textarea,.shell-panel')) return;
        if (e.key === 'F5') {
          e.preventDefault();
          refresh();
        }
        return;
      }
      const parent = sub || menu,
        items = [...parent.querySelectorAll(':scope > [data-ctx]:not(.disabled)')];
      const i = items.findIndex((el) => el.classList.contains('active'));
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(timer);
      if (e.key === 'F5' && !current) return run('refresh');
      if (e.key === 'Escape' || e.key === 'ArrowLeft') return sub ? collapse() : close();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const next = e.key === 'ArrowDown' ? i + 1 : i < 0 ? items.length - 1 : i - 1;
        mark(parent, items[(next + items.length) % items.length]);
        return;
      }
      if (e.key === 'Enter' || (e.key === 'ArrowRight' && items[i]?.submenu)) return activate(items[i], true);
      const matched = items.filter((el) => el.textContent.endsWith('(' + e.key.toUpperCase() + ')'));
      if (matched.length === 1) activate(matched[0], true);
      else if (matched.length) mark(parent, matched[(matched.indexOf(items[i]) + 1) % matched.length]);
    },
    true,
  );
  function place(el, x, y) {
    if (config.auto) return;
    const x0 = grid.offsetLeft,
      y0 = grid.offsetTop;
    if (config.snap) {
      x = x0 + Math.round((x - x0) / 74) * 74;
      y = y0 + Math.round((y - y0) / 72) * 72;
    }
    el.style.transform =
      'translate(' +
      (clamp(x, desk.clientWidth - el.offsetWidth) - x0 - el.offsetLeft) +
      'px,' +
      (clamp(y, desk.clientHeight - 26 - el.offsetHeight) - y0 - el.offsetTop) +
      'px)';
  }
  grid.addEventListener('pointerdown', (e) => {
    const icon = e.target.closest('.desktop-icon');
    if (!icon || e.button || config.auto || e.target.matches('input')) return;
    const r = icon.getBoundingClientRect(),
      bounds = desk.getBoundingClientRect(),
      scale = desk.clientWidth / bounds.width;
    icon.setPointerCapture(e.pointerId);
    icon.onpointermove = (m) => {
      if (!icon.hasPointerCapture(m.pointerId)) return;
      place(
        icon,
        (r.left - bounds.left + m.clientX - e.clientX) * scale,
        (r.top - bounds.top + m.clientY - e.clientY) * scale,
      );
    };
  });
  reset();
  return { reset, popup };
}
