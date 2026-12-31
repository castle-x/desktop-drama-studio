// 给 AI 用的接口（MCP，走标准输入输出；网址方式由 serve.py 转到这里）。读写剧本直接找本地服务；
// 演和录由打开着的工作台页面来做，人能看见，也能随时接管。
import { createInterface } from 'node:readline';
import { grammar } from './src/actions.js';
import { agents, connectPrompt } from './src/connect.js';
import { effectOf, effects, VOLUME } from './src/effects.js';
import { motionPlan, retime, retimeEffects } from './src/motion.js';
import { chosen, systems } from './src/systems/index.js';
import { clip } from './clip.mjs';

let base = process.env.STUDIO_URL ?? 'http://127.0.0.1:4188';
async function call(path, body) {
  let answer;
  try {
    answer = await fetch(`${base}/api/${path}`, body === undefined ? undefined : { method: 'POST', headers: { 'X-XP-Studio': '1' }, body: JSON.stringify(body) });
  } catch {
    throw Error(`工作台没有启动。先在工程目录运行 python3 serve.py，再用浏览器打开 ${base}/`);
  }
  if (path === 'still' && answer.ok) return Buffer.from(await answer.arrayBuffer()).toString('base64');
  const data = await answer.json().catch(() => ({ error: answer.status === 404 ? '没有找到' : '本地服务版本太旧，重启 serve.py' }));
  if (!answer.ok) throw Error(answer.status === 409 ? '别处刚改过，重新读一遍再写' : data.error);
  return data;
}
async function desk(op, args = {}, timeout = 60) {
  const reply = await call('ask', { op, args, timeout });
  if (reply.error) throw Error(reply.error);
  return reply.ok;
}
const uid = (letter) => letter + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const pick = (list, want, what) => {
  const found = list.find((x) => x.id === want) ?? list.find((x) => x.name === want) ?? list[Number(want) - 1];
  if (!found) throw Error(`没有${what} ${want}`);
  return found;
};
// 项目、集、场都能用序号、编号或名字来指
async function find({ project, episode, scene }) {
  const { projects } = await call('projects'), p = project === undefined && projects.length === 1 ? projects[0] : pick(projects, project, '项目');
  const e = episode === undefined ? null : pick(p.episodes, episode, '分集'), s = scene === undefined ? null : pick(e.scenes, scene, '场');
  return { p, e, s, words: grammar({ system: p.system, apps: p.apps, people: p.characters }) };
}
const saveEpisode = (p, e, patch = {}) => {
  const { name, about, scenes } = { ...e, ...patch };
  return call(`episodes/${p.id}/${e.id}`, { base: e.rev ?? 0, episode: { name, about, scenes: scenes.map(({ takes, ...s }) => s) } });
};
const saveProject = (p, patch) => {
  const { name, year, system, ratio, apps, story, rules, characters, episodes } = { ...p, ...patch };
  return call('projects/' + p.id, { base: p.rev ?? 0, project: { name, year, system, ratio, apps, story, rules, characters, episodes: episodes.map((e) => e.id) } });
};
function parse(words, texts) {
  const lines = [];
  for (const text of texts) lines.push({ id: uid('l'), ...words.read(text, lines) });
  return lines;
}
const whole = (words, scenes) => scenes.map((s, i) => ({
  number: i + 1, id: s.id, name: s.name, clock: s.world?.clock, open: s.open, about_seconds: Math.round(words.total(s)),
  lines: s.lines.map((l) => ({ id: l.id, text: words.write(l), ...(words.missing(l) && { cannot_play: l.do === 'free' ? '还没有这个动作，播放时跳过' : '没有选用会做这件事的应用，播放时跳过' }) })),
  takes: s.takes.map((t) => ({ id: t.id, by: t.by, at: t.at, seconds: +(t.frames / 30).toFixed(1), state: t.state, used: t.id === s.pick })),
}));
const howto = (words) => ({
  system: words.system.version,
  apps: words.apps.map(words.appName),
  people: words.others.map((p) => p.name),
  groups: words.groups.map((p) => p.name),
  writing: words.actions.map((a) => a.do === 'sfx' ? `音效：音效 嗡（可用：${effects.map((e) => e.name).join('、')}；后面可加音量 轻、中、响 或 30%，默认中。照剧本录制时带进剪辑，不占时间）` : `${a.label}：${a.fill.trim()}${/[：>\s]$/.test(a.fill) || ['browse'].includes(a.do) ? '…' : ''}`),
  note: '一行一句。认不出的写法原样留在剧本里，标成「演不了」，播放时跳过。用户只看不演，能写成动作的都写成动作，写不成的告诉用户缺什么。',
});
const when = (text) => {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(text)) throw Error('时间写成 2026-05-12T21:58 这样');
  return text;
};

const str = (description) => ({ type: 'string', description }), many = (description) => ({ type: 'array', items: { type: 'string' }, description });
const which = (what) => ({ type: ['string', 'integer'], description: `${what}：编号、名字或第几个（从 1 数）` });
const P = { project: which('项目') }, E = { ...P, episode: which('分集') }, S = { ...E, scene: which('场') };
const tools = {
  list_projects: ['列出所有项目：年份、用的系统、分集', {}, [], async () => (await call('projects')).projects.map((p, i) => ({ number: i + 1, id: p.id, name: p.name, year: p.year, system: systems[p.system].version, episodes: p.episodes.map((e) => e.name), open_notes: p.notes.filter((n) => !n.done).length }))],
  list_systems: ['新建项目时能选的系统，和各自有哪些应用', {}, [], async () => Object.values(systems).map((s) => ({ id: s.id, name: s.name, version: s.version, years: s.years, ratios: s.sizes.map((z) => z.name), apps: Object.entries(s.apps).map(([id, a]) => ({ id, name: a.name, version: a.version, always: a.always })) }))],
  create_project: ['新建项目。先用 list_systems 看有哪些系统和应用', { name: str('项目名称'), year: { type: 'integer', description: '故事发生在哪一年' }, system: { type: 'string', enum: Object.keys(systems) }, apps: many('用哪些应用（编号），不填就全选'), ratio: str('画面比例，不填就用这个系统的第一种：电脑 4:3，手机 9:16') }, ['name', 'year', 'system'], async ({ name, year, system, apps, ratio }) => {
    const unknown = apps?.filter((a) => !systems[system].apps[a]);
    if (unknown?.length) throw Error('这个系统里没有：' + unknown.join('、'));
    if (ratio && !systems[system].sizes.some((s) => s.name === ratio)) throw Error('这个系统没有这个比例，可以选：' + systems[system].sizes.map((s) => s.name).join('、'));
    const p = { id: uid('p'), rev: 0, name, year, system, ratio, apps: chosen(system, apps), story: '', rules: '', characters: [{ id: 'me', name: '主角', line: '' }], episodes: [] };
    await saveProject(p, {});
    return { id: p.id, ...howto(grammar({ system, apps: p.apps, people: p.characters })) };
  }],
  read_outline: ['读大纲：故事、设定、角色、每集讲什么，和这个项目的剧本写法。写东西之前先读', P, ['project'], async (a) => {
    const { p, words } = await find(a);
    return { id: p.id, name: p.name, year: p.year, story: p.story, rules: p.rules, characters: p.characters.map(({ avatar, show, chats, ...c }) => c), episodes: p.episodes.map((e, i) => ({ number: i + 1, id: e.id, name: e.name, about: e.about, scenes: e.scenes.map((s) => s.name + (s.pick ? '（已拍）' : '')) })), how_to_write: howto(words) };
  }],
  write_outline: ['改大纲，只传要改的部分。角色按编号或名字对上就改，对不上就添加', { ...P, story: str('这部讲什么'), rules: str('这个世界里什么能发生，什么不能'), characters: { type: 'array', items: { type: 'object', properties: { id: str('改已有的角色时填；主角是 me'), name: str('名字'), line: str('这个人是谁、怎么说话'), say: str('签名'), kind: { type: 'string', enum: ['person', 'group', 'screen'], description: '人、群聊、命令行里的程序' }, without: { type: 'array', items: { type: 'string' }, description: '群聊里不在群的人，填编号。不填就是所有人都在' }, extra: { type: 'boolean', description: '背景联系人：只把通讯录和会话列表填满，不进角色页和人名菜单。背景里的群只有背景里的人' }, chats: { type: 'array', items: { type: 'object' }, description: '背景联系人和主角之前聊过的，每一场都带着：[{ who, text, time }]，who 不填就是这个人，time 写全日期如 2026-05-12 21:58:00，要早于开场才看得到' } }, required: ['name'] } } }, ['project'], async (a) => {
    const { p } = await find(a), people = [...p.characters];
    for (const { id, kind, ...next } of a.characters ?? []) {
      const at = people.findIndex((c) => c.id === id || (!id && c.name === next.name));
      if (at >= 0) people[at] = { ...people[at], ...next };
      else people.push({ id: uid('c'), ...next, ...(kind === 'group' && { kind }), ...(kind === 'screen' && { screen: true }) });
    }
    await saveProject(p, { story: a.story ?? p.story, rules: a.rules ?? p.rules, characters: people });
    return { characters: people.map((c) => ({ id: c.id, name: c.name })) };
  }],
  write_episode: ['新建一集，或改一集的名字和梗概。episode 不填就在末尾新建', { ...E, name: str('分集名'), about: str('这一集讲什么，一两句') }, ['project'], async (a) => {
    const { p, e } = await find(a);
    if (e) { await saveEpisode(p, e, { name: a.name ?? e.name, about: a.about ?? e.about }); return { id: e.id }; }
    const made = { id: uid('e'), name: a.name ?? '未命名', about: a.about ?? '', rev: 0, scenes: [] };
    await saveEpisode(p, made);
    await saveProject(p, { episodes: [...p.episodes, made] });
    return { id: made.id, number: p.episodes.length + 1 };
  }],
  read_script: ['读一集的剧本和已有录制', E, ['project', 'episode'], async (a) => { const { e, words } = await find(a); return { id: e.id, name: e.name, about: e.about, scenes: whole(words, e.scenes) }; }],
  write_scene: ['改写一场的剧本，整场替换。scene 不填就在末尾加一场。写法见 read_outline 的 how_to_write', { ...S, name: str('场名'), clock: str('这一场屏幕上的时间，如 2026-05-12T21:58'), open: many('开场时已经打开的应用（名字）'), lines: many('一行一句'), world: { type: 'object', description: '这一场的外部条件，会并进原来的：chats 之前的聊天记录 [{ to, who, text, time }]；ahead 聊天记录里多出来、还没发生的（写法同 chats）；files 电脑里的文件（文件夹是对象，文件是文字）；pages 网址打开是什么 { "a.com": { title, html } }；notes 备忘录里已有的几条；net 有没有网，默认有。现在的电脑和手机开机就自己连上，只有剧情要断网时才写 false、才演「连接网络」；wifi 无线网叫什么；lock 从锁屏开始；off 从关机开始，剧本第一句写「开机」；later 这一场里才冒出来的文件 { "桌面/a.txt": 内容 }，用「文件变化 桌面/a.txt」放出来；pics 聊天里会发的图片 { 名字: data:image }；videos 聊天里会发的视频、影片文件放出来的画面，用 add_video 加；works 抖加创作者中心里以前的作品，新的在前 [{ title, time, long 秒数, cover: pics 里的名字, plays, likes, comments, shares }]；crowd 群标题上写几个人 { 群编号: 人数 }；hide 不出现的角色编号；offline 不在线的角色编号' } }, ['project', 'episode', 'lines'], async (a) => {
    const { p, e, s, words } = await find(a), lines = parse(words, a.lines), last = e.scenes.at(-1);
    const old = s ?? { id: uid('s'), takes: [], open: last?.open ?? words.system.open.filter((id) => words.apps.includes(id)), world: { clock: last?.world?.clock ?? `${p.year}-07-18T20:00` } };
    const open = a.open?.map((name) => words.read('打开 ' + name)).map((l, i) => { if (l.do !== 'open' || !words.apps.includes(l.app)) throw Error('没有选用这个应用：' + a.open[i]); return l.app; });
    const next = { ...old, name: a.name ?? old.name ?? '未命名', lines, ...(open && { open }), world: { ...old.world, ...a.world, ...(a.clock && { clock: when(a.clock) }) } };
    await saveEpisode(p, e, { scenes: s ? e.scenes.map((x) => (x === s ? next : x)) : [...e.scenes, next] });
    return { ...whole(words, [next])[0], number: (s ? e.scenes.indexOf(s) : e.scenes.length) + 1, cannot_play: lines.filter(words.missing).map(words.write) };
  }],
  add_video: ['给一场准备一段聊天里会发的视频，剧本里写「某某发视频 名字」「看视频」。名字和电脑里的影片文件一样（写不写 .mp4 都行）时，「打开文件 下载/名字.mp4」放的就是它。file 是这台电脑上的视频文件，最长 8 秒', { ...S, name: str('在剧本里叫什么，不能有空格'), file: str('视频文件的完整路径'), from: { type: 'number', description: '从第几秒开始，默认 0' }, seconds: { type: 'number', description: '要多长，默认 4 秒' }, sound: str('另外配的声音文件，不填就用视频自己的声音'), long: { type: 'number', description: '这部影片在播放条上写几秒，默认是准备的长度。写得更长时，放完准备的画面就停在最后一帧，时间接着走' }, size: str('影片文件写多大，如 236 MB') }, ['project', 'episode', 'scene', 'name', 'file'], async (a) => {
    const { p, e, s } = await find(a), made = { ...clip(a.file, a), ...(a.long > 0 && { long: a.long }), ...(a.size && { size: a.size }) };
    if (/\s/.test(a.name)) throw Error('名字里不能有空格');
    await saveEpisode(p, e, { scenes: e.scenes.map((x) => (x === s ? { ...s, world: { ...s.world, videos: { ...s.world?.videos, [a.name]: made } } } : x)) });
    return { name: a.name, seconds: +(made.frames.length / made.fps).toFixed(1), sound: Boolean(made.sound) };
  }],
  arrange_scenes: ['调整一集里场的先后，或去掉几场。没列出来的场会删掉', { ...E, scenes: many('场的编号，按新的顺序') }, ['project', 'episode', 'scenes'], async (a) => { const { p, e, words } = await find(a), scenes = a.scenes.map((id) => pick(e.scenes, id, '场')); await saveEpisode(p, e, { scenes }); return whole(words, scenes).map(({ number, id, name }) => ({ number, id, name })); }],
  list_notes: ['用户写的批注：改哪里、要改成什么', P, ['project'], async (a) => (await find(a)).p.notes],
  finish_note: ['改完一条批注，标成已改', { ...P, note: str('批注编号') }, ['project', 'note'], async (a) => { const { p } = await find(a), n = p.notes.find((x) => x.id === a.note); if (!n) throw Error('没有这条批注'); await call(`notes/${p.id}/${n.id}`, { note: { ...n, done: true } }); return { done: n.id }; }],
  open_scene: ['在工作台里打开一场，设备回到这一场的开头', S, ['project', 'episode', 'scene'], async (a) => { const { p, e, s } = await find(a); return desk('open', { project: p.id, episode: e.id, scene: s.id }); }],
  read_screen: ['看模拟的设备现在的样子：打开的窗口、聊天记录、命令行文字，和一张截图', {}, [], async () => { const { still, ...rest } = await desk('screen'); return [{ type: 'text', text: JSON.stringify(rest, null, 1) }, { type: 'image', data: await call('still', still), mimeType: 'image/jpeg' }]; }],
  perform: ['在打开着的那一场里演几句，像真人一样移动鼠标、打字。别人的话也由你写出来。写法见 read_outline', { lines: { ...many('一行一句'), minItems: 1 }, write: { type: 'boolean', description: '同时写进这一场的剧本末尾' } }, ['lines'], ({ lines, write }) => desk('perform', { lines, write }, 600)],
  play_scene: ['照剧本演一场；record 为 true 时从头录到尾并存成一条录制。scene 填 all 就整集连着演，按场切开。演不了的句子会跳过，在 cannot_play 里列出来', { ...E, scene: { ...S.scene, description: S.scene.description + '；all 是整集' }, record: { type: 'boolean' }, from: { type: 'integer', description: '从第几句接着演（从 0 数），设备不回到开头' } }, ['project', 'episode', 'scene'], async (a) => { const all = a.scene === 'all', { p, e, s } = await find(all ? { ...a, scene: undefined } : a); return desk('play', { project: p.id, episode: e.id, scene: all ? 'all' : s.id, record: a.record, from: a.from }, 900); }],
  start_recording: ['开始录制现在的画面。之后用 perform 演，演完用 stop_recording', {}, [], () => desk('start')],
  stop_recording: ['停止录制，存进这一场', {}, [], () => desk('stop', {}, 180)],
  pick_take: ['选这一场的成片用哪条录制', { ...S, take: str('录制编号') }, ['project', 'episode', 'scene', 'take'], async (a) => { const { p, e, s } = await find(a); if (!s.takes.some((t) => t.id === a.take)) throw Error('这一场没有这条录制'); await saveEpisode(p, e, { scenes: e.scenes.map((x) => (x === s ? { ...x, pick: a.take } : x)) }); return { used: a.take }; }],
  read_cut: ['看一条录制现在怎么剪：保留哪几段、快慢、镜头推近、音效。时间都是秒', { ...S, take: str('录制编号，不填就是选中的那条') }, ['project', 'episode', 'scene'], async (a) => cutOf((await takeOf(a)).full)],
  edit_cut: ['剪一条录制，只传要改的部分。clips 是保留的片段，按先后列，from 和 to 是原录制里的秒，speed 是快慢；shots 是镜头推近，start 和 end 是剪完以后的秒，zoom 是放大几倍，x 和 y 是画面中心，follow 让镜头跟着指针；effects 是叠上去的音效，at 是剪完以后第几秒响，volume 是 0 到 1，填了就整份换掉', {
    ...S, take: str('录制编号，不填就是选中的那条'),
    clips: { type: 'array', items: { type: 'object', properties: { from: { type: 'number' }, to: { type: 'number' }, speed: { type: 'number', minimum: 0.25, maximum: 8 } }, required: ['from', 'to'] } },
    shots: { type: 'array', items: { type: 'object', properties: { start: { type: 'number' }, end: { type: 'number' }, zoom: { type: 'number', minimum: 1, maximum: 3 }, x: { type: 'number' }, y: { type: 'number' }, follow: { type: 'boolean' } }, required: ['start', 'end', 'zoom'] } },
    effects: { type: 'array', items: { type: 'object', properties: { name: { type: 'string', enum: effects.map((e) => e.name) }, at: { type: 'number', minimum: 0 }, volume: { type: 'number', exclusiveMinimum: 0, maximum: 1 } }, required: ['name', 'at'] } },
  }, ['project', 'episode', 'scene'], async (a) => {
    const { p, e, full } = await takeOf(a), f = (s) => Math.round(s * 30);
    const clips = a.clips?.map((c) => [Math.max(0, f(c.from)), Math.min(full.frames, f(c.to)), c.speed ?? 1]) ?? full.clips;
    if (!clips.length || clips.some(([x, y], i) => y <= x || (i && x < clips[i - 1][1]))) throw Error('片段要按先后排，不能重叠');
    const long = clips.reduce((sum, [x, y, v]) => sum + Math.max(1, Math.round((y - x) / v)), 0);
    const shots = a.shots?.map((s) => ({ a: Math.max(0, f(s.start)), b: Math.min(long, f(s.end)), z: s.zoom, x: s.x ?? full.width / 2, y: s.y ?? full.height / 2, ramp: 11, follow: Boolean(s.follow) })).sort((x, y) => x.a - y.a) ?? retime(full.motion.shots, full.clips, clips);
    if (shots.some((s, i) => s.b - s.a < 3 || (i && s.a < shots[i - 1].b))) throw Error('镜头太短，或者互相重叠');
    const sounds = a.effects?.map((x) => ({ id: effects.find((e) => e.name === x.name)?.id, at: f(x.at), volume: x.volume ?? VOLUME })) ?? retimeEffects(full.effects ?? [], full.clips, clips);
    if (sounds.some((x) => !x.id)) throw Error('没有这个音效，可用的有：' + effects.map((e) => e.name).join('、'));
    if (sounds.some((x) => x.at < 0 || x.at >= long)) throw Error('音效的时间超出了这一条');
    const edit = { clips, motion: { ...full.motion, shots }, effects: sounds };
    await call(`takes/${p.id}/${e.id}/${full.id}/edit`, edit);
    return cutOf({ ...full, ...edit });
  }],
  export_episode: ['把选好的录制导出成 MP4，存进 renders 文件夹。不填 scene 就导出整集', S, ['project', 'episode'], async (a) => {
    const { p, e, s } = await find(a), scenes = s ? [s] : e.scenes, missing = scenes.filter((x) => !x.pick);
    if (missing.length) throw Error('还没录：' + missing.map((x) => x.name).join('、'));
    const items = [];
    for (const x of scenes) { const full = await call(`takes/${p.id}/${e.id}/${x.pick}`); items.push({ take: full.id, clips: full.clips, motion: motionPlan(full), effects: full.effects }); }
    const { job } = await call('export', { project: p.id, episode: e.id, items, save: true, whole: !s, name: s ? `${e.name} ${s.name}` : e.name });
    for (;;) {
      const now = await call('exports/' + job);
      if (now.state === 'failed') throw Error(now.error);
      if (now.state === 'done') return { file: now.saved };
      await new Promise((done) => setTimeout(done, 1000));
    }
  }],
};
async function takeOf(a) {
  const { p, e, s } = await find(a), id = a.take ?? s.pick;
  if (!id || !s.takes.some((t) => t.id === id)) throw Error('这一场没有这条录制');
  return { p, e, full: await call(`takes/${p.id}/${e.id}/${id}`) };
}
const sec = (f) => +(f / 30).toFixed(2);
const cutOf = (t) => ({
  take: t.id, seconds: sec(t.frames), size: [t.width, t.height],
  clips: t.clips.map(([from, to, speed]) => ({ from: sec(from), to: sec(to), speed })),
  shots: t.motion.shots.map((s) => ({ start: sec(s.a), end: sec(s.b), zoom: s.z, x: s.x, y: s.y, follow: s.follow })),
  effects: (t.effects ?? []).map((e) => ({ name: effectOf(e.id).name, at: sec(e.at), volume: e.volume })),
  lines: t.lines?.map((l) => ({ at: sec(l.at), text: l.text })),
});

/** 参数和说明对不上就直说，不猜、不存半截内容 */
const kinds = { string: (v) => typeof v === 'string', number: Number.isFinite, integer: Number.isInteger, boolean: (v) => typeof v === 'boolean', array: Array.isArray, object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v) };
function check(rule, value, at = '') {
  const name = at || '参数';
  if (kinds[rule.type] && !kinds[rule.type](value)) throw Error(`${name} 的类型不对，要 ${rule.type}`);
  if (rule.enum && !rule.enum.includes(value)) throw Error(`${name} 只能是 ${rule.enum.join('、')}`);
  if (value < rule.minimum || value > rule.maximum) throw Error(`${name} 要在 ${rule.minimum ?? '最小'} 到 ${rule.maximum ?? '最大'} 之间`);
  if (rule.type === 'array' && rule.items) value.forEach((v, i) => check(rule.items, v, `${at}[${i}]`));
  if (rule.type !== 'object' || !rule.properties) return;
  const into = (key) => (at ? at + '.' : '') + key;
  for (const key of rule.required ?? []) if (value[key] === undefined) throw Error(`少了 ${into(key)}`);
  for (const [key, v] of Object.entries(value)) {
    if (!Object.hasOwn(rule.properties, key)) throw Error(`不认识 ${into(key)}，能用的有 ${Object.keys(rule.properties).join('、')}`);
    if (v !== undefined) check(rule.properties[key], v, into(key));
  }
}

// node agent.mjs connect <编号> [--port 端口]：给这个 Agent 开一个地址，打印接入的步骤。它不用打开网页也能把自己接上
if (process.argv[2] === 'connect') {
  const [id, flag, port] = process.argv.slice(3);
  if (!agents.some((a) => a.id === id)) {
    console.log('选你是哪一个，再运行 node agent.mjs connect <编号>\n' + agents.map((a) => `${a.id}\t${a.name}`).join('\n'));
    process.exit(id ? 1 : 0);
  }
  if (flag === '--port') base = 'http://127.0.0.1:' + port;
  try { console.log(connectPrompt(id, (await call('agents', { app: id })).url)); } catch (error) { console.error(error.message); process.exit(1); }
  process.exit();
}

const reply = (message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
createInterface({ input: process.stdin }).on('line', async (text) => {
  let ask;
  try { ask = JSON.parse(text); } catch { return reply({ id: null, error: { code: -32700, message: 'Parse error' } }); }
  const { id, method, params = {} } = ask;
  if (id === undefined) return undefined;
  if (method === 'initialize') return reply({ id, result: { protocolVersion: params.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'studio', version: '2.0.0' }, instructions: '在模拟的电脑和手机里拍短剧：写剧本、演、录制、剪辑、导出。演和录要工作台在浏览器里开着。先 list_projects，写东西前先 read_outline。画面里的命令行、网络和文件都是假的，不会碰到真机。' } });
  if (method === 'ping') return reply({ id, result: {} });
  if (method === 'tools/list') return reply({ id, result: { tools: Object.entries(tools).map(([name, [description, properties, required]]) => ({ name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false } })) } });
  if (method !== 'tools/call') return reply({ id, error: { code: -32601, message: 'Method not found' } });
  const tool = Object.hasOwn(tools, params.name) && tools[params.name];
  if (!tool) return reply({ id, error: { code: -32602, message: 'Unknown tool' } });
  try {
    const given = params.arguments ?? {};
    check({ type: 'object', properties: tool[1], required: tool[2] }, given);
    const out = await tool[3](given);
    return reply({ id, result: { content: Array.isArray(out) && out[0]?.type ? out : [{ type: 'text', text: JSON.stringify(out, null, 1) }] } });
  } catch (error) {
    return reply({ id, result: { isError: true, content: [{ type: 'text', text: error.message }] } });
  }
});
