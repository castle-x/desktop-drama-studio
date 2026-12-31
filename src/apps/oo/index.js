// 水果电脑上的 OO，2026 年的样子。聊天、发图、收文件、翻记录和卫星是同一套（../weixing/），这里只写不一样的：侧栏、工具栏、群成员、提示音。
import { chatApp, tool } from '../weixing/index.js';
import { icon } from '../weixing/icons.js';
import { escape, face, hash } from '../weixing/rows.js';

const oo = chatApp({
  name: 'OO',
  look: 'wx-oo',
  sound: 'ooMessage',
  moments: 'OO 空间',
  number: (id) => String(100000000 + (hash('oo' + id) % 2900000000)),
  nav: `<button title="频道">${icon('guild')}</button>
    <button title="OO 空间">${icon('star')}</button>
    <button title="收藏">${icon('fav')}</button>
    <button class="wx-low" title="文件">${icon('file')}</button>`,
  top: `<div class="wx-top">${tool('call', '语音通话')}${tool('video', '视频通话')}${tool('screen', '屏幕共享')}${tool('invite', '邀请加群')}${tool('more', '更多')}</div>`,
  tools: `${tool('emoji', '表情')}${tool('shot', '截图')}${tool('file', '发送文件')}${tool('picture', '发送图片')}${tool('mic', '语音消息')}<span></span>${tool('history', '聊天记录', 'log')}`,
  foot: '<button class="wx-send" data-part="发送按钮" data-go="send">发送</button>',
  roster: (kit, id) => [
    `<h4>群成员 ${kit.crowd(id)}</h4>`,
    ...kit.members(id).map((p) => `<div class="wx-member" data-part="群成员 ${escape(p.name)}">${face(kit, p.id, 24)}<span>${escape(p.name)}</span></div>`),
  ],
});
oo.sounds = { ooMessage: new URL('../../../assets/sfx-audition/qq/qq_msg_didi.wav', import.meta.url).href };
export default oo;
