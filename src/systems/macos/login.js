// 登录画面：开机以后先到这里，输入密码才进桌面。密码随便填，不检查。
import { esc, glyph, make } from './ui.js';
import { clockText } from './menubar.js';

export function createLogin(mac, kit) {
  const el = make(`<div class="mac-login" data-part="登录画面" hidden><header><span></span><b></b></header>
    <form><i class="mac-login-face"></i><strong></strong><label><input class="secret" placeholder="输入密码" aria-label="密码" autocomplete="off" spellcheck="false"><button aria-label="登录">${glyph('forward', 13, 2.4)}</button></label></form></div>`);
  mac.append(el);
  const $ = (selector) => el.querySelector(selector),
    input = $('input');
  function show() {
    const me = kit.person('me'),
      [date, week, time] = clockText(kit.now()).split(' ');
    for (const move of el.getAnimations()) move.cancel();
    $('header span').textContent = date + ' ' + week;
    $('header b').textContent = time;
    $('strong').textContent = me.name;
    $('.mac-login-face').innerHTML = me.avatar ? `<img src="${esc(me.avatar)}" alt="">` : esc([...me.name].at(-1) ?? '');
    input.value = '';
    el.hidden = false;
    mac.classList.add('mac-locked');
  }
  function hide() {
    input.blur();
    el.hidden = true;
    mac.classList.remove('mac-locked');
  }
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input.value) return;
    input.blur();
    mac.classList.remove('mac-locked');
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = hide;
  });
  return {
    show,
    hide,
    shown: () => !el.hidden,
    async enter(hand) {
      await hand.wait(450);
      await hand.click(input);
      await hand.type(input, '000000', 1.1);
      await hand.wait(260);
      hand.enter(input);
      $('form').requestSubmit();
      while (!el.hidden) await hand.wait(40);
      await hand.wait(350);
    },
  };
}
