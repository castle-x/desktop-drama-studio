import { desktopMix, monitorMix } from '../audio.js';
export const monitors = `<svg width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
<path fill="#dbc" stroke="#243555" d="M6 1h9v8H6zM8 10h6v1H8z"/><path fill="white" d="M6 1h9v1H6z"/><path fill="#155bad" d="M7 2h7v5H7z"/><path fill="#83dffa" d="M8 3h5v3H8z"/>
<path fill="#ccc" stroke="#243555" d="M1 5h10v8H1zM3 14h6v1H3z"/><path fill="white" d="M1 5h10v1H1zM1 6h1v6H1z"/><path fill="#003794" d="M3 7h6v4H3z"/><path fill="#23b6ec" d="M4 7h5v3H4z"/></svg>`;

export function mountTray(desk, { oo, user, launch, quit, disconnect, renderPanel, menuSound }) {
  const $ = (s) => desk.querySelector(s),
    speaker = $('#tray-sound'),
    net = $('#tray-net');
  net.innerHTML = monitors;
  const popup = document.createElement('div');
  popup.id = 'xp-tray-popup';
  popup.dataset.part = '托盘菜单';
  popup.hidden = true;
  desk.append(popup);
  const modes = ['在线', '离开', '忙碌', '隐身'];
  let status = modes[0],
    volume = 100,
    muted = false;
  const hide = () => {
    popup.hidden = true;
    popup.replaceChildren();
  };
  function sync() {
    const label = $('.oo08-online-label'),
      dot = $('.oo08-online-dot');
    if (label) label.textContent = '[' + status + ']';
    if (dot) {
      dot.style.background = ['#60c233', '#e8b136', '#de423b', '#999'][modes.indexOf(status)];
      dot.textContent = ['✓', '◷', '−', ''][modes.indexOf(status)];
    }
    oo.title = 'OO - ' + user() + '（' + status + '）';
    oo.style.filter = status === '隐身' ? 'grayscale(1)' : '';
    for (const mix of [desktopMix, monitorMix]) mix.gain.value = muted ? 0 : volume / 100;
    speaker.title = muted ? '音量：静音' : '音量：' + volume + '%';
    speaker.parentElement.classList.toggle('muted', muted || !volume);
  }
  function showVolume() {
    desk.querySelector('#xp-balloon').style.display = 'none';
    popup.hidden = false;
    popup.innerHTML =
      '<div class="xp-volume"><span>音量</span><input type="range" min="0" max="100" aria-label="主音量" value="' +
      volume +
      '"><label><input type="checkbox" ' +
      (muted ? 'checked' : '') +
      '>静音(M)</label></div>';
    popup.querySelector('[type=range]').oninput = (e) => {
      volume = +e.target.value;
      sync();
    };
    popup.querySelector('[type=checkbox]').onchange = (e) => {
      muted = e.target.checked;
      sync();
    };
  }
  function menu(icon) {
    desk.querySelector('#xp-balloon').style.display = 'none';
    menuSound();
    const items =
      icon === oo
        ? ['打开主面板', '打开聊天窗口', '打开OO群', '-', ...modes, '-', '退出']
        : icon === net
          ? ['状态(S)', '断开(D)']
          : ['打开音量控制(V)', '静音(M)'];
    popup.hidden = false;
    popup.innerHTML =
      '<div class="xp-context-menu">' +
      items
        .map((text) =>
          text === '-'
            ? '<div class="xp-menu-sep"></div>'
            : '<div class="xp-menu-item" data-choice="' +
              text +
              '"><b>' +
              (text === status || (text === '静音(M)' && muted) ? '✓' : '') +
              '</b>' +
              text +
              '</div>',
        )
        .join('') +
      '</div>';
  }
  popup.onclick = (e) => {
    const text = e.target.closest('[data-choice]')?.dataset.choice;
    if (!text) return;
    hide();
    if (modes.includes(text)) {
      status = text;
      renderPanel();
      sync();
      return;
    }
    const app = { 打开主面板: 'ooPanel', 打开聊天窗口: 'ooSingle', 打开OO群: 'ooGroup', '状态(S)': 'dialup' }[
      text
    ];
    if (app) return launch(app);
    if (text === '退出') quit();
    if (text === '断开(D)') disconnect();
    if (text === '打开音量控制(V)') showVolume();
    if (text === '静音(M)') {
      muted = !muted;
      sync();
    }
  };
  for (const icon of [oo, speaker, net])
    icon.oncontextmenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
      menu(icon);
    };
  speaker.onclick = () => {
    if (!popup.hidden && popup.querySelector('.xp-volume')) hide();
    else showVolume();
  };
  net.onclick = () => launch('dialup');
  document.addEventListener('pointerdown', (e) => {
    if (!popup.contains(e.target) && e.target !== speaker) hide();
  });
  desk.addEventListener(
    'contextmenu',
    (e) => {
      if (popup.contains(e.target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
  sync();
  return {
    sync,
    ooMenu: () => menu(oo),
    /** 退出 OO */
    offline() {
      hide();
      status = modes[0];
      sync();
    },
    /** 回到一场的开头 */
    reset() {
      volume = 100;
      muted = false;
      this.offline();
    },
  };
}
