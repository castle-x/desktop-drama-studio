// 终端：zsh 的样子。命令都是假的，只认下面这些，别的一律 command not found。
import { esc, files, glyph, isFolder } from './ui.js';

const USER = 'user';
// 真机上家目录里的名字是英文，仿达里才显示中文
const REAL = { 桌面: 'Desktop', 文稿: 'Documents', 下载: 'Downloads', 图片: 'Pictures', 音乐: 'Music', 影片: 'Movies' };
const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec',
  DAYS = 'SunMonTueWedThuFriSat';
const home = () => ({ Library: {}, Public: {}, ...Object.fromEntries(Object.entries({ 图片: {}, 音乐: {}, 影片: {}, ...files() }).map(([name, node]) => [REAL[name] ?? name, node])) });
const sorted = (dir) => Object.keys(dir).sort();

export default function terminal(el, kit) {
  el.innerHTML = `<div class="mac-term"><header data-drag>${glyph('folder', 14)}<b></b></header><div class="mac-screen"><pre></pre><div class="mac-prompt"><span></span><b></b><input spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="命令"></div></div></div>`;
  const $ = (selector) => el.querySelector(selector);
  const screen = $('.mac-screen'),
    out = $('pre'),
    prompt = $('.mac-prompt'),
    typed = $('.mac-prompt b'),
    input = $('input');
  let dir, past, turn;

  const mark = () => `${USER}@NacBook-Pro ${dir.at(-1) ?? '~'} % `;
  function draw() {
    const at = input.selectionStart ?? input.value.length;
    typed.innerHTML = `${esc(input.value.slice(0, at))}<i>${esc(input.value[at] ?? ' ')}</i>${esc(input.value.slice(at + 1))}`;
  }
  function print(text) {
    if (text !== '') out.append(text + '\n');
    screen.scrollTop = screen.scrollHeight;
  }
  function ready() {
    prompt.hidden = false;
    prompt.firstElementChild.textContent = mark();
    $('header b').textContent = `${dir.at(-1) ?? USER} — -zsh — 80×24`;
    input.value = '';
    draw();
    screen.scrollTop = screen.scrollHeight;
  }

  /** 路径 → 从家目录算起的一段段名字。走到家目录外面返回 null */
  function resolve(text = '~') {
    const parts = text.startsWith('~') ? [] : text.startsWith('/') ? null : [...dir];
    const rest = parts ? text.replace(/^~/, '') : text.startsWith(`/Users/${USER}`) ? text.slice(7 + USER.length) : null;
    if (rest === null) return null;
    const list = parts ?? [];
    for (const name of rest.split('/').filter(Boolean)) {
      if (name === '..') {
        if (!list.length) return null;
        list.pop();
      } else if (name !== '.') list.push(list.length ? name : (REAL[name] ?? name));
    }
    return list;
  }
  const look = (path) => path?.reduce((node, name) => (node && isFolder(node) ? node[name] : undefined), home());
  const stamp = () => {
    const d = new Date(kit.now().replace(' ', 'T') + 'Z');
    return { d, day: DAYS.substr(d.getUTCDay() * 3, 3), month: MONTHS.substr(d.getUTCMonth() * 3, 3), date: String(d.getUTCDate()).padStart(2), time: kit.now().slice(11) };
  };
  const commands = {
    ls(args) {
      const flags = args.filter((a) => a[0] === '-').join(''),
        name = args.find((a) => a[0] !== '-') ?? '.',
        node = look(resolve(name));
      if (node === undefined) return `ls: ${name}: No such file or directory`;
      if (!isFolder(node)) return name;
      const names = [...(flags.includes('a') ? ['.', '..'] : []), ...sorted(node)];
      if (!flags.includes('l')) return names.join('\t');
      const { month, date, time } = stamp();
      return [`total ${names.length * 8}`, ...names.map((n) => {
        const item = node[n] ?? {},
          size = isFolder(item) ? 64 + 32 * Object.keys(item).length : new Blob([item]).size;
        return `${isFolder(item) ? 'drwxr-xr-x' : '-rw-r--r--'}  ${isFolder(item) ? 2 + Object.keys(item).length : 1} ${USER}  staff  ${String(size).padStart(6)} ${month} ${date} ${time.slice(0, 5)} ${n}`;
      })].join('\n');
    },
    pwd: () => ['/Users', USER, ...dir].join('/'),
    cd([name]) {
      const to = resolve(name),
        node = look(to);
      if (node === undefined) return `cd: no such file or directory: ${name}`;
      if (!isFolder(node)) return `cd: not a directory: ${name}`;
      dir = to;
    },
    cat(names) {
      return names.map((name) => {
        const node = look(resolve(name));
        return node === undefined ? `cat: ${name}: No such file or directory` : isFolder(node) ? `cat: ${name}: Is a directory` : node.replace(/\n$/, '');
      }).join('\n');
    },
    open([name]) {
      const path = resolve(name),
        node = name && look(path);
      if (node === undefined) return name ? `The file ${name} does not exist.` : 'Usage: open [-e] [-t] [-f] [-W] [-R] [-n] [-g] [-h] [-a <application>] [filenames]';
      const shown = path.map((p, i) => (i ? p : (Object.keys(REAL).find((key) => REAL[key] === p) ?? p)));
      if (isFolder(node)) kit.launch('files', { path: shown.length ? shown : ['Nacintosh HD'] });
      else kit.look(path.at(-1), node);
    },
    echo: (args) => args.join(' ').replace(/\$USER\b/g, USER).replace(/\$HOME\b/g, '/Users/' + USER),
    date() {
      const { d, time } = stamp();
      return `${d.getUTCFullYear()}年${String(d.getUTCMonth() + 1).padStart(3)}月${String(d.getUTCDate()).padStart(2)}日 星期${'日一二三四五六'[d.getUTCDay()]} ${time.slice(0, 2)}时${time.slice(3, 5)}分${time.slice(6)}秒 CST`;
    },
    whoami: () => USER,
    hostname: () => 'NacBook-Pro.local',
    uname: ([flag]) => (flag === '-a' ? 'Darwin NacBook-Pro.local 25.0.0 Darwin Kernel Version 25.0.0 arm64' : 'Darwin'),
    sw_vers: () => 'ProductName:\t\tnacOS\nProductVersion:\t\t26.0\nBuildVersion:\t\t25A354',
    history: () => past.map((line, i) => `${String(i + 1).padStart(5)}  ${line}`).join('\n'),
    which: ([name]) => (name in commands || name === 'zsh' ? (['cd', 'echo', 'pwd', 'history', 'which'].includes(name) ? `${name}: shell built-in command` : `/usr/bin/${name}`) : `${name ?? ''} not found`),
    git([sub]) {
      if (sub === '--version') return 'git version 2.50.1 (Epple Git-155)';
      if (!sub || sub === 'help') return 'usage: git [-v | --version] [-h | --help] [-C <path>] [-c <name>=<value>]\n           <command> [<args>]';
      return 'fatal: not a git repository (or any of the parent directories): .git';
    },
    python3([name]) {
      if (name === '--version' || name === '-V') return 'Python 3.13.7';
      if (name && look(resolve(name)) === undefined) return `python3: can't open file '${commands.pwd()}/${name}': [Errno 2] No such file or directory`;
    },
    help: () => 'zsh, version 5.9 (arm64-epple-darwin25.0)\n常用命令：\nls\tcd\tpwd\tcat\nopen\techo\tdate\twhoami\nhistory\twhich\tgit\tpython3\nclear',
    clear: () => void out.replaceChildren(),
    ...Object.fromEntries(['mkdir', 'touch', 'rm', 'cp', 'mv', 'export', 'sleep', 'true'].map((name) => [name, () => undefined])),
  };
  function run(line) {
    const [name, ...args] = (line.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((word) => word.replace(/^(["'])(.*)\1$/, '$2'));
    if (!name) return;
    const text = Object.hasOwn(commands, name) ? commands[name](args) : `zsh: command not found: ${name}`;
    if (text !== undefined) print(text);
  }
  /** 回车。quiet 时不给结果也不出提示符，等剧本的输出 */
  function submit(quiet) {
    print(mark() + input.value);
    prompt.hidden = true;
    if (input.value.trim()) past.push(input.value);
    turn = past.length;
    if (quiet) return;
    run(input.value);
    ready();
  }

  let quiet = false;
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') submit(quiet);
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      turn = Math.max(0, Math.min(past.length, turn + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = past[turn] ?? '';
      draw();
    }
    if (e.ctrlKey && e.key === 'l') {
      out.replaceChildren();
      draw();
    }
  });
  input.addEventListener('input', () => {
    draw();
    screen.scrollTop = screen.scrollHeight;
  });
  document.addEventListener('selectionchange', () => document.activeElement === input && draw());
  screen.addEventListener('click', () => getSelection().isCollapsed && input.focus({ preventScroll: true }));

  return {
    acts: {
      async cmd({ text }, next, hand) {
        if (prompt.hidden) ready();
        await hand.click(prompt);
        await hand.type(input, text, 0.85);
        await hand.wait(260);
        quiet = next?.do === 'out';
        hand.enter(input);
        quiet = false;
        await hand.wait(240);
      },
      async out({ text }, next, hand) {
        prompt.hidden = true;
        for (const line of text.split('\n')) {
          print(line || ' ');
          await hand.wait(70);
        }
        if (next?.do !== 'out') ready();
        await hand.wait(300);
      },
    },
    open: () => input.focus({ preventScroll: true }),
    reset() {
      [dir, past, turn] = [[], [], 0];
      const { day, month, date, time } = stamp();
      out.textContent = `Last login: ${day} ${month} ${date} ${time} on ttys000\n`;
      ready();
    },
    spot: () => (prompt.hidden ? screen : prompt),
    describe: () => ({ screen: (out.textContent + (prompt.hidden ? '' : mark() + input.value)).split('\n').slice(-24).join('\n') }),
  };
}
