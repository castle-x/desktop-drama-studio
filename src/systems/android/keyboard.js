// 屏幕键盘。剧本打字时跟着按键亮起，人也能点着打：拼一个音，在候选栏里挑字。
import { keysOf, syllables } from './pinyin.js';
import { esc, glyph, node } from './ui.js';

const letters = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  marks = ['1234567890', '@#￥_&-+()/', '*"\'：；！？'],
  hint = '1234567890',
  special = { ',': 'comma', '，': 'comma', '.': 'period', '。': 'period', ' ': 'space', '\n': 'enter' };
const longest = Math.max(...[...syllables.keys()].map((s) => s.length));

export function createKeyboard(kit) {
  const key = (name, face, cls = '') => `<button class="and-key ${cls}" data-key="${esc(name)}" tabindex="-1"><span>${face}</span></button>`;
  const row = (chars, tail = () => '') => [...chars].map((c, i) => key(c, esc(c) + tail(i), 'and-char')).join('');
  const board = ([a, b, c], tail) =>
    `<div class="and-row">${row(a, tail)}</div><div class="and-row and-row-in">${row(b)}</div><div class="and-row">${key('shift', glyph('shift'), 'and-dim')}${row(c)}${key('back', glyph('backspace'), 'and-dim')}</div>`;
  const el = node(`<div class="and-ime" data-part="键盘">
    <div class="and-tools"><i>${glyph('grid')}</i><i>${glyph('emoji')}</i><i>${glyph('clipboard')}</i><i>${glyph('gear')}</i><i>${glyph('palette')}</i><i>${glyph('mic')}</i></div>
    <div class="and-cands" hidden></div>
    <div data-board="letters">${board(letters, (i) => `<small>${hint[i]}</small>`)}</div>
    <div data-board="marks" hidden>${board(marks)}</div>
    <div class="and-row and-row-end">${key('marks', '?123', 'and-pill')}${key('comma', '，', 'and-dim')}${key('globe', glyph('globe'), 'and-dim')}${key('space', '拼音', 'and-space')}${key('period', '。', 'and-dim')}${key('enter', glyph('enter'), 'and-pill and-go')}</div>
    <div class="and-ime-foot">${glyph('down')}${glyph('globe')}</div>
  </div>`);
  const $ = (q) => el.querySelector(q),
    cands = $('.and-cands');
  let timers = [],
    idle = 0,
    spelt = '',
    latin = false,
    upper = false,
    field = null;

  /** 依次按下几个键。同一时刻只有一个键亮着，打得快时后一个字顶掉前一个字没按完的键 */
  function light(names) {
    timers.forEach(clearTimeout);
    timers = [];
    const lift = () => el.querySelectorAll('.and-on').forEach((one) => one.classList.remove('and-on'));
    const down = (name) => {
      lift();
      $(`[data-key="${CSS.escape(name)}"]`)?.classList.add('and-on');
    };
    const gap = Math.min(40, 84 / names.length);
    down(names[0]);
    for (const [i, name] of names.slice(1).entries()) timers.push(setTimeout(down, (i + 1) * gap, name));
    timers.push(setTimeout(lift, (names.length - 1) * gap + 85));
  }
  /** 候选栏：先是读音，再是同音字，第一个最醒目。没有东西可选就换回工具栏 */
  function offer(sound = '', chars = []) {
    clearTimeout(idle);
    cands.hidden = !sound;
    $('.and-tools').hidden = Boolean(sound);
    cands.innerHTML = sound && `<em>${esc(sound)}</em>${chars.slice(0, 9).map((c) => `<button tabindex="-1" data-pick="${c}">${c}</button>`).join('')}${glyph('down')}`;
  }
  const match = () => {
    for (let n = Math.min(longest, spelt.length); n; n--) {
      const head = spelt.slice(0, n),
        chars = syllables.get(head) ?? (n === spelt.length ? [...syllables].find(([sound]) => sound.startsWith(head))?.[1] : null);
      if (chars) return { head, chars };
    }
    return { head: spelt, chars: [] };
  };
  const spell = (next) => {
    spelt = next;
    offer(spelt, match().chars);
  };
  function insert(text) {
    if (field?.isConnected === false) return;
    field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function pick(char) {
    insert(char);
    spell(spelt.slice(match().head.length));
  }
  const flip = (name, on) => $(`[data-key="${name}"]`).classList.toggle('and-lit', on);
  function tap(name) {
    if (!field) return;
    light([name]);
    if (name !== 'enter' || spelt) kit.sound({ space: 'space', back: 'back' }[name] ?? 'key', 0.45);
    const first = spelt && match().chars[0];
    if (name === 'shift') flip('shift', (upper = !upper));
    else if (name === 'globe') {
      latin = !latin;
      spell('');
      $('[data-key="space"] span').textContent = latin ? 'English' : '拼音';
    } else if (name === 'marks') {
      const [a, b] = el.querySelectorAll('[data-board]');
      [a.hidden, b.hidden] = [!a.hidden, !b.hidden];
      $('[data-key="marks"] span').textContent = a.hidden ? 'ABC' : '?123';
    } else if (name === 'back') {
      if (spelt) return spell(spelt.slice(0, -1));
      if (field.selectionStart === field.selectionEnd && field.selectionStart) field.selectionStart -= 1;
      insert('');
    } else if (name === 'enter') {
      if (spelt) {
        insert(spelt);
        return spell('');
      }
      const go = field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      if (go && field.matches('textarea')) insert('\n');
    } else if (name === 'space') first ? pick(first) : insert(' ');
    else if (name === 'comma' || name === 'period') {
      if (first) pick(first);
      insert(name === 'comma' ? '，' : '。');
    } else if (/^[a-z]$/.test(name) && !latin && !upper) spell(spelt + name);
    else {
      insert(upper ? name.toUpperCase() : name);
      if (upper) flip('shift', (upper = false));
    }
  }
  el.addEventListener('click', (e) => {
    const char = e.target.closest('[data-pick]'),
      one = e.target.closest('[data-key]');
    if (char) pick(char.dataset.pick);
    else if (one) tap(one.dataset.key);
  });
  return {
    el,
    /** 现在往哪个框里打字 */
    aim(next) {
      if (field === next) return;
      field = next;
      spelt = '';
      offer();
      const hintKey = next?.enterKeyHint;
      $('[data-key="enter"] span').innerHTML = glyph({ go: 'forward', search: 'search', send: 'send', done: 'check' }[hintKey] ?? 'enter');
    },
    /** 框里收到一次按键：亮对应的键，中文按读音亮 */
    follow({ key: char, isTrusted }) {
      if (char === 'Backspace') return light(['back']);
      if (char === 'Enter') return light(['enter']);
      if ([...char].length !== 1) return;
      const sound = keysOf(char),
        digit = hint.indexOf(char);
      if (special[char]) return light([special[char]]);
      if (digit >= 0) return light([letters[0][digit]]);
      if (!sound || !/^[a-z]+$/.test(sound)) return light(['marks']);
      light([...sound]);
      if (isTrusted || char.charCodeAt(0) < 128) return;
      offer(sound, [char, ...(syllables.get(sound) ?? []).filter((c) => c !== char)]);
      idle = setTimeout(offer, 1100);
    },
    reset() {
      timers.forEach(clearTimeout);
      timers = [];
      for (const one of el.querySelectorAll('.and-on, .and-lit')) one.classList.remove('and-on', 'and-lit');
      upper = false;
      if (latin) tap('globe');
      field = null;
      spelt = '';
      offer();
    },
  };
}
