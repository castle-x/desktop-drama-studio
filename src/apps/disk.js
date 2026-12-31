// 假的 C 盘，资源管理器和命令行看的是同一份。
// 文件夹是对象，文件是文字或 data:image 地址，null 是打不开的系统文件。
import { world } from '../world.js';

export const isFolder = (item) => item !== null && typeof item === 'object';
export const isImage = (item) => /^data:image\//.test(item ?? '');

export function createDisk(user, ids) {
  const home = () => ['C:', 'Documents and Settings', user()];
  const documents = () =>
    world.files ?? {
      ...(ids.includes('ooPanel') && { 'My OO Files': {} }),
      我的视频: {},
      我的图片: {},
      我的音乐: {},
      '新建 文本文档.txt': '',
    };
  const tree = () => ({
    'C:': {
      'Documents and Settings': {
        'All Users': {},
        [user()]: {
          桌面: {
            ...(ids.includes('ooPanel') && { 'OO.lnk': null }),
            ...(ids.includes('player') && { '芊芊静听.lnk': null }),
          },
          'My Documents': documents(),
          开始菜单: {},
        },
      },
      'Program Files': { 'Internet Explorer': {}, 'Windows NT': {} },
      WINDOWS: {
        system32: { 'cmd.exe': null, 'netstat.exe': null, 'ping.exe': null },
        'notepad.exe': null,
      },
    },
  });
  const ready = (name) => Object.entries(world.later).find(([path]) => path.split(/[\\/]/).at(-1) === name)?.[1];
  return {
    /** 收到或解压出来的东西放进「我的文档」里的一处 */
    put(path, item) {
      const names = path.slice(home().length + 1);
      if (!names.length || path[home().length] !== 'My Documents') return;
      const dir = names.slice(0, -1).reduce((at, name) => (at[name] ??= {}), (world.files ??= documents()));
      dir[names.at(-1)] = structuredClone(item);
    },
    /** 别人发来的文件，内容用 world.later 里准备好的。压缩包收下来只是一个文件 */
    incoming(name) {
      const item = ready(name) ?? '';
      return isFolder(item) ? '' : item;
    },
    /** 压缩包里有什么 */
    inside(name) {
      const item = ready(name);
      return isFolder(item) ? item : {};
    },
    home,
    docs: () => [...home(), 'My Documents'],
    /** 路径上的文件夹或文件，没有就是 undefined。空路径是「我的电脑」 */
    get: (path) =>
      path.reduce((at, name) => (isFolder(at) && Object.hasOwn(at, name) ? at[name] : undefined), tree()),
  };
}
