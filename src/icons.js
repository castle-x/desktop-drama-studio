import { ooAssets } from './apps/oo2008.js';
import { captureIcon } from './apps/capture.js';
import { cmdIcon } from './apps/console.js';

const url = (path) => new URL(`../assets/${path}.png`, import.meta.url).href;
const xp = (name) => `<img src="${url('xp/' + name)}"/>`;
const badge = '<div class="shortcut-badge">↗</div>';
const icon = (name, picture, data = '') =>
  `<div class="desktop-icon" data-part="桌面图标 ${name}" tabindex="0" ${data}><div class="icon-wrap">${picture}</div><span>${name}</span></div>`;

// 右键新建出来的东西也用这两个
export const folderIcon = icon('新建文件夹', xp('318(32x32)'));
export const textIcon = icon('新建 文本文档.txt', xp('327(32x32)'));
/** 2008 年常见的游戏，只有图标，双击打不开。[图, 名字, 双击时说什么] */
const CD = '请插入正确的光盘，选择“确定”并重新启动应用程序。',
  NET = '无法连接到服务器，请检查您的网络连接。';
const GAMES = [
  ['war3', '魔瘦争霸Ⅲ', CD],
  ['cf', '穿越火钱', NET],
  ['dnf', '地下城与勇土', NET],
  ['kart', '跑跑卡丁东', NET],
  ['au', '劲舞困', NET],
  ['xiyou', '梦幻西柚', NET],
  ['ra2', '红色警戎', CD],
  ['mir', '热血传寄', NET],
  ['hall', 'OO游戏', NET],
];
/** 程序员当年装的软件，也只有图标 */
const INIT = '应用程序正常初始化(0xc0000135)失败。请单击“确定”，终止应用程序。';
const TOOLS = [
  ['eclipse', 'Eclipso', INIT],
  ['ultraedit', 'UltraEdix', INIT],
  ['notepadpp', 'Notepab++', INIT],
  ['python', 'IDLE (Python GUI)', INIT],
  ['svn', 'TortoiseSVM', INIT],
  ['rising', '瑞猩杀毒', INIT],
];
/** pick 是 true 或一组名字 */
const extra = (folder, list, pick) =>
  list
    .filter(([, name]) => pick === true || pick?.includes?.(name))
    .map(([id, name, say]) =>
      icon(name, `<img src="${new URL(`../assets/windows/${folder}/${id}.png`, import.meta.url).href}"/>${badge}`, `data-extra="${say}"`),
    )
    .join('');
export const extraIcons = ({ tools, games }) => extra('tools', TOOLS, tools) + extra('games', GAMES, games);
/** 桌面上的图标，只摆这个项目选用的应用。[应用, 名字, 图, 打开后在哪] */
export const desktopGrid = (ids) =>
  `<div class="desktop-grid">${[
    ['explorer', '我的文档', xp('308(32x32)')],
    ['explorer', '我的电脑', xp('676(32x32)'), 'computer'],
    ['ie', 'Internet Explorer', xp('ie')],
    ['ooPanel', 'OO', `<img src="${ooAssets.desktopIcon}"/>`],
    ['player', '芊芊静听', `<img src="${url('ttplayer/tt32')}"/>${badge}`],
    ['cmd', '命令提示符', cmdIcon],
    ['notepad', '记事本', xp('327(32x32)')],
    ['dialup', '宽带连接', xp('broadband-real')],
    ['capture', '屏幕录像砖家', `<img src="${captureIcon}"/>${badge}`],
  ]
    .filter(([app]) => ids.includes(app))
    .map(([app, name, picture, place]) =>
      icon(name, picture, `data-app="${app}"${place ? ` data-place="${place}"` : ''}`),
    )
    .join('')}</div>`;
