// Render only the stage. The browser has no access to external resources.
import { chromium } from 'playwright-core';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { availableParallelism, homedir } from 'node:os';
import { once } from 'node:events';

const { width, height, frames, states, pictures = [], base, scale = 1, touch = false, styles = ['styles', 'desktop', 'classic'] } = JSON.parse(readFileSync(0, 'utf8'));
const cache = homedir() + '/Library/Caches/ms-playwright';
const shell =
  existsSync(cache) &&
  readdirSync(cache)
    .filter((n) => /^chromium_headless_shell-\d+$/.test(n))
    .sort()
    .reverse()
    .map((n) => cache + '/' + n + '/chrome-headless-shell-mac-arm64/chrome-headless-shell')
    .find(existsSync);
// 图片地址带着录制时的版本号和端口。隔几天再合成，要指到现在这一版。
const here = (text) => text.replace(/https?:\/\/127\.0\.0\.1:\d+\/__preview\/[0-9a-f]{16}\//g, base);
const browsers = [];

// 毛玻璃用处理器算很慢，Mac 上交给显卡。
const args = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];

/** 开一个浏览器，返回「把这一刻画出来」的函数。 */
async function painter() {
  const browser = await chromium.launch({ headless: true, args, executablePath: shell || undefined });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, serviceWorkers: 'block' });
  const cache = new Map(),
    missing = new Set();
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (req.url() === base && req.isNavigationRequest()) {
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body:
          "<!doctype html><html lang=\"zh-CN\"><head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline' 'self'; base-uri 'none'\">" +
          [...styles, 'stage']
            .map((name) => '<link rel="stylesheet" href="src/' + name + '.css">')
            .join('') +
          '</head><body><div id="root"></div></body></html>',
      });
    }
    if (
      req.url().startsWith(base) &&
      ['image', 'stylesheet'].includes(req.resourceType()) &&
      req.method() === 'GET'
    ) {
      if (!cache.has(req.url())) cache.set(req.url(), route.fetch({ maxRedirects: 0 }));
      const response = await cache.get(req.url());
      if (!response.ok()) missing.add(req.url().slice(base.length));
      return route.fulfill({ response });
    }
    return route.abort();
  });
  await page.goto(base);
  await page.evaluate(async (touch) => {
    const css = Array.from(document.styleSheets, (s) =>
      Array.from(s.cssRules, (r) =>
        r.cssText.replace(/url\("([^"]+)"\)/g, (_, url) => 'url("' + new URL(url, s.href).href + '")'),
      ).join('\n'),
    ).join('\n');
    const style = document.createElement('style');
    style.textContent =
      css.replaceAll(':hover', '[data-over]').replaceAll(':active', '[data-down]') +
      ' #root{width:100%;height:100%} #root * {transition:none!important;animation:none!important}';
    for (const s of document.styleSheets) s.disabled = true;
    document.head.append(style);
    const assets = new Map();
    async function preload(text) {
      const waiting = [];
      for (const m of text.matchAll(/url\("([^"]+)"\)/g)) {
        const src = m[1];
        if (!src.startsWith(location.href) || assets.has(src)) continue;
        const img = new Image();
        img.src = src;
        assets.set(src, img);
        waiting.push(img.decode().catch(() => {}));
      }
      await Promise.all(waiting);
    }
    await preload(css);
    const cursor = document.createElement('div');
    cursor.style.cssText =
      'position:absolute;z-index:2147483647;pointer-events:none;filter:drop-shadow(1px 1px 1px #0006)';
    cursor.innerHTML = touch
      ? '<i style="position:absolute;left:-15px;top:-15px;width:30px;height:30px;border-radius:50%;background:#8888;border:1px solid #fff8"></i>'
      : '<svg width="16" height="22"><path stroke="black" fill="white" stroke-width="1.3" d="M1 1v16l4-4 4 8 3-1.5-4-8h6z"/></svg>';
    document.body.append(cursor);
    const root = document.getElementById('root');
    window.paint = async ({ html, pointer }) => {
      cursor.style.left = pointer[0] + 'px';
      cursor.style.top = pointer[1] + 'px';
      if (html !== null) {
        const template = document.createElement('template');
        template.innerHTML = html;
        template.content
          .querySelectorAll('script,iframe,object,embed,link,style,meta,base,video,audio')
          .forEach((e) => e.remove());
        root.replaceChildren(template.content);
        await preload(Array.from(root.querySelectorAll('[style]'), (el) => el.style.cssText).join(' '));
        await Promise.all(Array.from(root.querySelectorAll('img'), (img) => img.decode().catch(() => {})));
        for (const el of root.querySelectorAll('[data-scroll]')) {
          [el.scrollLeft, el.scrollTop] = el.dataset.scroll.split(',').map(Number);
        }
        const focus = root.querySelector('[data-caret]');
        if (focus) {
          focus.focus({ preventScroll: true });
          focus.setSelectionRange(...focus.dataset.caret.split(',').map(Number));
        }
      }
    };
  }, touch);
  const cdp = await page.context().newCDPSession(page);
  let shown = null;
  return async (html, pointer) => {
    const first = shown === null;
    await page.evaluate((args) => window.paint(args), { html: html === shown ? null : here(html), pointer });
    shown = html;
    if (missing.size) throw Error('Missing assets: ' + [...missing].slice(0, 5).join(', '));
    if (first)
      await page.evaluate(async () => {
        const urls = new Set();
        for (const el of document.querySelectorAll('#root *')) {
          for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\("([^"]+)"\)/g)) urls.add(m[1]);
        }
        await Promise.all(
          [...urls].map((src) => {
            const img = new Image();
            img.src = src;
            return img.decode().catch(() => {});
          }),
        );
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 98, optimizeForSpeed: true, ...(scale > 1 && { clip: { x: 0, y: 0, width, height, scale } }) });
    return Buffer.from(data, 'base64');
  };
}

// 几个浏览器轮流领下一刻去画，画完按时间顺序写出。领先太多就等一等，不把整条片子攒在内存里。
const count = Math.min(6, Math.ceil(availableParallelism() / 3), Math.ceil(states.length / 12));
const done = new Map();
let html = '',
  next = 0,
  written = 0,
  writing = Promise.resolve();
const flush = async () => {
  for (; done.has(written); written++) {
    const image = done.get(written);
    done.delete(written);
    const end = states[written + 1]?.[0] ?? frames;
    for (let f = states[written][0]; f < end; f++) if (!process.stdout.write(image)) await once(process.stdout, 'drain');
  }
};
async function work() {
  const paint = await painter();
  while (next < states.length) {
    const i = next++;
    const [, pointer, patch] = states[i];
    if (patch) html = html.slice(0, patch[0]) + patch[2] + html.slice(html.length - patch[1]);
    if (html.length > 12000000) throw Error('Oversized snapshot');
    done.set(i, await paint(html.replace(/\x01(\d+)\x01/g, (_, n) => pictures[n]), pointer));
    await (writing = writing.then(flush));
    while (i - written > 60) await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
try {
  await Promise.all(Array.from({ length: count }, work));
} finally {
  await Promise.all(browsers.map((b) => b.close()));
}
