// Cloude：AI 助手的桌面版，2026 年底的样子。收下文件、听一句话、当面敲命令、交出做好的文件。
// 它说什么、敲什么都来自剧本；侧栏里以前的任务来自 world.asks。界面文字照原型用英文。
import { createPicker } from '../../systems/macos/pick.js';
import { esc, glyph, isFolder } from '../../systems/macos/ui.js';

/** 星芒，自己画的：有一道光断成一短一点，和原型不同 */
const STAR = '<svg class="cl-star" viewBox="0 0 24 24" fill="currentColor"><path d="M12.62 10.80L13.02 1.80Q12.00 1.05 10.98 1.80L11.38 10.80ZM13.12 11.25L17.40 4.36Q16.87 3.21 15.62 3.37L12.04 10.65ZM13.35 11.89L18.14 9.37Q18.23 8.11 17.06 7.64L12.69 10.84ZM13.19 12.64L21.58 13.19Q22.35 12.18 21.62 11.15L13.21 11.40ZM12.73 13.14L20.41 18.03Q21.57 17.52 21.43 16.27L13.35 12.06ZM12.11 13.35L16.01 20.34Q17.27 20.44 17.74 19.26L13.16 12.69ZM11.36 13.19L10.80 22.28Q11.81 23.05 12.84 22.32L12.60 13.21ZM10.85 12.71L6.23 19.62Q6.72 20.79 7.98 20.67L11.91 13.35ZM10.65 12.09L2.56 16.48Q2.44 17.74 3.61 18.23L11.29 13.15ZM10.80 11.38L2.70 10.98Q1.95 12.00 2.70 13.02L10.80 12.62ZM11.29 10.85L3.87 5.92Q2.70 6.41 2.82 7.67L10.65 11.91ZM11.96 10.65L8.24 3.11Q6.98 2.95 6.45 4.10L10.88 11.25ZM10.2 12A1.8 1.8 0 1 1 13.8 12A1.8 1.8 0 1 1 10.2 12ZM19.08 6.86A1.15 1.15 0 1 1 21.38 6.86A1.15 1.15 0 1 1 19.08 6.86Z"/></svg>';
const MODEL = 'Opus 5.6';
const NAV = [['compose', 'New task', 'new'], ['folder', 'Projects'], ['icons', 'Artifacts'], ['recent', 'Scheduled'], ['gear', 'Customize']];
const OWN = ['tell', 'tool', 'make']; // 它自己做的事，不用手
const ext = (name) => name.match(/\.([^.]+)$/)?.[1].toUpperCase() ?? '';

export default function cloude(el, kit) {
  el.innerHTML = `<div class="cl">
    <aside class="cl-side" data-drag data-part="Cloude 侧栏">
      <nav>${NAV.map(([icon, name, go = '']) => `<button${go && ` data-go="${go}"`}>${glyph(icon, 16)}<span>${name}</span></button>`).join('')}</nav>
      <h4>Recents</h4><div class="cl-past" data-part="以前的任务"></div>
      <footer><i class="cl-me"></i><span><b></b><em>Max plan</em></span></footer>
    </aside>
    <main class="cl-main">
      <header data-drag><b></b></header>
      <div class="cl-feed" data-part="对话"><div></div></div>
      <h1 data-part="问候"></h1>
      <div class="cl-box" data-part="输入框">
        <div class="cl-files"></div>
        <textarea rows="1" spellcheck="false" aria-label="输入框"></textarea>
        <div class="cl-row"><button data-go="add" aria-label="添加文件">${glyph('plus', 17)}</button><span></span><em>${MODEL}</em><button class="cl-send" data-go="send" data-part="发送按钮" aria-label="发送" disabled><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.500 11.500L12 5L18.500 11.500"/></svg></button></div>
      </div>
      <p class="cl-note">Cloude is AI and can make mistakes.</p>
    </main>
  </div>`;
  const $ = (selector) => el.querySelector(selector);
  const main = $('.cl-main'),
    feed = $('.cl-feed'),
    list = feed.firstElementChild,
    box = $('.cl-box'),
    input = $('textarea');
  const picker = createPicker(el.firstElementChild);
  let task = null,
    files = [],
    busy = false;

  function hello() {
    const hour = +kit.now().slice(11, 13),
      name = kit.person('me').name;
    return hour >= 22 || hour < 5 ? 'Hello, night owl' : `${hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening'}, ${name}`;
  }
  const chip = (name) => `<div class="cl-file" data-name="${esc(name)}" data-part="文件 ${esc(name)}"><span class="mac-icon">${kit.fileIcon(name)}</span><span><b>${esc(name)}</b><em>${ext(name)}</em></span></div>`;
  const html = {
    me: (m) => `<div class="cl-mine">${m.files.map(chip).join('')}${m.text ? `<p data-part="我说的话">${esc(m.text)}</p>` : ''}</div>`,
    tell: (m) => `<p class="cl-said" data-part="Cloude 说的话">${esc(m.text)}</p>`,
    tool: (m) => `<div class="cl-tool${m.done ? '' : ' cl-on'}" data-part="Cloude 敲的命令"><h5>${glyph('window', 15)}<span>${m.done ? 'Ran a command' : 'Running a command…'}</span></h5><pre><b>$ ${esc(m.text)}</b>${m.out ? '\n' + esc(m.out) : ''}</pre></div>`,
    make: (m) => `<div class="cl-made" data-go="open" data-name="${esc(m.text)}" data-part="做好的文件"><span class="mac-icon">${kit.fileIcon(m.text)}</span><span><b>${esc(m.text)}</b><em>${ext(m.text)} · ${kit.fileSize(m.text)}</em></span><button>Open</button></div>`,
  };
  /** 一条一条对着换，没变的不动，图标不会闪 */
  function drawFeed() {
    const items = task?.items ?? [];
    while (list.children.length > items.length) list.lastElementChild.remove();
    items.forEach((m, i) => {
      const next = html[m.kind](m),
        old = list.children[i];
      if (old?.made === next) return;
      const made = document.createElement('template');
      made.innerHTML = next;
      const fresh = made.content.firstElementChild;
      fresh.made = next;
      if (old) old.replaceWith(fresh);
      else {
        list.append(fresh);
        fresh.animate([{ opacity: 0, translate: '0 8px' }, {}], { duration: 220, easing: 'ease-out' });
      }
    });
    wait.hidden = !busy;
    feed.scrollTop = feed.scrollHeight;
  }
  const wait = document.createElement('div');
  wait.className = 'cl-wait';
  wait.dataset.part = 'Cloude 正在想';
  wait.innerHTML = STAR;
  feed.append(wait);

  function draw() {
    const me = kit.person('me'),
      past = kit.world.asks ?? [];
    main.classList.toggle('cl-home', !task);
    $('h1').innerHTML = STAR + `<span>${esc(hello())}</span>`;
    $('header b').textContent = task?.title ?? '';
    $('.cl-past').innerHTML = [...(task ? [task.title] : []), ...past].map((name, i) => `<div${task && !i ? ' class="cl-on"' : ''}>${esc(name)}</div>`).join('');
    $('.cl-me').innerHTML = me.avatar ? `<img src="${esc(me.avatar)}" alt="">` : esc([...me.name].at(-1) ?? '');
    $('footer b').textContent = me.name;
    input.placeholder = task ? 'Reply…' : 'Describe a task or ask a question';
    drawFeed();
    typed();
  }
  function typed() {
    $('.cl-send').disabled = !input.value.trim() && !files.length;
    input.style.height = 'auto';
    input.style.height = Math.min(110, Math.max(24, input.scrollHeight)) + 'px';
  }
  function attach(name) {
    if (files.includes(name)) return;
    files.push(name);
    const row = $('.cl-files');
    row.insertAdjacentHTML('beforeend', chip(name));
    row.lastElementChild.animate([{ opacity: 0, scale: 0.9 }, {}], { duration: 200, easing: 'ease-out' });
    typed();
  }
  function add(item) {
    task.items.push(item);
    drawFeed();
    return item;
  }
  const go = {
    new() {
      [task, busy] = [null, false];
      clear();
      draw();
      input.focus({ preventScroll: true });
    },
    async add() {
      const path = await picker.ask((name, node) => !isFolder(node));
      if (path) attach(path.at(-1));
    },
    send() {
      const text = input.value.trim(),
        from = box.getBoundingClientRect().top,
        first = !task;
      if (!text && !files.length) return;
      const item = { kind: 'me', text, files };
      if (first) task = { title: [...(text || files[0])].slice(0, 18).join(''), items: [] };
      clear();
      draw();
      add(item);
      // 第一句发出去，输入框从中间落到底下
      if (first) box.animate([{ translate: `0 ${from - box.getBoundingClientRect().top}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.25,1)' });
    },
    open: (name, target) => kit.openFile(name, target.querySelector('.mac-icon')),
  };
  function clear() {
    files = [];
    $('.cl-files').replaceChildren();
    input.value = '';
    typed();
  }
  el.addEventListener('click', (e) => {
    if (e.target.closest('.mac-pick')) return;
    const target = e.target.closest('[data-go]');
    if (target && !target.disabled) go[target.dataset.go](target.dataset.name, target);
    else if (box.contains(e.target)) input.focus({ preventScroll: true });
  });
  input.addEventListener('input', typed);
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    go.send();
  });

  /** 接下来还是它在做，就留着转的星芒 */
  const rest = (next) => {
    busy = OWN.includes(next?.do);
    drawFeed();
  };
  const begin = () => {
    if (!task) throw Error('先问 Cloude 一句');
    busy = true;
  };
  return {
    acts: {
      async ask({ text }, next, hand) {
        await hand.click(input);
        await hand.wait(200);
        input.value = '';
        await kit.compose(hand, input, text);
        await hand.wait(300);
        await hand.click($('.cl-send'));
        busy = OWN.includes(next?.do);
        drawFeed();
        await hand.wait(busy ? 1100 : 500);
      },
      /** 一段话几个字几个字地冒出来 */
      async tell({ text }, next, hand) {
        begin();
        const item = add({ kind: 'tell', text: '' }),
          chars = [...text];
        for (let n = 0; n < chars.length; ) {
          n = Math.min(chars.length, n + 2);
          item.text = chars.slice(0, n).join('');
          drawFeed();
          await hand.wait(46);
        }
        rest(next);
        await hand.wait(500);
      },
      /** 第一行是命令，后面几行是输出 */
      async tool({ text }, next, hand) {
        begin();
        const [line, ...out] = text.split('\n'),
          item = add({ kind: 'tool', text: line, out: '', done: false });
        await hand.wait(700);
        for (const one of out) {
          item.out += (item.out && '\n') + one;
          drawFeed();
          await hand.wait(260);
        }
        await hand.wait(300);
        item.done = true;
        rest(next);
        await hand.wait(400);
      },
      /** 做好的文件放进「下载」 */
      async make({ text }, next, hand) {
        begin();
        kit.receive(text);
        add({ kind: 'make', text });
        rest(next);
        await hand.wait(700);
      },
    },
    outside: OWN,
    /** 刚交出来的文件，直接点卡片上的 Open */
    near({ do: act, text }) {
      const card = act === 'file' && [...list.querySelectorAll('.cl-made')].findLast((el) => '下载/' + el.dataset.name === text);
      return (
        card &&
        (async (line, next, hand) => {
          await hand.click(card.querySelector('button'));
          await hand.wait(480);
          await kit.watch(hand);
        })
      );
    },
    open(args) {
      if (args?.file) attach(args.file.at(-1));
      input.focus({ preventScroll: true });
    },
    enter: draw,
    cast: draw,
    reset() {
      picker.reset();
      input.blur();
      files = [];
      [task, busy] = [null, false];
      list.replaceChildren();
      clear();
      draw();
    },
    spot: ({ do: act }) => (act === 'ask' ? box : task ? (list.lastElementChild ?? feed) : box),
    describe: () => ({
      task: task?.title ?? '',
      attached: files,
      draft: input.value,
      messages: (task?.items ?? []).map((m) => ({ me: `我：${[...(m.files ?? []).map((f) => `[${f}]`), m.text].join(' ')}`, tell: 'Cloude：' + m.text, tool: '命令：' + m.text, make: '文件：' + m.text })[m.kind]),
    }),
  };
}
