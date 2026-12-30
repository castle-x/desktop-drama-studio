// 绿色机器人手机：外壳加自带应用，卫星来自共用的应用目录。
import weixing from '../../apps/weixing/index.js';
import { createDevice } from '../host.js';
import browser from './browser.js';
import files from './files.js';
import messages from './messages.js';
import notes from './notes.js';
import phone from './phone.js';
import shell from './shell.js';
import { asset } from './ui.js';

const sound = (name) => asset(`assets/android/${name}.wav`);
export default (root, { system, project }) =>
  createDevice({
    root,
    system,
    project,
    shell,
    apps: { weixing, messages, phone, browser, files, notes },
    sounds: {
      key: ['key1', 'key2', 'key3'].map(sound),
      space: sound('space'),
      back: sound('back'),
      enter: sound('space'),
      sms: sound('sms'),
      banner: sound('notify'),
      unlock: sound('unlock'),
    },
  });
