// 菜单栏：系统菜单、当前应用的菜单、右侧状态。菜单只是样子，除了「退出」「隐藏」「关闭窗口」「关机」。
import { world } from '../../world.js';
import { closeMenu, esc, FROST, glyph, make, popMenu } from './ui.js';

const FRUIT = ['关于本机||info', '-', '系统设置…||gear', 'Epp Store…||apps', '-', '最近使用的项目|>|recent', '-', '强制退出…|⌥⌘⎋', '-', '睡眠||moon', '重新启动…||reload', '关机…||power', '-', '锁定屏幕|⌃⌘Q|lock', '退出登录…|⇧⌘Q'];
const EDIT = ['~撤销|⌘Z|undo', '~重做|⇧⌘Z|redo', '-', '剪切|⌘X|cut', '拷贝|⌘C|copy', '粘贴|⌘V|paste', '全选|⌘A', '-', '查找|⌘F|search', '拼写和语法|>|text', '-', '自动填充|>', '开始听写…', '表情与符号|⌃⌘空格'];
const WINDOW = ['最小化|⌘M', '缩放', '填充|⌃⌘F', '居中|⌃⌘C', '-', '移动与调整大小|>', '全屏幕拼贴|>', '-', '前置全部窗口'];
const own = (name) => [`关于${name}||info`, '-', '设置…|⌘,|gear', '-', '服务|>', '-', `隐藏${name}|⌘H`, '隐藏其他|⌥⌘H', '~全部显示', '-', `退出${name}|⌘Q`];
const help = (name) => [`${name}帮助||info`];
const MENUS = {
  files: {
    文件: ['新建仿达窗口|⌘N|window', '新建文件夹|⇧⌘N|folder', '新建标签页|⌘T|plus', '-', '打开|⌘O|open', '关闭窗口|⌘W|close', '-', '显示简介|⌘I|info', '重新命名||pencil', '-', '快速查看|⌘Y|eye', '移到废纸篓|⌘⌫|trash', '-', '查找|⌘F|search'],
    编辑: EDIT,
    显示: ['为图标|⌘1|icons', '为列表|⌘2|list', '为分栏|⌘3|columns', '为画廊|⌘4|gallery', '-', '使用群组|⌃⌘0|group', '排序方式|>', '-', '隐藏标签页栏|⇧⌘T', '隐藏边栏|⌃⌘S|sidebar', '-', '进入全屏幕|fn F|expand'],
    前往: ['返回|⌘[|back', '~前进|⌘]|forward', '-', '最近使用|⇧⌘F|recent', '文稿|⇧⌘O|doc', '桌面|⇧⌘D|desktop', '下载|⌥⌘L|download', 'oCloud 云盘|⇧⌘I|cloud', '应用程序|⇧⌘A|apps', '-', '前往文件夹…|⇧⌘G|folder', '连接服务器…|⌘K|globe'],
  },
  browser: {
    文件: ['新建窗口|⌘N|window', '新建无痕浏览窗口|⇧⌘N|shield', '新建标签页|⌘T|plus', '-', '打开位置…|⌘L|globe', '关闭窗口|⇧⌘W|close', '-', '共享…||share', '导出为 PDF…||doc', '-', '打印…|⌘P'],
    编辑: EDIT,
    显示: ['隐藏收藏栏|⇧⌘B|star', '显示边栏|⇧⌘L|sidebar', '显示标签页概览|⇧⌘\\|tabs', '-', '重新载入此页面|⌘R|reload', '-', '放大|⌘+', '缩小|⌘-', '-', '进入全屏幕|fn F|expand'],
    历史记录: ['显示所有历史记录|⌘Y|recent', '-', '返回|⌘[|back', '前进|⌘]|forward', '-', '清除历史记录…||trash'],
    书签: ['显示书签|⌃⌘1|book', '添加书签…|⌘D|star', '-', '添加到阅读列表|⇧⌘D'],
  },
  notes: {
    文件: ['新建备忘录|⌘N|compose', '新建文件夹|⇧⌘N|folder', '-', '关闭窗口|⌘W|close', '-', '共享备忘录…||share', '置顶备忘录||pin', '锁定备忘录||lock', '-', '打印…|⌘P'],
    编辑: EDIT,
    格式: ['标题|⇧⌘T', '小标题|⇧⌘H', '副标题|⇧⌘J', '正文|⇧⌘B', '等宽样式|⇧⌘M', '-', '项目符号列表|⇧⌘7', '编号列表|⇧⌘9', '-', '核对清单|⇧⌘L|check', '表格|⌥⌘T|table'],
    显示: ['为列表|⌘1|list', '为画廊|⌘2|icons', '-', '隐藏文件夹|⌥⌘S|sidebar', '显示附件|⌘3|clip', '-', '进入全屏幕|fn F|expand'],
  },
  terminal: {
    Shell: ['新建窗口|>|window', '新建标签页|>|plus', '-', '新建远程连接…|⇧⌘K|globe', '-', '关闭窗口|⇧⌘W|close', '-', '显示检查器|⌘I|info', '打印…|⌘P'],
    编辑: EDIT,
    显示: ['显示标签页栏|⇧⌘T', '-', '放大|⌘+', '缩小|⌘-', '-', '滚动到顶部|⌘↖', '滚动到底部|⌘↘', '-', '进入全屏幕|fn F|expand'],
  },
};
const PLAIN = { 文件: ['关闭窗口|⌘W|close'], 编辑: EDIT, 显示: ['进入全屏幕|fn F|expand'] };

const WEEK = '日一二三四五六';
/** '2026-05-12 09:41:04' → '5月12日 周二 09:41' */
export const clockText = (now) =>
  `${+now.slice(5, 7)}月${+now.slice(8, 10)}日 周${WEEK[new Date(now.slice(0, 10) + 'T00:00Z').getUTCDay()]} ${now.slice(11, 16)}`;

export function createMenuBar(host, kit, { close, hide, shutdown }) {
  const el = make(`<header class="mac-bar" data-part="菜单栏"><nav></nav><div class="mac-status">
    <span class="mac-battery"><i></i></span><span class="mac-wifi" data-part="无线网图标">${glyph('wifi', 17)}</span><span>${glyph('search', 16, 2)}</span><span>${glyph('control', 17, 1.8)}</span><time></time>
  </div></header>`);
  host.append(el);
  const nav = el.querySelector('nav'),
    clock = el.querySelector('time'),
    wifi = el.querySelector('.mac-wifi');
  let app = null;

  function open(tab) {
    const name = kit.system.apps[app].name,
      title = tab.dataset.menu;
    const menus = { fruit: FRUIT, own: own(name), ...(MENUS[app] ?? PLAIN), 窗口: WINDOW, 帮助: help(name) };
    popMenu(host, menus[title], [tab.offsetLeft, el.offsetHeight + 1], (picked) => {
      lit(null);
      if (picked === '关闭窗口' || picked === '退出' + name) close(app, picked !== '关闭窗口');
      if (picked === '关机…') shutdown();
      if (picked === '隐藏' + name || picked === '最小化') hide(app);
    });
    lit(tab);
  }
  const lit = (tab) => nav.querySelectorAll('span').forEach((t) => t.classList.toggle('mac-lit', t === tab));
  nav.addEventListener('pointerdown', (e) => {
    const tab = e.target.closest('span');
    if (!tab) return;
    if (tab.classList.contains('mac-lit')) dismiss();
    else open(tab);
  });
  nav.addEventListener('pointerover', (e) => {
    const tab = e.target.closest('span');
    if (tab && !tab.classList.contains('mac-lit') && nav.querySelector('.mac-lit')) open(tab);
  });
  function dismiss() {
    lit(null);
    closeMenu(host);
  }
  // 无线网：点菜单栏上的图标，打开开关，自己连上记得的那个网络
  let joining = 0;
  function drawNet(panel) {
    const on = world.net || Boolean(joining);
    panel.innerHTML = `${FROST}<div class="mac-net-head"><b>无线局域网</b><button class="mac-switch" role="switch" aria-checked="${on}" aria-label="无线局域网"><i></i></button></div>${
      on ? `<hr><p>已知网络</p><div class="mac-net${world.net ? ' mac-joined' : ''}"><i>${glyph('wifi', 15)}</i><span>${esc(world.wifi)}</span>${world.net ? glyph('lock', 13) : '<em>正在连接…</em>'}</div>` : ''
    }<hr><div class="mac-item"><span>无线局域网设置…</span></div>`;
  }
  function openNet() {
    lit(null);
    closeMenu(host);
    const panel = make('<div class="mac-menu mac-nets" data-part="无线网菜单"></div>');
    drawNet(panel);
    host.append(panel);
    panel.style.left = Math.min(wifi.offsetLeft - 20, host.offsetWidth - panel.offsetWidth - 8) + 'px';
    panel.style.top = el.offsetHeight + 1 + 'px';
    panel.addEventListener('click', (e) => {
      if (!e.target.closest('.mac-switch')) return;
      clearTimeout(joining);
      if (world.net || joining) {
        joining = 0;
        kit.online(false);
      } else
        joining = setTimeout(() => {
          joining = 0;
          kit.online(true);
          if (panel.isConnected) drawNet(panel);
        }, 1300);
      drawNet(panel);
    });
  }
  wifi.addEventListener('click', () => (host.querySelector('.mac-nets') ? closeMenu(host) : openNet()));
  function tick() {
    const text = clockText(kit.now());
    if (clock.textContent !== text) clock.textContent = text;
  }
  setInterval(tick, 1000);

  return {
    el,
    clock,
    dismiss,
    wifi,
    /** 点系统菜单里的「关机…」 */
    async shutdown(hand) {
      await hand.click(nav.firstElementChild);
      await hand.wait(420);
      await hand.click([...host.querySelectorAll('.mac-menu .mac-item')].find((one) => one.innerText.trim() === '关机…'));
    },
    async net(off, hand) {
      if (world.net === !off) throw Error(off ? '已经断开了' : '已经连上网了');
      await hand.click(wifi);
      await hand.wait(520);
      await hand.click(host.querySelector('.mac-nets .mac-switch'));
      while (world.net === off) await hand.wait(40);
      await hand.wait(620);
      await hand.click(wifi);
      await hand.wait(260);
    },
    /** 换成这个应用的菜单 */
    show(id) {
      if (id === app) return;
      app = id;
      const name = kit.system.apps[id].name;
      nav.innerHTML =
        `<span data-menu="fruit">${glyph('fruit', 19)}</span><span data-menu="own">${name}</span>` +
        [...Object.keys(MENUS[id] ?? PLAIN), '窗口', '帮助'].map((title) => `<span data-menu="${title}">${title}</span>`).join('');
    },
    refresh() {
      if (joining) clearTimeout(joining);
      joining = 0;
      this.signs();
    },
    signs() {
      tick();
      wifi.classList.toggle('mac-offline', !world.net);
    },
  };
}
