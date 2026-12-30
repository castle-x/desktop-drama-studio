// 电话：来电、通话中、最近通话、通讯录、拨号键盘。来电和通话画在外壳给的那一层上（kit.call）。
import { context, desktopMix } from '../../audio.js';
import { asset, avatar, esc, glyph, short, today } from './ui.js';

const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
const pad = `<div class="ios-pad">${KEYS.map(([n, abc]) => `<button type="button" data-key="${n}"><b>${n === '*' ? '＊' : n}</b><small>${abc}</small></button>`).join('')}</div>`;
const TABS = [['star', '个人收藏'], ['recent', '最近通话'], ['contact', '通讯录'], ['pad', '拨号键盘'], ['voicemail', '语音留言']];
const EMPTY = { star: '无个人收藏', recent: '无最近通话', contact: '无联系人', voicemail: '无语音留言' };
const two = (n) => String(n).padStart(2, '0');

/** 铃声要能随时停，所以不走一次放完的 kit.sound */
const tune = fetch(asset('ring.wav'))
  .then((r) => r.arrayBuffer())
  .then((data) => context.decodeAudioData(data));

export default function phone(el, kit) {
  const { call } = kit;
  el.innerHTML = `<section class="ios-page ios-phone"><div class="ios-scroll"></div><nav class="ios-tabs ios-glass">${TABS.map(([id, name]) => `<button type="button" data-tab="${id}">${glyph(id, 26)}<span>${name}</span></button>`).join('')}</nav></section>`;
  const body = el.querySelector('.ios-scroll'),
    layer = call.el;
  let tab = 'recent',
    dialed = '',
    log = [],
    now = null, // { who, phase: 'ring' 来电 | 'out' 拨出 | 'talk' 通话 | 'end' 刚挂断, since }
    ringing = null,
    ticking = 0;
  const person = () => (now.number ? { name: now.number } : kit.person(now.who));

  function draw() {
    const time = today(kit);
    for (const button of el.querySelectorAll('[data-tab]')) button.classList.toggle('ios-on', button.dataset.tab === tab);
    const name = TABS.find(([id]) => id === tab)[1];
    if (tab === 'pad') {
      body.innerHTML = `<div class="ios-dial"><output>${esc(dialed)}</output>${pad}<div><button type="button" class="ios-dial-call">${glyph('phone', 36)}</button>${dialed ? `<button type="button" class="ios-dial-erase">${glyph('erase', 30)}</button>` : ''}</div></div>`;
      return;
    }
    const rows =
      tab === 'recent'
        ? log.map((c) => `<button type="button" class="ios-row" data-call="${esc(c.who ?? '')}" data-number="${esc(c.number ?? '')}">${avatar(c.number ? { name: c.number } : kit.person(c.who))}<span class="ios-row-text"><b>${esc(c.number ?? kit.person(c.who).name)}</b><p>${glyph(c.out ? 'arrowOut' : 'arrowIn', 14)}${c.number ? '未知' : '手机'}</p></span><time>${esc(short(c.time, time))}</time><i>${glyph('info', 23)}</i></button>`)
        : tab === 'contact'
          ? kit.people().map((p) => `<button type="button" class="ios-row" data-call="${esc(p.id)}">${avatar(p)}<span class="ios-row-text"><b>${esc(p.name)}</b></span></button>`)
          : [];
    body.innerHTML = `<h1 class="ios-title">${name}</h1>${rows.length ? `<div class="ios-rows">${rows.join('')}</div>` : `<p class="ios-none">${EMPTY[tab]}</p>`}`;
  }

  const button = (id, icon, text, cls = '') => `<button type="button" class="ios-call-button ${cls}" data-do="${id}"><i>${glyph(icon, 34)}</i><span>${text}</span></button>`;
  function face() {
    const who = person(),
      ring = now.phase === 'ring';
    layer.innerHTML = `<div class="ios-call-back">${who.avatar ? `<img src="${esc(who.avatar)}" alt="">` : ''}</div>
      <div class="ios-call-who"><p></p><h1>${esc(who.name)}</h1></div>${avatar(who, 'ios-call-face')}
      ${
        !ring
          ? `<div class="ios-call-keys" hidden>${pad}</div><div class="ios-call-grid">${button('speaker', 'speaker', '扬声器')}${button('video', 'video', 'PaceTime')}${button('mute', 'mute', '静音')}${button('more', 'more', '更多')}${button('end', 'hang', '结束', 'ios-red')}${button('pad', 'pad', '拨号键盘')}</div>`
          : `<div class="ios-call-foot"><div>${button('later', 'alarm', '稍后提醒', 'ios-small')}${button('text', 'bubble', '信息', 'ios-small')}</div>${
              call.locked() ? `<div class="ios-slide"><span>滑动来接听</span><b>${glyph('phone', 34)}</b></div>` : `<div>${button('refuse', 'hang', '拒绝', 'ios-red')}${button('accept', 'phone', '接听', 'ios-green')}</div>`
            }</div>`
      }`;
    status();
  }
  function status() {
    const gone = Math.floor((performance.now() - now.since) / 1000),
      time = `${two(Math.floor(gone / 60))}:${two(gone % 60)}`,
      text = { ring: '来电', out: '正在呼叫…', talk: time, end: '通话结束' }[now.phase],
      line = layer.querySelector('.ios-call-who p');
    if (line.textContent !== text) line.textContent = text;
    call.text(now.phase === 'talk' ? time : '');
  }
  function quiet() {
    if (ringing) ringing.stop?.();
    ringing = null;
  }
  async function ring() {
    quiet();
    const mine = (ringing = {});
    const buffer = await tune;
    if (ringing !== mine) return;
    const source = context.createBufferSource(),
      gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0.5;
    source.connect(gain).connect(desktopMix);
    source.start();
    mine.stop = () => source.stop();
  }
  function phase(name) {
    now.phase = name;
    now.since = performance.now();
    clearInterval(ticking);
    if (name === 'talk') ticking = setInterval(status, 200);
    if (name !== 'ring') quiet();
    layer.classList.remove('ios-keying', 'ios-ended');
    face();
  }
  function begin(next, name) {
    now = next;
    log.unshift({ ...next, out: name === 'out', time: kit.now() });
    phase(name);
    call.set('full');
    if (name === 'ring') ring();
    draw();
  }
  const answer = () => phase('talk');
  /** 挂断后停一下「通话结束」再退回去。拒绝来电直接退 */
  function end() {
    if (!now || now.phase === 'end') return;
    const refused = now.phase === 'ring';
    clearInterval(ticking);
    quiet();
    if (!refused) {
      now.phase = 'end';
      status();
      layer.classList.add('ios-ended');
    }
    const mine = now;
    ticking = setTimeout(() => now === mine && leave(), refused ? 0 : 900);
  }
  function leave() {
    now = null;
    layer.classList.remove('ios-ended');
    call.set(null);
  }

  layer.addEventListener('click', ({ target }) => {
    const what = target.closest('[data-do]')?.dataset.do;
    if (what === 'accept') answer();
    else if (['end', 'refuse', 'later', 'text'].includes(what)) end();
    else if (what === 'mute' || what === 'speaker') target.closest('[data-do]').classList.toggle('ios-lit');
    else if (what === 'pad') {
      const keys = layer.querySelector('.ios-call-keys');
      keys.hidden = !keys.hidden;
      layer.classList.toggle('ios-keying', !keys.hidden);
      target.closest('[data-do]').querySelector('span').textContent = keys.hidden ? '拨号键盘' : '隐藏';
    }
  });
  // 锁着的时候滑动接听：跟着手指走，到头才算
  let pull = null;
  const room = () => layer.querySelector('.ios-slide').clientWidth - layer.querySelector('.ios-slide b').offsetWidth - 10;
  layer.addEventListener('pointerdown', (e) => {
    const knob = e.target.closest('.ios-slide b');
    pull = knob && { knob, x: e.clientX, by: 0 };
  });
  layer.addEventListener('pointermove', (e) => {
    if (!pull) return;
    pull.by = Math.max(0, Math.min(room(), e.clientX - pull.x));
    pull.knob.style.transform = `translateX(${pull.by}px)`;
    pull.knob.previousElementSibling.style.opacity = 1 - pull.by / 90;
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel'])
    layer.addEventListener(type, () => {
      if (!pull) return;
      const { knob, by } = pull;
      pull = null;
      if (by > room() * 0.8) return answer();
      knob.animate([{ transform: knob.style.transform }, { transform: 'translateX(0)' }], { duration: 260, easing: 'ease-out' });
      knob.style.transform = knob.previousElementSibling.style.opacity = '';
    });

  el.addEventListener('click', ({ target }) => {
    const at = (selector) => target.closest(selector);
    if (at('[data-tab]')) tab = at('[data-tab]').dataset.tab;
    else if (at('[data-key]')) dialed += at('[data-key]').dataset.key;
    else if (at('.ios-dial-erase')) dialed = dialed.slice(0, -1);
    else if (at('.ios-dial-call') && dialed) return begin({ number: dialed }, 'out');
    else if (at('[data-call]')) {
      const { call: who, number } = at('[data-call]').dataset;
      return begin(number ? { number } : { who }, 'out');
    } else return;
    draw();
  });

  const press = async (hand, what) => {
    await hand.click(layer.querySelector(`[data-do="${what}"]`));
  };
  return {
    acts: {
      async call(line, next, hand) {
        begin({ who: line.who }, 'ring');
        await hand.wait(1800);
      },
      async answer(line, next, hand) {
        if (now?.phase !== 'ring') throw Error('现在没有来电');
        const knob = layer.querySelector('.ios-slide b');
        if (knob) {
          const at = knob.getBoundingClientRect(),
            y = at.top + at.height / 2;
          await hand.drag([at.left + at.width / 2, y], [at.left + at.width / 2 + room(), y], 520);
        } else await press(hand, 'accept');
        await hand.wait(1000);
      },
      async hangup(line, next, hand) {
        if (!now || now.phase === 'end') throw Error('现在没有通话');
        if (now.phase !== 'ring') await press(hand, 'end');
        else if (layer.querySelector('.ios-slide')) end(); // 锁着的时候是按侧边键拒绝，屏幕上没有按钮
        else await press(hand, 'refuse');
        await hand.wait(1200);
      },
    },
    outside: ['call'],
    reset() {
      clearInterval(ticking);
      quiet();
      now = pull = null;
      log = [];
      dialed = '';
      tab = 'recent';
      layer.classList.remove('ios-ended', 'ios-keying');
      layer.innerHTML = '';
      call.text('');
      draw();
    },
    enter: draw,
    cast() {
      draw();
      if (now) face();
    },
    spot: (line) => (call.state() !== 'full' ? null : line.do === 'answer' ? layer.querySelector('.ios-slide b,[data-do="accept"]') : line.do === 'hangup' ? layer.querySelector('[data-do="refuse"],[data-do="end"]') : layer.querySelector('.ios-call-who')),
    describe: () => ({
      ...(now && { call: `${person().name}，${layer.querySelector('.ios-call-who p').textContent}` }),
      page: TABS.find(([id]) => id === tab)[1],
      ...(tab === 'pad' ? { dialed } : { recent: log.map((c) => c.number ?? kit.person(c.who).name) }),
    }),
  };
}
