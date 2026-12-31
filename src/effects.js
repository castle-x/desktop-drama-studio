// 剪辑时能插的音效。id 就是 assets/effects/ 里的文件名，seconds 是文件的长度，sharp 是听着刺耳的。工作台和 Agent 用的是同一份。
export const effects = [
  { id: 'hum', name: '嗡', seconds: 4.8 },
  { id: 'thud', name: '闷响', seconds: 3 },
  { id: 'drone', name: '低鸣', seconds: 14.7 },
  { id: 'heart', name: '心跳', seconds: 6.3 },
  { id: 'rise', name: '逼近', seconds: 4, sharp: true },
  { id: 'screech', name: '尖刺', seconds: 2.4, sharp: true },
  { id: 'ringing', name: '耳鸣', seconds: 5.4, sharp: true },
  { id: 'static', name: '电流', seconds: 1.4, sharp: true },
  { id: 'knock', name: '敲门', seconds: 1.5 },
];
export const effectOf = (id) => effects.find((e) => e.id === id);
/** 新插的先用中等音量，不盖过聊天提示音 */
export const VOLUME = 0.7;
/** 剧本里音量写成三档，也能写百分数 */
export const LEVELS = [
  [0.35, '轻'],
  [VOLUME, '中'],
  [1, '响'],
];
/** 没说多响时用几成。刺耳的再轻一档 */
export const usual = (id) => (effectOf(id)?.sharp ? LEVELS[0][0] : VOLUME);
export const levelOf = (volume) => LEVELS.find((l) => l[0] === volume)?.[1] ?? Math.round(volume * 100) + '%';
