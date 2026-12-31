// 把一个外壳和几个应用拼成一台设备。外壳管窗口或页面怎么开、怎么关，应用管自己里面的事。
// 写法见同目录的 README.md。
import { soundBank } from '../audio.js';
import { changeFile, now, setWorld, world } from '../world.js';
import { createChats } from './chats.js';
import { chosen } from './index.js';

const NEAR = ['look', 'unlook', 'magnify', 'watch', 'log', 'unlog', 'aside', 'ahead'];

export function createDevice({ root, system, shell: makeShell, apps: makers, sounds = {}, project }) {
  let people = project.people;
  const ids = chosen(system.id, project.apps).filter((id) => makers[id]),
    can = (id, act) => (system.apps[id].does ?? []).includes(act);
  /** 剧本里没写明哪个应用时，用第一个会做这件事的。看图、翻记录看的是眼前那个应用；撤回的是这个人最近说的那句 */
  const route = (line, act = line.do) => {
    if (line.in && ids.includes(line.in)) return line.in;
    const able = ids.filter((id) => can(id, act));
    if (able.length > 1 && NEAR.includes(act) && able.includes(shell.front())) return shell.front();
    if (able.length > 1 && act === 'recall') {
      const said = (id) => Math.max(0, ...chats.list(id).flatMap((c) => c.messages.filter((m) => m.who === line.who && !m.note).map((m) => m.id)));
      return able.reduce((best, id) => (said(id) > said(best) ? id : best));
    }
    return able[0];
  };
  const chats = createChats(() => people);
  const bank = soundBank({ ...sounds, ...Object.assign({}, ...ids.map((id) => makers[id].sounds ?? {})) });
  const kit = {
    root,
    system,
    ids,
    chats,
    world,
    now,
    /** 播一个登记过的声音，没有就不出声 */
    sound: bank.play,
    people: () => people.filter((p) => p.id !== 'me' && p.kind !== 'group' && !p.screen && !world.hide.includes(p.id)),
    groups: () => people.filter((p) => p.kind === 'group' && !world.hide.includes(p.id)),
    /** 群里有谁，主角排最前。角色里写了 without 的不算；背景联系人只在背景里的群 */
    members: (id) => { const { without: out = [], extra } = kit.person(id); return [kit.person('me'), ...kit.people().filter((p) => !p.extra === !extra && !out.includes(p.id))]; },
    /** 群标题上写的人数 */
    crowd: (id) => world.crowd[id] ?? kit.person(id).size ?? kit.members(id).length,
    person: (id) => people.find((p) => p.id === id) ?? { id, name: id === 'me' ? '我' : '' },
    /** 顶部或角落的通知：{ app, title, text, open } ，open 是点开以后做什么 */
    banner: (note) => shell.banner?.(note),
    launch(id, args) {
      if (!ids.includes(id)) return;
      shell.raise(id);
      apps[id].open?.(args);
      root.dispatchEvent(new CustomEvent('app-open', { detail: shell.body(id).closest('[data-win]') ?? shell.body(id) }));
    },
    /** 这个应用现在是不是人正看着的那个 */
    front: (id) => shell.front() === id,
    close: (id) => shell.close(id),
    /** 连上或断开网络，应用和状态栏一起变 */
    online(on) {
      world.net = on;
      for (const id of ids) apps[id].enter?.();
      shell.net?.();
    },
    /** 文件多了、少了、变了。names 是一段段的路径 */
    changed(names) {
      for (const id of ids) apps[id].changed?.(names);
      shell.changed?.(names);
    },
  };
  /** 开场以前聊过的。背景联系人（extra）自己带着 chats，每一场都有，按时间和剧本给的排在一起 */
  function before() {
    const start = now(),
      extras = people.filter((p) => p.extra && !world.hide.includes(p.id)).flatMap((p) => (p.chats ?? []).map((m) => ({ who: p.id, ...m, to: p.id })));
    if (!extras.length) return world.chats;
    const at = (m) => m.time ?? start;
    return [...extras.filter((m) => at(m) <= start), ...world.chats].sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
  }
  const shell = makeShell(root, kit);
  const apps = Object.fromEntries(ids.map((id) => [id, makers[id](shell.body(id), { ...kit, id })]));

  async function change(line, hand) {
    kit.changed(changeFile(line.file, line.add));
    await hand.wait(700);
  }
  const chatApp = (line) => route(line, 'say');
  async function perform(line, next, hand) {
    if (line.do !== 'boot' && (shell.phase?.() ?? 'on') !== 'on') throw Error('设备没有开机');
    if (line.do === 'change') return change(line, hand);
    if (line.do === 'open' && line.app !== 'chat') {
      if (!ids.includes(line.app)) throw Error('这个项目没有选用这个应用');
      await shell.show(line.app, hand);
      return hand.wait(300);
    }
    if (line.do === 'close') return shell.leave(line.app, hand);
    if (shell.acts?.[line.do]) return shell.acts[line.do](line, next, hand);
    // 正看着的应用手边就有，不用切去别处
    const near = apps[shell.front()]?.near?.(line);
    if (near) return near(line, next, hand);
    const id = line.do === 'open' ? chatApp(line) : route(line),
      act = apps[id]?.acts[line.do === 'open' ? 'chat' : line.do];
    if (!act) throw Error('现在选用的应用里，没有会做这件事的');
    if (!apps[id].outside?.includes(line.do)) await shell.show(id, hand);
    return act(line, next, hand);
  }
  const outside = (line) =>
    line.do === 'change' || shell.outside?.includes(line.do) || (apps[route(line)]?.outside?.includes(line.do) && !shell.acts?.[line.do]);
  return {
    kit,
    apps: ids,
    perform,
    /** 不用手的事：来消息、来电。场控直接调它 */
    cue(line) {
      if (!outside(line)) throw Error('这件事要用手做');
      const still = { wait: async () => {} };
      if (line.do === 'change') return change(line, still);
      return shell.acts?.[line.do] ? shell.acts[line.do](line, undefined, still) : apps[route(line)].acts[line.do](line, undefined, still);
    },
    /** 这一句落在画面哪里：悬停剧本时点亮它 */
    spot(line) {
      const id = line.do === 'open' ? (line.app === 'chat' ? chatApp(line) : line.app) : route(line);
      return shell.spot?.(line) ?? (id && (line.do !== 'open' || line.app === 'chat') && shell.front() === id ? apps[id]?.spot?.(line) : null) ?? (id ? shell.icon(id) : null);
    },
    /** 特写对着哪个元素：clock 是屏幕上的时间，别的由正开着的应用说 */
    aim: (on) => (on === 'clock' ? shell.clock?.() : apps[shell.front()]?.spot?.({ do: 'zoom', on })),
    reset({ open = [], world: next = {} }) {
      setWorld(next);
      chats.reset(ids.find((id) => can(id, 'say')), before(), world.ahead);
      shell.reset();
      for (const id of ids) apps[id].reset?.();
      for (const id of open) if (ids.includes(id)) kit.launch(id);
    },
    enter({ world: next = {} }) {
      setWorld(next);
      for (const id of ids) apps[id].enter?.();
      shell.enter?.();
    },
    cast(next) {
      people = next;
      for (const id of ids) apps[id].cast?.();
    },
    size: (w, h) => shell.size?.(w, h),
    launch: kit.launch,
    phase: () => shell.phase?.() ?? 'on',
    power: () => shell.power?.(),
    icon: (id) => new URL(`../../${system.apps[id].icon}`, import.meta.url).href,
    describe: () => ({
      clock: now().slice(0, 16),
      ...shell.describe(),
      apps: Object.fromEntries(ids.filter((id) => shell.isOpen(id)).map((id) => [system.apps[id].name, apps[id].describe?.()])),
    }),
  };
}
