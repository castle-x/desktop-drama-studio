import { ooAssets } from './apps/oo2008.js';
import { cmdIcon } from './apps/console.js';

const url = (path) => new URL(`../assets/${path}.png`, import.meta.url).href;
const xp = (name) => `<img src="${url('xp/' + name)}"/>`;
const badge = '<div class="shortcut-badge">↗</div>';
const icon = (name, picture, data = '') =>
  `<div class="desktop-icon" data-part="桌面图标 ${name}" tabindex="0" ${data}><div class="icon-wrap">${picture}</div><span>${name}</span></div>`;

// 右键新建出来的东西也用这两个
export const folderIcon = icon('新建文件夹', xp('318(32x32)'));
export const textIcon = icon('新建 文本文档.txt', xp('327(32x32)'));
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
  ]
    .filter(([app]) => ids.includes(app))
    .map(([app, name, picture, place]) =>
      icon(name, picture, `data-app="${app}"${place ? ` data-place="${place}"` : ''}`),
    )
    .join('')}</div>`;
