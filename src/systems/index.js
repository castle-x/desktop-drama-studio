// 能选的系统都登记在这里。清单只有数据，工作台、舞台、AI 接口和测试读的是同一份。
import android from './android/manifest.js';
import ios from './ios/manifest.js';
import macos from './macos/manifest.js';
import windows from './windows/manifest.js';

export const systems = { macos, windows, android, ios };
/** 这个比例在这台设备上的画面尺寸。没选过，或者这台设备没有这个比例，就用清单里的第一种 */
export const sizeOf = (system, ratio) => systems[system].sizes.find((s) => s.name === ratio) ?? systems[system].sizes[0];
/** 导出的清晰度，次序和清单里的 scales 一样。没选过就是高清 */
export const QUALITY = { standard: '标准', high: '高清', ultra: '超清' };
/** 屏幕上的一点导出成几个像素 */
export const scaleOf = (size, quality) => size.scales[Math.max(0, Object.keys(QUALITY).indexOf(quality ?? 'high'))];
/** 这个项目用到的应用，按清单里的顺序。系统自带、去不掉的总在里面 */
export const chosen = (system, picked) =>
  Object.keys(systems[system].apps).filter((id) => systems[system].apps[id].always || !picked || picked.includes(id));
