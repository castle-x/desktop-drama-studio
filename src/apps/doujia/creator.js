// 抖加创作者中心：浏览器里内置的网页。上传影片、填标题和话题、发布、作品管理。
// 以前的作品来自 world.works；影片的封面和时长来自 world.videos 里的同名影片。
import { filmOf, lengthOf, world } from '../../world.js';
import { NUMBERS, readStats } from './stats.js';

export const HOST = 'creator.doujiia.com';
const MOST = 30, // 标题最多几个字
  WAIT = [3500, 9000]; // 传一部影片最快、最慢要多久
const TABS = ['全部作品', '已发布', '审核中', '草稿'];
const esc = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const size = (text) => [...text].length;
const NOTE = 'M12.800 4.500V14.600A3.300 3.300 0 1 1 9.500 11.300',
  TAIL = 'M12.800 4.500C13.200 6.900 14.800 8.200 17.200 8.300',
  KINK = 'M12.800 8.600C13.200 10.700 14.500 11.800 16.400 11.900'; // 多出来的这一道是自己加的，和原型不同
const LOGO = `<svg viewBox="0 0 24 24" fill="none" stroke-width="2.6"><rect width="24" height="24" fill="#111218"/>${[
  ['#25f4ee', -0.7, -0.5],
  ['#fe2c55', 0.7, 0.5],
  ['#fff', 0, 0],
]
  .map(([color, x, y]) => `<g stroke="${color}" transform="translate(${x} ${y})"><path d="${NOTE}"/><path d="${TAIL}"/><path d="${KINK}" stroke-width="1.8"/></g>`)
  .join('')}</svg>`;
const solid = (d, wide) => `<svg width="${wide}" height="${wide}" viewBox="0 0 24 24" fill="#fff"><path d="${d}"/></svg>`;
const HEART = solid('M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 6.800A4.700 4.700 0 0 1 21 8.700C21 12 19 15.500 12 20.500Z', 20),
  TALK = solid('M12 4C6.500 4 2.500 7.300 2.500 11.500S6.500 19 12 19V21.500C17 19.500 21.500 16 21.500 11.500S17.500 4 12 4Z', 19);
const TICK = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4"><path d="M4 12.500L10 18L20 6.500"/></svg>';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const day = (time) => `${+time.slice(0, 4)}年${+time.slice(5, 7)}月${+time.slice(8, 10)}日 ${time.slice(11, 16)}`;
/** 没有封面的作品用按标题固定下来的底色 */
const tint = (title) => {
  const hue = ([...title].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) % 9973, 7) * 47) % 360;
  return `linear-gradient(135deg,hsl(${hue} 42% 62%),hsl(${(hue + 40) % 360} 34% 34%))`;
};
const count = (text) => parseFloat(text) * (/万$/.test(text) ? 1e4 : 1);
const short = (n) => (n < 1e4 ? String(Math.round(n)) : (n / 1e4).toFixed(1) + '万');

/** kit 另外要有：glyph(名字, 大小, 粗细)、ask(能选哪些) 和 choose(路径, 手) 选文件、isFilm(名字, 内容)、find(剧本里写的文件) */
export default function creator(kit) {
  const { glyph } = kit;
  const el = document.createElement('div');
  el.className = 'dj';
  el.innerHTML = `<nav class="dj-side" data-part="后台侧栏"><div class="dj-logo">${LOGO}<span>抖加创作者中心</span></div><button class="dj-new" data-go="new">${glyph('plus', 16, 2.2)}发布视频</button>${[
    ['icons', '首页'],
    ['film', '作品管理', 'works'],
    ['mail', '互动管理'],
    ['table', '数据中心'],
    ['gear', '设置'],
  ]
    .map(([icon, name, go = '']) => `<a${go && ` data-go="${go}"`}>${glyph(icon, 17)}${name}</a>`)
    .join('')}</nav><div class="dj-main"><div class="dj-card" data-part="后台页面"></div></div>`;
  const card = el.querySelector('.dj-card'),
    $ = (selector) => card.querySelector(selector);
  let page = 'new',
    tab = TABS[0],
    works = [],
    draft = null,
    round = 0,
    fading = 0;

  const done = () => draft.got === 1;
  const cover = (src, title) => (src ? `<img src="${esc(src)}" alt="" decoding="sync" draggable="false">` : `<i style="background:${tint(title)}"></i>`);

  function dropPage() {
    return `<h2 class="dj-h">发布视频</h2><div class="dj-drop" data-part="上传区">${glyph('cloud', 46, 1.3)}<h3>把视频拖到这里</h3><p>或从电脑里选一个文件</p><button class="dj-btn" data-go="pick">选择视频</button></div>
      <div class="dj-tips"><div><b>时长</b><span>60 分钟以内</span></div><div><b>格式</b><span>MP4、MOV</span></div><div><b>画面</b><span>横屏、竖屏都可以</span></div></div>`;
  }
  function formPage() {
    const pic = cover(draft.cover, draft.file);
    return `<div class="dj-form"><section><h2 class="dj-h">发布视频</h2>
      <div class="dj-up" data-part="上传进度"><span>${pic}</span><div><p><b>${esc(draft.file)}</b><em></em></p><div class="dj-line"><i></i></div></div><button data-go="pick" hidden>重新上传</button></div>
      <div class="dj-row"><label>标题</label><div class="dj-in" data-part="标题"><input class="dj-title" maxlength="${MOST}" spellcheck="false" placeholder="给作品起个标题" aria-label="标题"><em></em></div></div>
      <div class="dj-row"><label>话题</label><div class="dj-in dj-tags" data-part="话题"><input spellcheck="false" placeholder="#添加话题" aria-label="话题"></div></div>
      <div class="dj-row"><label>封面</label><div class="dj-covers"><div class="dj-on">${pic}</div><div>${glyph('plus', 20)}</div></div></div>
      <div class="dj-row"><label>谁可以看</label><div class="dj-radio">${['公开', '朋友', '仅自己'].map((name, i) => `<span data-go="see" class="${i ? '' : 'dj-on'}"><i></i>${name}</span>`).join('')}</div></div>
      <div class="dj-foot"><button class="dj-btn" data-go="publish" data-part="发布按钮">发布</button><button class="dj-btn dj-gray" data-go="save">存草稿</button></div></section>
      <aside><p>预览</p><div class="dj-phone" data-part="手机预览">${pic}<div><b>@${esc(kit.person('me').name)}</b><span></span></div><ul><li>${HEART}</li><li>${TALK}</li></ul></div></aside></div>`;
  }
  function worksPage() {
    const fits = (w) => tab === TABS[0] || w.state === tab,
      list = works.filter(fits);
    return `<h2 class="dj-h">作品管理</h2><div class="dj-tabs">${TABS.map((name) => `<span data-go="tab" data-id="${name}" class="${name === tab ? 'dj-on' : ''}">${name}${name === TABS[0] ? ' ' + works.length : works.some((w) => w.state === name) ? ' ' + works.filter((w) => w.state === name).length : ''}</span>`).join('')}</div>
      ${list
        .map(
          (w) => `<div class="dj-work" data-at="${works.indexOf(w)}" data-part="作品「${esc(w.title)}」"><span>${cover(w.cover, w.title)}${w.long ? `<b>${clock(w.long)}</b>` : ''}</span><div><h3>${esc(w.title)}</h3><time>${day(w.time)}<u class="${w.state === '草稿' ? 'dj-draft' : ''}">${w.state}</u></time>
          <ul>${Object.entries(NUMBERS).map(([name, key]) => `<li>${name}<b data-key="${key}">${esc(w[key])}</b></li>`).join('')}${Object.entries(w.more ?? {}).map(([name, n]) => `<li>${esc(name)}<b>${esc(n)}</b></li>`).join('')}</ul></div></div>`,
        )
        .join('') || '<p class="dj-none">这里还没有作品</p>'}`;
  }
  function draw() {
    card.innerHTML = page === 'works' ? worksPage() : draft ? formPage() : dropPage();
    card.scrollTop = 0;
    el.querySelector('[data-go="works"]').classList.toggle('dj-on', page === 'works');
    if (page === 'works' || !draft) return;
    const title = $('.dj-title'),
      tags = $('.dj-tags input');
    title.value = draft.title;
    title.addEventListener('input', () => {
      draft.title = title.value;
      told();
    });
    tags.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const text = tags.value.trim().replace(/^#+/, '');
      if (e.key === 'Enter' && text) {
        if (!draft.tags.includes(text)) draft.tags.push(text);
        tags.value = '';
        told();
      } else if (e.key === 'Backspace' && !tags.value && draft.tags.length) {
        draft.tags.pop();
        told();
      }
    });
    told();
    moved();
  }
  /** 标题和话题变了：字数、话题标签、右边的预览跟着变 */
  function told() {
    const box = $('.dj-tags'),
      words = draft.tags.map((t) => '#' + t);
    $('.dj-title + em').textContent = `${size(draft.title)}/${MOST}`;
    for (const old of box.querySelectorAll('mark')) old.remove();
    box.lastElementChild.insertAdjacentHTML('beforebegin', words.map((t) => `<mark>${esc(t)}</mark>`).join(''));
    box.lastElementChild.placeholder = words.length ? '' : '#添加话题';
    $('.dj-phone span').innerHTML = [esc(draft.title), ...words.map((t) => `<u>${esc(t)}</u>`)].filter(Boolean).join(' ');
  }
  /** 传到哪了 */
  function moved() {
    const { got } = draft,
      text = done() ? '上传完成' : `${Math.floor(got * 100)}%　还剩 ${Math.ceil(((1 - got) * draft.wait) / 1000)} 秒`,
      note = $('.dj-up em');
    if (note.textContent !== text) note.textContent = text;
    $('.dj-line').hidden = done();
    $('.dj-line i').style.width = (got * 100).toFixed(1) + '%';
    $('.dj-up > button').hidden = !done();
    $('[data-go="publish"]').disabled = !done();
  }
  function upload(name) {
    const film = filmOf(name),
      mine = ++round,
      start = performance.now();
    draft = { title: '', tags: [], ...draft, file: name, cover: film?.frames[0], long: film ? lengthOf(film) : 0, wait: Math.min(WAIT[1], Math.max(WAIT[0], parseFloat(kit.fileSize(name)) * 700)), got: 0 };
    page = 'new';
    draw();
    const tick = () => {
      if (mine !== round) return;
      draft.got = Math.min(1, (performance.now() - start) / draft.wait);
      if (page === 'new') moved();
      if (!done()) setTimeout(tick, 80);
    };
    setTimeout(tick, 80);
  }
  function put(state) {
    works.unshift({ title: draft.title.trim() || draft.file.replace(/\.[^.]+$/, ''), time: kit.now(), long: draft.long, cover: draft.cover, plays: 0, likes: 0, comments: 0, shares: 0, state, ...(works.some((w) => w.more) && { more: { 收藏: 0, 完播率: '-', 吸粉量: 0 } }) });
    clear();
    tab = TABS[0];
    page = 'works';
    draw();
    toast(state === '草稿' ? '已存为草稿' : '发布成功');
  }
  function toast(text) {
    clearTimeout(fading);
    el.querySelector('.dj-toast')?.remove();
    el.lastElementChild.insertAdjacentHTML('beforeend', `<div class="dj-toast" data-part="${text}提示"><i>${TICK}</i>${text}</div>`);
    const note = el.querySelector('.dj-toast');
    note.animate([{ translate: '0 -12px', opacity: 0 }, {}], { duration: 220, easing: 'ease-out' });
    fading = setTimeout(() => (note.animate([{}, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => note.remove()), 2400);
  }
  function clear() {
    round++;
    draft = null;
  }
  const go = {
    new() {
      page = 'new';
      draw();
    },
    works() {
      page = 'works';
      draw();
    },
    tab(id) {
      tab = id;
      draw();
    },
    async pick() {
      const path = await kit.ask(kit.isFilm);
      if (path) upload(path.at(-1));
    },
    see(id, target) {
      for (const one of card.querySelectorAll('[data-go="see"]')) one.classList.toggle('dj-on', one === target);
    },
    publish: () => done() && put('已发布'),
    save: () => put('草稿'),
  };
  el.addEventListener('click', (e) => {
    const target = e.target.closest('[data-go]');
    if (target && !target.disabled) go[target.dataset.go](target.dataset.id, target);
  });

  const nav = (id) => el.querySelector(`.dj-side [data-go="${id}"]`);
  const form = () => {
    if (page !== 'new' || !draft) throw Error('先上传影片');
  };
  return {
    el,
    title: '抖加创作者中心',
    acts: {
      /** 选一部影片开始传。传的时候可以接着填标题，不等传完 */
      async upload({ text }, next, hand) {
        const path = kit.find(text);
        if (!path) throw Error('电脑里没有这个文件：' + text);
        if (!kit.isFilm(path.at(-1))) throw Error('只能上传影片：' + text);
        if (page !== 'new') {
          await hand.click(nav('new'));
          await hand.wait(300);
        }
        const button = $('[data-go="pick"]');
        // 上一部还没传完时，要等它传完才能换
        while (button.hidden) await hand.wait(100);
        await hand.click(button);
        await hand.wait(700);
        await kit.choose(path, hand);
        await hand.wait(900);
      },
      async title({ text }, next, hand) {
        form();
        const input = $('.dj-title');
        await hand.click(input);
        await hand.wait(160);
        input.value = '';
        await kit.compose(hand, input, text);
        await hand.wait(400);
      },
      /** 话题用空格隔开，一个一个加 */
      async tags({ text }, next, hand) {
        form();
        const input = $('.dj-tags input');
        await hand.click(input);
        for (const tag of text.split(/[\s#，,、]+/).filter(Boolean)) {
          await hand.wait(180);
          input.value = '';
          await kit.compose(hand, input, '#' + tag);
          await hand.wait(160);
          hand.enter(input);
        }
        await hand.wait(400);
      },
      /** 没传完就等传完再点 */
      async publish(line, next, hand) {
        form();
        const button = $('[data-go="publish"]');
        await hand.walk(button);
        while (button.disabled) await hand.wait(100);
        await hand.wait(260);
        await hand.click(button);
        await hand.wait(1600);
      },
      /** 最新一条作品的数字自己滚上去 */
      async stats({ text }, next, hand) {
        const [newest] = works,
          to = readStats(text);
        if (!newest) throw Error('后台里还没有作品');
        if (page !== 'works') {
          await hand.click(nav('works'));
          await hand.wait(600);
        }
        if (tab !== TABS[0]) await hand.click($('[data-go="tab"]'));
        const from = to.map(([key]) => count(String(newest[key]))),
          start = performance.now();
        for (let t = 0; t < 1; ) {
          t = Math.min(1, (performance.now() - start) / 2200);
          for (const [i, [key, last]] of to.entries()) {
            newest[key] = t === 1 ? last : short(from[i] + (count(last) - from[i]) * (1 - (1 - t) ** 3));
            const box = $(`.dj-work [data-key="${key}"]`);
            if (box) box.textContent = newest[key];
          }
          await hand.wait(33);
        }
        await hand.wait(500);
      },
    },
    /** 重新打开这个网址，回到第一页 */
    home() {
      clear();
      page = 'new';
      tab = TABS[0];
      draw();
    },
    draw,
    reset() {
      clearTimeout(fading);
      el.querySelector('.dj-toast')?.remove();
      works = world.works.map((w) => ({ plays: 0, likes: 0, comments: 0, shares: 0, state: '已发布', ...w, time: (w.time ?? world.clock).replace('T', ' '), cover: world.pics[w.cover] ?? (/^data:image\//.test(w.cover) ? w.cover : undefined) }));
      this.home();
    },
    spot({ do: act }) {
      if (act === 'upload') return $('[data-go="pick"]:not([hidden])') ?? nav('new');
      if (act === 'title') return $('.dj-title')?.parentElement;
      if (act === 'tags') return $('.dj-tags');
      if (act === 'publish') return $('[data-go="publish"]');
      if (act === 'stats') return $('.dj-work ul') ?? nav('works');
    },
    describe: () => ({ page: page === 'works' ? '作品管理' : draft ? '发布视频，已选影片' : '发布视频', ...(draft && { file: draft.file, uploaded: Math.floor(draft.got * 100) + '%', title: draft.title, tags: draft.tags }), works: works.slice(0, 5).map((w) => `${w.title}（${w.state}）播放 ${w.plays} 点赞 ${w.likes} 评论 ${w.comments} 分享 ${w.shares}`) }),
  };
}
