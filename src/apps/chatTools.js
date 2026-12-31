import { faces, face } from './show.js';

export function attachTools(el, launch, sendImage, sendFile) {
  const input = el.querySelector('textarea');
  const pop = document.createElement('div');
  pop.className = 'oo-pop';
  pop.dataset.part = 'OO 弹出面板';
  pop.hidden = true;
  el.append(pop);
  function hide() {
    pop.hidden = true;
    pop.replaceChildren();
  }
  function insert(name) {
    input.setRangeText('[' + name + ']', input.selectionStart, input.selectionEnd, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
    hide();
  }
  function show(key, html) {
    if (!pop.hidden && pop.dataset.menu === key) {
      hide();
      return false;
    }
    pop.dataset.menu = key;
    pop.innerHTML = html;
    pop.hidden = false;
    return true;
  }
  function openFaces() {
    show(
      'faces',
      faces.map((name, i) => `<button data-face="${i}" title="${name}">${face(i)}</button>`).join(''),
    );
  }
  function picture() {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'image/png,image/jpeg,image/webp,image/gif';
    picker.onchange = () => {
      const file = picker.files[0];
      if (file && /^image\/(png|jpeg|webp|gif)$/.test(file.type)) sendImage(URL.createObjectURL(file));
    };
    picker.click();
  }
  const menu = {
    faces: openFaces,
    'quick-face': () => insert('微笑'),
    picture,
    music: () => launch('player'),
    font: () =>
      show(
        'font',
        '<button data-font="12">小</button><button data-font="15">中</button><button data-font="18">大</button><button data-font="bold"><b>B</b></button>',
      ),
    history: () => {
      if (show('history', '<b>消息记录</b>')) pop.append(el.querySelector('.oo08-chat-log').cloneNode(true));
    },
    娱乐: () => launch('player'),
    应用: () => launch('notepad'),
    工具: () => launch('cmd'),
    聊天: () => input.focus(),
  };
  el.querySelectorAll('.strip-buttons [data-service]').forEach((btn) => {
    const name = btn.dataset.service;
    btn.onclick = () => {
      if (name === '传文件' && sendFile) sendFile();
      else if (name === '传文件' || name === '共享') picture();
      else if (name === '邀请') launch('ooGroup');
      else show(name, '<b>' + name + '</b>　' + name + '服务未连接。');
    };
  });
  el.querySelectorAll('.oo08-tab').forEach((t, i) => {
    t.dataset.action = t.textContent;
    t.title = ['返回输入', '芊芊静听', '记事本', '命令提示符'][i];
  });
  el.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest('button');
      if (btn?.dataset.face != null) insert(faces[btn.dataset.face]);
      if (btn?.dataset.font) {
        if (btn.dataset.font === 'bold')
          input.style.fontWeight = input.style.fontWeight === 'bold' ? 'normal' : 'bold';
        else input.style.fontSize = btn.dataset.font + 'px';
        input.focus();
      }
      const action = e.target.closest('[data-action]')?.dataset.action;
      if (Object.hasOwn(menu, action)) menu[action]();
      else if (action) hide();
    },
    { signal: el.tools.signal },
  );
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!pop.contains(e.target) && !el.contains(e.target.closest('[data-action],.strip-buttons'))) hide();
    },
    { signal: el.tools.signal },
  );
  el.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') hide();
    },
    { signal: el.tools.signal },
  );
}

export function updateLog(el, html, id, launch, sendImage, sendFile) {
  // Preserve the native input, its selection and an active IME composition.
  const old = el.querySelector('.oo08-chat-log');
  if (old && el.dataset.conversation === id) {
    const tmp = document.createElement('template');
    tmp.innerHTML = html;
    const latest = tmp.content.querySelector('.oo08-chat-log');
    if (old.innerHTML !== latest.innerHTML) old.replaceChildren(...latest.childNodes);
    return;
  }
  el.tools?.abort();
  el.tools = new AbortController();
  el.dataset.conversation = id;
  el.innerHTML = html;
  attachTools(el, launch, sendImage, sendFile);
}
