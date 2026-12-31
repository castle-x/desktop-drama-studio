// Bafari 浏览器：标签页、地址栏、起始页、打不开时的页面。网页内容来自 world.pages，另有一个内置的网站：抖加创作者中心。
import creator, { HOST } from '../../apps/doujia/creator.js';
import { parts, world } from '../../world.js';
import { createPicker } from './pick.js';
import { at, esc, glyph, isOldFilm, locate, shapeOf } from './ui.js';

const TILES = [['邮箱', 'mail', '#2f9bff'], ['新闻', 'book', '#ff5a5f'], ['天气', 'sun', '#38b6f0'], ['地图', 'pin', '#35c46a'], ['视频', 'play', '#7a5cf0'], ['购物', 'cart', '#ff9a2e'], ['百科', 'globe', '#5c6675'], ['收藏', 'star', '#f5b80a']];
const START = `<div class="mac-start"><section><h2>个人收藏</h2><div class="mac-tiles">${TILES.map(
  ([name, icon, color]) => `<div><i style="background-color:${color}">${glyph(icon, 32, 1.6)}</i><span>${name}</span></div>`,
).join('')}</div></section><section><h2>隐私报告</h2><p class="mac-report">${glyph('shield', 26, 1.6)}<span>过去 7 天内，Bafari 浏览器未遇到任何尝试跟踪你的跟踪器。</span></p></section></div>`;
const plain = (url) => url.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const host = (url) => plain(url).split(/[/?#]/)[0].replace(/^www\./, '');
/** 剧本里的网址写法不一定一样，去掉协议、www 和末尾的斜线再比 */
const find = (url) => Object.entries(world.pages).find(([key]) => plain(key).replace(/^www\./, '') === plain(url).replace(/^www\./, ''))?.[1];
const failed = (url) =>
  `<div class="mac-failed">${
    world.net
      ? `<h1>Bafari 浏览器打不开该网页</h1><p>Bafari 浏览器打不开网页“${esc(plain(url))}”，因为 Bafari 浏览器找不到服务器“${esc(host(url))}”。</p>`
      : `<h1>你尚未接入互联网</h1><p>此网页无法显示，因为你的电脑当前处于离线状态。</p>`
  }</div>`;

export default function browser(el, kit) {
  el.innerHTML = `<div class="mac-browser">
    <header class="mac-tools" data-drag>
      <div class="mac-pill mac-round"><button aria-label="边栏">${glyph('sidebar', 19)}</button></div>
      <div class="mac-pill"><button data-go="-1" aria-label="返回">${glyph('back', 19, 2)}</button><button data-go="1" aria-label="前进">${glyph('forward', 19, 2)}</button></div>
      <label class="mac-pill mac-address">${glyph('search', 15, 2)}<input spellcheck="false" placeholder="搜索或输入网站名称" aria-label="地址"><button data-reload aria-label="重新载入">${glyph('reload', 15, 2)}</button><i class="mac-progress" hidden></i></label>
      <div class="mac-pill"><button aria-label="共享">${glyph('share', 18)}</button><button data-new aria-label="新建标签页">${glyph('plus', 18, 1.9)}</button><button aria-label="标签页概览">${glyph('tabs', 18)}</button></div>
    </header>
    <nav class="mac-tabs"></nav>
    <div class="mac-view"></div>
  </div>`;
  const $ = (selector) => el.querySelector(selector);
  const bar = $('.mac-address'),
    input = $('input'),
    view = $('.mac-view'),
    progress = $('.mac-progress'),
    strip = $('.mac-tabs');
  let tabs, tab, loading;
  const picker = createPicker(el.firstElementChild);
  const isFilm = (name, node = '') => shapeOf(name, node) === 'video' && !isOldFilm(name);
  const site = creator({
    ...kit,
    glyph,
    isFilm,
    ask: picker.ask,
    choose: picker.choose,
    find(text) {
      const names = parts(text);
      return at(names) !== undefined ? names : names.length === 1 ? locate(names[0]) : undefined;
    },
  });
  /** 内置的网站。剧本自己写了这个网址的页面，就用剧本的 */
  const isSite = (url) => host(url) === HOST && !find(url);
  const onSite = () => world.net && isSite(tab.url) && site.el.isConnected;

  const fresh = () => ({ past: [], next: [], url: '' });
  const titleOf = ({ url }) => (url ? (isSite(url) ? site.title : (find(url)?.title ?? host(url))) : '起始页');
  function draw() {
    const page = tab.url && world.net && find(tab.url);
    if (world.net && isSite(tab.url)) view.replaceChildren(site.el);
    else view.innerHTML = !tab.url ? START : page ? `<article class="mac-page">${page.html}</article>` : failed(tab.url);
    view.scrollTop = 0;
    chrome();
  }
  function chrome() {
    strip.hidden = tabs.length < 2;
    strip.innerHTML = tabs
      .map((t, i) => `<div class="mac-tab${t === tab ? ' mac-on' : ''}" data-i="${i}"><button data-shut aria-label="关闭标签页">${glyph('close', 12, 2.4)}</button><span>${esc(titleOf(t))}</span></div>`)
      .join('');
    $('[data-go="-1"]').disabled = !tab.past.length;
    $('[data-go="1"]').disabled = !tab.next.length;
    settle();
  }
  // 平时居中显示域名，点进去变成靠左的完整网址
  function settle() {
    bar.classList.remove('mac-editing');
    bar.classList.toggle('mac-blank', !tab.url);
    input.value = host(tab.url);
    if (document.activeElement === input) input.blur();
  }
  function edit() {
    if (bar.classList.contains('mac-editing')) return;
    bar.classList.add('mac-editing');
    input.value = plain(tab.url);
    input.focus({ preventScroll: true });
    input.select();
  }
  async function load(url) {
    loading?.cancel();
    tab.url = url;
    chrome();
    progress.hidden = false;
    const mine = (loading = progress.animate([{ width: '0%' }, { width: '62%', offset: 0.35 }, { width: '78%', offset: 0.75 }, { width: '100%' }], { duration: world.net ? 900 : 260 }));
    await mine.finished.catch(() => {});
    if (loading !== mine) return;
    loading = null;
    progress.hidden = true;
    if (isSite(url)) site.home();
    draw();
  }
  function go(url) {
    tab.past.push(tab.url);
    tab.next = [];
    return load(url);
  }
  function show(t) {
    loading?.cancel();
    loading = null;
    progress.hidden = true;
    tab = t;
    draw();
  }

  el.addEventListener('click', (e) => {
    const button = e.target.closest('button'),
      at = tabs[e.target.closest('.mac-tab')?.dataset.i];
    if (e.target.closest('a')) e.preventDefault();
    // 网页和选文件窗口里的点击不归工具栏管。它们点完会重画，所以看点的那一刻经过了谁
    if (e.composedPath().some((one) => one === view || one.className === 'mac-pick')) return;
    if (button?.dataset.go) {
      const back = button.dataset.go === '-1';
      (back ? tab.next : tab.past).push(tab.url);
      const url = (back ? tab.past : tab.next).pop();
      if (url) load(url);
      else {
        tab.url = '';
        show(tab);
      }
    } else if (button && 'reload' in button.dataset) {
      e.preventDefault();
      if (tab.url) load(tab.url);
    } else if (button && 'new' in button.dataset) {
      tabs.push(fresh());
      show(tabs.at(-1));
      edit();
    } else if (button && 'shut' in button.dataset) {
      tabs = tabs.filter((t) => t !== at);
      show(at === tab ? tabs.at(-1) : tab);
    } else if (at && at !== tab) show(at);
    else if (e.target.closest('.mac-address')) edit();
  });
  el.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.mac-address') && bar.classList.contains('mac-editing')) settle();
  });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && input.value.trim()) go(plain(input.value));
    if (e.key === 'Escape') settle();
  });

  return {
    acts: {
      ...Object.fromEntries(
        Object.entries(site.acts).map(([name, act]) => [
          name,
          (line, next, hand) => {
            if (!onSite()) throw Error('浏览器里先访问 ' + HOST);
            return act(line, next, hand);
          },
        ]),
      ),
      async browse({ text }, next, hand) {
        await hand.click(input);
        await hand.wait(260);
        input.value = '';
        await hand.type(input, text, 0.6);
        await hand.wait(220);
        hand.enter(input);
        while (loading) await hand.wait(60);
        await hand.wait(400);
      },
    },
    reset() {
      picker.reset();
      site.reset();
      tabs = [fresh()];
      show(tabs[0]);
    },
    enter: draw,
    spot: (line) => (line.do !== 'browse' && onSite() ? site.spot(line) : null) ?? bar,
    describe: () => ({ url: tab.url, title: titleOf(tab), tabs: tabs.map(titleOf), ...(onSite() ? { site: site.describe() } : { text: view.innerText.slice(0, 400) }) }),
  };
}
