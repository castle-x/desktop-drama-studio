// TT-07.skn by vivi. The original strips contain four states per button.
// Reuse the playing audio graph and controls across skin changes.
const base = new URL('../../assets/ttplayer/tt07/', import.meta.url).href;
const main = {
  add: [250, 45, 8, 9, 'open'],
  lyrics: [39, 95, 9, 9, 'lyric'],
  eq: [257, 10, 10, 8, 'equalizer'],
  list: [23, 95, 9, 9, 'playlist'],
  min: [285, 10, 8, 7, 'minimize'],
  close: [299, 10, 7, 7],
  play: [246, 61, 17, 18],
  stop: [249, 86, 9, 9],
  prev: [225, 65, 15, 9],
  next: [266, 65, 15, 9],
  mute: [61, 91, 9, 17],
  mini: [272, 10, 7, 7, 'minimode'],
};
const mini = {
  play: [200, 4, 14, 15, 'play_mini'],
  stop: [238, 5, 14, 15, 'stop_mini'],
  prev: [181, 4, 14, 15, 'prev_mini'],
  next: [219, 4, 14, 15, 'next_mini'],
  min: [287, 4, 8, 7, 'minimize'],
  mini: [275, 4, 7, 7, 'minimode'],
  close: [299, 4, 7, 7],
};
const equal = {
  eq: [299, 10, 7, 7, 'close'],
  eq_enabled: [17, 107, 30, 9],
  eq_profile: [111, 107, 54, 9],
  eq_reset: [58, 107, 42, 9, 'reset'],
};
export function installSkin(el) {
  const header = el.querySelector('.main header');
  header.insertAdjacentHTML(
    'afterend',
    '<button data-key="mini" title="迷你模式" aria-label="迷你模式"></button><button data-key="skin" aria-label="切换皮肤"></button>',
  );
  const controls = [...el.querySelectorAll('section > button, input[type=range]')];
  const bands = [...el.querySelectorAll('.filter')];
  const original = controls.map((c) => c.style.cssText);
  let dark = localStorage.getItem('player-skin') !== 'classic',
    small = false;
  function apply() {
    el.classList.toggle('player-dark', dark);
    el.classList.toggle('mini', small);
    controls.forEach((c, i) => {
      const k = c.dataset.key;
      c.style.cssText = original[i];
      c.hidden = !dark && k === 'mini';
      if (k === 'skin') {
        c.title = dark ? '切换到浅色皮肤' : '切换到深色皮肤';
        return;
      }
      if (!dark) return;
      let rect;
      if (k) {
        if (c.closest('.main')) rect = (small ? mini : main)[k];
        else if (c.closest('.equal')) rect = equal[k];
        else rect = [296, 10, 7, 7, 'close'];
      } else if (!small) {
        const cls = c.classList[0];
        rect = {
          seek: [21, 42, 102, 7],
          vol: [70, 94, 41, 10],
          balance: [28, 48, 60, 5],
          surround: [28, 74, 60, 5],
          band: [c.classList.contains('preamp') ? 123 : 168 + 13 * bands.indexOf(c), 33, 5, 60],
        }[cls];
      }
      c.hidden = !rect;
      if (!rect) return;
      const [x, y, w, h, sprite = k] = rect;
      c.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
      if (k && k !== 'mute') c.style.setProperty('--sprite', 'url("' + base + sprite + '.png")');
    });
    const toggle = el.querySelector('[data-key=mini]');
    toggle.title = toggle.ariaLabel = small ? '标准模式' : '迷你模式';
    fill();
  }
  function fill() {
    if (!dark) return;
    for (const c of el.querySelectorAll('input[type=range]')) {
      c.style.setProperty('--level', (100 * (c.value - c.min)) / (c.max - c.min) + '%');
    }
  }
  el.addEventListener('input', fill);
  apply();
  return {
    fill,
    mini() {
      small = !small;
      apply();
    },
    skin() {
      dark = !dark;
      small = false;
      localStorage.setItem('player-skin', dark ? 'player-dark' : 'classic');
      apply();
    },
  };
}
