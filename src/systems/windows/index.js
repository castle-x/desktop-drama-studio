// XP 自己管窗口，不用 createDevice，直接给出同一组接口。桌面本身在 src/interactive.js，这里管怎么演。
import { mountInteractiveDesktop, WINDOWS } from '../../interactive.js';
import { changeFile, now, world } from '../../world.js';
import { box, center, shown } from '../hand.js';
import { createIme } from '../ime.js';
import { chosen } from '../index.js';

export default function (root, { system, project }) {
  const ids = chosen(system.id, project.apps);
  const desk = mountInteractiveDesktop(root, { people: project.people, ids });
  const { windows, winEls } = desk;
  const can = (act) => ids.some((id) => system.apps[id].does?.includes(act));
  const $ = (selector) => root.querySelector(selector);
  const ime = createIme($('#xp-desktop'), 'xp', false);
  const icon = (app, more = '') => $(`.desktop-icon[data-app="${app}"]${more}`);
  const row = (id) => $(`#win-ooPanel [data-contact-id="${CSS.escape(id ?? '')}"]`);
  const fileRow = (name) => $(`#win-explorer .exp-row[data-row="${CSS.escape(name ?? '')}"]`);
  const agree = () => $('#oo-popup [data-answer="yes"]');
  const drawer = () => $('#win-ooPanel [data-action="open-group"]');
  const chatWin = (to) => (desk.isGroup(to) ? 'ooGroup' : 'ooSingle');
  const chatOpen = (to) => windows[chatWin(to)].open && (desk.isGroup(to) || desk.talking() === to);
  const opened = () =>
    Object.keys(windows)
      .filter((key) => windows[key].open)
      .sort((a, b) => windows[b].z - windows[a].z);
  /** 元素中间没有被别的窗口挡住 */
  const clear = (el) => el.contains(document.elementFromPoint(...center(el)));

  // 每一句落在桌面的哪里：悬停剧本时点亮它，演的时候指针走到它
  function spot(line) {
    const first = (...list) => list.find(shown) ?? null;
    const app = { group: 'chat' }[line.app] ?? line.app,
      to = line.do === 'open' ? (line.with ?? 'group') : line.to;
    if (['open', 'close'].includes(line.do) && app !== 'chat')
      return line.do === 'open' ? icon(app) : first(...(WINDOWS[app] ?? [app]).map((key) => winEls[key]));
    if (line.do === 'open') return desk.isGroup(to) ? drawer() : row(to);
    if (line.do === 'reply')
      return chatOpen(to)
        ? winEls[chatWin(to)].querySelector('.oo08-real-input')
        : desk.isGroup(to)
          ? drawer()
          : row(to);
    if (line.do === 'cmd') return first(winEls.cmd, icon('cmd'));
    if (line.do === 'out') return winEls.cmd;
    if (['write', 'append', 'save'].includes(line.do)) return first(winEls.notepad, icon('notepad'));
    if (line.do === 'file') return first(winEls.explorer, icon('explorer'));
    if (line.do === 'sendfile' || line.do === 'receive') return first($('#win-ooSingle .oo08-file-card'), winEls.ooSingle, $('#tray-oo'));
    if (line.do === 'give') return first(chatOpen(to) && $('#win-ooSingle [data-service="传文件"]'), row(to), $('#tray-oo'));
    if (line.do === 'capture') return line.off || line.step ? first($(`#capture-bar [data-capture=${line.off ? 'stop' : 'pause'}]`)) : first($('#win-capture .cap-start'), icon('capture'));
    if (line.do === 'unzip') return first(fileRow(line.text), winEls.explorer, icon('explorer'));
    if (line.do === 'full') return first(winEls.ie, icon('ie'));
    if (line.do === 'browse') return first($('#win-ie .ie-address input'), icon('ie'));
    if (line.do === 'dial') return first($('#win-dialup [data-action="dial-connect"]'), icon('dialup'));
    if (line.do === 'say' && desk.isGroup(to)) return first($('#win-ooGroup .oo08-chat-log'), drawer());
    if (line.do === 'say' || line.do === 'shake') return first(winEls.ooSingle, $('#tray-oo'));
    if (line.do === 'online') return row(line.who);
    if (line.do === 'befriend') return first($('#oo-popup'), $('#tray-oo'));
    if (line.do === 'accept') return first(agree(), $('#oo-popup'), $('#tray-oo'));
    if (line.do === 'net') return line.off ? first($('#tray-net')) : first(winEls.dialup, icon('dialup'));
    if (line.do === 'song') return first($('#win-player ol'), icon('player'));
    if (line.do === 'volume') return first($('#win-player .vol'), icon('player'));
    if (line.do === 'change') return first(winEls.explorer, icon('explorer'));
    return null;
  }

  /** 按一下 F11。网页铺满时别的窗口都看不见 */
  async function press11(on, hand) {
    if (desk.isFull() === on) return;
    desk.fullscreen(on);
    await hand.wait(500);
  }
  /** 让一个窗口到最前面：没开就双击图标，被挡住或最小化就点任务栏。OO 主面板不在任务栏，点托盘 */
  async function show(key, hand) {
    const el = winEls[key];
    if (key !== 'ie') await press11(false, hand);
    if (key === 'ooPanel' && windows[key].open && opened()[0] === key && shown(el)) return el;
    if (key === 'ooPanel' && shown($('#tray-oo')) && !$('#tray-oo').dataset.unread) {
      await hand.click($('#tray-oo'));
      await hand.wait(300);
    } else if (key === 'ooPanel' || !windows[key].open) {
      if (key !== 'ooPanel' || !shown(winEls.ooLogin)) await hand.click(icon(key), true);
      await hand.wait(300);
      if (key === 'ooPanel' && shown(winEls.ooLogin)) await signIn(hand);
    } else {
      const task = $(`[data-task="${key}"]`);
      if (!task) throw Error('正在录屏，窗口收在托盘里');
      if (!task.classList.contains('active')) {
        await hand.click(task);
        await hand.wait(220);
      }
    }
    if (!shown(el)) throw Error('窗口没有打开');
    return el;
  }
  /** 还没登录的 OO：输密码，点「登录」，等主面板出来 */
  async function signIn(hand) {
    const field = winEls.ooLogin.querySelector('.secret');
    if (field) {
      await hand.click(field);
      await hand.wait(120);
      field.value = '';
      await hand.type(field, 'xuxuxuxu', 0.5);
      await hand.wait(160);
      await hand.click(winEls.ooLogin.querySelector('[data-action="sign-in"]'));
    }
    while (shown(winEls.ooLogin)) await hand.wait(40);
    await hand.wait(300);
  }
  async function showChat(to, hand) {
    if (chatOpen(to)) return show(chatWin(to), hand);
    if (desk.isGroup(to) && to !== 'group' && to !== desk.group().id) throw Error('OO 里只能开第一个群');
    const target = () => (desk.isGroup(to) ? drawer() : row(to));
    if (shown(winEls.ooPanel)) target()?.scrollIntoView({ block: 'nearest' });
    if (!shown(target()) || !clear(target())) await show('ooPanel', hand);
    const el = target();
    if (!shown(el)) throw Error('好友列表里没有这个人');
    el.scrollIntoView({ block: 'nearest' });
    await hand.click(el, !desk.isGroup(to));
    await hand.wait(300);
    return winEls[chatWin(to)];
  }
  /** 点右上角的叉。一个应用开着几个窗口就从最前面的关起 */
  async function leave(app, hand) {
    for (const key of opened().filter((key) => (WINDOWS[app] ?? [app]).includes(key))) {
      if (!shown(winEls[key]) || opened()[0] !== key) await show(key, hand);
      await hand.click(winEls[key].querySelector('[data-action=close]'));
      await hand.wait(220);
    }
  }

  /** 播放器到最前面，要用的那一块（歌单、音量）被收起来了就先点开 */
  async function showPlayer(part, hand) {
    const el = await show('player', hand);
    for (const button of ['.main [data-key=mini]', '.main [data-key=list]']) {
      if (shown(el.querySelector(part))) break;
      if (button.includes('mini') !== el.classList.contains('mini')) continue;
      await hand.click(el.querySelector(button));
      await hand.wait(260);
    }
    return el.querySelector(part);
  }

  /** 长文字越打越快，不让人干等。done 是打了几成 */
  const rush = (done) => 0.35 * 0.2 ** done;

  // 不用手的事，直接发生。数字是演的时候停多久
  const outside = {
    say: [desk.say, 1100],
    online: [(line) => desk.online(line.who), 1300],
    befriend: [desk.befriend, 1900], // 留出看清名字和附言的时间
    shake: [(line) => desk.shake(line.who), 900],
    sendfile: [desk.offer, 1600],
    change: [(line) => (changeFile(line.file, line.add), desk.changed()), 700],
  };
  const acts = {
    async boot(line, next, hand) {
      if (desk.phase() !== 'off') throw Error('已经开着机');
      hand.jump([-40, -40]);
      await hand.wait(250);
      desk.boot();
      while (desk.phase() !== 'on') await hand.wait(40);
      const { w, h } = box($('#xp-desktop'));
      hand.jump([Math.round(w * 0.5), Math.round(h * 0.5)]);
      return hand.wait(350);
    },
    /** 在桌面空白处按右键，选「刷新」 */
    async refresh(line, next, hand) {
      const { w, h } = box($('#xp-desktop'));
      for (let i = 0; i < (line.n ?? 1); i++) {
        await hand.menu([Math.round(w * 0.52) + i * 26, Math.round(h * 0.42) + i * 18]);
        await hand.wait(i ? 240 : 420);
        const item = $('#xp-ctx [data-ctx="refresh"]');
        if (!shown(item)) throw Error('桌面被窗口挡住了');
        await hand.click(item);
        await hand.wait(320);
      }
    },
    async net(line, next, hand) {
      if (!line.off) return acts.dial(line, next, hand);
      const tray = $('#tray-net');
      if (!shown(tray)) throw Error('已经断开了');
      await hand.menu(tray);
      await hand.wait(380);
      await hand.click($('#xp-tray-popup [data-choice="断开(D)"]'));
      return hand.wait(600);
    },
    async chat(line, next, hand) {
      await showChat(line.app === 'group' ? 'group' : line.with, hand);
      return hand.wait(300);
    },
    async accept(line, next, hand) {
      if (!shown(agree())) throw Error('没有收到好友申请');
      await hand.click(agree());
      return hand.wait(700);
    },
    /** 接收，存进我的文档，等它走完 */
    async receive(line, next, hand) {
      const file = desk.transfer();
      if (!file || file.out) throw Error('没有人发来文件');
      await showChat(file.from, hand);
      await hand.click($('#win-ooSingle [data-action="file-take"]'));
      await hand.wait(800);
      await hand.click($('.xp-dialog [data-save="yes"]'));
      while (desk.transfer()) await hand.wait(60);
      return hand.wait(700);
    },
    /** 点「传文件」，从我的文档里选一个发给他，等对方收完 */
    async give(line, next, hand) {
      if (desk.isGroup(line.to)) throw Error('OO 群里发不了文件');
      const el = await showChat(line.to, hand);
      await hand.click(el.querySelector('[data-service="传文件"]'));
      await hand.wait(600);
      const file = $(`.xp-dialog li[data-name="${CSS.escape(line.text)}"]`);
      if (!file) throw Error('我的文档里没有这个文件：' + line.text);
      file.scrollIntoView({ block: 'nearest' });
      await hand.click(file);
      await hand.wait(300);
      await hand.click($('.xp-dialog [data-save="yes"]'));
      while (desk.transfer()) await hand.wait(60);
      return hand.wait(700);
    },
    /** 开始录屏，窗口收进托盘；暂停、继续和停止点悬浮的工具栏，停了录像存进我的文档 */
    async capture(line, next, hand) {
      const bar = $('#capture-bar');
      if (line.step) {
        if (!shown(bar)) throw Error('没有在录屏');
        if (bar.classList.contains('paused') !== (line.step === 'resume')) throw Error(line.step === 'resume' ? '录屏没有暂停' : '录屏已经暂停了');
        await hand.click(bar.querySelector('[data-capture=pause]'));
        return hand.wait(500);
      }
      if (line.off) {
        await press11(false, hand);
        if (!shown(bar)) throw Error('没有在录屏');
        await hand.click(bar.querySelector('[data-capture=stop]'));
        return hand.wait(900);
      }
      if (shown(bar)) throw Error('已经在录屏了');
      const el = await show('capture', hand);
      await hand.wait(400);
      await hand.click(el.querySelector('.cap-start'));
      return hand.wait(700);
    },
    /** 在我的文档里找到压缩包，右键解压到同名的文件夹 */
    async unzip(line, next, hand) {
      const link = [...root.querySelectorAll('#win-ooSingle [data-action="open-folder"]')].at(-1);
      if (!windows.explorer.open && shown(link) && clear(link)) await hand.click(link);
      else await show('explorer', hand);
      await hand.wait(500);
      if (!fileRow(line.text)) {
        await hand.click($('#win-explorer [data-nav="docs"]'));
        await hand.wait(300);
      }
      if (!fileRow(line.text)) throw Error('我的文档里没有这个文件：' + line.text);
      fileRow(line.text).scrollIntoView({ block: 'nearest' });
      await hand.menu(fileRow(line.text).querySelector('.exp-col-name'));
      await hand.wait(600);
      const item = $('#xp-ctx [data-ctx="into"]');
      if (!shown(item)) throw Error('这不是压缩包：' + line.text);
      // 指着「解压」犹豫一下，再点下去
      if (line.hold) {
        await hand.walk(item);
        await hand.wait(line.hold * 1000);
      }
      await hand.click(item);
      while (desk.busy()) await hand.wait(60);
      return hand.wait(600);
    },
    async full(line, next, hand) {
      if (!line.off) await show('ie', hand);
      await press11(!line.off, hand);
      return hand.wait(400);
    },
    async reply(line, next, hand) {
      const el = (await showChat(line.to, hand)).querySelector('.oo08-real-input');
      await hand.click(el);
      await ime.type(hand, el, line.text, 0.6);
      await hand.wait(320);
      hand.enter(el);
      return hand.wait(500);
    },
    async cmd(line, next, hand) {
      const el = await show('cmd', hand),
        input = el.querySelector('textarea'),
        b = box(el);
      // 指针让到窗口右下，不挡正在打的字
      await hand.walk([b.x + b.w * 0.82, b.y + b.h * 0.8]);
      await hand.type(input, line.text, 0.6);
      await hand.wait(260);
      // 下一句是屏幕输出，或者是模拟不了的程序，就由剧本接着给结果
      world.output = next?.do === 'out' || /^python/i.test(line.text);
      hand.enter(input);
      if (world.output) el.busy(true);
      world.output = false;
      return hand.wait(600);
    },
    async out(line, next, hand) {
      const el = await show('cmd', hand);
      await hand.wait(line.who ? 900 : 350);
      for (const text of line.text.split('\n')) {
        el.print(text + '\n');
        await hand.wait(60);
      }
      if (next?.do !== 'out') el.busy(false);
      return hand.wait(500);
    },
    async write(line, next, hand) {
      const el = await show('notepad', hand),
        input = el.querySelector('textarea'),
        [x, y] = center(el);
      await hand.walk([x + 90, y + 60]);
      await hand.press(input);
      desk.openNote();
      await ime.type(hand, input, line.text, rush);
      return hand.wait(400);
    },
    /** 在开着的这一篇末尾接着写 */
    async append(line, next, hand) {
      const input = (await show('notepad', hand)).querySelector('textarea'),
        b = box(input);
      input.scrollTop = input.scrollHeight;
      await hand.walk([b.x + b.w * 0.7, b.y + b.h * 0.8]);
      await hand.press(input);
      if (input.value && !input.value.endsWith('\n')) input.value += '\n';
      await ime.type(hand, input, line.text, rush);
      return hand.wait(400);
    },
    /** 存记事本里这一篇。写了名字就另存进我的文档 */
    async save(line, next, hand) {
      await show('notepad', hand);
      desk.saveNote(Boolean(line.text));
      if (!line.text) {
        if ($('.xp-dialog')) throw Error('这一篇还没有名字，要写「另存为 名字」');
        return hand.wait(500);
      }
      await hand.wait(450);
      const field = $('.xp-dialog input');
      field.value = '';
      await hand.type(field, line.text, 0.5);
      await hand.wait(200);
      await hand.click($('.xp-dialog [data-save="yes"]'));
      return hand.wait(400);
    },
    async browse(line, next, hand) {
      const input = (await show('ie', hand)).querySelector('.ie-address input');
      await hand.click(input);
      input.value = '';
      await hand.type(input, line.text, 0.4);
      await hand.wait(250);
      input.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      return hand.wait(1200);
    },
    /** 滚着歌单找到这首歌，双击它，从头放 */
    async song(line, next, hand) {
      const { music } = desk,
        i = music.find(line.text);
      if (i < 0) throw Error('歌单里没有这首歌：' + line.text);
      const ready = music.ready(i);
      ready.catch(() => {}); // 读不出来等到要放的时候再说
      const ol = await showPlayer('ol', hand),
        b = box(ol);
      await hand.walk([b.x + b.w * 0.44, b.y + b.h * 0.62]);
      await hand.wait(260);
      // 一口气翻过去，到它露出来的地方慢慢停
      const row = music.row(i),
        max = ol.scrollHeight - ol.clientHeight,
        way = Math.min(max, Math.max(0, row.offsetTop - ol.clientHeight * 0.4)) - ol.scrollTop;
      if (Math.abs(way) > 1) await hand.wheel(ol, way, 700 + Math.abs(way) * 5, (t) => (1 - Math.cos(Math.PI * t)) / 2);
      await hand.wait(300);
      await hand.walk(music.row(i).firstChild);
      await hand.wait(300);
      await ready;
      await hand.press(music.row(i).firstChild, true);
      for (let n = 0; !music.position(); n++) {
        if (n > 100) throw Error('这首歌放不出来：' + line.text);
        await hand.wait(30);
      }
      return hand.wait(260);
    },
    /** 拖音量。写了第几秒，手就停着听，歌放到那里才去拖 */
    async volume(line, next, hand) {
      const { music } = desk,
        song = music.playing();
      if (line.at !== undefined && !song) throw Error('没有在放歌，等不到第 ' + line.at + ' 秒');
      if (line.at >= music.duration()) throw Error(`这首歌只有 ${Math.floor(music.duration())} 秒`);
      for (let last = -1, still = 0; line.at !== undefined && music.position() < line.at; ) {
        if (music.playing() !== song) throw Error('歌停了，等不到第 ' + line.at + ' 秒');
        still = music.position() === last ? still + 1 : 0;
        if (still > 300) throw Error('歌没有往下放');
        last = music.position();
        await hand.wait(1);
      }
      const bar = await showPlayer('.vol', hand);
      await hand.walk(hand.notch(bar, bar.value));
      await hand.wait(60);
      await hand.slide(bar, line.level, 200 + Math.abs(bar.value - line.level) * 5);
      return hand.wait(200);
    },
    async dial(line, next, hand) {
      await show('dialup', hand);
      const el = $('#win-dialup [data-action="dial-connect"]');
      if (!shown(el)) throw Error('已经连上网了');
      await hand.click(el);
      while (!shown($('#tray-net'))) await hand.wait(40);
      return hand.wait(800);
    },
    /** 从「我的文档」一层层双击进去。写了「我的电脑」就从那里开始 */
    async file(line, next, hand) {
      const names = line.text
          .split(/[\\/]/)
          .map((name) => name.trim())
          .filter(Boolean),
        computer = names[0] === '我的电脑',
        base = computer ? [] : desk.disk.docs(),
        { path } = desk.explorer;
      if (computer || names[0] === '我的文档') names.shift();
      if (windows.explorer.open) await show('explorer', hand);
      else {
        await hand.click(icon('explorer', computer ? '[data-place]' : ''), true);
        await hand.wait(300);
      }
      const nav = async (key) => {
        await hand.click(winEls.explorer.querySelector(`[data-nav="${key}"]`));
        await hand.wait(300);
      };
      const starts = (list, head) => head.every((name, i) => list[i] === name);
      const target = [...base, ...names];
      if (!starts(path(), base)) await nav(computer ? 'computer' : 'docs');
      while (!starts(target, path())) await nav('up');
      for (const name of target.slice(path().length)) {
        const rows = [...winEls.explorer.querySelectorAll('.exp-row')],
          el =
            rows.find((one) => [one.dataset.row, one.title].includes(name)) ??
            rows.find((one) => one.dataset.row.replace(/\.[^.]+$/, '') === name);
        if (!el) throw Error('没有这个文件或文件夹：' + name);
        el.scrollIntoView({ block: 'nearest' });
        await hand.wait(200);
        await hand.click(el.querySelector('.exp-col-name'), true);
        await hand.wait(450);
      }
      return hand.wait(300);
    },
  };

  /** 桌面现在的样子，给 AI 看的文字版 */
  function describe() {
    const talk = (id) =>
      desk
        .lines(id)
        .slice(-12)
        .map((m) => m.note ?? `${m.sender}：${m.text || '（图片）'}`);
    const open = (key) => windows[key].open;
    const partner = desk.talking();
    return {
      clock: now().slice(0, 16),
      power: desk.phase(),
      windows: opened().map((key) => (windows[key].min ? { app: key, minimized: true } : { app: key })),
      ...(open('ooSingle') && {
        chat: {
          with: desk.contact(partner).name,
          messages: talk(partner),
          draft: winEls.ooSingle.querySelector('.oo08-real-input')?.value ?? '',
        },
      }),
      ...(open('ooGroup') && { group: talk('group') }),
      ...(open('cmd') && { cmd: winEls.cmd.querySelector('.terminal span').textContent.slice(-3000) }),
      ...(open('notepad') && { notepad: winEls.notepad.querySelector('textarea').value }),
      ...(open('player') && {
        player: {
          playing: desk.music.playing(),
          second: +desk.music.position().toFixed(1),
          volume: +winEls.player.querySelector('.vol').value,
          songs: desk.music.list(),
        },
      }),
      ...(open('ie') && { ie: winEls.ie.querySelector('.ie-address input').value, ...(desk.isFull() && { fullscreen: true }) }),
      ...(desk.transfer() && !desk.transfer().out && { file_offer: desk.transfer().name }),
      ...(shown($('#capture-bar')) && { capturing: $('#capture-bar').classList.contains('paused') ? 'paused' : 'on' }),
      ...(open('explorer') && {
        folder: {
          path: desk.explorer.path().join('\\') || '我的电脑',
          items: [...winEls.explorer.querySelectorAll('.exp-row')].map((one) => one.title),
        },
      }),
      ...(shown(agree()) && { friend_request: $('#oo-popup .oo08-popup-text').innerText }),
      ...(ids.includes('ooPanel') && {
        friends: desk.known().map((c) => c.name + (c.offline ? '（离线）' : '')),
      }),
    };
  }

  const ready = () => {
    if (desk.phase() !== 'on') throw Error('设备没有开机');
  };
  const missing = () => Error('现在选用的应用里，没有会做这件事的');
  return {
    apps: ids,
    async perform(line, next, hand) {
      if (line.do !== 'boot') ready();
      if (['open', 'close'].includes(line.do) && !['chat', 'group'].includes(line.app)) {
        if (!ids.includes(line.app)) throw Error('这个项目没有选用这个应用');
        await (line.do === 'open' ? show : leave)(line.app, hand);
        return hand.wait(300);
      }
      if (outside[line.do]) {
        this.cue(line);
        return hand.wait(outside[line.do][1]);
      }
      const act = line.do === 'open' ? 'chat' : line.do;
      if (!acts[act] || !(system.does.includes(act) || can(act === 'chat' ? 'say' : act))) throw missing();
      return acts[act](line, next, hand);
    },
    /** 不用手的事：来消息、上线、抖动。不动指针 */
    cue(line) {
      ready();
      if (!outside[line.do]) throw Error('这件事要用手做');
      if (!system.does.includes(line.do) && !can(line.do)) throw missing();
      outside[line.do][0](line);
    },
    spot,
    aim: (on) => (on === 'clock' ? $('#tray-clock') : null),
    reset: (scene) => (ime.hide(), desk.fresh(scene.open ?? [], scene.world)),
    enter: (scene) => desk.enter(scene.world),
    cast: desk.cast,
    size: desk.size,
    launch: (id) => desk.launch(id),
    phase: desk.phase,
    power: desk.power,
    icon: (id) => new URL('../../../' + system.apps[id].icon, import.meta.url).href,
    describe,
    /** 场控的音乐：选歌、录不录进成片、开录时从头放。没选芊芊静听就没有 */
    music: desk.music,
  };
}
