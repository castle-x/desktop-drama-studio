// 播放器的经典皮肤。Positions in Skin.xml are native pixels.
const skin = new URL('../../assets/ttplayer/', import.meta.url).href;
const button = (key, name, x, y, w = 19, sprite = key, action = '') =>
  `<button data-key="${key}" ${action ? 'data-action="' + action + '"' : ''} title="${name}" aria-label="${name}" style="left:${x}px;top:${y}px;width:${w}px;height:${w}px;--sprite:url('${skin + sprite}.png')"></button>`;
const slider = (name, cls, x, y, w, value, max = 100, min = 0) =>
  `<input type="range" aria-label="${name}" title="${name}" class="${cls}" style="left:${x}px;top:${y}px;width:${w}px" min="${min}" max="${max}" value="${value}">`;
export const filters = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export function classic() {
  return `<section class="main">
    <header data-drag-handle="1"></header>
    ${button('add', '打开文件', 130, 3, 19, 'open')}${button('lyrics', '歌词秀', 158, 3, 19, 'lyric')}
    ${button('eq', '均衡器', 180, 3, 19, 'equalizer')}${button('list', '播放列表', 202, 3, 19, 'playlist')}
    ${button('min', '最小化', 229, 6, 15, 'minimize', 'min')}${button('close', '关闭', 245, 6, 15, 'exit', 'close')}
    <canvas width="136" height="48"></canvas><output></output>
    <span class="stereo">立体声</span><span class="player-status"></span>
    <img src="${skin}tt16.png" width="16" height="16" style="left:8px;top:86px"><div class="song"></div>
    ${slider('播放进度', 'seek', 18, 106, 230, 0, 1000)}
    ${button('play', '播放', 8, 125, 30)}${button('stop', '停止', 43, 130, 20)}
    ${button('prev', '上一首', 70, 130, 20)}${button('next', '下一首', 95, 130, 20)}
    ${button('mute', '静音', 122, 130, 20)}${slider('音量', 'vol', 151, 130, 66, 50)}
  </section>
  <section class="list"><header data-drag-handle="1"></header>
    ${button('list', '关闭播放列表', 245, 6, 15, 'exit')}
    <footer>${[
      ['add', '添加'],
      ['remove', '删除'],
      ['sort', '排序'],
      ['search', '查找'],
      ['select', '选中当前曲目'],
      ['mode', '列表循环'],
      ['next', '下一首'],
    ]
      .map(([k, n]) => `<button title="${n}" aria-label="${n}" data-key="${k}"></button>`)
      .join('')}<small></small></footer>
    <ol></ol>
  </section>
  <section class="words"><header data-drag-handle="1"></header>
    ${button('lyrics', '关闭歌词秀', 245, 6, 15, 'exit')}<div></div>
  </section>
  <section class="equal" hidden><header data-drag-handle="1"></header>
    ${button('eq', '关闭均衡器', 245, 6, 15, 'exit')}
    ${button('eq_enabled', '启用均衡器', 12, 33)}${button('eq_profile', '预设：标准', 34, 33)}${button('eq_reset', '重置', 56, 33)}
    ${slider('平衡', 'balance', 111, 39, 51, 0, 100, -100)}${slider('环绕', 'surround', 203, 39, 51, 0)}
    ${slider('前置增益', 'band preamp', 13, 74, 18, 0, 12, -12)}
    ${filters.map((hz, i) => slider(hz + ' Hz', 'band filter', 59 + i * 20, 74, 18, 0, 12, -12)).join('')}
  </section><input type="file" multiple accept="audio/*,.lrc" hidden>`;
}
export function led(output, stamp) {
  if (output.dataset.time === stamp) return;
  output.dataset.time = stamp;
  output.setAttribute('aria-label', stamp);
  output.innerHTML = [...stamp]
    .map((c) => `<i style="background-position:-${c === ':' ? 100 : +c * 10}px 0"></i>`)
    .join('');
}
