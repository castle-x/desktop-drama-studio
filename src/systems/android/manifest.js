export default {
  id: 'android',
  name: '绿色机器人手机',
  version: 'Android 16',
  note: '2025 年起的样子',
  years: [2025, 9999],
  icon: 'assets/android/system.svg',
  touch: true,
  sizes: [
    { w: 432, h: 768, scales: [2.5, 10 / 3, 5], name: '9:16' },
    { w: 412, h: 892, scales: [2, 3, 4], name: '整屏' },
  ],
  styles: ['systems/android/android', 'systems/boot', 'apps/weixing/weixing'],
  does: ['notify', 'unlock', 'boot', 'net', 'change'],
  open: [],
  apps: {
    weixing: { name: '卫星', aka: ['微信', 'WeChat'], version: '手机版', icon: 'assets/weixing/weixing.svg', does: ['say', 'reply', 'group', 'recall', 'pic', 'look', 'magnify', 'video', 'watch', 'unlook', 'ghost', 'garble'] },
    messages: { name: '短信', aka: ['信息'], version: '系统自带', icon: 'assets/android/messages.svg', does: ['say', 'reply'] },
    phone: { name: '电话', version: '系统自带', icon: 'assets/android/phone.svg', does: ['call', 'answer', 'hangup'] },
    browser: { name: '浏览器', aka: ['Chrome'], version: '系统自带', icon: 'assets/android/browser.svg', does: ['browse'] },
    files: { name: '文件', aka: ['文件管理'], version: '系统自带', icon: 'assets/android/files.svg', does: ['file'] },
    notes: { name: '便签', aka: ['备忘录'], version: '系统自带', icon: 'assets/android/notes.svg', does: ['write'] },
  },
};
