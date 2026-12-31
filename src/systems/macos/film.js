// 影片窗口：双击影片放出来。画面来自 world.videos，一帧一帧换图片，录制才录得进去。
// 窗口的大小在打开时按画面定好，放的时候不变；播放条和红绿灯两秒没人动就收起。
import { playData } from '../../audio.js';
import { lengthOf } from '../../world.js';

const REST = 2000, // 播放条停多久
  SKIP = 5; // 快进快退几秒
const PLAY = 'M7 4.500L19.500 12L7 19.500Z',
  PAUSE = 'M7 5H10.500V19H7ZM13.500 5H17V19H13.500Z';
const icon = (d, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="${d}"/></svg>`;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createFilm(body) {
  body.innerHTML = `<div class="mac-film" data-drag><img data-part="影片画面" alt="" decoding="sync" draggable="false">
    <div class="mac-film-bar" data-part="播放条"><div><button data-skip="-${SKIP}" aria-label="快退">${icon('M12 6L4 12L12 18ZM21 6L13 12L21 18Z', 22)}</button><button data-play aria-label="播放或暂停">${icon(PAUSE, 28)}</button><button data-skip="${SKIP}" aria-label="快进">${icon('M12 6L20 12L12 18ZM3 6L11 12L3 18Z', 22)}</button></div>
    <p><time></time><button class="mac-film-line" aria-label="播放进度"><i></i></button><time></time></p></div></div>`;
  const el = body.firstElementChild,
    img = el.querySelector('img'),
    line = el.querySelector('.mac-film-line'),
    [past, left] = el.querySelectorAll('time'),
    mark = el.querySelector('[data-play] path');
  let film = null,
    at = 0,
    on = false,
    hush = null,
    ticking = 0,
    resting = 0,
    turn = 0;

  function draw() {
    const { frames, fps } = film,
      long = lengthOf(film),
      src = frames[Math.min(frames.length - 1, Math.floor(at * fps))];
    if (img.src !== src) img.src = src;
    if (el.classList.contains('mac-away')) return;
    mark.setAttribute('d', on ? PAUSE : PLAY);
    line.firstElementChild.style.width = ((at / long) * 100).toFixed(1) + '%';
    if (past.textContent !== clock(at)) past.textContent = clock(at);
    if (left.textContent !== '-' + clock(long - at)) left.textContent = '-' + clock(long - at);
  }
  function wake() {
    clearTimeout(resting);
    el.classList.remove('mac-away');
    draw();
    resting = setTimeout(() => (on || at >= lengthOf(film)) && el.classList.add('mac-away'), REST);
  }
  function halt() {
    clearTimeout(ticking);
    hush?.();
    hush = null;
    on = false;
  }
  function play() {
    halt();
    if (at >= lengthOf(film)) at = 0;
    on = true;
    hush = playData(film.sound, at);
    const start = performance.now() - at * 1000;
    const tick = () => {
      at = Math.min(lengthOf(film), (performance.now() - start) / 1000);
      if (at >= lengthOf(film)) on = false;
      draw();
      if (on) ticking = setTimeout(tick, 16);
    };
    tick();
  }
  function jump(to) {
    const going = on;
    halt();
    at = Math.max(0, Math.min(lengthOf(film), to));
    if (going && at < lengthOf(film)) play();
    else draw();
  }
  el.addEventListener('pointermove', () => film && wake());
  el.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || !film) return;
    wake();
    if (button.dataset.skip) jump(at + +button.dataset.skip);
    else if (button === line) {
      const { left: x, width } = line.getBoundingClientRect();
      jump(((e.clientX - x) / width) * lengthOf(film));
    } else {
      on ? halt() : play();
      draw();
    }
  });
  const load = (src) => {
    const one = Object.assign(new Image(), { src });
    return one.decode().then(() => one, () => one);
  };
  return {
    /** 从头放。ready(宽, 高) 在第一帧出来时调用，这时窗口才打开。返回的 Promise 等到开始放 */
    async open(next, ready) {
      halt();
      const mine = ++turn,
        first = await load(next.frames[0]);
      if (mine !== turn) return;
      film = next;
      at = 0;
      draw();
      ready(first.naturalWidth || 4, first.naturalHeight || 3);
      wake();
      await Promise.all(next.frames.map(load));
      if (mine === turn) play();
    },
    stop() {
      turn++;
      halt();
      clearTimeout(resting);
    },
    /** 还有新的画面没放完。准备的画面比片长短时，后面停在最后一帧，不用等 */
    moving: () => on && at < film.frames.length / film.fps,
  };
}
