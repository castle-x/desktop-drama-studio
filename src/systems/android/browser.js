// 浏览器：新标签页、地址栏、加载条、网页和打不开的样子。网页内容只来自剧本。
import { esc, glyph, iconButton, only } from './ui.js';

const sites = [
  ['新闻', 'doc', '#dfe9fb', '#2a62c0'],
  ['视频', 'video', '#fbe0de', '#bf3a30'],
  ['地图', 'pin', '#dcf1df', '#24793c'],
  ['购物', 'star', '#fdeccc', '#a56200'],
  ['音乐', 'audio', '#f6def0', '#a23383'],
  ['邮箱', 'send', '#dcf0f5', '#17718a'],
  ['翻译', 'text', '#e7e1fb', '#5b43b3'],
  ['图片', 'image', '#e4ecd9', '#50702a'],
];

export default function browser(el, kit) {
  const { world } = kit;
  el.innerHTML = `
    <div class="and-view and-web">
      <header class="and-omni">
        ${iconButton('home', '主页', 'home')}
        <button class="and-url and-tap" data-act="edit">${glyph('tune')}<span></span></button>
        <label class="and-url and-url-edit" hidden>${glyph('search')}<input placeholder="搜索或输入网址" inputmode="url" enterkeyhint="go" spellcheck="false" autocomplete="off"><button class="and-icon" data-act="wipe" aria-label="清除">${glyph('close')}</button></label>
        ${iconButton('plus', '打开新的标签页', 'home')}
        <button class="and-icon and-tap" aria-label="切换标签页"><i class="and-count">1</i></button>
        ${iconButton('more', '更多')}
        <i class="and-load" hidden></i>
      </header>
      <div class="and-scroll and-start">
        <div class="and-mark">${glyph('globe')}</div>
        <button class="and-search and-tap" data-act="edit">${glyph('search')}<span>搜索或输入网址</span>${glyph('mic')}${glyph('lens')}</button>
        <div class="and-sites">${sites.map(([name, icon, back, ink]) => `<button><i class="and-tap" style="background:${back};color:${ink}">${glyph(icon)}</i>${name}</button>`).join('')}</div>
      </div>
      <div class="and-scroll and-page" hidden></div>
      <div class="and-scroll and-fault" hidden></div>
      <div class="and-hints" hidden></div>
    </div>`;
  const $ = (q) => el.querySelector(q),
    web = $('.and-web'),
    [shown, edit] = el.querySelectorAll('.and-url'),
    field = $('input'),
    load = $('.and-load'),
    hints = $('.and-hints'),
    [start, page, fault] = ['start', 'page', 'fault'].map((name) => $('.and-' + name));
  let url = '',
    timer = 0;
  const bare = (text) => text.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
  const find = (text) => Object.entries(world.pages).find(([key]) => bare(key).toLowerCase() === bare(text).toLowerCase())?.[1];

  function editing(on) {
    web.toggleAttribute('data-editing', on);
    shown.hidden = on;
    edit.hidden = !on;
    hints.hidden = !on;
    if (on) {
      field.value = '';
      suggest();
      field.focus({ preventScroll: true });
    } else field.blur();
  }
  function suggest() {
    const text = field.value.trim(),
      known = Object.entries(world.pages).filter(([key]) => text && bare(key).includes(bare(text)));
    $('[data-act="wipe"]').hidden = !text;
    hints.innerHTML =
      (text ? `<button class="and-tap" data-go="${esc(text)}">${glyph(/\./.test(text) ? 'globe' : 'search')}<span><b>${esc(text)}</b></span></button>` : '') +
      known
        .filter(([key]) => bare(key) !== bare(text))
        .slice(0, 4)
        .map(([key, one]) => `<button class="and-tap" data-go="${esc(key)}">${glyph('history')}<span><b>${esc(one.title ?? bare(key))}</b><small>${esc(bare(key))}</small></span></button>`)
        .join('');
  }
  function view(next) {
    only([start, page, fault], next);
    next.scrollTop = 0;
    web.toggleAttribute('data-start', next === start);
  }
  function fail(title, lines, code) {
    fault.innerHTML = `<svg viewBox="0 0 48 48"><path d="M10 4h19l9 9v31H10zM29 4v9h9" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M17 24h3M28 24h3M18 34c3.5-3 8.5-3 12 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg><h2>${title}</h2>${lines}<code>${code}</code><button class="and-filled and-tap" data-act="again">重新加载</button>`;
    view(fault);
  }
  function arrive() {
    load.hidden = true;
    const found = find(url);
    if (!world.net) return fail('未连接到互联网', '<p>请试试以下办法：</p><ul><li>关闭飞行模式</li><li>开启移动数据网络或 WLAN</li><li>检查您所在区域的信号强度</li></ul>', 'ERR_INTERNET_DISCONNECTED');
    if (!found) return fail('无法访问此网站', `<p>请检查 <b>${esc(url.split('/')[0])}</b> 中是否有拼写错误。</p>`, 'DNS_PROBE_FINISHED_NXDOMAIN');
    page.innerHTML = found.html;
    view(page);
  }
  function go(text) {
    url = bare(text);
    if (!url) return;
    editing(false);
    shown.querySelector('span').textContent = url;
    web.removeAttribute('data-start');
    load.hidden = false;
    load.animate([{ transform: 'scaleX(.05)' }, { transform: 'scaleX(.6)', offset: 0.35 }, { transform: 'scaleX(1)' }], { duration: 850, easing: 'ease-out' });
    clearTimeout(timer);
    timer = setTimeout(arrive, world.net ? 850 : 250);
  }
  function fresh() {
    clearTimeout(timer);
    load.hidden = true;
    url = '';
    shown.querySelector('span').textContent = '';
    page.innerHTML = field.value = '';
    editing(false);
    view(start);
  }
  el.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act,
      hint = e.target.closest('[data-go]');
    // 网页里的链接只当画面，不真的跳
    if (e.target.closest('a')) e.preventDefault();
    if (hint) go(hint.dataset.go);
    else if (act === 'edit') editing(true);
    else if (act === 'home') fresh();
    else if (act === 'again') go(url);
    else if (act === 'wipe') {
      field.value = '';
      suggest();
    }
  });
  field.addEventListener('input', suggest);
  field.addEventListener('keydown', (e) => e.key === 'Enter' && !e.isComposing && go(field.value));
  el.addEventListener('back', (e) => {
    if ('editing' in web.dataset) editing(false);
    else if (url) fresh();
    else return;
    e.preventDefault();
  });
  return {
    acts: {
      async browse({ text }, next, hand) {
        if (!('editing' in web.dataset)) await hand.click(url ? shown : start.querySelector('[data-act="edit"]'));
        await hand.wait(360);
        await hand.type(field, text, 0.57);
        await hand.wait(260);
        hand.enter(field);
        await hand.wait(1300);
      },
    },
    reset: fresh,
    spot: () => ('editing' in web.dataset ? edit : url ? shown : start.querySelector('[data-act="edit"]')),
    describe: () => ({ url: url || '新标签页', text: (fault.hidden ? (page.hidden ? '' : page.innerText) : fault.innerText).slice(0, 600) }),
  };
}
