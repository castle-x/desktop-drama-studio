// 帮助里列的内容，和每一页第一次打开时的引导
import { prompts } from './notes'
import { remote } from './remote'

const P = 'guide', EP = [P, 'e1'], q = selector => document.querySelector(selector)
const ep = (mode, rest) => () => { remote.episode?.go(mode); rest?.() }
const quiet = () => { remote.notes?.show([]); remote.notes?.on(false) }
const line = () => q('.sc-sheet .sc-scene[data-on] .sc-body[data-note]') ?? q('.sc-sheet .sc-body[data-note]')
const write = () => { const el = line(); if (el) remote.notes.write(JSON.parse(el.dataset.note), el.getBoundingClientRect(), '这里停两秒再说') }
const kept = () => { const el = line(), old = remote.notes.list(); remote.notes.show(old.length ? old.map(n => ({ ...n, done: false })) : [{ id: 'n-guide', at: JSON.parse(el.dataset.note), text: '这里停两秒再说' }]); remote.notes.on(true) }

export const CHAPTERS = [
  { id: 'project', name: '项目', steps: [
    { at: [], target: '.wk-card', title: '项目', body: '一个项目讲一个完整的故事。里面分集，集里分场，场里是一句一句的剧本。', draw: 'levels', click: true },
    { at: [], target: '[data-help=new-project]', title: '新建项目', body: '起名字、定年份，选一个系统，再挑这个故事要用的应用。', draw: 'make' },
    { at: [P], enter: () => remote.tab?.('episodes'), target: '[data-help=episode]', title: '分集', body: '一集单独写、单独拍、单独导出。上下拖动换顺序。', draw: 'sort' },
  ] },
  { id: 'outline', name: '大纲', steps: [
    { at: [P], enter: () => remote.tab?.('outline'), target: '[data-help=story]', title: '故事和设定', body: '先写这部讲什么，再写什么不能发生。Agent 动笔前都会先读。', draw: 'doc' },
    { at: [P], enter: () => remote.tab?.('outline'), target: '[data-help=abouts]', title: '每集讲什么', body: '每集一两句就够。Agent 照着它拆成一场一场。', draw: 'split' },
    { at: [P], enter: () => remote.tab?.('outline'), target: '[data-help=cast] .pj-who', title: '角色', body: '几集共用。名字、头像、签名都在这里改。', draw: 'cast' },
  ] },
  { id: 'script', name: '剧本', steps: [
    { at: EP, enter: ep('script', quiet), target: '.sc-sheet .sc-script', title: '场次', body: '从上到下就是播放顺序。点一下收起或展开，双击从这一场开始演，拖把手换先后。', draw: 'order' },
    { at: EP, enter: ep('script', quiet), target: '[data-help=add-line]', title: '添加动作', body: '「谁：说什么」是台词，「打开记事本」是动作，「音效 嗡」会带进剪辑。认不出的标成「自由演」，拍的时候等人来演。', draw: 'type' },
    { at: EP, enter: ep('script', quiet), target: '.sd-stage', title: '直接操作', body: '这不是录像，是一台能用的电脑，手机也是这样。窗口随便开、随便拖，字也能打。弄乱了点「回到开场」。', draw: 'touch' },
    { at: EP, enter: ep('script', quiet), target: '.sd-stage', title: '走位', body: '指着左边一句，这里会亮出它落在哪个窗口。', draw: 'aim' },
    { at: EP, enter: ep('script', quiet), target: '[data-help=play]', title: '试演', body: '照剧本演一遍，看看节奏，不会录下来。双击任何一句，就从那一句开始演。', draw: 'play' },
  ] },
  { id: 'notes', name: '批注', steps: [
    { at: EP, enter: ep('script', quiet), target: '[data-help=notes]', title: '打开批注', body: '看到不对的地方，先点「批注」，或按 C。鼠标停在一句上按 C，直接写给这一句。', draw: 'notes', state: 0, click: true },
    { at: EP, enter: ep('script', () => { remote.notes.show([]); remote.notes.on(true) }), target: line, title: '点要改的地方', body: '一句、一场、角色、桌面上的窗口、录制里的某一帧，都能点。画面上还能拖个框。', draw: 'notes', bare: true, click: true },
    { at: EP, enter: ep('script', () => { remote.notes.show([]); remote.notes.on(true); requestAnimationFrame(write) }), target: '.nt-edit', title: '写要怎么改', body: '像跟人说话一样写一句，回车保存。', draw: 'notes', bare: true, done: () => remote.notes.list().length > 0 },
    { at: EP, enter: ep('script', kept), target: '.nt-bar .sd-export', title: '复制提示词', body: '几条批注合成一段话，位置、编号和原文都带上了。', draw: 'notes', paper: () => prompts.notes(remote.notes.project(), remote.notes.list()), click: true },
    { at: EP, enter: ep('script', () => { kept(); return remote.notes.act(remote.notes.list()) }), target: '.sc-sheet .sc-script', title: '发给 Agent', body: '粘贴过去，它会一条一条改好。改过的批注打上勾。', draw: 'notes', state: 2 },
  ] },
  { id: 'shoot', name: '拍摄', steps: [
    { at: EP, enter: ep('shoot', quiet), target: '[data-help=drivers]', title: '谁来操作', body: '「手动」是你自己演，「照剧本」自动演，「AI」是把要求复制给 Agent，由它来演。', draw: 'drivers' },
    { at: EP, enter: ep('shoot', () => remote.episode?.side('desk')), target: '.sd-left', title: '场控', body: '自己演的时候，用它给戏：让别人发来消息、上线，或者放一首歌。', draw: 'props' },
    { at: EP, enter: ep('shoot', () => remote.episode?.side('script')), target: '[data-help=rec]', title: '录制', body: '点一下开始，再点一下存好。选「整集」会按场切开，一场一条。', draw: 'rec' },
    { at: EP, enter: ep('shoot', () => remote.episode?.side('script')), target: '[data-help=size]', title: '尺寸', body: '换画面比例，电脑默认 4:3，整个项目都用它。桌面弄乱了，在这里回到开场。', draw: 'size' },
  ] },
  { id: 'cut', name: '剪辑', steps: [
    { at: EP, enter: ep('cut'), target: '.sd-takes', title: '挑一条', body: '同一场可以拍很多条，打勾的那条用进成片。', draw: 'takes' },
    { at: EP, enter: ep('cut'), target: '.sd-tracks', title: '时间轨', body: '点哪里看哪里。按 S 切开，双击「镜头」那一行加一个推近，点「音效」插一声。', draw: 'zoom' },
    { at: EP, enter: ep('cut'), target: '.sd-side', title: '调整', body: '选中镜头，改放大多少。选中片段，改快慢。选中音效，改音量。', draw: 'adjust' },
    { at: EP, enter: ep('cut'), target: '[data-help=export]', title: '导出', body: '可以只要这一场，也可以把整集按顺序接起来。', draw: 'export' },
    { at: [P], enter: () => remote.tab?.('episodes'), target: '[data-help=watch]', title: '看成片', body: '从第一集连着放到最后，不用先导出。没拍好的场自动跳过。', draw: 'reel' },
  ] },
  { id: 'agent', name: 'Agent', steps: [
    { at: [P], enter: () => { remote.tab?.('episodes'); remote.settings('agent') }, target: '.set-agents', title: '连接 Agent', body: '点「连接」，把复制的那段话发给它，它会自己接好。接好后才能替你写、改和拍。', draw: 'connect' },
  ] },
]
/** 第一次进某一页时讲的。一页最多三处，一处一行字；屏幕上已经写着的不再讲。第一处没出现（比如还没有录制）就等到有了再讲 */
export const PAGES = {
  home: [
    { target: '.wk-card', title: '在屏幕里拍短剧', body: '写剧本，演出来，剪成片。先看个示例。', draw: 'play', click: true },
    { target: '[data-help=new-project]', title: '新建项目', body: '选一台设备，写自己的故事。', draw: 'make', click: true },
  ],
  episodes: [
    { target: '[data-help=episode]', title: '打开一集', body: '写剧本、拍摄和剪辑都在里面。', draw: 'levels', click: true },
    { target: '[data-help=watch]', title: '看成片', body: '把拍好的场连着放一遍。', draw: 'reel', click: true },
  ],
  outline: [
    { target: '[data-help=story]', title: '故事和设定', body: 'Agent 动笔前会先读这里。', draw: 'doc' },
    { target: '[data-help=abouts]', title: '每集讲什么', body: '一两句就够，Agent 照着拆成场。', draw: 'split' },
  ],
  script: [
    { target: '[data-help=add-line]', title: '添加动作', body: '「谁：说什么」是台词，其余是动作。', draw: 'type' },
    { target: '[data-help=play]', title: '试演', body: '不会录下来。双击任何一句，从那里开始演。', draw: 'play', click: true },
  ],
  shoot: [
    { target: '[data-help=drivers]', title: '谁来操作', body: '自己演、照剧本自动演，或者交给 AI。', draw: 'drivers' },
    { target: '[data-help=rec]', title: '录制', body: '点一下开始，再点一下存好。', draw: 'rec', click: true },
  ],
  cut: [
    { target: '.sd-tracks', title: '时间轨', body: '点哪里看哪里。能切开、推近、插音效。', draw: 'zoom' },
    { target: '[data-help=export]', title: '导出', body: '只存这一场，或者整集接起来。', draw: 'export', click: true },
  ],
}
export const KEYS = [
  ['随处', [['帮助', '?'], ['批注', 'C'], ['退出批注', 'Esc']]],
  ['剧本', [['播放或暂停', '空格'], ['添加动作', 'A'], ['修改', 'E'], ['删除', 'X'], ['搜索', '⌘ F'], ['撤销', '⌘ Z']]],
  ['剧本和拍摄', [['只看画面', 'F']]],
  ['看成片', [['播放或暂停', '空格'], ['前后 5 秒', '← →'], ['上下一场', '↑ ↓'], ['全屏', 'F'], ['关闭', 'Esc']]],
  ['剪辑', [['播放或暂停', '空格'], ['分割', 'S'], ['前后一帧', '← →'], ['撤销', '⌘ Z'], ['删除', 'X']]],
]
