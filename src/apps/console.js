import { world } from '../world.js';
import { isFolder, isImage } from './disk.js';
export const cmdIcon = '<i class="cmd-icon">C:\\_</i>';
export function titleBar(icon, title) {
  return `<div class="xp-win-titlebar" data-drag-handle="1">
    <div class="xp-win-title-left">${icon}<span>${title}</span></div>
    <div class="xp-win-controls"><div class="xp-ctrl" data-action="min" title="最小化">_</div><div class="xp-ctrl" data-action="max" title="最大化">□</div><div class="xp-ctrl close" data-action="close" title="关闭">×</div></div>
  </div>`;
}

// Virtual XP session. Commands never reach the host or network.
export function mountConsole(el, launch, disk, edit) {
  const version = 'Microsoft Windows XP [版本 5.1.2600]';
  el.innerHTML =
    titleBar(cmdIcon, 'C:\\WINDOWS\\system32\\cmd.exe') +
    '<div class="terminal"><span></span><b></b><textarea rows="1" spellcheck="false" aria-label="命令行" autocapitalize="off"></textarea></div>';
  const term = el.lastElementChild,
    log = term.firstChild,
    prompt = log.nextSibling,
    input = term.lastChild;
  // A real DOM scrollbar also appears in captured frames on overlay-scrollbar systems.
  const body = document.createElement('div');
  body.className = 'cmd-body';
  const bar = document.createElement('div');
  bar.className = 'cmd-scroll';
  bar.innerHTML =
    '<button aria-label="向上滚动"></button><div><i></i></div><button aria-label="向下滚动"></button>';
  el.append(body);
  body.append(term, bar);
  const track = bar.children[1],
    thumb = track.firstChild;
  function syncScroll() {
    if (!term.clientHeight) return;
    const size = Math.max(10, Math.round((track.clientHeight * term.clientHeight) / term.scrollHeight));
    thumb.style.height = size + 'px';
    thumb.style.top =
      Math.round(
        ((track.clientHeight - size) * term.scrollTop) / Math.max(1, term.scrollHeight - term.clientHeight),
      ) + 'px';
  }
  term.onscroll = syncScroll;
  bar.onmousedown = (e) => e.preventDefault();
  bar.firstChild.onclick = () => (term.scrollTop -= 18);
  bar.lastChild.onclick = () => (term.scrollTop += 18);
  bar.onwheel = (e) => {
    e.preventDefault();
    term.scrollTop += e.deltaY;
  };
  track.onpointerdown = (e) => {
    if (e.button) return;
    if (e.target !== thumb) {
      term.scrollTop += (e.clientY < thumb.getBoundingClientRect().top ? -1 : 1) * term.clientHeight;
      return;
    }
    const y = e.clientY,
      initial = term.scrollTop;
    thumb.setPointerCapture(e.pointerId);
    thumb.onpointermove = (event) => {
      if (!thumb.hasPointerCapture(event.pointerId)) return;
      term.scrollTop =
        initial +
        ((event.clientY - y) * (term.scrollHeight - term.clientHeight)) /
          (track.getBoundingClientRect().height - thumb.getBoundingClientRect().height);
    };
  };
  // cwd 是一段段的路径，和资源管理器看的是同一份 C 盘
  let cwd, history, index, code;
  const here = () => cwd.join('\\') + (cwd.length === 1 ? '\\' : '');
  const inside = (path = cwd) => Object.entries(disk.get(path) ?? {});
  const find = (name, path) => inside(path).find(([one]) => one.toLowerCase() === name.toLowerCase());
  const update = () => {
    prompt.textContent = here() + '>';
    input.style.width = 'calc(100% - ' + (prompt.offsetWidth + 1) + 'px)';
    input.style.height = '18px';
    input.style.height = input.scrollHeight + 'px';
    locateCaret();
    // The XP console starts at the top of a 300-line scroll buffer.
    const bottom = input.offsetTop + input.offsetHeight;
    term.style.setProperty('--buffer-space', Math.max(0, 300 * 18 - bottom) + 'px');
    term.scrollTop = Math.max(0, bottom - term.clientHeight);
    syncScroll();
  };
  const reset = () => {
    cwd = disk.home();
    history = [];
    index = 0;
    code = 936;
    log.textContent = version + '\n(C) 版权所有 1985-2001 Microsoft Corp.\n\n';
    input.value = '';
    term.style.color = '';
    term.style.background = '';
    update();
  };
  function run(line) {
    const [name, ...rest] = line.trim().split(/\s+/),
      arg = rest.join(' '),
      cmd = name.toLowerCase();
    switch (cmd) {
      case '':
        return;
      case 'cls':
        log.textContent = '';
        return;
      case 'exit':
        el.querySelector('[data-action=close]').click();
        reset();
        return;
      case 'help':
        return 'CD       显示当前目录的名称或将其更改。\nDIR      显示目录中的文件和子目录列表。\nCLS      清除屏幕。\nCOLOR    设置控制台颜色。\n其他命令: VER  ECHO  CHCP  TYPE  HOSTNAME  IPCONFIG  NETSTAT  PING  NOTEPAD  EXIT';
      case 'echo':
        return arg || 'ECHO 处于打开状态。';
      case 'hostname':
        return 'XP-PC';
      case 'ver':
        return version;
      case 'notepad':
        if (arg) {
          const [name, file] = find(arg.replaceAll('"', '')) ?? [];
          if (typeof file !== 'string') return '系统找不到指定的文件。';
          edit(name, file, [...cwd, name]);
        } else launch('notepad');
        return;
      case 'chcp':
        if (arg && !['936', '65001', '437'].includes(arg)) return '无效的代码页';
        code = arg || code;
        return '活动代码页: ' + code;
      case 'color': {
        const colors = '000 008 080 088 800 808 880 ccc 888 00f 0f0 0ff f00 f0f ff0 fff'.split(' ');
        if (!/^[0-9a-f]{0,2}$/i.test(arg)) return 'COLOR [attr]';
        const [bg, fg] = (arg || '07')
          .padStart(2, '0')
          .split('')
          .map((x) => colors[parseInt(x, 16)]);
        if (bg !== fg) {
          term.style.background = '#' + bg;
          term.style.color = '#' + fg;
        }
        return;
      }
      case 'cd..':
      case 'cd\\':
      case 'cd': {
        const path = (cmd.slice(2) || arg).replaceAll('"', '').replaceAll('/', '\\');
        if (!path) return here();
        let next = /^(c:)?\\/i.test(path) ? ['C:'] : cwd;
        for (const part of path.replace(/^c:/i, '').split('\\')) {
          if (!part || part === '.') continue;
          if (part === '..') {
            next = next.length > 1 ? next.slice(0, -1) : next;
            continue;
          }
          const dir = find(part, next);
          if (!dir || !isFolder(dir[1])) return '系统找不到指定的路径。';
          next = [...next, dir[0]];
        }
        cwd = next;
        return;
      }
      case 'type': {
        const file = find(arg.replaceAll('"', ''))?.[1];
        return typeof file === 'string' && !isImage(file) ? file : '系统找不到指定的文件。';
      }
      case 'dir': {
        const list = inside();
        if (arg === '/b') return list.map(([name]) => name).join('\n');
        const files = list.filter(([, item]) => !isFolder(item)),
          size = (item) => item?.length ?? 128,
          date = world.clock.slice(0, 16).replace('T', '  ');
        return (
          ' 驱动器 C 中的卷是 System\n 卷的序列号是 8F21-062B\n\n ' +
          here() +
          ' 的目录\n\n' +
          list
            .map(
              ([name, item]) =>
                date +
                '    ' +
                (isFolder(item) ? '<DIR>       ' : String(size(item)).padStart(12)) +
                '  ' +
                name,
            )
            .join('\n') +
          '\n               ' +
          files.length +
          ' 个文件             ' +
          files.reduce((sum, [, item]) => sum + size(item), 0) +
          ' 字节\n               ' +
          (list.length - files.length) +
          ' 个目录    8,630,263,808 可用字节'
        );
      }
      case 'ipconfig':
        return 'Windows IP Configuration\n\nEthernet adapter 本地连接:\n\n        IP Address. . . . . . . . . . . . : 192.168.1.108\n        Subnet Mask . . . . . . . . . . . : 255.255.255.0\n        Default Gateway . . . . . . . . . : 192.168.1.1';
      case 'netstat':
        return (
          'Active Connections\n\n  Proto  Local Address          Foreign Address        State\n' +
          (arg.includes('a') ? '  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING\n' : '') +
          '  TCP    192.168.1.108:1048     192.168.1.1:80         ESTABLISHED'
        );
      case 'ping':
        return ['127.0.0.1', 'localhost'].includes(arg)
          ? 'Pinging 127.0.0.1 with 32 bytes of data:\n\n' +
              'Reply from 127.0.0.1: bytes=32 time<1ms TTL=128\n'.repeat(4) +
              '\nPing statistics for 127.0.0.1:\n    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),'
          : 'Ping request could not find host ' + arg + '.';
      default:
        return "'" + name + "' 不是内部或外部命令，也不是可运行的程序\n或批处理文件。";
    }
  }
  term.onclick = () => {
    if (!window.getSelection().toString()) input.focus();
  };
  input.oninput = update;
  const caret = document.createElement('i');
  caret.className = 'cmd-caret';
  term.append(caret);
  function locateCaret() {
    const pos = input.selectionStart;
    const simple = input.selectionEnd === pos && !/[^ -~]/.test(input.value) && input.scrollHeight <= 18;
    term.classList.toggle('block-caret', simple);
    caret.style.top = input.offsetTop + 15 + 'px';
    caret.style.left = 'calc(' + input.offsetLeft + 'px + ' + pos + 'ch)';
  }
  for (const name of ['focus', 'input', 'selectionchange', 'keyup', 'click'])
    input.addEventListener(name, locateCaret);
  new ResizeObserver(locateCaret).observe(input);
  input.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const line = input.value;
      log.textContent += prompt.textContent + line + '\n';
      if (line.trim()) history.push(line);
      index = history.length;
      input.value = '';
      // 剧本接着给输出的命令，这里不回显内置结果
      const output = world.output ? '' : run(line);
      if (output) log.textContent += output + '\n\n';
    } else if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      index = Math.max(0, Math.min(history.length, index + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[index] || '';
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const match = input.value.match(/^cd (.*)/i);
      const dir =
        match &&
        inside().find(
          ([name, item]) => isFolder(item) && name.toLowerCase().startsWith(match[1].toLowerCase()),
        );
      if (dir) input.value = 'cd ' + dir[0];
    } else return;
    update();
  };
  new ResizeObserver(update).observe(term);
  reset();
  // 剧本往屏幕上打字；忙的时候不显示提示符和光标
  el.print = (text) => {
    log.textContent += text;
    update();
  };
  el.busy = (on) => {
    term.classList.toggle('busy', on);
    if (!on) {
      log.textContent += '\n';
      update();
      input.focus({ preventScroll: true });
    }
  };
  return () => {
    term.classList.remove('busy');
    reset();
  };
}
