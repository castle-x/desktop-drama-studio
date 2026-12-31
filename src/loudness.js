// 每种声音该多响。文件本身有大有小，放之前先量一遍，再调到这里写的响度，所以换设备、换素材都一样响。
// 单位是 LUFS，指最响的 400 毫秒。成片整体再由 recording.py 调到 FILM。
export const KINDS = { notice: '提示音', hand: '键盘鼠标', system: '系统声', effect: '音效' };
/** 成片响度。标准 GY/T 377-2023 是 -15 上下 2，-16 在里面，又给安静和突然一响留了反差 */
export const FILM = -16;
export const FILMS = [FILM, -14, 0]; // 0 是不处理
/** 一部片子里每种声音能比原来轻多少、响多少分贝。拉到最轻就是不出声 */
export const RANGE = [-20, 12];

// 名字: [哪一类, 该多响, 叫什么]
const levels = {
  weixingMessage: ['notice', -20, '卫星消息'],
  ooMessage: ['notice', -20, 'OO 消息'],
  ooDidi: ['notice', -20, 'OO 消息'],
  ooKnock: ['notice', -20, '好友上线'],
  ooCough: ['notice', -20, '好友申请'],
  ooSystem: ['notice', -20, 'OO 系统消息'],
  sms: ['notice', -20, '短信'],
  notify: ['notice', -20, '通知'],
  banner: ['notice', -20, '通知'],
  ring: ['notice', -20, '来电铃声'],
  xpBalloon: ['notice', -26, '气泡提示'],
  click: ['hand', -31, '点击'],
  dblclick: ['hand', -31, '双击'],
  rclick: ['hand', -31, '右键'],
  key: ['hand', -35, '打字'],
  space: ['hand', -32, '空格'],
  back: ['hand', -32, '退格'],
  enter: ['hand', -32, '回车'],
  startup: ['system', -20, '开机'],
  xpStartup: ['system', -20, '开机'],
  xpStart: ['system', -32, '开始菜单'],
  xpMenu: ['system', -32, '点菜单'],
  xpMin: ['system', -32, '最小化'],
  xpRestore: ['system', -32, '还原窗口'],
  lock: ['system', -32, '锁屏'],
  unlock: ['system', -32, '解锁'],
  sent: ['system', -26, '短信发出'],
  // 剧本里带的声音，大小不一，不自动调齐，只给建议
  video: ['effect', -20, '视频原声'],
};
export const about = (name) => levels[name] ?? ['notice', -20, name];
export const named = (label) => Object.keys(levels).filter((name) => levels[name][2] === label);
/** 音效垫在画面下面，最响的那一次也不盖过提示音。刺耳的再轻一档 */
export const BED = { normal: -23, sharp: -28 };
// 点击的素材前面有一段空白，双击只用第二下。从第几秒放起，放多长
const lead = { click: 0.29, dblclick: 0.42, rclick: 0.08, ooCough: 0.21, ooDidi: 0.04, xpBalloon: 0.07, xpRestore: 0.075, xpMin: 0.01 };
const long = { click: 0.19, dblclick: 0.19 };
export const cut = (name) => [lead[name] ?? 0, long[name]];

const times = (db) => 10 ** (db / 20);
/** 这部片子把它调了多少，换成倍数。mix 是「名字: 分贝」，音效的名字前面加 fx- */
const turned = (mix, name) => { const db = mix?.[name] ?? 0; return db <= RANGE[0] ? 0 : times(db); };

/** 名字叫 name 的声音要乘多少。没登记过的都当提示音。素材再轻也只放大到不破音为止 */
export function gainOf(name, { loud, peak }, mix) {
  if (name === 'video') return 0.6 * turned(mix, name);
  if (!peak || loud === -Infinity) return 0;
  return Math.min(times(about(name)[1] - loud) * turned(mix, name), 0.9 / peak);
}
/** 插进来的音效放多大。volume 是剧本和后期里写的，照着提示音一句句调过。合成只收 1 以内的 */
export const effectGain = (mix, id, volume) => Math.min(1, 0.575 * volume * turned(mix, 'fx-' + id));
/** 换了这些，录过的就得重录。音效和成片响度是合成时才加的，不算 */
export const recorded = (mix) => [Object.entries(levels).map(([name, [, level]]) => [name, level]), Object.entries(mix ?? {}).filter(([name, db]) => db && !name.startsWith('fx-')).sort()];

// BS.1770 的两级滤波：先抬高频，再去掉低频，接近人耳听到的大小
function weigh(input, rate) {
  const filter = (x, [b0, b1, b2, a1, a2]) => {
    const y = new Float64Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const now = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = now; y[i] = now;
    }
    return y;
  };
  const shelf = () => {
    const k = Math.tan((Math.PI * 1681.974450955533) / rate), q = 0.7071752369554196, h = 10 ** (3.999843853973347 / 20), b = h ** 0.4996667741545416, a = 1 + k / q + k * k;
    return [(h + (b * k) / q + k * k) / a, (2 * (k * k - h)) / a, (h - (b * k) / q + k * k) / a, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a];
  };
  const pass = () => {
    const k = Math.tan((Math.PI * 38.13547087602444) / rate), q = 0.5003270373238773, a = 1 + k / q + k * k;
    return [1, -2, 1, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a];
  };
  return filter(filter(input, shelf()), pass());
}
/** 量一段声音：最响的 400 毫秒有多响，和最高的峰值。单声道放出来是左右各一份，按两份算 */
export function measure(channels, rate) {
  const long = Math.round(rate * 0.4), hop = Math.round(rate * 0.02), size = channels[0].length, sums = new Float64Array(size + 1);
  let peak = 0;
  for (const channel of channels) {
    const heard = weigh(channel, rate);
    let sum = 0;
    for (let i = 0; i < size; i++) {
      peak = Math.max(peak, Math.abs(channel[i]));
      sums[i + 1] += sum += heard[i] ** 2;
    }
  }
  let most = 0;
  for (let end = Math.min(size, long); ; end = Math.min(size, end + hop)) {
    most = Math.max(most, sums[end] - sums[Math.max(0, end - long)]);
    if (end === size) break;
  }
  return { loud: -0.691 + 10 * Math.log10((most * (channels.length === 1 ? 2 : 1)) / long), peak };
}
const sizes = new WeakMap();
/** 量一段解好码的声音，只量真的会放出来的那一截 */
export function sized(name, buffer) {
  if (!sizes.has(buffer)) {
    const rate = buffer.sampleRate, [from, sec] = cut(name), a = Math.round(from * rate), b = sec ? a + Math.round(sec * rate) : buffer.length;
    sizes.set(buffer, measure(Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i).subarray(a, b)), rate));
  }
  return sizes.get(buffer);
}
