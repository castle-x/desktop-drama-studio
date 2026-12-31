import weixing from '../../apps/weixing/index.js';
import oo from '../../apps/oo/index.js';
import cloude from '../../apps/cloude/index.js';
import { createDevice } from '../host.js';
import files from './files.js';
import notes from './notes.js';
import browser from './browser.js';
import shell from './shell.js';
import terminal from './terminal.js';
import { asset } from './ui.js';

const key = [1, 2, 3, 4].map((n) => asset(`key${n}.wav`));
const sounds = { click: asset('click.wav'), key, back: key[2], space: asset('space.wav'), enter: asset('enter.wav'), banner: asset('banner.wav'), startup: asset('startup.wav') };

export default (root, { system, project }) =>
  createDevice({ root, system, project, shell, sounds, apps: { files, weixing, oo, browser, notes, cloude, terminal } });
