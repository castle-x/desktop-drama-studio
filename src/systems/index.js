// 能选的系统都登记在这里。清单只有数据，工作台、舞台、AI 接口和测试读的是同一份。
import android from './android/manifest.js';
import ios from './ios/manifest.js';
import macos from './macos/manifest.js';
import windows from './windows/manifest.js';

export const systems = { macos, windows, android, ios };
/** 这个项目用到的应用，按清单里的顺序。系统自带、去不掉的总在里面 */
export const chosen = (system, picked) =>
  Object.keys(systems[system].apps).filter((id) => systems[system].apps[id].always || !picked || picked.includes(id));
