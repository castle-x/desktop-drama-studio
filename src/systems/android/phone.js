// 电话：来电、通话中、通话记录和拨号键盘。
import { context, desktopMix } from '../../audio.js';
import { asset, avatar, esc, glyph, iconButton, only, turn, when } from './ui.js';

const pad = [
  ['1', ''],
  ['2', 'ABC'],
  ['3', 'DEF'],
  ['4', 'GHI'],
  ['5', 'JKL'],
  ['6', 'MNO'],
  ['7', 'PQRS'],
  ['8', 'TUV'],
  ['9', 'WXYZ'],
  ['*', ''],
  ['0', '+'],
  ['#', ''],
];
const keys = pad.map(([n, more]) => `<button class="and-num and-tap" data-num="${n}"><b>${n}</b><small>${more}</small></button>`).join('');
const tab = (name, icon, text) => `<button data-tab="${name}"><i class="and-tap">${glyph(icon)}</i>${text}</button>`;
const control = (name, icon, text) => `<button class="and-control" data-set="${name}" aria-pressed="false"><i class="and-tap">${glyph(icon)}</i>${text}</button>`;
let tune;

export default function phone(el, kit) {
  el.innerHTML = `
    <div class="and-view" data-view="main">
      <div class="and-tabs-body" data-page="log">
        <div class="and-search and-tap">${glyph('search')}<span>搜索联系人</span>${glyph('mic')}<span data-me></span></div>
        <h3 class="and-label">通话记录</h3>
        <div class="and-scroll and-cards" data-log></div>
      </div>
      <div class="and-tabs-body and-dial" data-page="dial" hidden>
        <output></output>
        <div class="and-pad">${keys}</div>
        <div class="and-dial-row"><button class="and-go-call and-tap" data-act="dial">${glyph('call')}呼叫</button>${iconButton('backspace', '删除', 'erase')}</div>
      </div>
      <nav class="and-tabs">${tab('log', 'home', '主页')}${tab('dial', 'keypad', '键盘')}</nav>
    </div>
    <div class="and-view and-call" data-view="call" hidden>
      <div class="and-call-who"><p data-status></p><h1 data-name></h1><span data-face></span></div>
      <div class="and-ring-row"><button class="and-refuse" data-act="hangup"><i class="and-tap">${glyph('callEnd')}</i>拒接</button><button class="and-accept" data-act="answer"><i class="and-tap">${glyph('call')}</i>接听</button></div>
      <div class="and-slide"><span>拒接</span><span>接听</span><i>${glyph('call')}</i></div>
      <div class="and-in-call">
        <div class="and-pad and-pad-s" hidden>${keys}</div>
        <div class="and-controls">${control('pad', 'keypad', '键盘')}${control('mute', 'mute', '静音')}${control('speaker', 'speaker', '扬声器')}${control('more', 'more', '更多')}</div>
        <button class="and-end and-tap" data-act="hangup" aria-label="结束通话">${glyph('callEnd')}</button>
      </div>
    </div>`;
  const $ = (q) => el.querySelector(q),
    [main, view] = el.children,
    number = $('output'),
    slider = $('.and-slide'),
    knob = $('.and-slide i');
  let state = 'idle', // idle、ring 响铃、dial 拨出、talk 通话中、over 刚挂断
    who = null,
    from = 0,
    log = [],
    ringing = null,
    timer = 0,
    leave = 0,
    grip = null;

  // 铃声要能随时掐断，所以自己放，不走一次性的 kit.sound
  async function ring() {
    tune ??= fetch(asset('assets/android/ring.wav'))
      .then((r) => r.arrayBuffer())
      .then((data) => context.decodeAudioData(data));
    const mine = (ringing = {}),
      buffer = await tune;
    if (ringing !== mine) return;
    const source = context.createBufferSource(),
      gain = context.createGain();
    gain.gain.value = 0.5;
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(desktopMix);
    source.start();
    mine.stop = () => source.stop();
  }
  function hush() {
    ringing?.stop?.();
    ringing = null;
  }
  const person = () => kit.person(who);
  const spent = () => {
    const s = Math.floor((performance.now() - from) / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  const note = () => ({ ring: '来电', dial: '正在呼叫…', talk: spent(), over: '通话已结束' })[state] ?? '';
  function draw() {
    view.dataset.state = state;
    view.dataset.part = state === 'ring' ? '来电界面' : '通话界面';
    $('[data-status]').textContent = note();
  }
  const kinds = { in: ['callIn', '来电'], out: ['callOut', '去电'], miss: ['callMiss', '未接来电'], no: ['callEnd', '已拒接'] };
  function history() {
    $('[data-me]').innerHTML = avatar(kit.person('me'), 'and-avatar-s');
    $('[data-log]').innerHTML = log.length
      ? log
          .toReversed()
          .map((one) => {
            const [icon, text] = kinds[one.kind],
              p = kit.person(one.who),
              name = p.name || one.who;
            return `<button class="and-line and-tap" data-call="${esc(one.who)}">${avatar({ ...p, name })}<span class="and-line-main${one.kind === 'miss' ? ' and-missed' : ''}"><b>${esc(name)}</b><span>${glyph(icon)}${text} · ${esc(when(one.time, kit.now()))}</span></span>${glyph('callLine')}</button>`;
          })
          .join('')
      : `<div class="and-empty">${glyph('history')}<p>通话记录为空</p></div>`;
  }
  function start(next, id) {
    clearTimeout(leave);
    clearInterval(timer);
    hush();
    state = next;
    who = id;
    log.push({ who: id, kind: next === 'ring' ? 'miss' : 'out', time: kit.now() });
    $('[data-name]').textContent = person().name || id;
    $('[data-face]').innerHTML = avatar({ ...person(), name: person().name || id }, 'and-avatar-xl');
    $('.and-in-call .and-pad').hidden = true;
    for (const one of el.querySelectorAll('[data-set]')) one.setAttribute('aria-pressed', false);
    slide(0);
    draw();
    el.dataset.overlock = '';
  }
  function answer() {
    if (state !== 'ring') return;
    hush();
    state = 'talk';
    from = performance.now();
    log.at(-1).kind = 'in';
    draw();
    timer = setInterval(draw, 200);
  }
  function hangup() {
    if (!['ring', 'dial', 'talk'].includes(state)) return;
    hush();
    clearInterval(timer);
    if (state === 'ring') log.at(-1).kind = 'no';
    state = 'over';
    draw();
    leave = setTimeout(over, 900);
  }
  function over() {
    state = 'idle';
    history();
    if (kit.front(kit.id)) kit.close(kit.id);
    leave = setTimeout(() => {
      delete el.dataset.overlock;
      only([main, view], main);
    }, 300);
  }
  function slide(dx) {
    knob.style.transform = `translateX(${dx.toFixed(1)}px)`;
    slider.dataset.side = dx > 20 ? 'yes' : dx < -20 ? 'no' : '';
  }
  const reach = () => (slider.offsetWidth - knob.offsetWidth) / 2 - 6;
  knob.addEventListener('pointerdown', (e) => (grip = e.clientX));
  document.addEventListener('pointermove', (e) => grip !== null && slide(Math.max(-reach(), Math.min(reach(), e.clientX - grip))));
  document.addEventListener('pointerup', (e) => {
    if (grip === null) return;
    const dx = e.clientX - grip;
    grip = null;
    if (dx > reach() * 0.7) answer();
    else if (dx < -reach() * 0.7) hangup();
    else slide(0);
  });
  function show(name) {
    for (const page of el.querySelectorAll('[data-page]')) page.hidden = page.dataset.page !== name;
    for (const one of el.querySelectorAll('[data-tab]')) one.setAttribute('aria-selected', one.dataset.tab === name);
  }
  function call(id) {
    start('dial', id);
    turn(main, view);
  }
  el.addEventListener('click', ({ target }) => {
    const hit = (name) => target.closest(`[data-${name}]`)?.dataset[name];
    const act = hit('act'),
      set = target.closest('[data-set]');
    if (act === 'answer') answer();
    else if (act === 'hangup') hangup();
    else if (act === 'erase') number.textContent = number.textContent.slice(0, -1);
    else if (act === 'dial') number.textContent && call(number.textContent);
    else if (hit('num') && main.contains(target)) number.textContent += hit('num');
    else if (hit('call')) call(hit('call'));
    else if (hit('tab')) show(hit('tab'));
    else if (set) {
      set.setAttribute('aria-pressed', set.getAttribute('aria-pressed') !== 'true');
      if (set.dataset.set === 'pad') $('.and-in-call .and-pad').hidden = set.getAttribute('aria-pressed') !== 'true';
    }
  });
  // 响铃时返回手势不起作用
  el.addEventListener('back', (e) => state === 'ring' && e.preventDefault());

  const swipe = (hand, far) => {
    const b = knob.getBoundingClientRect(),
      [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
    return hand.drag([x, y], [x + far, y], 420);
  };
  return {
    outside: ['call'],
    acts: {
      async call({ who: id }, next, hand) {
        start('ring', id);
        only([main, view], view);
        kit.launch(kit.id);
        ring();
        await hand.wait(1600);
      },
      async answer(line, next, hand) {
        if (state !== 'ring') throw Error('现在没有来电');
        if (slider.offsetWidth) await swipe(hand, reach() + 4);
        else await hand.click($('.and-accept i'));
        await hand.wait(900);
      },
      async hangup(line, next, hand) {
        if (!['ring', 'dial', 'talk'].includes(state)) throw Error('现在没有通话');
        if (state !== 'ring') await hand.click($('.and-end'));
        else if (slider.offsetWidth) await swipe(hand, -reach() - 4);
        else await hand.click($('.and-refuse i'));
        await hand.wait(1500);
      },
    },
    open(args) {
      if (args?.call) call(args.call);
    },
    enter: history,
    cast: history,
    reset() {
      clearTimeout(leave);
      clearInterval(timer);
      hush();
      state = 'idle';
      who = null;
      log = [];
      number.textContent = '';
      delete el.dataset.overlock;
      show('log');
      history();
      only([main, view], main);
    },
    spot: ({ do: act }) => (state === 'ring' ? (slider.offsetWidth ? knob : $(act === 'answer' ? '.and-accept i' : '.and-refuse i')) : act === 'hangup' && state === 'talk' ? $('.and-end') : null),
    describe: () => (state === 'idle' ? { recent: log.map((one) => `${kit.person(one.who).name || one.who} ${kinds[one.kind][1]}`) } : { with: person().name || who, state: note() }),
  };
}
