// 帮助里列的内容，和每一页第一次打开时的引导
import { prompts } from './notes'
import { remote } from './remote'

const P = 'guide', EP = [P, 'e1'], q = selector => document.querySelector(selector)
const ep = (mode, rest) => () => { remote.episode?.go(mode); rest?.() }
const quiet = () => { remote.notes?.show([]); remote.notes?.on(false) }
const line = () => q('.sc-sheet .sc-scene[data-on] .sc-body[data-note]') ?? q('.sc-sheet .sc-body[data-note]')
const write = () => { const el = line(); if (el) remote.notes.write(JSON.parse(el.dataset.note), el.getBoundingClientRect(), '这里停两秒再说') }
const kept = () => { const el = line(), old = remote.notes.list(); remote.notes.show(old.length ? old.map(n => ({ ...n, done: false })) : [{ id: 'n-guide', at: JSON.parse(el.dataset.note), text: '这里停两秒再说' }]); remote.notes.on(false) }

export const CHAPTERS = [
  { id: 'project', name: '项目', steps: [
    { at: [], target: '.wk-card', title: '项目', body: '一个项目讲一个完整的故事。里面分集，集里分场，场里是一句一句的剧本。', draw: 'levels', click: true },
    { at: [], target: '[data-help=new-project]', title: '新建项目', body: '起名字、定年份，选一个系统，再挑这个故事要用的应用。', draw: 'make' },
    { at: [P], enter: () => remote.tab?.('episodes'), target: '[data-help=episode]', title: '分集', body: '一集单独写、单独导出。上下拖动换顺序。', draw: 'sort' },
  ] },
  { id: 'outline', name: '大纲', steps: [
    { at: [P], enter: () => remote.tab?.('outline'), target: '[data-help=story]', title: '故事和设定', body: '先写这部讲什么，再写什么不能发生。Agent 动笔前都会先读。', draw: 'doc' },
    { at: [P], enter: () => remote.tab?.('outline'), target: '[data-help=abouts]', title: '每集讲什么', body: '每集一两句就够。Agent 照着它拆成一场一场。', draw: 'split' },
    { at: [P], enter: () => remote.tab?.('outline'), target: '[data-help=cast] .pj-who', title: '角色', body: '几集共用。名字、头像、签名都在这里改。', draw: 'cast' },
  ] },
  { id: 'script', name: '剧本', steps: [
    { at: EP, enter: ep('script', quiet), target: '.sc-sheet .sc-script', title: '场次', body: '从上到下就是播放顺序。点一下收起或展开，双击从这一场开始播放，拖把手换先后。', draw: 'order' },
    { at: EP, enter: ep('script', quiet), target: '[data-help=add-line]', title: '添加动作', body: '「谁：说什么」是台词，「打开记事本」是动作，「音效 嗡」后期里还能调。认不出的标成「演不了」，播放时跳过。', draw: 'type' },
    { at: EP, enter: ep('script', quiet), target: '.sd-stage', title: '直接操作', body: '这不是录像，是一台能用的电脑，手机也是这样。窗口随便开、随便拖，字也能打。弄乱了点「回到开场」。', draw: 'touch' },
    { at: EP, enter: ep('script', quiet), target: '.sd-stage', title: '走位', body: '指着左边一句，这里会亮出它落在哪个窗口。', draw: 'aim' },
    { at: EP, enter: ep('script', quiet), target: '[data-help=play]', title: '播放', body: '照剧本演一遍，看看节奏。双击任何一句，就从那一句开始播放。', draw: 'play' },
  ] },
  { id: 'notes', name: '批注', steps: [
    { at: EP, enter: ep('script', quiet), target: line, title: '写给一句', body: '指着一句，点旁边的「批注」，或按 C。', draw: 'notes', state: 0, click: true },
    { at: EP, enter: ep('script', () => { quiet(); requestAnimationFrame(write) }), target: '.nt-edit', title: '写要怎么改', body: '像跟人说话一样写一句，回车保存。', draw: 'notes', bare: true, done: () => remote.notes.list().length > 0 },
    { at: EP, enter: ep('script', kept), target: '.sd-stage', title: '写给画面', body: '播放时暂停，直接点画面上的窗口，也能拖个框。后期里先点工具栏里的「批注」。', draw: 'notes', state: 0 },
    { at: EP, enter: ep('script', kept), target: '[data-help=copy-notes]', title: '复制提示词', body: '几条批注合成一段话，位置、编号和原文都带上了。', draw: 'notes', paper: () => prompts.notes(remote.notes.project(), remote.notes.list()), click: true },
    { at: EP, enter: ep('script', () => { kept(); return remote.notes.act(remote.notes.list()) }), target: '.sc-sheet .sc-script', title: '发给 Agent', body: '粘贴过去，它会一条一条改好。改过的批注打上勾。', draw: 'notes', state: 2 },
  ] },
  { id: 'post', name: '后期', steps: [
    { at: EP, enter: ep('post', quiet), target: '.sd-stage', title: '照剧本演出来', body: '这里放的不是录像，是照剧本现演的。改了剧本，画面和时长跟着变。', draw: 'play' },
    { at: EP, enter: ep('post'), target: '.sd-tracks', title: '时间线', body: '点哪里看哪里，拖竖线也行。缩放和音效跟着那一句走，前面改长改短都不会错位。', draw: 'zoom' },
    { at: EP, enter: ep('post'), target: '.sd-side', title: '调整', body: '选中缩放，改放大多少。选中音效，改声音和音量。', draw: 'adjust' },
    { at: EP, enter: ep('post'), target: '[data-help=export]', title: '导出', body: '在后台照剧本从头演一遍录下来，片子多长就要多久。改了哪场只重录那场和后面的。', draw: 'export' },
    { at: [P], enter: () => remote.tab?.('episodes'), target: '[data-help=watch]', title: '看成片', body: '导出过的集，从第一集连着放到最后。', draw: 'reel' },
  ] },
  { id: 'shoot', name: '手动录', steps: [
    { at: EP, enter: ep('shoot', () => remote.episode?.side('desk')), target: '.sd-left', title: '场控', body: '想自己演的场，从场的「更多」里选「手动录这一场」。用这里给戏：让别人发来消息、上线，或者放一首歌。', draw: 'props' },
    { at: EP, enter: ep('shoot', () => remote.episode?.side('script')), target: '[data-help=rec]', title: '录制', body: '点一下开始，再点一下存好。这一场就改用刚录的画面。', draw: 'rec' },
  ] },
  { id: 'agent', name: 'Agent', steps: [
    { at: [P], enter: () => { remote.tab?.('episodes'); remote.settings('agent') }, target: '.set-agents', title: '连接 Agent', body: '点「连接」，把复制的那段话发给它，它会自己接好。接好后才能替你写、改和演。', draw: 'connect' },
  ] },
]
/** 第一次进某一页时讲的。一页最多三处，一处一行字；屏幕上已经写着的不再讲。第一处没出现（比如还没有剧本）就等到有了再讲 */
export const PAGES = {
  home: [
    { target: '.hw-screen', title: '在屏幕里拍短剧', body: '写剧本，演出来，导出成片。先看个示例。', draw: 'play', click: true },
    { target: '[data-help=new-project]', title: '新建项目', body: '选一台设备，写自己的故事。', draw: 'make', click: true },
  ],
  episodes: [
    { target: '[data-help=episode]', title: '打开一集', body: '剧本和后期都在里面。', draw: 'levels', click: true },
    { target: '[data-help=watch]', title: '看成片', body: '把导出过的集连着放一遍。', draw: 'reel', click: true },
  ],
  outline: [
    { target: '[data-help=story]', title: '故事和设定', body: 'Agent 动笔前会先读这里。', draw: 'doc' },
    { target: '[data-help=abouts]', title: '每集讲什么', body: '一两句就够，Agent 照着拆成场。', draw: 'split' },
  ],
  script: [
    { target: '[data-help=add-line]', title: '添加动作', body: '「谁：说什么」是台词，其余是动作。', draw: 'type' },
    { target: '[data-help=play]', title: '播放', body: '双击任何一句，从那里开始播放。', draw: 'play', click: true },
  ],
  post: [
    { target: '.sd-tracks', title: '时间线', body: '点哪里看哪里。能推近，能插音效。', draw: 'zoom' },
    { target: '[data-help=export]', title: '导出', body: '在后台照剧本录一遍，录的时候别关页面。', draw: 'export', click: true },
  ],
  shoot: [
    { target: '[data-help=rec]', title: '录制', body: '点一下开始，再点一下存好。', draw: 'rec', click: true },
  ],
}
export const KEYS = [
  ['随处', [['帮助', '?']]],
  ['大纲和分集', [['批注', 'C'], ['退出批注', 'Esc']]],
  ['剧本', [['播放或暂停', '空格'], ['添加动作', 'A'], ['修改', 'E'], ['删除', 'X'], ['搜索', '⌘ F'], ['撤销', '⌘ Z']]],
  ['剧本和后期', [['只看画面', 'F']]],
  ['看成片', [['播放或暂停', '空格'], ['前后 5 秒', '← →'], ['上下一场', '↑ ↓'], ['全屏', 'F'], ['关闭', 'Esc']]],
  ['后期', [['播放或暂停', '空格'], ['前后一格', '← →'], ['放大缩小', '= -'], ['看整条', '0'], ['撤销', '⌘ Z'], ['删除', 'X']]],
]
