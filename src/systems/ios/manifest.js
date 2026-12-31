export default {
  id: 'ios',
  name: '水果手机',
  version: 'oOS 26',
  note: '2025 年起的样子',
  years: [2025, 9999],
  icon: 'assets/ios/system.svg',
  touch: true,
  sizes: [
    { w: 432, h: 768, scales: [2.5, 10 / 3, 5], name: '9:16' },
    { w: 402, h: 874, scales: [2, 3, 4], name: '整屏' },
  ],
  styles: ['systems/ios/ios', 'systems/boot', 'apps/weixing/weixing'],
  does: ['notify', 'unlock', 'boot', 'net'],
  open: [],
  apps: {
    weixing: { name: '卫星', aka: ['微信', 'WeChat'], version: '手机版', icon: 'assets/weixing/weixing.svg', does: ['say', 'reply', 'group', 'recall', 'pic', 'look', 'magnify', 'video', 'watch', 'unlook', 'ghost', 'garble'] },
    messages: { name: '信息', aka: ['短信'], version: '系统自带', icon: 'assets/ios/messages.svg', does: ['say', 'reply'] },
    phone: { name: '电话', version: '系统自带', icon: 'assets/ios/phone.svg', does: ['call', 'answer', 'hangup'] },
    browser: { name: 'Bafari 浏览器', aka: ['Bafari', 'Safari 浏览器', 'Safari', '浏览器'], version: '系统自带', icon: 'assets/ios/browser.svg', does: ['browse'] },
    notes: { name: '备忘录', version: '系统自带', icon: 'assets/ios/notes.svg', does: ['write'] },
  },
};
