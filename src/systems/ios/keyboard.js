// 拼音全键盘。只看输入框里来了什么字，按下对应的那个键：汉字按拼音首字母，字母和符号按它自己。
import { esc, glyph, make } from './ui.js';

const PANELS = {
  abc: ['qwertyuiop', 'asdfghjkl', '⇧zxcvbnm⌫'],
  123: ['1234567890', '-/:;()￥@“”', '#。，、？！.⌫'],
  '#': ['[]{}#%^*+=', '_\\|~《》$&·…', '1。，、？！.⌫'],
};
const LABEL = { send: '发送', go: '前往', search: '搜索', done: '完成', next: '下一项' };
const SAME = { '"': '“', "'": '“', ',': '，', '?': '？', '!': '！', '(': '(', ')': ')', '：': ':', '；': ';', '（': '(', '）': ')', '”': '”', '\n': '⏎', ' ': ' ' };
// 每个首字母在拼音序里的第一个字，用来查一个汉字按哪个键
const FIRST = [...'阿八嚓哒妸发旮哈讥咔垃痳拏噢妑七呥扨它穵夕丫帀'],
  LETTERS = 'abcdefghjklmnopqrstwxyz',
  order = new Intl.Collator('zh-CN-u-co-pinyin').compare,
  words = new Intl.Segmenter('zh', { granularity: 'word' });
const COMMON = {
  a: '啊爱按安', b: '不把吧被', c: '才从出错', d: '的到都对', e: '额而饿二', f: '发放分非', g: '个给过跟', h: '好和还会', j: '就家见叫', k: '看可快开', l: '了来啦里',
  m: '吗没们么', n: '你那呢能', o: '哦噢欧偶', p: '怕跑陪片', q: '去前起请', r: '人让如然', s: '是说谁上', t: '他她天听', w: '我为问晚', x: '想下行小', y: '有一要也', z: '在这怎真',
};
const NEXT = '我 你 好 在 这 是 不 有'.split(' ');
const initial = (char) => LETTERS[FIRST.findLastIndex((first) => order(first, char) <= 0)] ?? 'a';

/** 一个字要按哪个键、在哪一面 */
function strike(char) {
  if (/[a-z]/i.test(char)) return ['abc', char.toLowerCase()];
  if (/\p{Script=Han}/u.test(char)) return ['abc', initial(char)];
  const key = SAME[char] ?? char;
  if (key === ' ' || key === '⏎' || key === '⌫') return [null, key];
  const panel = ['123', '#'].find((name) => PANELS[name].some((row) => row.includes(key)));
  return panel ? [panel, key] : [null, '☺'];
}

export function createKeyboard(screen) {
  const el = make('ios-keyboard', '<div class="ios-candidates"></div><div class="ios-keys"></div><div class="ios-keys-foot"><span></span><span></span></div><div class="ios-pop" hidden></div>'),
    [bar, keys, foot, pop] = el.children;
  foot.children[0].innerHTML = glyph('globe', 27);
  foot.children[1].innerHTML = glyph('mic', 27);
  el.hidden = true;
  el.dataset.part = '键盘';
  let input = null,
    panel = '',
    typing = ''; // 候选栏里排第一的那个词，已经在输入框里
  const wide = { '⇧': 'shift', '⌫': 'erase', '#': '#+=', 1: '123' };
  function draw(name) {
    if (panel === name) return;
    panel = name;
    const key = (id, cls = '', text = esc(id)) => `<button type="button" class="ios-key ${cls}" data-key="${esc(id)}">${text}</button>`;
    const rows = PANELS[name].map((row, i) => {
      const last = i === 2;
      return `<div class="${row.length === 9 && !last ? 'ios-keys-nine' : ''}">${[...row]
        .map((c, at) => (last && (at === 0 || c === '⌫') ? key(at ? c : name === 'abc' ? '⇧' : 'panel', 'ios-key-side', /[⇧⌫]/.test(c) ? glyph(wide[c], 25) : wide[c]) : key(c)))
        .join('')}</div>`;
    });
    keys.innerHTML =
      rows.join('') +
      `<div>${key('abc', 'ios-key-word ios-key-mode', name === 'abc' ? '123' : '拼音')}${key('☺', 'ios-key-mode', glyph('smile', 26))}${key(' ', 'ios-key-word', '空格')}${input.inputMode === 'url' && name === 'abc' ? key('.', 'ios-key-mode') : ''}${key('⏎', 'ios-key-word ios-key-enter', LABEL[input.enterKeyHint] ?? '换行')}</div>`;
    ready();
  }
  /** 有字以后「发送」「前往」才变蓝 */
  const ready = () => keys.querySelector('.ios-key-enter')?.classList.toggle('ios-key-go', Boolean(LABEL[input.enterKeyHint] && input.value.trim()));
  const find = (id) => keys.querySelector(`[data-key="${CSS.escape(id)}"]`);
  /** 按下去的样子：字母弹出大字，其余的键变深 */
  function flash(id) {
    const key = find(id);
    if (!key) return;
    if (key.matches('.ios-key-side,.ios-key-mode,.ios-key-word')) {
      const lit = key.matches('.ios-key-go') ? '#0070d6' : '#c3c7d0';
      return void key.animate([{ backgroundColor: lit }, { backgroundColor: lit, offset: 0.55 }, {}], { duration: 190 });
    }
    const w = key.offsetWidth,
      h = key.offsetHeight,
      x = key.offsetLeft,
      grow = Math.min(12, x - 3),
      right = Math.min(12, el.offsetWidth - x - w - 3),
      full = w + grow + right,
      top = 50,
      deep = top + 9;
    pop.style.cssText = `left:${x - grow}px;top:${key.offsetTop - deep}px;width:${full}px;height:${deep + h}px`;
    pop.innerHTML = `<svg width="${full}" height="${deep + h}"><path fill="#fff" d="M12 0H${full - 12}Q${full} 0 ${full} 12V${top - 12}C${full} ${top} ${grow + w} ${top - 2} ${grow + w} ${deep + 4}V${deep + h - 9}q0 9-9 9H${grow + 9}q-9 0-9-9V${deep + 4}C${grow} ${top - 2} 0 ${top} 0 ${top - 12}V12Q0 0 12 0Z"/></svg><b style="left:${grow}px;width:${w}px">${esc(id)}</b>`;
    for (const move of pop.getAnimations()) move.cancel();
    pop.hidden = false;
    pop.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 130 }).onfinish = () => (pop.hidden = true);
  }
  /** 候选栏：正在打的词排在最前，后面是同一个首字母的常用字 */
  function suggest() {
    const last = [...words.segment(input.value.slice(0, input.selectionEnd))].at(-1)?.segment ?? '',
      han = /\p{Script=Han}$/u.test(last);
    const list = han ? [...new Set([last, ...[...last].map((_, i) => last.slice(0, -i)).filter(Boolean), ...COMMON[initial([...last].at(-1))]])] : /^\w+$/.test(last) ? [last] : NEXT;
    bar.innerHTML = `<div>${list.map((word, i) => `<button type="button" class="ios-candidate${i || list === NEXT ? '' : ' ios-first'}">${esc(word)}</button>`).join('')}</div><i>${glyph('down', 22)}</i>`;
    typing = list === NEXT ? '' : last;
  }
  function put(text) {
    input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const tell = (key, code) => input.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }));
  el.addEventListener('click', ({ target }) => {
    const key = target.closest('.ios-key')?.dataset.key,
      word = target.closest('.ios-candidate');
    if (word) {
      input.selectionStart = input.selectionEnd - typing.length;
      put(word.textContent);
    } else if (key === 'abc') draw(panel === 'abc' ? '123' : 'abc');
    else if (key === 'panel') draw(panel === '123' ? '#' : '123');
    else if (key === '⌫') {
      tell('Backspace', 'Backspace');
      if (input.selectionStart === input.selectionEnd) input.selectionStart = Math.max(0, input.selectionEnd - ([...input.value.slice(0, input.selectionEnd)].at(-1)?.length ?? 0));
      put('');
    } else if (key === '⏎') {
      if (tell('Enter', 'Enter') && input.tagName === 'TEXTAREA') put('\n');
    } else if (key && key !== '⇧' && key !== '☺') {
      tell(key, key === ' ' ? 'Space' : 'KeyA');
      put(key);
    }
  });
  screen.addEventListener('keydown', (e) => {
    if (e.target !== input) return;
    const real = e.code.match(/^Key([A-Z])$/),
      char = { Enter: '⏎', Backspace: '⌫' }[e.key] ?? (e.key.length > 2 && real ? real[1] : e.key);
    if ([...char].length !== 1) return;
    const [name, key] = strike(char);
    if (name) draw(name);
    flash(key);
  });
  screen.addEventListener('input', (e) => {
    if (e.target !== input) return;
    ready();
    suggest();
  });
  const slide = (up) => {
    for (const move of el.getAnimations()) move.cancel();
    const frames = [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }];
    el.animate(up ? frames : frames.toReversed(), { duration: 340, easing: 'cubic-bezier(.2,.75,.25,1)' });
  };
  return {
    el,
    find,
    /** 每一帧看一眼：收到底了就藏起来；发出去以后输入框由应用清空，没有 input 事件，候选栏在这里跟上 */
    look() {
      if (!input && !el.hidden && !el.getAnimations().length) el.hidden = true;
      if (!input || !typing || input.value) return;
      ready();
      suggest();
    },
    /** 换到这个输入框；null 是收起。still 为真时不演 */
    aim(next, still) {
      const up = Boolean(next) && !input,
        down = !next && Boolean(input);
      input = next;
      if (next) {
        el.hidden = false;
        panel = '';
        draw('abc');
        suggest();
      }
      if (still) {
        for (const move of el.getAnimations()) move.cancel();
        el.hidden = !next;
      } else if (up) slide(true);
      else if (down) slide(false);
    },
  };
}
