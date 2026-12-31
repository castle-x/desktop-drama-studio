// OO2008：主面板、单聊、群聊、上线提醒。人和消息都由外面传进来。
import { toolbar } from './ooToolbar.js';
import { escape, message } from './show.js';

const asset = (name) => new URL(`../../assets/qq2008/${name}.png`, import.meta.url).href;
export const ooAssets = {
  desktopIcon: asset('qq-desktop-icon'),
  avatarMe: asset('avatar-visor'),
  avatarGroup: asset('avatar-penguin'),
};
const faces = ['avatar-shades', 'avatar-penguin', 'avatar-off-girl', 'avatar-off-guy'];
/** 没有头像的人按编号固定地分一个，每次打开都一样 */
export function defaultAvatar(id) {
  const n = [...id].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) % 99991, 7) % faces.length;
  return { avatar: asset(faces[n]), female: faces[n].endsWith('girl') };
}

const showCard = ({ show, female, name }) =>
  `<img class="oo08-show-img" ${show ? 'data-own' : ''} src="${escape(show || asset(female ? 'qqshow-female' : 'qqshow-male'))}" alt="${escape(name)}的免费 OO 秀" draggable="false">`;

const winCtrls = `
    <div class="oo08-win-ctrls">
      <div class="oo08-ctrl min" data-action="min" title="最小化"><span></span></div>
      <div class="oo08-ctrl max" data-action="max" title="最大化"><span></span></div>
      <div class="oo08-ctrl close" data-action="close" title="关闭">×</div>
    </div>
  `;

/** 登录窗口。number 是记住的号码，角色资料里没写就用这个 10 位的；dots 有数字就是正在登录 */
export function renderOOLogin({ avatar, number, dots }) {
  const busy = dots !== undefined;
  return `
    <div class="oo08-titlebar" data-drag-handle="1">
      <div class="oo08-title-left"><img src="${ooAssets.desktopIcon}" width="14" height="14" alt=""><span>OO2008</span></div>
      <div class="oo08-win-ctrls">
        <div class="oo08-ctrl min" data-action="min" title="最小化"><span></span></div>
        <div class="oo08-ctrl close" data-action="close" title="关闭">×</div>
      </div>
    </div>
    <div class="oo08-login-banner"><img src="${ooAssets.desktopIcon}" width="48" height="48" alt=""><b>OO</b><span>2008</span></div>
    ${
      busy
        ? `<div class="oo08-login-wait"><img src="${escape(avatar)}" alt=""><p>正在登录${'.'.repeat(1 + (dots % 3))}</p><button type="button" class="oo08-btn" data-action="close">取消</button></div>`
        : `<div class="oo08-login-form">
      <label><span>OO号码：</span><input value="${escape(number || '9920081231')}" spellcheck="false" aria-label="OO号码"><a>申请号码</a></label>
      <label><span>OO密码：</span><input class="secret" autocomplete="off" spellcheck="false" aria-label="OO密码"><a>忘记密码？</a></label>
      <div class="oo08-login-more"><span>状态：<i>✓</i> 在线 ▾</span><span><b class="xp-chk">✓</b>记住号码</span><span><b class="xp-chk"></b>自动登录</span></div>
    </div>
    <div class="oo08-login-foot"><button type="button" class="oo08-btn">设置</button><button type="button" class="oo08-btn send" data-action="sign-in">登录</button></div>`
    }`;
}

export function renderOOMainPanel({ nickname, avatar, sig, group, contacts }) {
  const online = contacts.filter((c) => !c.offline).length;
  return `
    <div class="oo08-titlebar" data-drag-handle="1">
      <div class="oo08-title-left"><span>OO2008 - ${escape(nickname)}</span></div>
      ${winCtrls}
    </div>
    <div class="oo08-panel-profile">
      <div class="oo08-my-ava-frame">
        <img src="${escape(avatar)}" class="oo08-my-ava"/>
      </div>
      <div class="oo08-my-meta">
        <div class="oo08-my-name">
          <span class="oo08-online-dot">✓</span>
          <span class="oo08-status-caret">▾</span>
          <b>${escape(nickname)}</b>
          <span class="oo08-online-label">[在线]</span>
        </div>
        ${sig ? `<div class="oo08-my-sig">${escape(sig)}</div>` : ''}
        <div class="oo08-my-stats">
          <span class="oo08-stat-star">★</span> <span>25</span>
          <span class="oo08-stat-mail">✉</span> <span>5</span>
        </div>
      </div>
      <img src="${asset('sun-weather')}" class="oo08-sun"/>
    </div>
    <div class="oo08-search-wrap">
      <div class="oo08-search-box">
        <input class="search" placeholder="搜索我的好友...">
        <span class="oo08-search-icon">⌕</span>
      </div>
    </div>
    <div class="oo08-panel-body">
      <div class="oo08-sidebar">
        <img src="${asset('sidebar-tabs')}" class="oo08-sidebar-img"/>
      </div>
      <div class="oo08-list-col">
        <div class="oo08-list-header">OO 好友</div>
        <div class="oo08-list-inner">
          <div class="oo08-list-scroll interactive">
            <div class="oo08-group-head">
              <span class="oo08-green-tri">▾</span>
              <span>${escape(group)} (${online}/${contacts.length})</span>
            </div>
            ${contacts
              .map(
                (c) => `
              <div class="oo08-contact ${c.selected ? 'selected' : ''}" data-contact-id="${escape(c.id)}">
                <img src="${escape(c.avatar)}" class="oo08-contact-ava ${c.offline ? 'offline' : ''}"/>
                <div class="oo08-contact-info">
                  <div class="oo08-contact-name ${c.offline ? 'offline' : ''}">${escape(c.name)}</div>
                  ${c.sig ? `<div class="oo08-contact-sig">(${escape(c.sig)})</div>` : ''}
                </div>
              </div>`,
              )
              .join('')}
          </div>
        </div>
        <div class="oo08-drawer-tabs">
          <div class="oo08-drawer-btn" data-action="drawer-contacts">通讯录</div>
          <div class="oo08-drawer-btn" data-action="open-group">OO群/社区</div>
          <div class="oo08-drawer-btn" data-action="drawer-recent">最近联系人</div>
        </div>
      </div>
    </div>
    <div class="oo08-panel-services">
      <img src="${asset('panel-footer-icons')}" height="18" style="display:block;image-rendering:pixelated"/>
    </div>
    <div class="oo08-panel-footer">
      <img src="${asset('panel-penguin-btn')}" height="24" style="display:block;image-rendering:pixelated;cursor:pointer" data-action="oo-menu" title="OO主菜单"/>
      <img src="${asset('panel-find-btn')}" height="19" style="display:block;image-rendering:pixelated;cursor:pointer" data-action="find" title="查找好友"/>
    </div>
  `;
}

const line = (m) =>
  m.note !== undefined
    ? `<div class="oo08-sys-line">${message(m.note)}${m.folder ? ' <a data-action="open-folder">打开所在文件夹</a>' : ''}</div>`
    : `
      <div class="oo08-msg">
        <div class="oo08-msg-head ${m.self ? 'self' : 'other'}">${escape(m.sender)}  ${m.time}</div>
        <div class="oo08-msg-body" style="font-size:${m.size || 12}px;font-weight:${m.bold ? 'bold' : 'normal'}">${m.image ? `<img src="${escape(m.image)}" style="max-width:180px;max-height:120px">` : message(m.text ?? '')}</div>
      </div>`;

/** 单聊和群聊是同一个框架，右边一栏不一样 */
function chatWindow({ kind, title, avatar, strip, messages, extra = '', placeholder, side }) {
  return `
    <div class="oo08-titlebar" data-drag-handle="1">
      <div class="oo08-title-left">
        <img src="${ooAssets.desktopIcon}" width="15" height="15" style="image-rendering:pixelated"/>
        <span>${escape(title)}</span>
      </div>
      ${winCtrls}
    </div>
    <div class="oo08-tabs">
      <div class="oo08-tab active">聊天</div>
      <div class="oo08-tab">娱乐</div>
      <div class="oo08-tab">应用</div>
      <div class="oo08-tab">工具</div>
    </div>
    <div class="oo08-action-bar">
      ${toolbar(kind)}
    </div>
    <div class="oo08-chat-main">
      <div class="oo08-chat-left">
        <div class="oo08-partner-strip">
          <img src="${escape(avatar)}" class="oo08-strip-ava"/>
          <span class="oo08-strip-text">${escape(strip)}</span>
        </div>
        <div class="oo08-chat-log-wrap">
          <div class="oo08-chat-log interactive">${messages.map(line).join('')}</div>
        </div>
        <div class="oo08-format-bar">
          <div style="display:flex;align-items:center;gap:6px">${toolbar('format')}${extra}</div>
          <span class="oo08-history-link" data-action="history">聊天记录</span>
        </div>
        <div class="oo08-input-box interactive">
          <textarea class="oo08-real-input" data-role="chat-input" placeholder="${placeholder}"></textarea>
        </div>
        <div class="oo08-chat-footer">
          <span class="oo08-footer-tip">查看聊天记录请点击工具条右侧按钮</span>
          <div style="display:flex;gap:6px">
            <div class="oo08-btn" data-action="close">关闭(C)</div>
            <div class="oo08-btn send" data-action="send">发送(S)</div>
          </div>
        </div>
      </div>
      ${side}
    </div>
  `;
}

/** 正在传的文件，摆在右边一栏最上面。out 是发给对方的 */
const transferCard = ({ name, size, got, out }) => `
        <div class="oo08-show-head">▾ 传送文件</div>
        <div class="oo08-file-card">
          <div class="oo08-file-name">${escape(name)}</div>
          <div class="oo08-file-size">${got === undefined ? escape(size) + (out ? ' 等待对方接收' : '') : `${out ? '已发送' : '已接收'} ${Math.round(got * 100)}%`}</div>
          <div class="oo08-file-bar"><i style="width:${Math.round((got ?? 0) * 100)}%"></i></div>
          ${got === undefined && !out ? '<div class="oo08-file-acts"><a data-action="file-take">接收</a><a data-action="file-refuse">拒绝</a></div>' : ''}
        </div>`;
/** 单聊右边一栏：传着文件时在最上面，下面是两个人的 OO 秀 */
export const renderOOSide = ({ partner, me, transfer }) => `${transfer ? transferCard(transfer) : ''}
        <div class="oo08-show-head">▾ 对方形象</div>
        <div class="oo08-show-card">
          ${showCard(partner)}
        </div>
        <div class="oo08-show-head">▾ 我的形象</div>
        <div class="oo08-show-card mine">
          ${showCard(me)}
        </div>`;

export const renderOOSingleChat = ({ partner, me, messages, transfer }) =>
  chatWindow({
    kind: 'single',
    title: `与 ${partner.name} 聊天中`,
    avatar: partner.avatar,
    strip: `${partner.name}${partner.oo ? ` [${partner.oo}]` : ''}: ${partner.sig || '这家伙很懒，什么也没留下'}`,
    messages,
    extra:
      '<button type="button" class="oo08-mini-tool" data-action="shake" title="发送窗口抖动">抖动</button>',
    placeholder: '输入消息，按 Enter 发送...',
    side: `<div class="oo08-chat-right">${renderOOSide({ partner, me, transfer })}</div>`,
  });

export const renderOOGroupChat = ({ group, members, messages }) =>
  chatWindow({
    kind: 'group',
    title: `${group.name} - 群`,
    avatar: group.avatar,
    strip: group.name,
    messages,
    placeholder: '在群里发言，按 Enter 发送...',
    side: `<div class="oo08-chat-right" style="width:126px">
        <div class="oo08-show-head">▾ 群公告</div>
        <div class="oo08-ann-box">${escape(group.sig)}</div>
        <div class="oo08-show-head">▾ 群成员 (${members.filter((m) => !m.offline).length}/${members.length})</div>
        <div class="oo08-members-wrap">
          <div class="oo08-members-box interactive">${members
            .map(
              (m) => `
            <div class="oo08-member-row ${m.offline ? 'offline' : ''}">
              <img src="${escape(m.avatar)}" width="16" height="16" class="oo08-mem-ava"/>
              <span>${escape(m.name)}</span>
            </div>`,
            )
            .join('')}</div>
        </div>
      </div>`,
  });

/** 好友申请：和上线提醒同一个位置、同一种窗口，要点「同意」或「拒绝」才收起 */
export function renderOORequestPopup({ name, avatar }, text) {
  return `
    <div class="oo08-popup-head">
      <div class="oo08-title-left">
        <img src="${ooAssets.desktopIcon}" width="14" height="14" style="image-rendering:pixelated"/>
        <span>好友申请</span>
      </div>
      <span class="oo08-popup-close">×</span>
    </div>
    <div class="oo08-popup-body oo08-request">
      <img src="${escape(avatar)}" class="oo08-popup-ava"/>
      <div class="oo08-popup-text">
        <div class="oo08-popup-title"><b>${escape(name)}</b></div>
        <div class="oo08-popup-sig">请求加您为好友</div>
        ${text ? `<div class="oo08-request-note">${escape(text)}</div>` : ''}
      </div>
    </div>
    <div class="oo08-request-foot"><button type="button" class="oo08-btn send" data-answer="yes">同意</button><button type="button" class="oo08-btn" data-answer="no">拒绝</button></div>
  `;
}

export function renderOOOnlinePopup({ name, avatar, sig }) {
  return `
    <div class="oo08-popup-head">
      <div class="oo08-title-left">
        <img src="${ooAssets.desktopIcon}" width="14" height="14" style="image-rendering:pixelated"/>
        <span>好友上线提醒</span>
      </div>
      <span class="oo08-popup-close">×</span>
    </div>
    <div class="oo08-popup-body">
      <img src="${escape(avatar)}" class="oo08-popup-ava"/>
      <div class="oo08-popup-text">
        <div class="oo08-popup-title"><b>${escape(name)}</b> 上线了</div>
        <div class="oo08-popup-sig">${escape(sig || '上线了，来聊聊吧')}</div>
      </div>
    </div>
  `;
}
