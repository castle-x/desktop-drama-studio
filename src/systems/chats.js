// 聊天记录：会聊天的应用共用。一段对话用「应用 + 对方编号」来找，对方可以是人，也可以是群。
import { now } from '../world.js';

export function createChats(people) {
  const all = new Map(),
    ears = new Set();
  const key = (app, id) => app + '/' + id;
  const tell = (app, id) => ears.forEach((ear) => ear(app, id));
  /** @returns {{app:string,id:string,messages:object[],unread:number,last:number}} */
  function get(app, id) {
    const at = key(app, id);
    if (!all.has(at)) all.set(at, { app, id, messages: [], ahead: [], unread: 0, last: 0 });
    return all.get(at);
  }
  let count = 0;
  /** message: { who, text } 是一句话；{ note } 是中间的灰字；{ image } 是图片，再带 { video } 就是视频，image 是封面；{ file } 是文件，got 是收到了多少，1 或没有就是收完了。who 是 'me' 就是主角发的 */
  function add(app, id, message, read) {
    const chat = get(app, id),
      told = chat.ahead.findIndex((m) => m.who === message.who && m.text === message.text);
    // 记录里早就有的那一条，这时真的发生了
    if (told >= 0) chat.ahead.splice(told, 1);
    chat.messages.push({ id: ++count, time: now(), ...message });
    chat.last = count;
    if (!read && message.who !== 'me') chat.unread++;
    tell(app, id);
    return chat;
  }
  return {
    get,
    add,
    /** 一个应用里的对话，最近的在前 */
    list: (app) => [...all.values()].filter((c) => c.app === app && c.messages.length).sort((a, b) => b.last - a.last),
    unread: (app) => [...all.values()].reduce((sum, c) => sum + (c.app === app ? c.unread : 0), 0),
    read(app, id) {
      const chat = get(app, id);
      if (!chat.unread) return;
      chat.unread = 0;
      tell(app, id);
    },
    /** 记录里多出一条还没发生的：聊天里看不到，翻聊天记录才看得到。time 只写 22:52 就算今天 */
    foretell(app, id, { time, ...message }) {
      get(app, id).ahead.push({ id: 'a' + ++count, ...message, time: time.length > 5 ? time : `${now().slice(0, 10)} ${time.padStart(5, '0')}:00` });
      tell(app, id);
    },
    /** 翻聊天记录看到的：说过的话，加上多出来的那些，按时间排 */
    record(app, id) {
      const { messages, ahead } = get(app, id),
        at = (m) => Date.parse(m.time.replace(' ', 'T'));
      return [...messages.filter((m) => !m.note), ...ahead].sort((a, b) => at(a) - at(b));
    },
    /** 撤回某人最近的一句 */
    recall(app, id, who) {
      const chat = get(app, id),
        said = chat.messages.findLast((m) => m.who === who && !m.note);
      if (!said) return;
      const name = who === 'me' ? '你' : `"${people().find((p) => p.id === who)?.name ?? ''}"`;
      Object.assign(said, { text: undefined, image: undefined, video: undefined, file: undefined, note: `${name}撤回了一条消息` });
      tell(app, id);
    },
    on(ear) {
      ears.add(ear);
    },
    /** 回到一场的开头。before 是剧本给的旧记录：[{ in, to, who, text, time }]；ahead 是记录里多出来、还没发生的，写法一样 */
    reset(app, before = [], ahead = []) {
      all.clear();
      count = 0;
      for (const { in: at = app, to, ...message } of before) add(at, to ?? message.who, message, true);
      for (const { in: at = app, to, ...message } of ahead) this.foretell(at, to ?? message.who, message);
      ears.forEach((ear) => ear());
    },
  };
}
