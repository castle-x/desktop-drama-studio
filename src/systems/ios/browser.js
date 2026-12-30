// 浏览器：地址栏在底下，点开以后挪到键盘上面。网页只看 world.pages，没有写的就是打不开。
import { esc, glyph } from './ui.js';

const bare = (url) => url.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
const site = (url) => bare(url).replace(/^www\./, '').split('/')[0];

export default function browser(el, kit) {
  el.innerHTML = `<section class="ios-page ios-browser"><div class="ios-scroll"><div class="ios-web"></div></div><div class="ios-start"></div><i class="ios-veil"></i>
    <footer class="ios-foot"><button type="button" class="ios-round ios-glass ios-back">${glyph('back')}</button>
      <div class="ios-field ios-address ios-glass">${glyph('text', 20)}<input type="text" inputmode="url" enterkeyhint="go" autocomplete="off" spellcheck="false" placeholder="搜索或输入网站名称"><b></b><button type="button" class="ios-reload">${glyph('reload', 21)}</button><i class="ios-load" hidden></i></div>
      <button type="button" class="ios-round ios-glass ios-more">${glyph('more')}</button><button type="button" class="ios-round ios-glass ios-cancel">${glyph('close', 22)}</button></footer></section>`;
  const $ = (selector) => el.querySelector(selector),
    [page, web, start, input, name, load, back, scroll] = ['.ios-browser', '.ios-web', '.ios-start', 'input', '.ios-address b', '.ios-load', '.ios-back', '.ios-scroll'].map($);
  let trail = [],
    at = null; // 正开着的网址，null 是起始页

  const find = (url) => Object.entries(kit.world.pages).find(([key]) => bare(key).toLowerCase() === bare(url).toLowerCase())?.[1];
  function draw() {
    const seen = [...new Set([at, ...trail].filter((url) => url && find(url)))];
    page.classList.toggle('ios-blank', !at);
    start.innerHTML = `${seen.length ? `<h2>经常访问的网站</h2><div class="ios-sites">${seen.map((url) => `<button type="button" data-url="${esc(url)}"><i>${esc([...(find(url).title || site(url))][0])}</i><span>${esc(find(url).title || site(url))}</span></button>`).join('')}</div>` : ''}
      <h2>隐私报告</h2><div class="ios-privacy">${glyph('shield', 26)}<p>在过去七天内，Bafari 浏览器阻止了 0 个跟踪器对你进行跟踪。</p></div>`;
    name.textContent = at ? site(at) : '';
    back.classList.toggle('ios-dim', !trail.length);
    if (!at) web.innerHTML = '';
  }
  function show() {
    const found = kit.world.net && find(at);
    web.className = 'ios-web' + (found ? '' : ' ios-lost');
    web.innerHTML = found ? found.html : `<p>Bafari 浏览器打不开该网页，因为${kit.world.net ? '找不到服务器' : '你的水果手机未接入互联网'}。</p>`;
    scroll.scrollTop = 0;
    web.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
  }
  function stop() {
    for (const move of load.getAnimations()) move.cancel();
    load.hidden = true;
  }
  /** 进度条走完才出画面。没有联网时马上就知道打不开 */
  function visit(url, keep) {
    if (!keep && at) trail.push(at);
    at = bare(url);
    input.blur();
    stop();
    draw();
    web.innerHTML = '';
    load.hidden = false;
    load.animate([{ width: '0%' }, { width: '62%', offset: 0.35, easing: 'ease-out' }, { width: '78%', offset: 0.8 }, { width: '100%' }], { duration: kit.world.net ? 1100 : 260 }).onfinish = () => {
      stop();
      show();
    };
  }
  el.addEventListener('click', (e) => {
    const on = (selector) => e.target.closest(selector);
    if (on('.ios-web a')) e.preventDefault();
    else if (on('[data-url]')) visit(on('[data-url]').dataset.url);
    else if (on('.ios-reload')) at && visit(at, true);
    else if (on('.ios-cancel')) input.blur();
    else if (on('.ios-back') && trail.length) {
      const last = trail.pop();
      visit(last, true);
    } else if (on('.ios-address')) input.focus({ preventScroll: true });
  });
  input.addEventListener('focus', () => {
    input.value = at ?? '';
    input.select();
  });
  input.addEventListener('blur', () => (input.value = ''));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && input.value.trim()) {
      e.preventDefault();
      visit(input.value);
    }
  });
  return {
    acts: {
      async browse(line, next, hand) {
        await hand.click(input);
        await hand.wait(420);
        input.value = '';
        await hand.type(input, line.text, 0.55);
        await hand.wait(260);
        await hand.click(kit.key('⏎'));
        await hand.wait(kit.world.net ? 1700 : 900);
      },
    },
    open: (args) => args?.url && visit(args.url),
    reset() {
      trail = [];
      at = null;
      stop();
      draw();
    },
    spot: () => $('.ios-address'),
    describe: () => (at ? { url: at, title: find(at)?.title ?? '', text: web.innerText.trim().slice(0, 600) } : { page: '起始页' }),
  };
}
