// 一场戏的外部条件，都由剧本给，引擎不写死：
// clock 几点；chat 一开始的聊天对象；chats 之前聊过什么，发过的图片写 pic: 名字；ahead 聊天记录里多出来、还没发生的（写法同 chats）；group 好友列表的分组名；hide 这一场不出现的人；offline 谁不在线；
// net 有没有网；pages 某个网址打开是什么；files 电脑里有哪些文件（文件夹是对象，文件是文字或 data:image）；notes 备忘录里已有的几条；lock 从锁屏开始；off 从关机开始；
// wifi 无线网叫什么；later 这一场里才会出现的文件（路径: 内容），用「文件变化」放出来；pics 聊天里会发的图片（名字: data:image）；
// videos 聊天里会发的视频（名字: { fps, frames: [data:image], sound: data:audio }）；
// crowd 群标题上写几个人（群编号: 人数），不写就用角色里的 size，再没有就按实际的人数。
const defaults = {
  clock: '2008-11-14T21:43', chat: null, chats: [], ahead: [], group: '我的好友', hide: [], offline: [], net: true, pages: {}, files: null, notes: [], lock: false, off: false, wifi: 'Home-5G', later: {}, pics: {}, videos: {}, crowd: {},
};
export const world = {
  ...defaults,
  scripted: false, // 指针由剧本驱动，真鼠标不算数
  output: false, // 刚输入的命令由剧本给输出
};
let at = 0,
  from = 0;
export function setClock(clock) {
  at = Date.parse(clock + (clock.length === 16 ? ':04Z' : 'Z'));
  from = performance.now();
}
export function setWorld(next = {}) {
  Object.assign(world, defaults, next);
  // 演的时候文件会变，剧本里的那份不能跟着变
  world.files = structuredClone(world.files);
  world.later = { ...world.later };
  world.chats = world.chats.map(({ pic, video, ...said }) => (video ? { ...said, video, image: world.videos[video]?.frames[0] } : pic ? { ...said, image: world.pics[pic] } : said));
  world.pages = Object.fromEntries(Object.entries(world.pages).map(([url, page]) => [url, { ...page, html: clean(page.html) }]));
  setClock(world.clock);
}
export const parts = (path) => path.split(/[\\/]/).map((name) => name.trim()).filter(Boolean);
/** 文件自己变了。给了 text 就在末尾多一行；没给就换成 world.later 里准备好的内容。返回一段段的路径 */
export function changeFile(path, text) {
  const names = parts(path),
    key = names.join('/'),
    ready = Object.keys(world.later).find((one) => parts(one).join('/') === key);
  if (!names.length || (text === undefined && ready === undefined)) throw Error('没有准备这个文件的内容：' + path);
  let dir = (world.files ??= {});
  for (const name of names.slice(0, -1)) dir = dir[name] ??= {};
  const name = names.at(-1);
  if (text !== undefined) dir[name] = (dir[name] ? dir[name].replace(/\n$/, '') + '\n' : '') + text;
  else {
    dir[name] = world.later[ready];
    delete world.later[ready];
  }
  return names;
}
/** 删掉一个文件 */
export function dropFile(names) {
  const dir = names.slice(0, -1).reduce((at, name) => at?.[name], world.files);
  if (dir) delete dir[names.at(-1)];
}
export const now = () =>
  new Date(at + performance.now() - from).toISOString().slice(0, 19).replace('T', ' ');
// 剧本里的网页只当画面用：不带脚本，也不向外请求
function clean(html) {
  const box = document.createElement('template');
  box.innerHTML = html;
  for (const el of box.content.querySelectorAll('*')) {
    if (el.matches('script,iframe,object,embed,link,style,meta,base,video,audio,form')) el.remove();
    for (const { name, value } of [...el.attributes])
      if (/^on/i.test(name) || /^(srcset|action|formaction)$/i.test(name) || (/^(src|href|style)$/i.test(name) && !/^(#|data:image\/)/i.test(value) && !(name === 'style' && !/url\(/i.test(value))))
        el.removeAttribute(name);
  }
  return box.innerHTML;
}
setClock(defaults.clock);
