export default {
  id: 'macos',
  name: '水果电脑',
  version: 'nacOS 26',
  note: '2025 年起的样子',
  years: [2025, 9999],
  icon: 'assets/macos/system.svg',
  sizes: [
    { w: 960, h: 720, scales: [1.5, 2, 3], name: '4:3' },
    { w: 1280, h: 720, scales: [1.5, 2, 3], name: '16:9' },
    { w: 1280, h: 800, scales: [1.5, 2, 3], name: '16:10' },
  ],
  styles: ['systems/macos/macos', 'systems/boot', 'apps/weixing/weixing', 'apps/oo/oo', 'apps/doujia/doujia'],
  does: ['notify', 'boot', 'net', 'change', 'trash'],
  open: [],
  apps: {
    files: { name: '仿达', aka: ['访达', 'Finder'], version: '系统自带', icon: 'assets/macos/files.svg', always: true, does: ['file'] },
    weixing: { name: '卫星', aka: ['微信', 'WeChat'], version: '电脑版', icon: 'assets/weixing/weixing.svg', does: ['say', 'reply', 'group', 'recall', 'pic', 'sendfile', 'look', 'magnify', 'video', 'watch', 'unlook', 'ghost', 'garble', 'log', 'aside', 'unlog', 'ahead'] },
    oo: { name: 'OO', aka: ['QQ', '腾讯QQ', 'TIM'], version: '2026 年的电脑版', icon: 'assets/oo/oo.svg', does: ['say', 'reply', 'group', 'recall', 'pic', 'sendfile', 'look', 'magnify', 'video', 'watch', 'unlook', 'ghost', 'garble', 'log', 'aside', 'unlog', 'ahead', 'shake'] },
    browser: { name: 'Bafari 浏览器', aka: ['Bafari', 'Safari 浏览器', 'Safari', '浏览器'], version: '系统自带', icon: 'assets/macos/browser.svg', does: ['browse', 'upload', 'title', 'tags', 'publish', 'stats'] },
    notes: { name: '备忘录', version: '系统自带', icon: 'assets/macos/notes.svg', does: ['write'] },
    terminal: { name: '终端', version: '系统自带', icon: 'assets/macos/terminal.svg', does: ['cmd', 'out'] },
  },
};
