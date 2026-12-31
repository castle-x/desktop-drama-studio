import { desktopMenu } from './apps/desktopMenu.js';
import { desktopGrid } from './icons.js';
import { mountIE } from './apps/ie.js';
import { mountPower } from './os/power.js';
import { mountTray, monitors } from './os/tray.js';
import { renderBootSequenceHTML } from './os/boot.js';
import { mountConsole, cmdIcon, titleBar } from './apps/console.js';
import { captureIcon, mountCapture } from './apps/capture.js';
import { mountPlayer } from './apps/player.js';
import { updateLog } from './apps/chatTools.js';
import { createDisk, isImage } from './apps/disk.js';
import { kindOf, mountExplorer } from './apps/explorer.js';
import { isZip, mountZip, stem } from './apps/zip.js';
import { escape } from './apps/show.js';
import { soundBank } from './audio.js';
import { now, setWorld, world } from './world.js';
import {
  defaultAvatar,
  ooAssets,
  renderOOLogin,
  renderOOMainPanel,
  renderOOSide,
  renderOOSingleChat,
  renderOOGroupChat,
  renderOOOnlinePopup,
  renderOORequestPopup,
} from './apps/oo2008.js';
import { renderDialupDialogHTML } from './apps/dialup.js';

const asset = (path) => new URL('../assets/' + path, import.meta.url).href;
const sfx = (path) => asset(`sfx-audition/${path}.wav`);
const img = (src, size = 16) => `<img src="${src}" width="${size}" height="${size}"/>`;
const iconIE = asset('xp/ie.png');

const WIN_FLAG_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
  <path d="M1 3.2C3.2 2.4 5.2 2.4 7.3 3.2L6.6 7.5C4.6 6.8 2.6 6.8 0.5 7.5Z" fill="#f25022"/>
  <path d="M8.5 3.6C10.7 4.4 12.7 4.4 14.8 3.6L14.1 7.9C12.1 8.6 10.1 8.6 7.8 7.9Z" fill="#7fba00"/>
  <path d="M0.3 8.6C2.5 7.9 4.5 7.9 6.5 8.6L5.8 12.9C3.8 12.2 1.8 12.2 -0.2 12.9Z" fill="#00a4ef"/>
  <path d="M7.7 9.0C9.9 9.7 11.9 9.7 14.0 9.0L13.3 13.3C11.3 14.0 9.3 14.0 7.0 13.3Z" fill="#ffb900"/>
</svg>`;

const SFX = {
  ooDidi: sfx('qq/qq_msg_didi'),
  ooKnock: sfx('qq/qq_online_knock'),
  ooCough: sfx('qq/qq_cough'),
  ooSystem: sfx('qq/qq_system'),
  click: sfx('mouse/mouse_single_click'),
  dblclick: sfx('mouse/mouse_double_click'),
  rclick: sfx('mouse/mouse_right_click'),
  xpStartup: sfx('xp/Windows XP Startup'),
  xpStart: sfx('xp/Windows XP Start'),
  xpMenu: sfx('xp/Windows XP Menu Command'),
  xpBalloon: sfx('xp/Windows XP Balloon'),
  xpMin: sfx('xp/Windows XP Minimize'),
  xpRestore: sfx('xp/Windows XP Restore'),
  key: ['1e', '20', '21', '22'].map((code) => sfx(`keyboard/ibm_${code}-1`)),
  space: sfx('keyboard/ibm_39-1'),
  enter: sfx('keyboard/ibm_1c-1'),
  back: sfx('keyboard/ibm_0e-1'),
};
const POSITIONS = {
  ie: { x: 99, y: 38, z: 14 },
  player: { x: 105, y: 45, z: 15 },
  cmd: { x: 170, y: 118, z: 16 },
  notepad: { x: 210, y: 150, z: 17 },
  picture: { x: 190, y: 60, z: 18 },
  ooPanel: { x: 536, y: 12, z: 25 },
  ooLogin: { x: 340, y: 240, z: 26 },
  ooGroup: { x: 72, y: 38, z: 30 },
  ooSingle: { x: 82, y: 42, z: 32 },
  explorer: { x: 110, y: 66, z: 34 },
  dialup: { x: 210, y: 120, z: 35 },
  capture: { x: 250, y: 130, z: 36 },
};
// 一个应用有几个窗口时，主窗口写在最后
export const WINDOWS = { ooPanel: ['ooLogin', 'ooSingle', 'ooGroup', 'ooPanel'], explorer: ['picture', 'explorer'] };

/** 一台 XP。people 是项目的角色，ids 是选用的应用 */
export function mountInteractiveDesktop(root, { people, ids }) {
  const { play, stopSounds } = soundBank(SFX, {
    zone: '#xp-desktop:is([data-power=on],[data-power=confirm])',
  });
  const has = (key) => ids.some((id) => (WINDOWS[id] ?? [id]).includes(key));

  // 人和聊天记录。群的编号在旧剧本里写作 group
  const person = (id) => people.find((p) => p.id === id);
  const user = () => person('me')?.name || '我';
  // Windows 的登录账户，不写就和主角同名
  const account = () => world.account || user();
  const isGroup = (id) => id === 'group' || person(id)?.kind === 'group';
  const away = new Set(),
    talks = new Map(),
    drafts = new Map();
  let talking = null, // 单聊窗口里是谁
    transfer = null, // 正在传的文件：{ from, name, size, got, out }，got 有了就是在传，out 是发给对方的，from 总是对方
    recent = [];
  function contact(id) {
    const p = person(id),
      own = defaultAvatar(id);
    return {
      id,
      name: p?.name ?? '',
      oo: p?.oo ?? '',
      sig: p?.say ?? '',
      avatar: p?.avatar || own.avatar,
      female: !p?.avatar && own.female,
      show: p?.show,
      offline: away.has(id),
    };
  }
  const known = () =>
    people
      .filter((p) => p.id !== 'me' && p.kind !== 'group' && !p.screen && !world.hide.includes(p.id))
      .map((p) => contact(p.id));
  const mine = () => ({ name: user(), show: person('me')?.show, sig: person('me')?.say, number: person('me')?.number, avatar: person('me')?.avatar || ooAssets.avatarMe });
  function group() {
    const g = people.find((p) => p.kind === 'group');
    return {
      id: g?.id,
      name: g?.name || '群聊',
      sig: g?.say ?? '',
      avatar: g?.avatar || ooAssets.avatarGroup,
    };
  }
  function talk(id) {
    const key = isGroup(id) ? 'group' : id;
    if (!talks.has(key)) talks.set(key, []);
    return talks.get(key);
  }
  /** message: { who, text } 一句话，{ note } 灰字，{ image } 图片 */
  const add = (id, message) => talk(id).push({ ...message, time: (message.time ?? now()).replace('T', ' ') });
  const setAway = () => {
    away.clear();
    for (const id of world.offline) away.add(id);
  };
  const lines = (id) =>
    talk(id).map((m) => ({
      ...m,
      sender: m.who === 'me' ? user() : person(m.who)?.name || m.name || '',
      self: m.who === 'me',
      time: isGroup(id) ? m.time.slice(-8) : m.time,
    }));

  let zTop = 40,
    noteName = '无标题',
    notePath = null, // 存在哪里，新开的一篇还没有
    pictureName = '',
    trayTimer,
    popupTimer,
    balloonTimer,
    dialTimer;
  const dialog = { phase: 'connect', blocks: 0, statusText: '' };
  const windows = Object.fromEntries(
    Object.entries(POSITIONS).map(([key, at]) => [key, { ...at, open: false, min: false }]),
  );
  // 每个窗口在任务栏上的名字和图标。OO 主面板只在托盘里
  const ooIcon = img(ooAssets.desktopIcon, 14);
  const tasks = {
    ooLogin: () => ['OO2008', ooIcon],
    ooSingle: () => [`与 ${contact(talking).name} 聊天中`, ooIcon],
    ooGroup: () => [group().name, ooIcon],
    dialup: () => ['宽带连接', img(asset('xp/broadband-real.png'), 14)],
    explorer: () => [explorer.title(), img(asset('xp/308(16x16).png'), 14)],
    picture: () => [`${pictureName} - Windows 图片和传真查看器`, img(asset('xp/680(32x32).png'))],
    ie: () => ['Internet Explorer', img(iconIE)],
    cmd: () => ['命令提示符', cmdIcon],
    player: () => ['芊芊静听', img(asset('ttplayer/tt16.png'))],
    capture: () => ['屏幕录像砖家', img(captureIcon, 14)],
    notepad: () => [`${noteName} - 记事本`, img(asset('xp/327(16x16).png'))],
  };
  const menuItems = {
    ie: tasks.ie(),
    cmd: tasks.cmd(),
    player: tasks.player(),
    notepad: ['记事本', tasks.notepad()[1]],
    ooPanel: ['OO', img(ooAssets.desktopIcon)],
    explorer: ['我的文档', img(asset('xp/308(16x16).png'))],
    capture: tasks.capture(),
  };
  const quick = { ie: ['Internet Explorer', iconIE], notepad: ['记事本', asset('xp/327(32x32).png')] };
  const picked = (items) => Object.entries(items).filter(([key]) => has(key));

  root.innerHTML = `
    <div class="viewport interactive-mode">
      <div class="xp-desktop" id="xp-desktop" style="background-image:url('${asset('xp/bliss-hd.jpg')}')">
        <div id="boot" data-part="开机画面" hidden>${renderBootSequenceHTML()}</div>
        ${desktopGrid(ids)}

        <div class="oo08-win" id="win-ooPanel" data-win="ooPanel" data-part="OO 面板" style="width:236px;height:570px;"></div>
        <div class="oo08-win" id="win-ooLogin" data-win="ooLogin" data-part="OO 登录窗口" style="width:330px;"></div>
        <div class="oo08-win" id="win-ooSingle" data-win="ooSingle" data-part="OO 聊天窗口" style="width:684px;height:480px;"></div>
        <div class="oo08-win" id="win-ooGroup" data-win="ooGroup" data-part="OO 群窗口" style="width:712px;height:484px;"></div>
        <div class="xp-win" id="win-dialup" data-win="dialup" data-part="宽带连接窗口" style="width:340px;"></div>
        <div class="xp-win" id="win-explorer" data-win="explorer" data-part="文件夹窗口" style="width:620px;height:390px;flex-direction:column;"></div>
        <div class="xp-win" id="win-picture" data-win="picture" data-part="图片查看窗口">${titleBar(tasks.picture()[1], '')}<div class="picture-body"><img alt=""></div></div>

        <div class="xp-win" data-win="ie" data-part="IE 窗口" id="win-ie"></div>
        <div class="xp-win" data-win="cmd" data-part="命令提示符窗口" id="win-cmd"></div>
        <div class="xp-win" data-win="notepad" data-part="记事本窗口" id="win-notepad">${titleBar(tasks.notepad()[1], '')}<div class="exp-menubar"><div class="exp-menus"><span>文件(F)</span><span>编辑(E)</span><span>格式(O)</span><span>查看(V)</span><span>帮助(H)</span></div></div><textarea spellcheck="false" aria-label="记事本"></textarea></div>
        <div class="xp-win" data-win="capture" data-part="屏幕录像砖家窗口" id="win-capture"></div>
        <div class="player" data-win="player" data-part="芊芊静听窗口" id="win-player"></div>
        <div id="start-menu" data-part="开始菜单" hidden><header></header>
         ${picked(menuItems)
           .map(([key, [name, picture]]) => `<div data-launch="${key}">${picture}${name}</div>`)
           .join('')}
         <footer><button id="xp-turn-off"><b>⏻</b> 关闭计算机(U)</button></footer>
        </div>
        <div class="oo08-online-popup" id="oo-popup" data-part="OO 提醒" style="display:none;"></div>
        <div class="xp-balloon" id="xp-balloon" data-part="托盘气泡" style="display:none;"></div>
        <div class="xp-context-menu" id="xp-ctx" data-part="右键菜单" style="display:none;"></div>

        <div id="capture-edge" data-part="录制中的红线" hidden></div>
        <div id="capture-bar" data-part="录屏工具栏" role="toolbar" aria-label="录屏" hidden></div>
        <div class="xp-taskbar" data-part="任务栏">
          <div class="xp-start-btn" id="xp-start-btn" data-part="开始按钮">${WIN_FLAG_SVG}<span>开始</span></div>
          <div class="quick-launch" data-part="快速启动" ${picked(quick).length ? '' : 'hidden'}>${picked(
            quick,
          )
            .map(
              ([key, [name, src]]) =>
                `<img src="${src}" title="${name}" data-launch="${key}" style="cursor:pointer"/>`,
            )
            .join('')}</div>
          <div class="taskbar-tasks" id="taskbar-tasks"></div>
          <div class="xp-tray" data-part="托盘">
            <span id="tray-capture" data-part="录屏图标" title="正在录制，点一下停止" hidden><img src="${captureIcon}" width="16" height="16"/><i></i></span>
            <span id="tray-net" title="宽带连接 已连接上" hidden></span>${has('ooPanel') ? `<img id="tray-oo" src="${ooAssets.desktopIcon}" width="15" height="15" style="cursor:pointer"/>` : ''}
            <span class="xp-speaker"><img id="tray-sound" src="${asset('xp/690(16x16).png')}" width="15" height="15" style="cursor:pointer" title="音量"/></span>
            <span class="tray-clock" id="tray-clock"></span>
          </div>
        </div>
      </div>
    </div>
  `;

  const $ = (selector) => root.querySelector(selector);
  const desktopEl = $('#xp-desktop'),
    winEls = Object.fromEntries(Object.keys(windows).map((key) => [key, $('#win-' + key)])),
    popupEl = $('#oo-popup'),
    balloonEl = $('#xp-balloon'),
    ctxEl = $('#xp-ctx'),
    start = $('#start-menu'),
    net = $('#tray-net'),
    note = winEls.notepad.querySelector('textarea');
  // 没选 OO 时托盘里没有企鹅，用一个不在页面上的顶着，免得处处判断
  const trayOO = $('#tray-oo') ?? new Image();
  let connectedAt = 0,
    offline = false,
    width,
    height,
    drag = null,
    desktopActive = false;

  const disk = createDisk(
    () =>
      (world.account || person('me')?.name || '')
        .replace(/[\\/:*?"<>|]/g, '')
        .trim() || 'Administrator',
    ids,
  );
  const ie = mountIE(winEls.ie, launch, () => !offline, () => fullscreen());
  const zip = mountZip(desktopEl, disk, (name, item) => kindOf(name, item)[1]);
  const explorer = mountExplorer(winEls.explorer, disk, openFile, () => renderTaskbar());
  const tray = mountTray(desktopEl, {
    oo: trayOO,
    user,
    launch,
    quit: quitOO,
    disconnect,
    renderPanel,
    menuSound: () => play('xpMenu'),
  });
  const capture = mountCapture(winEls.capture, $('#tray-capture'), $('#capture-edge'), $('#capture-bar'), disk, {
    hide() {
      play('xpMin');
      windows.capture.min = true;
      renderAll();
    },
    show() {
      fullscreen(false);
      play('xpRestore');
      focusWin('capture');
      renderAll();
    },
    kept: () => explorer.render(),
    folder: () => openWin('explorer'),
  });
  document.addEventListener('keydown', (e) => {
    if (!['F2', 'F3'].includes(e.code) || !windows.capture.open) return;
    e.preventDefault();
    if (e.code === 'F3') capture.pause();
    else capture.on() ? capture.stop() : capture.start();
  });
  const resetConsole = mountConsole(winEls.cmd, launch, disk, (name, text, path) => {
    openNote(name, text, path);
    openWin('notepad');
  });
  const player =
    has('player') &&
    mountPlayer(
      winEls.player,
      () => launch('player'),
      () => power.on(),
    );
  if (player)
    new ResizeObserver(() => {
      const w = windows.player,
        el = winEls.player;
      if (!el.offsetHeight || !height) return;
      w.x = Math.max(0, Math.min(w.x, width - el.offsetWidth));
      w.y = Math.max(0, Math.min(w.y, height - 26 - el.offsetHeight));
      place('player');
    }).observe(winEls.player);
  // 打字打到底时，跟着往下滚
  note.oninput = () => {
    if (note.selectionEnd === note.value.length) note.scrollTop = note.scrollHeight;
  };
  const tick = () => ($('#tray-clock').textContent = now().slice(11, 16));
  setInterval(tick, 1000);

  /** 记事本里换一篇：不给名字就是新开的一篇 */
  function openNote(name = '无标题', text = '', path = null) {
    noteName = name;
    notePath = path;
    note.value = text;
    note.setSelectionRange(0, 0);
    note.scrollTop = 0;
    winEls.notepad.querySelector('.xp-win-title-left span').textContent = tasks.notepad()[0];
  }
  /** 存这一篇。as 为真，或者还没存过，就问存成什么名字 */
  function saveNote(as) {
    const keep = (path) => {
      disk.put(path, note.value);
      noteName = path.at(-1);
      notePath = path;
      explorer.render();
      renderTaskbar();
      winEls.notepad.querySelector('.xp-win-title-left span').textContent = tasks.notepad()[0];
    };
    play('key');
    if (notePath && !as) return keep(notePath);
    zip.save(notePath ? noteName : '*.txt', (name) => keep([...disk.docs(), name.includes('.') ? name : name + '.txt']));
  }
  note.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyS') return;
    e.preventDefault();
    saveNote();
  });
  // 系统总带着记事本和看图的窗口，项目没选记事本也能打开文字文件
  function openFile(name, item, path) {
    if (item === null) return;
    if (isZip(name)) return unpack(name, true);
    if (/\.html?$/i.test(name) && has('ie')) {
      openWin('ie');
      ie.file(path.join('\\'), item);
    } else if (isImage(item)) {
      pictureName = name;
      winEls.picture.querySelector('.xp-win-title-left span').textContent = tasks.picture()[0];
      winEls.picture.querySelector('.picture-body img').src = item;
      openWin('picture');
    } else {
      openNote(name, item, path);
      openWin('notepad');
    }
  }
  /** 解压正看着的文件夹里的一个压缩包 */
  const unpack = (name, into) => zip.unpack(explorer.path(), name, into, () => explorer.render());
  /** 浏览器全屏，只剩网页。再按一次回来 */
  function fullscreen(on = !winEls.ie.classList.contains('kiosk')) {
    if (on === winEls.ie.classList.contains('kiosk')) return;
    winEls.ie.classList.toggle('kiosk', on);
    play('key');
  }
  function launch(key, at) {
    if (has(key)) openWin(key, at);
  }
  function openWin(key, at) {
    if (!power.on() || (key === 'ooSingle' && !talking)) return;
    // 托盘里没有 OO 就是还没登录
    if (key === 'ooPanel' && trayOO.hidden && $('#tray-oo')) key = 'ooLogin';
    if (key === 'ie' && !windows.ie.open) ie.reset();
    if (key === 'player' && !windows.player.open) player.opened();
    if (key === 'capture' && capture.on()) return;
    if (key === 'capture' && !windows.capture.open) capture.reset();
    if (key === 'explorer') explorer.go(at === 'computer' ? [] : disk.docs());
    if (key === 'dialup') balloonEl.style.display = 'none';
    if (key === 'dialup' && connectedAt) dialog.phase = 'connected';
    focusWin(key);
    renderAll();
    winEls[key].querySelector(key === 'ooLogin' ? '.secret' : 'textarea')?.focus();
    root.dispatchEvent(new CustomEvent('app-open', { detail: winEls[key] }));
  }
  // 关掉窗口时，里面的内容也回到刚打开的样子
  const cleanup = {
    ie: () => {
      winEls.ie.classList.remove('kiosk');
      ie.reset();
    },
    cmd: () => resetConsole(),
    player: () => player && player.stop(),
    dialup: cancelDial,
    ooLogin: cancelLogin,
    notepad: () => openNote(),
    explorer: () => explorer.reset(),
    capture: () => capture.reset(),
  };
  function resize(w, h) {
    width = w;
    height = h;
    winEls.ooGroup.style.width = (w === 1024 ? 676 : 712) + 'px';
    const layout = {
      ooPanel: [w - 254, 24],
      ooLogin: [Math.round((w - 330) / 2), Math.round((h - 270) / 2)],
      ooSingle: [w === 1024 ? 78 : Math.round((w - 940) * 0.58) + 65, Math.round((h - 500) / 2)],
      ooGroup: [w === 1024 ? 86 : Math.round((w - 940) * 0.58) + 78, Math.round((h - 500) / 2) + 22],
    };
    const sizes = {
      ie: [900, 610],
      cmd: [684, 483],
      notepad: [684, 483],
      picture: [620, 500],
      player: winEls.player.classList.contains('player-dark')
        ? [313, winEls.player.offsetHeight || 526]
        : [536, 330],
      explorer: [620, 390],
      dialup: [340, 340],
      capture: [500, 400],
    };
    for (const [key, win] of Object.entries(windows)) {
      if (layout[key]) [win.x, win.y] = layout[key];
      const [ww, wh] = sizes[key] ?? [220, 280];
      win.x = Math.min(win.x, w - ww);
      win.y = Math.min(win.y, h - wh - 26);
    }
    renderAll();
  }
  function maximize(key) {
    if (['player', 'dialup', 'ooLogin', 'capture'].includes(key)) return;
    const el = winEls[key];
    const max = el.classList.toggle('maximized');
    el.querySelector('[data-action=max]').title = max ? '还原' : '最大化';
    focusWin(key);
    el.style.zIndex = windows[key].z;
    renderTaskbar();
    el.querySelector('textarea')?.focus();
    play(max ? 'xpStart' : 'xpRestore');
  }
  function readTray() {
    delete trayOO.dataset.unread;
    clearInterval(trayTimer);
    trayOO.style.opacity = '1';
  }
  function quitOO() {
    for (const key of WINDOWS.ooPanel) windows[key].open = false;
    readTray();
    clearTimeout(popupTimer);
    trayOO.hidden = true;
    popupEl.style.display = 'none';
    tray.offline();
    renderAll();
  }
  /** OO 登录：号码是记住的，点「登录」以后等一会儿出主面板 */
  let loginTimer;
  function renderLogin(dots) {
    const el = winEls.ooLogin;
    if (!place('ooLogin')) return;
    if (dots === undefined && el.childElementCount) return;
    el.innerHTML = renderOOLogin({ ...mine(), dots });
  }
  function cancelLogin() {
    clearInterval(loginTimer);
    winEls.ooLogin.replaceChildren();
  }
  function signIn() {
    let step = 0;
    clearInterval(loginTimer);
    renderLogin(0);
    loginTimer = setInterval(() => {
      if (++step < 6) return renderLogin(step);
      actions.close('ooLogin');
      launchPanel();
    }, 220);
  }
  function launchPanel() {
    trayOO.hidden = false;
    openWin('ooPanel');
  }
  function cancelDial() {
    clearInterval(dialTimer);
    Object.assign(dialog, { phase: 'connect', blocks: 0 });
    windows.dialup.open = false;
  }
  function disconnect() {
    cancelDial();
    net.hidden = true;
    connectedAt = 0;
    offline = true;
    balloonEl.style.display = 'none';
    ie.render();
    renderAll();
  }
  function elapsed() {
    const t = Math.floor((Date.now() - connectedAt) / 1000);
    return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  }
  function updateNet() {
    if (!connectedAt) return;
    const duration = elapsed();
    net.title = '宽带连接\n速度: 100.0 Mbps\n状态: 已连接\n持续时间: ' + duration;
    const stamp = winEls.dialup.querySelector('#net-time');
    if (stamp) stamp.textContent = duration;
  }
  setInterval(updateNet, 1000);
  function dial() {
    const d = dialog;
    if (d.phase !== 'connect') return;
    play('xpStart');
    d.phase = 'connecting';
    d.blocks = 0;
    function step() {
      d.blocks++;
      d.statusText =
        d.blocks < 6
          ? '正在通过 WAN 微型端口 (PPPOE) 连接...'
          : d.blocks < 16
            ? '正在验证用户名和密码...'
            : '正在网络上注册您的计算机...';
      if (d.blocks <= 26) {
        if (d.blocks === 1) renderDialup();
        else {
          const bar = winEls.dialup.querySelector('.dialup-progress-track');
          if (bar) {
            bar.insertAdjacentHTML('beforeend', '<div class="dialup-progress-block"></div>');
            winEls.dialup.querySelector('.dialup-status').textContent = d.statusText;
          }
        }
        return;
      }
      cancelDial();
      connectedAt = Date.now();
      offline = false;
      net.hidden = false;
      updateNet();
      if (windows.ie.open) ie.render();
      renderAll();
      showBalloon('宽带连接 现在已经连接', '速度: 100.0 Mbps', true);
    }
    step();
    dialTimer = setInterval(step, 60);
  }
  function closeAll() {
    drag = null;
    for (const [key, w] of Object.entries(windows)) {
      Object.assign(w, { x: POSITIONS[key].x, y: POSITIONS[key].y, open: false, min: false });
      winEls[key].classList.remove('maximized');
    }
    connectedAt = 0;
    net.hidden = true;
    offline = true;
    for (const clean of Object.values(cleanup)) clean();
    zip.reset();
    transfer = null;
    clearTimeout(balloonTimer);
    balloonEl.style.display = 'none';
    start.hidden = true;
    ctxEl.style.display = 'none';
    desktopEl.querySelector('.shell-panel')?.remove();
    desktopEl.querySelector('.desktop-icon.selected')?.classList.remove('selected');
    quitOO();
    desktopActive = false;
  }
  const power = mountPower(desktopEl, {
    closeAll,
    startup: () => play('xpStartup'),
    stopSounds() {
      if (player) player.pause();
      stopSounds();
    },
  });
  function focusWin(key) {
    if (key.startsWith('oo') && key !== 'ooLogin') trayOO.hidden = false;
    desktopActive = false;
    desktopEl.querySelector('.shell-panel')?.classList.add('inactive');
    Object.assign(windows[key], { z: ++zTop, open: true, min: false });
  }
  function talkTo(id) {
    talking = id;
    if (id) recent = [id, ...recent.filter((one) => one !== id)];
  }

  function scrollChatBottom(winEl) {
    const log = winEl.querySelector('.oo08-chat-log');
    log.scrollTop = log.scrollHeight;
    for (const picture of log.querySelectorAll('img'))
      if (!picture.complete) picture.onload = () => (log.scrollTop = log.scrollHeight);
  }
  /** 把窗口摆到位，返回它现在看不看得见 */
  function place(key) {
    const w = windows[key],
      on = w.open && !w.min;
    Object.assign(winEls[key].style, {
      display: !on ? 'none' : key === 'dialup' ? 'block' : 'flex',
      left: w.x + 'px',
      top: w.y + 'px',
      zIndex: w.z,
    });
    return on;
  }
  function renderPanel() {
    if (!place('ooPanel')) return;
    const el = winEls.ooPanel,
      query = el.querySelector('.search')?.value || '';
    el.innerHTML = renderOOMainPanel({
      nickname: user(),
      avatar: mine().avatar,
      sig: mine().sig,
      group: world.group,
      contacts: known().map((c) => ({ ...c, selected: c.id === talking })),
    });
    tray.sync();
    const search = el.querySelector('.search');
    search.value = query;
    search.oninput = () => {
      const wanted = search.value.trim().toLowerCase();
      for (const row of el.querySelectorAll('[data-contact-id]')) {
        const c = contact(row.dataset.contactId);
        row.hidden = ![c.oo, c.name].some((x) => String(x).toLowerCase().includes(wanted));
      }
    };
    search.oninput();
    el.querySelector('.oo08-group-head').onclick = () => el.classList.toggle('folded');
  }
  function renderChat(key, id, html) {
    const el = winEls[key],
      changed = el.dataset.conversation !== id;
    updateLog(el, html, id, launch, (url) => {
      add(id, { who: 'me', image: url });
      renderSingle();
      renderGroup();
    }, key === 'ooSingle' && (() => transfer || zip.pick(give)));
    if (changed) el.querySelector('textarea').value = drafts.get(id) || '';
    scrollChatBottom(el);
  }
  function renderSingle() {
    if (!place('ooSingle')) return;
    readTray();
    const chat = { partner: contact(talking), me: mine(), transfer: transfer?.from === talking ? transfer : null };
    renderChat('ooSingle', talking, renderOOSingleChat({ ...chat, messages: lines(talking) }));
    // 聊天框不整个重画，右边一栏自己换
    const side = winEls.ooSingle.querySelector('.oo08-chat-right'),
      html = renderOOSide(chat);
    if (side.drawn !== html) side.innerHTML = side.drawn = html;
  }
  function renderGroup() {
    if (!place('ooGroup')) return;
    const out = people.find((p) => p.kind === 'group')?.without ?? [];
    const members = [...known().filter((c) => !out.includes(c.id)), mine()];
    renderChat('ooGroup', 'group', renderOOGroupChat({ group: group(), members, messages: lines('group') }));
  }
  function renderDialup() {
    if (dialog.phase === 'connect' && height)
      windows.dialup.y = Math.min(windows.dialup.y, Math.max(0, height - 396));
    if (!place('dialup')) return;
    winEls.dialup.innerHTML = renderDialupDialogHTML({
      phase: dialog.phase,
      progressBlocks: dialog.blocks,
      statusText: dialog.statusText,
    });
    updateNet();
  }

  function renderTaskbar() {
    const topZ = Math.max(
      ...Object.values(windows)
        .filter((w) => w.open && !w.min)
        .map((w) => w.z),
      0,
    );
    const panel = desktopEl.querySelector('.shell-panel');
    if (panel && !panel.style.zIndex) panel.style.zIndex = ++zTop;
    if (panel && !desktopActive) panel.classList.toggle('inactive', +panel.style.zIndex < topZ);
    const activeZ = desktopActive || (panel && !panel.classList.contains('inactive')) ? -1 : topZ;
    for (const [key, el] of Object.entries(winEls)) {
      if (!el.classList.contains('xp-win')) continue;
      el.classList.toggle('inactive', windows[key].z !== activeZ);
      for (const button of el.querySelectorAll('.xp-ctrl[data-action]')) {
        const labels = {
          min: '最小化',
          max: el.classList.contains('maximized') ? '还原' : '最大化',
          close: '关闭',
        };
        button.title = labels[button.dataset.action];
        button.setAttribute('aria-label', button.title);
      }
    }
    $('#taskbar-tasks').innerHTML = Object.entries(tasks)
      .filter(([key]) => windows[key].open && !(key === 'capture' && capture.on()))
      .map(([key, task]) => {
        const [name, picture] = task(),
          w = windows[key];
        return `<div class="taskbar-btn ${!w.min && w.z === activeZ ? 'active' : ''}" data-task="${key}">${picture}<span>${escape(name)}</span></div>`;
      })
      .join('');
    // Return the keyboard to the newly exposed editor when a covering window closes.
    const front = ['cmd', 'notepad'].find((key) => windows[key].z === activeZ);
    if (
      front &&
      (document.activeElement === document.body ||
        document.activeElement === desktopEl ||
        document.activeElement.closest('[data-win]')?.style.display === 'none')
    )
      winEls[front].querySelector('textarea').focus({ preventScroll: true });
  }

  function renderAll() {
    for (const key of ['ie', 'cmd', 'player', 'notepad', 'picture', 'explorer', 'capture']) place(key);
    renderPanel();
    renderLogin();
    renderSingle();
    renderGroup();
    renderDialup();
    renderTaskbar();
  }

  function shake(sender) {
    focusWin('ooSingle');
    const el = winEls.ooSingle;
    add(talking, { note: sender ? sender + ' 给您发送了一个窗口抖动。' : '您发送了一个窗口抖动。' });
    renderSingle();
    renderTaskbar();
    play('ooSystem');
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      const sx = (step % 2 === 0 ? 1 : -1) * 6;
      const sy = (step % 3 === 0 ? 1 : -1) * 4;
      el.style.transform = `translate(${sx}px, ${sy}px)`;
      if (step >= 16) {
        clearInterval(timer);
        el.style.transform = '';
      }
    }, 30);
  }

  function showBalloon(title, body, network = false) {
    play('xpBalloon');
    balloonEl.style.display = 'block';
    balloonEl.innerHTML = `
      <div class="balloon-head">
        <span>${network ? monitors : ''}<strong></strong></span>
        <span class="balloon-close" id="balloon-close" style="cursor:pointer">×</span>
      </div>
      <div>${body}</div>
    `;
    balloonEl.querySelector('strong').textContent = title;
    if (network) {
      const center = net.getBoundingClientRect().left + net.getBoundingClientRect().width / 2;
      const scale = desktopEl.clientWidth / desktopEl.getBoundingClientRect().width;
      balloonEl.style.setProperty(
        '--tip',
        Math.round((balloonEl.getBoundingClientRect().right - center) * scale) + 'px',
      );
    }
    balloonEl.onclick = network
      ? (e) => {
          if (!e.target.closest('#balloon-close')) {
            balloonEl.style.display = 'none';
            launch('dialup');
          }
        }
      : null;
    balloonEl.querySelector('#balloon-close').onclick = () => {
      balloonEl.style.display = 'none';
    };
    clearTimeout(balloonTimer);
    balloonTimer = setTimeout(() => {
      balloonEl.style.display = 'none';
    }, 4500);
  }

  function online(id) {
    away.delete(id);
    renderPanel();
    play('ooKnock');
    popupEl.style.display = 'block';
    popupEl.innerHTML = renderOOOnlinePopup(contact(id));
    popupEl.onclick = (e) => {
      popupEl.style.display = 'none';
      if (e.target.closest('.oo08-popup-close')) return;
      talkTo(id);
      focusWin('ooSingle');
      renderAll();
    };
    clearTimeout(popupTimer);
    popupTimer = setTimeout(() => (popupEl.style.display = 'none'), 3500);
  }
  /** 有人申请加好友。同意以后才进好友列表，不回答就一直在 */
  function befriend({ who: id, text }) {
    trayOO.hidden = false;
    play('ooCough');
    clearTimeout(popupTimer);
    popupEl.style.display = 'block';
    popupEl.innerHTML = renderOORequestPopup(contact(id), text);
    popupEl.onclick = (e) => {
      const answer = e.target.closest('[data-answer]')?.dataset.answer;
      if (!answer && !e.target.closest('.oo08-popup-close')) return;
      popupEl.style.display = 'none';
      if (answer !== 'yes') return;
      world.hide = world.hide.filter((one) => one !== id);
      away.delete(id);
      renderAll();
    };
  }
  function say({ who, to, name, text }) {
    trayOO.hidden = false;
    play('ooDidi');
    if (isGroup(to)) {
      add('group', { who, name, text });
      return renderGroup();
    }
    talkTo(who);
    add(who, { who, text });
    renderSingle();
    renderTaskbar();
    blink();
  }
  /** 对方发来文件，等着接收 */
  function offer({ who, to, text }) {
    if (isGroup(to)) throw Error('OO 群里收不了文件');
    trayOO.hidden = false;
    play('ooSystem');
    talkTo(who);
    transfer = { from: who, name: text, size: world.sizes[text] ?? '1 KB' };
    add(who, { note: `${contact(who).name} 给您发送文件“${text}”(${transfer.size})，等待您接收。` });
    renderSingle();
    renderTaskbar();
    blink();
  }
  /** 收文件，走完进度放进「我的文档」，as 是存成什么名字 */
  function takeFile(as) {
    const one = transfer,
      ms = 900,
      from = performance.now();
    if (!one || one.got !== undefined) return;
    const step = () => {
      if (transfer !== one) return;
      one.got = Math.min(1, (performance.now() - from) / ms);
      if (one.got < 1) setTimeout(step, 70);
      else {
        transfer = null;
        disk.put([...disk.docs(), as], disk.incoming(one.name));
        add(one.from, { note: `文件“${as}”已经成功保存到“我的文档”。`, folder: true });
        play('ooSystem');
        explorer.render();
      }
      renderSingle();
    };
    step();
  }
  /** 把「我的文档」里的一个文件发给正在聊的人：等对方点接收，再走完进度 */
  function give(name) {
    const one = (transfer = { from: talking, name, size: explorer.size(name), out: true });
    add(talking, { note: `您给 ${contact(talking).name} 发送文件“${name}”(${one.size})，等待对方接收。` });
    renderSingle();
    const from = performance.now() + 700;
    const step = () => {
      if (transfer !== one) return;
      const got = (performance.now() - from) / 1300;
      if (got >= 0) one.got = Math.min(1, got);
      if (got >= 1) {
        transfer = null;
        add(one.from, { note: `文件“${name}”已经发送成功。` });
        play('ooSystem');
      } else setTimeout(step, 70);
      renderSingle();
    };
    step();
  }
  /** 没看着聊天框，托盘的企鹅就闪 */
  function blink() {
    if (windows.ooSingle.open && !windows.ooSingle.min) return;
    let blinks = 0;
    clearInterval(trayTimer);
    trayOO.dataset.unread = '1';
    trayTimer = setInterval(() => {
      blinks += 1;
      trayOO.style.opacity = blinks % 2 === 0 ? '1' : '0.15';
      if (blinks >= 10) {
        clearInterval(trayTimer);
        trayOO.style.opacity = '1';
      }
    }, 180);
  }
  function sendChatMessage(key) {
    const el = winEls[key],
      input = el.querySelector('.oo08-real-input'),
      text = input.value;
    if (!text.trim()) return;
    input.value = '';
    drafts.delete(el.dataset.conversation);
    add(el.dataset.conversation, {
      who: 'me',
      text,
      size: parseInt(input.style.fontSize) || 12,
      bold: input.style.fontWeight === 'bold',
    });
    renderSingle();
    renderGroup();
    input.focus();
  }

  desktopEl.addEventListener('pointerdown', (e) => {
    const panel = e.target.closest('.shell-panel');
    if (!panel) return;
    panel.classList.remove('inactive');
    panel.style.zIndex = '';
    desktopActive = true;
    renderTaskbar();
  });
  // Drag windows by titlebar
  desktopEl.addEventListener('mousedown', (e) => {
    if (!e.target.closest('#xp-start-btn,#start-menu')) start.hidden = true;
    const winEl = e.target.closest('[data-win]');
    if (winEl) {
      const key = winEl.dataset.win;
      if (desktopActive || windows[key].z < zTop || winEl.classList.contains('inactive')) {
        focusWin(key);
        winEl.style.zIndex = windows[key].z;
        renderTaskbar();
      }
      if (e.target.closest('.xp-win-titlebar') && !e.target.closest('[data-action]')) {
        e.preventDefault();
        winEl.querySelector('textarea')?.focus({ preventScroll: true });
      }
      if (
        e.button === 0 &&
        !winEl.classList.contains('maximized') &&
        !e.target.closest('button') &&
        e.target.closest('[data-drag-handle="1"]') &&
        !e.target.closest('[data-action]')
      ) {
        const rect = desktopEl.getBoundingClientRect();
        const scale = rect.width / width;
        drag = {
          key,
          startX: e.clientX,
          startY: e.clientY,
          origX: windows[key].x,
          origY: windows[key].y,
          scale,
        };
      }
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.startX) / drag.scale;
    const dy = (e.clientY - drag.startY) / drag.scale;
    windows[drag.key].x = Math.max(
      0,
      Math.min(width - winEls[drag.key].offsetWidth, Math.round(drag.origX + dx)),
    );
    windows[drag.key].y = Math.max(
      0,
      Math.min(height - 26 - winEls[drag.key].offsetHeight, Math.round(drag.origY + dy)),
    );
    const el = winEls[drag.key];
    el.style.left = `${windows[drag.key].x}px`;
    el.style.top = `${windows[drag.key].y}px`;
  });

  window.addEventListener('mouseup', () => {
    drag = null;
  });

  // Keep both clicks on a stable target even when the shortcut becomes selected.
  desktopEl.addEventListener('pointerdown', (e) => {
    if (
      !e.target.closest(
        '[data-win],.xp-dialog,#xp-ctx,[role=menuitem],.xp-taskbar,.shell-panel,#start-menu,#oo-popup,#xp-balloon,#xp-tray-popup,#power-screen,#capture-bar',
      )
    ) {
      desktopActive = true;
      desktopEl.querySelector('.shell-panel')?.classList.add('inactive');
      renderTaskbar();
    }
    if (ctxEl.contains(e.target)) return;
    const selected = desktopEl.querySelector('.desktop-icon.selected');
    if (selected && !selected.contains(e.target)) selected.classList.remove('selected');
  });
  desktopEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.repeat && e.target.matches('.desktop-icon')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    }
  });
  const actions = {
    close(key) {
      windows[key].open = false;
      cleanup[key]?.();
      renderAll();
    },
    min(key) {
      play('xpMin');
      windows[key].min = true;
      renderAll();
    },
    max: maximize,
    'drawer-contacts': () => sortPanel(known().map((c) => c.id)),
    'drawer-recent': () => sortPanel(recent, '最近联系人'),
    'oo-menu': () => tray.ooMenu(),
    'open-group'() {
      focusWin('ooGroup');
      renderAll();
      winEls.ooGroup.querySelector('textarea').focus();
    },
    find() {
      const field = winEls.ooPanel.querySelector('.search');
      field.focus();
      field.select();
    },
    send: sendChatMessage,
    shake: () => shake(),
    'file-take': () => transfer && !transfer.out && zip.save(transfer.name, takeFile),
    'file-refuse'() {
      add(transfer.from, { note: `您拒绝接收文件“${transfer.name}”。` });
      transfer = null;
      renderSingle();
    },
    'open-folder': () => openWin('explorer'),
    'dial-connect': dial,
    'sign-in': signIn,
    disconnect,
  };
  function sortPanel(order, title = 'OO 好友') {
    const el = winEls.ooPanel;
    el.classList.remove('folded');
    el.querySelector('.oo08-list-header').textContent = title;
    const rows = [...el.querySelectorAll('[data-contact-id]')];
    for (const row of rows) row.hidden = !order.includes(row.dataset.contactId);
    for (const id of order) {
      const row = rows.find((r) => r.dataset.contactId === id);
      if (row) el.querySelector('.oo08-list-scroll').append(row);
    }
  }
  // Delegated clicks inside desktop
  desktopEl.addEventListener('click', (e) => {
    const launcher = e.target.closest('[data-launch]');
    if (launcher) {
      start.hidden = true;
      return launch(launcher.dataset.launch);
    }
    // Desktop icons single click select
    const iconEl = e.target.closest('.desktop-icon');
    if (iconEl) {
      for (const one of desktopEl.querySelectorAll('.desktop-icon'))
        one.classList.toggle('selected', one === iconEl);
      return;
    }
    // Taskbar button toggle
    const key = e.target.closest('[data-task]')?.dataset.task;
    if (key) {
      if (e.target.closest('.active')) return actions.min(key);
      if (windows[key].min) play('xpRestore');
      focusWin(key);
      renderAll();
      winEls[key].querySelector('textarea')?.focus();
      return;
    }
    if (e.target === trayOO) {
      if (trayOO.dataset.unread) return launch('ooSingle');
      focusWin('ooPanel');
      return renderAll();
    }
    // Contact click in OO main panel
    const contactEl = e.target.closest('[data-contact-id]');
    if (contactEl) {
      for (const row of winEls.ooPanel.querySelectorAll('[data-contact-id]'))
        row.classList.toggle('selected', row === contactEl);
      return;
    }
    const action = e.target.closest('[data-action]')?.dataset.action,
      winEl = e.target.closest('[data-win]');
    if (action && winEl) return actions[action]?.(winEl.dataset.win);
    if (e.target.closest('#xp-start-btn')) {
      play('xpStart');
      start.hidden = !start.hidden;
    }
  });

  // Double-click desktop icons & OO contacts
  desktopEl.addEventListener('dblclick', (e) => {
    if (e.target.closest('.xp-rename,#xp-ctx')) return;
    if (e.target.closest('[data-drag-handle]') && !e.target.closest('button,[data-action]'))
      return maximize(e.target.closest('[data-win]').dataset.win);
    const iconEl = e.target.closest('.desktop-icon');
    if (iconEl) {
      iconEl.classList.remove('selected');
      return launch(iconEl.dataset.app, iconEl.dataset.place);
    }
    const contactEl = e.target.closest('[data-contact-id]');
    if (contactEl) {
      talkTo(contactEl.dataset.contactId);
      focusWin('ooSingle');
      renderSingle();
      renderTaskbar();
      winEls.ooSingle.querySelector('textarea').focus();
    }
  });

  new MutationObserver((records) => {
    if (records.some((r) => [...r.addedNodes, ...r.removedNodes].some((n) => n.matches?.('.shell-panel'))))
      renderTaskbar();
  }).observe(desktopEl, { childList: true });
  const shell = desktopMenu(desktopEl, ctxEl, () => play('xpMenu'), account);
  winEls.explorer.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const name = e.target.closest('.exp-row')?.dataset.row;
    if (name === undefined) return;
    for (const one of winEls.explorer.querySelectorAll('.exp-row')) one.classList.toggle('selected', one.dataset.row === name);
    const packed = isZip(name) && explorer.path().length > 0,
      gray = (id, text) => ({ id, name: text, disabled: true });
    shell.popup(
      e,
      [
        { id: 'open', name: '打开(O)', bold: true },
        ...(packed ? [null, { id: 'here', name: '解压到当前文件夹(X)' }, { id: 'into', name: `解压到 ${stem(name)}\\(E)` }] : []),
        null,
        gray('cut', '剪切(T)'),
        gray('copy', '复制(C)'),
        null,
        gray('delete', '删除(D)'),
        gray('rename', '重命名(M)'),
        null,
        gray('props', '属性(R)'),
      ],
      (id) => {
        if (id === 'open') winEls.explorer.querySelector(`.exp-row[data-row="${CSS.escape(name)}"]`)?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        else unpack(name, id === 'into');
      },
    );
  });

  desktopEl.addEventListener('input', (e) => {
    if (e.target.matches('.oo08-real-input'))
      drafts.set(e.target.closest('[data-win]').dataset.conversation, e.target.value);
  });
  winEls.ooLogin.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input')) signIn();
  });
  desktopEl.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229 || !e.target.matches('.oo08-real-input')) return;
    if ((e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) || (e.altKey && e.code === 'KeyS')) {
      e.preventDefault();
      if (!e.repeat) sendChatMessage(e.target.closest('[data-win]').dataset.win);
    } else if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      e.target.setRangeText('\n', e.target.selectionStart, e.target.selectionEnd, 'end');
      e.target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  /** 角色的名字写在这些地方，内容变了都要重画 */
  function repaint() {
    start.querySelector('header').textContent = account();
    for (const key of ['ooSingle', 'ooGroup']) delete winEls[key].dataset.conversation;
    tray.sync();
    explorer.render();
    renderAll();
  }
  openNote();
  tick();
  repaint();

  return {
    windows,
    winEls,
    known,
    contact,
    lines,
    isGroup,
    group,
    launch,
    openNote,
    saveNote,
    explorer,
    disk,
    say,
    online,
    befriend,
    offer,
    transfer: () => transfer,
    /** 另存为或解压的小窗口开着 */
    busy: zip.busy,
    fullscreen,
    isFull: () => winEls.ie.classList.contains('kiosk'),
    shake(id) {
      talkTo(id);
      shake(contact(id).name);
    },
    talking: () => talking,
    phase: power.phase,
    boot: power.boot,
    /** 文件变了，开着的文件夹跟着变 */
    changed: () => explorer.render(),
    power: power.toggle,
    music: player ? player.music : null,
    size(w, h) {
      if (w !== width || h !== height) resize(w, h);
    },
    /** 换场不关窗口，只换时间和外部条件 */
    enter(next) {
      setWorld(next);
      setAway();
      tick();
      ie.render();
      explorer.render();
      renderAll();
    },
    /** 角色改了名字、头像或签名 */
    cast(next) {
      people = next;
      if (talking && !person(talking)) {
        talking = known()[0]?.id ?? null;
        windows.ooSingle.open = false;
      }
      repaint();
    },
    /** 回到一场的开头：窗口、聊天记录、命令行、桌面都还原 */
    fresh(open, next) {
      power.wake();
      setWorld(next);
      closeAll();
      setAway();
      talks.clear();
      drafts.clear();
      for (const { in: at, to, ...message } of world.chats)
        if (!at || at === 'ooPanel') add(to ?? message.who, message);
      recent = [];
      const friends = known();
      talkTo(friends.find((c) => c.id === world.chat)?.id ?? friends[0]?.id ?? null);
      offline = !world.net;
      ie.fresh();
      tray.reset();
      shell.reset();
      start.querySelector('header').textContent = account();
      winEls.ooPanel.classList.remove('folded');
      for (const key of WINDOWS.ooPanel) winEls[key].replaceChildren();
      tick();
      resize(width, height);
      repaint();
      // 这一场开头 OO 就开着，是早就登录了的
      if (open.includes('ooPanel')) trayOO.hidden = false;
      if (next?.off) power.off();
      else for (const key of open) launch(key);
    },
  };
}
