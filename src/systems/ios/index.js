import weixing from '../../apps/weixing/index.js';
import { createDevice } from '../host.js';
import messages from './messages.js';
import notes from './notes.js';
import phone from './phone.js';
import browser from './browser.js';
import shell from './shell.js';
import { asset } from './ui.js';

const sound = (name) => asset(name + '.wav');
export default (root, { system, project }) =>
  createDevice({
    root,
    system,
    project,
    shell,
    apps: { weixing, messages, phone, browser, notes },
    sounds: { key: [sound('key1'), sound('key2'), sound('key3')], space: sound('space'), enter: sound('space'), back: sound('back'), sms: sound('sms'), sent: sound('sent'), notify: sound('notify'), lock: sound('lock'), unlock: sound('unlock') },
  });
